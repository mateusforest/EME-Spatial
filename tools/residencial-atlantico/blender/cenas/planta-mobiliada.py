from pathlib import Path
import sys, math
from mathutils.bvhtree import BVHTree
import bpy, bmesh
from mathutils import Vector

src = Path(__file__).resolve().parent
sys.path.insert(0, str(src))
import apartamento as apt

sc = apt.montar()


def estofar(obj, altura, abaulado, dobra=False):
    """Costados arredondados e costura rebaixada no equador da almofada."""
    limites = [obj.matrix_world @ Vector(v) for v in obj.bound_box]
    minimo = Vector([min(p[i] for p in limites) for i in range(3)])
    maximo = Vector([max(p[i] for p in limites) for i in range(3)])
    meio = (minimo + maximo) / 2
    raio = (maximo - minimo) / 2
    verts, faces = [], []

    def potencia(v, n):
        return math.copysign(abs(v) ** n, v)

    for j in range(17):
        lat = math.pi * (j / 16 - 0.5)
        costura = 0.978 if j == 8 else 1
        borda = potencia(math.cos(lat), abaulado) * costura
        for k in range(32):
            lon = k * math.tau / 32
            x = borda * potencia(math.cos(lon), 0.36)
            y = borda * potencia(math.sin(lon), 0.36)
            z = (1 + potencia(math.sin(lat), abaulado)) * altura / 2
            if dobra:
                z += (
                    (0.018 * math.sin(19 * x + 1.3 * y) + 0.011 * math.sin(12 * y - x))
                    * z
                    / altura
                )
            verts.append((meio.x + raio.x * x, meio.y + raio.y * y, minimo.z + z))
            if j:
                a = (j - 1) * 32 + k
                b = (j - 1) * 32 + (k + 1) % 32
                faces.append((a, b, b + 32, a + 32))
    mesh = bpy.data.meshes.new(obj.name + "_tecido")
    mesh.from_pydata(verts, [], faces)
    mesh.materials.append(obj.data.materials[0])
    for face in mesh.polygons:
        face.use_smooth = True
    obj.modifiers.clear()
    obj.data = mesh
    obj.matrix_world.identity()
    obj.location = (0, 0, 0)
    obj.rotation_euler = (0, 0, 0)
    obj.scale = (1, 1, 1)


bpy.context.view_layer.update()
for obj in list(sc.objects):
    nome = obj.name
    if nome.startswith("sofa_assento"):
        estofar(obj, 0.245, 0.55)
    elif nome.startswith("sofa_almofada"):
        estofar(obj, 0.47, 0.78, True)
    elif nome in ("sofa_encosto", "sofa_braco", "sofa_chaise"):
        estofar(obj, obj.dimensions.z + 0.07, 0.47)
    elif "_trav" in nome and "cama" in nome:
        estofar(obj, 0.235, 0.78, True)
        obj.location.z += 0.075
    elif nome.endswith("_colchao"):
        estofar(obj, 0.30, 0.35)
    elif nome.endswith("_manta"):
        estofar(obj, 0.088, 0.40, True)
        obj.location.z += 0.080

bpy.context.view_layer.update()
deps = bpy.context.evaluated_depsgraph_get()
for obj in list(sc.objects):
    if obj.name in ("teto", "chao_longe") or obj.type == "LIGHT":
        obj.hide_render = True
        continue
    if obj.type != "MESH":
        continue
    coords = [obj.matrix_world @ Vector(v) for v in obj.bound_box]
    z = [v.z for v in coords]
    if min(z) > 1.62:
        obj.hide_render = True
    elif max(z) > 1.62:
        bm = bmesh.new()
        ev = obj.evaluated_get(deps)
        bm.from_mesh(ev.to_mesh())
        ev.to_mesh_clear()
        bm.transform(obj.matrix_world)
        cut = bmesh.ops.bisect_plane(
            bm,
            geom=list(bm.verts) + list(bm.edges) + list(bm.faces),
            plane_co=(0, 0, 1.62),
            plane_no=(0, 0, 1),
            clear_outer=True,
            dist=0.00001,
        )
        edges = [
            e
            for e in cut["geom_cut"]
            if isinstance(e, bmesh.types.BMEdge) and e.is_valid and e.is_boundary
        ]
        if edges:
            bmesh.ops.holes_fill(bm, edges=edges, sides=0)
        bm.transform(obj.matrix_world.inverted_safe())
        mesh = obj.data.copy()
        obj.modifiers.clear()
        bm.to_mesh(mesh)
        bm.free()
        obj.data = mesh
# Exporta a geometria aberta e agrupa por material para reduzir as chamadas de desenho.
objects = [o for o in sc.objects if o.type == "MESH" and not o.hide_render]
bpy.ops.object.select_all(action="DESELECT")
for o in objects:
    o.select_set(True)
bpy.context.view_layer.objects.active = bpy.data.objects["piso"]
bpy.ops.object.convert(target="MESH")
bpy.ops.object.join()
house = bpy.context.view_layer.objects.active
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
house.name = "Apartamento"
for material in house.data.materials:
    if not material or not material.use_nodes:
        continue
    nodes = material.node_tree.nodes
    bs = next(n for n in nodes if n.type == "BSDF_PRINCIPLED")
    base = bs.inputs["Base Color"]
    if base.links:
        ramp = next((n for n in nodes if n.type == "VALTORGB"), None)
        if ramp:
            base.default_value = ramp.color_ramp.elements[-1].color
        material.node_tree.links.remove(base.links[0])
    if material.name == "manta":
        base.default_value = (0.12, 0.21, 0.19, 1)
    if material.name == "armario":
        base.default_value = (0.36, 0.27, 0.19, 1)
    if material.name == "piso":
        base.default_value = (0.41, 0.267, 0.145, 1)
    for name in ["Normal", "Emission Strength"]:
        for link in list(bs.inputs[name].links):
            material.node_tree.links.remove(link)
    bs.inputs["Emission Strength"].default_value = 0
# A oclusão de curto alcance acompanha a geometria quando a câmera gira.
mesh = house.data
tree = BVHTree.FromPolygons(
    [v.co for v in mesh.vertices], [p.vertices[:] for p in mesh.polygons]
)
colors = mesh.color_attributes.new(name="Contato", type="BYTE_COLOR", domain="CORNER")
samples = []
for i in range(16):
    z = math.sqrt((i + 0.5) / 16)
    radius = math.sqrt(1 - z * z)
    phi = i * 2.39996323
    samples.append((radius * math.cos(phi), radius * math.sin(phi), z))
cache = {}
for polygon in mesh.polygons:
    normal = polygon.normal
    tangent = normal.orthogonal().normalized()
    bitangent = normal.cross(tangent)
    for index in polygon.loop_indices:
        vertex = mesh.loops[index].vertex_index
        key = (vertex, *[round(n, 2) for n in normal])
        if key not in cache:
            origin = mesh.vertices[vertex].co + normal * 0.012
            hits = 0
            for x, y, z in samples:
                distance = tree.ray_cast(
                    origin, tangent * x + bitangent * y + normal * z, 0.85
                )[3]
                if distance is not None:
                    hits += 1 - distance / 0.85
            cache[key] = 1 - 0.72 * hits / len(samples)
        value = cache[key]
        colors.data[index].color = (value, value, value, 1)
mesh.color_attributes.active_color = colors
out = (
    src.parents[3]
    / "public/assets/residencial-atlantico/3d/apartamento/planta-mobiliada.glb"
)
bpy.ops.export_scene.gltf(
    filepath=str(out),
    use_selection=True,
    export_apply=True,
    export_draco_mesh_compression_enable=True,
    export_draco_mesh_compression_level=6,
    export_vertex_color="ACTIVE",
    export_normals=True,
    export_texcoords=False,
    export_cameras=False,
    export_lights=False,
)
