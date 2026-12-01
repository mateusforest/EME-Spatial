# Renderiza imagens realistas das duas casas (Cycles) a partir do GLB exportado da visita.
#   blender -b --factory-startup -P render.py -- <pasta com bernardi-feliciano.glb e sun.json> <repo> [shots] [samples] [escala]
# Coordenadas do Blender: X = x do lote - 7,65 ; Y = y do lote - 7,0 ; Z = altura.
import bpy, sys, json, math, random, os
from mathutils import Vector

argv = sys.argv[sys.argv.index('--') + 1:]
WORK, REPO = argv[0], argv[1]
SHOTS = argv[2].split(',') if len(argv) > 2 and argv[2] else ['esquina', 'frente', 'aerea', 'quintal', 'entardecer', 'sala']
SAMPLES = int(argv[3]) if len(argv) > 3 else 384
SCALE = float(argv[4]) if len(argv) > 4 else 1.0
SUN = json.load(open(os.path.join(WORK, 'sun.json')))
ASSETS = os.path.join(REPO, 'public', 'assets')
random.seed(11)

def lot(x, y, z=0.0):
    return Vector((x - 7.65, y - 7.0, z))

def lin(h):
    h = h.lstrip('#'); c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in c) + (1.0,)

# ------------------------------------------------------------------ cena
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
bpy.ops.import_scene.gltf(filepath=os.path.join(WORK, 'bernardi-feliciano.glb'))

# ------------------------------------------------------------------ materiais
def new_mat(name):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial'); out.location = (600, 0)
    p = nt.nodes.new('ShaderNodeBsdfPrincipled'); p.location = (300, 0)
    nt.links.new(p.outputs[0], out.inputs[0])
    return m, nt, p

def coord(nt, kind='Object'):
    tc = nt.nodes.new('ShaderNodeTexCoord'); return tc.outputs[kind]

def noise(nt, scale, detail=6, rough=0.55, vec=None):
    n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = scale
    n.inputs['Detail'].default_value = detail; n.inputs['Roughness'].default_value = rough
    nt.links.new(vec or coord(nt), n.inputs['Vector']); return n

def mix_color(nt, a, b, fac):
    m = nt.nodes.new('ShaderNodeMix'); m.data_type = 'RGBA'
    m.inputs[6].default_value = a; m.inputs[7].default_value = b
    if isinstance(fac, (int, float)): m.inputs[0].default_value = fac
    else: nt.links.new(fac, m.inputs[0])
    return m.outputs[2]

def bump(nt, height, strength=0.2, distance=0.02, normal=None):
    b = nt.nodes.new('ShaderNodeBump'); b.inputs['Strength'].default_value = strength; b.inputs['Distance'].default_value = distance
    nt.links.new(height, b.inputs['Height'])
    if normal is not None: nt.links.new(normal, b.inputs['Normal'])
    return b.outputs[0]

def image(nt, rel, scale=1.0, srgb=True, uv=False):
    t = nt.nodes.new('ShaderNodeTexImage')
    t.image = bpy.data.images.load(os.path.join(ASSETS, rel), check_existing=True)
    if not srgb: t.image.colorspace_settings.name = 'Non-Color'
    mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (scale, scale, scale)
    nt.links.new(coord(nt, 'UV' if uv else 'Object'), mp.inputs['Vector'])
    nt.links.new(mp.outputs[0], t.inputs['Vector']); return t

def simple(name, color, rough=0.5, metal=0.0, **kw):
    m, nt, p = new_mat(name)
    p.inputs['Base Color'].default_value = lin(color); p.inputs['Roughness'].default_value = rough; p.inputs['Metallic'].default_value = metal
    for k, v in kw.items(): p.inputs[k].default_value = v
    return m

def plaster(name, color, amount=0.06, bump_s=0.22):
    m, nt, p = new_mat(name)
    n1 = noise(nt, 2.5, 4, 0.5); n2 = noise(nt, 140, 8, 0.7)
    c = mix_color(nt, lin(color), tuple(v * 0.9 for v in lin(color)[:3]) + (1,), n1.outputs['Fac'])
    c2 = nt.nodes.new('ShaderNodeMix'); c2.data_type = 'RGBA'; c2.blend_type = 'MULTIPLY'; c2.inputs[0].default_value = amount
    nt.links.new(c, c2.inputs[6]); c2.inputs[7].default_value = (0.82, 0.8, 0.77, 1)
    nt.links.new(n2.outputs['Fac'], c2.inputs[0])
    nt.links.new(c2.outputs[2], p.inputs['Base Color'])
    p.inputs['Roughness'].default_value = 0.9
    nt.links.new(bump(nt, n2.outputs['Fac'], bump_s, 0.004), p.inputs['Normal'])
    return m

def tiles_mat(name, from_vertex=True, color='#a5482c'):
    m, nt, p = new_mat(name)
    if from_vertex:
        ca = nt.nodes.new('ShaderNodeAttribute'); ca.attribute_name = 'Color'
        base = ca.outputs['Color']
    else:
        rgb = nt.nodes.new('ShaderNodeRGB'); rgb.outputs[0].default_value = lin(color); base = rgb.outputs[0]
    tone = nt.nodes.new('ShaderNodeMix'); tone.data_type = 'RGBA'; tone.blend_type = 'MULTIPLY'; tone.inputs[0].default_value = 1.0
    nt.links.new(base, tone.inputs[6]); tone.inputs[7].default_value = (0.86, 0.8, 0.78, 1); base = tone.outputs[2]
    n = noise(nt, 35, 8, 0.6)
    dirt = nt.nodes.new('ShaderNodeAmbientOcclusion'); dirt.inputs['Distance'].default_value = 0.08
    mul = nt.nodes.new('ShaderNodeMix'); mul.data_type = 'RGBA'; mul.blend_type = 'MULTIPLY'; mul.inputs[0].default_value = 0.35
    nt.links.new(base, mul.inputs[6]); nt.links.new(n.outputs['Color'], mul.inputs[7])
    ao = nt.nodes.new('ShaderNodeMix'); ao.data_type = 'RGBA'; ao.blend_type = 'MULTIPLY'; ao.inputs[0].default_value = 0.5
    nt.links.new(mul.outputs[2], ao.inputs[6]); nt.links.new(dirt.outputs['Color'], ao.inputs[7])
    nt.links.new(ao.outputs[2], p.inputs['Base Color'])
    rr = nt.nodes.new('ShaderNodeMapRange'); rr.inputs[3].default_value = 0.45; rr.inputs[4].default_value = 0.75
    nt.links.new(n.outputs['Fac'], rr.inputs[0]); nt.links.new(rr.outputs[0], p.inputs['Roughness'])
    nt.links.new(bump(nt, n.outputs['Fac'], 0.25, 0.003), p.inputs['Normal'])
    return m

def bricks(name, w, h, mortar, c1, c2, cm, rough=0.8, offset=0.5, bstrength=0.5, tex_scale=1.0):
    m, nt, p = new_mat(name)
    b = nt.nodes.new('ShaderNodeTexBrick'); b.offset = offset
    b.inputs['Color1'].default_value = lin(c1); b.inputs['Color2'].default_value = lin(c2); b.inputs['Mortar'].default_value = lin(cm)
    b.inputs['Scale'].default_value = tex_scale; b.inputs['Mortar Size'].default_value = mortar; b.inputs['Mortar Smooth'].default_value = 0.4
    b.inputs['Brick Width'].default_value = w; b.inputs['Row Height'].default_value = h; b.inputs['Bias'].default_value = 0.0
    nt.links.new(coord(nt), b.inputs['Vector'])
    n = noise(nt, 18, 6, 0.6)
    c = nt.nodes.new('ShaderNodeMix'); c.data_type = 'RGBA'; c.blend_type = 'OVERLAY'; c.inputs[0].default_value = 0.35
    nt.links.new(b.outputs['Color'], c.inputs[6]); nt.links.new(n.outputs['Color'], c.inputs[7])
    nt.links.new(c.outputs[2], p.inputs['Base Color'])
    p.inputs['Roughness'].default_value = rough
    inv = nt.nodes.new('ShaderNodeMath'); inv.operation = 'SUBTRACT'; inv.inputs[0].default_value = 1.0
    nt.links.new(b.outputs['Fac'], inv.inputs[1])
    nt.links.new(bump(nt, inv.outputs[0], bstrength, 0.01), p.inputs['Normal'])
    return m

def grass_ground(name, tint='#7f8f5a'):
    m, nt, p = new_mat(name)
    t = image(nt, 'casa-m/materials/v2/grass_ground-color.jpg', 0.45)
    g = nt.nodes.new('ShaderNodeMix'); g.data_type = 'RGBA'; g.blend_type = 'MIX'; g.inputs[0].default_value = 0.55
    nt.links.new(t.outputs['Color'], g.inputs[6]); g.inputs[7].default_value = lin('#5b7a30')
    c = nt.nodes.new('ShaderNodeMix'); c.data_type = 'RGBA'; c.blend_type = 'MULTIPLY'; c.inputs[0].default_value = 0.35
    nt.links.new(g.outputs[2], c.inputs[6]); c.inputs[7].default_value = lin(tint)
    nt.links.new(c.outputs[2], p.inputs['Base Color']); p.inputs['Roughness'].default_value = 0.95
    return m

def glass(name, rough=0.0, tint='#e4eef0'):
    m, nt, p = new_mat(name)
    p.inputs['Base Color'].default_value = lin(tint); p.inputs['Roughness'].default_value = rough
    p.inputs['Transmission Weight'].default_value = 1.0; p.inputs['IOR'].default_value = 1.52
    p.inputs['Thin Wall'].default_value = True
    return m

def grooves(name, color, axis='Z', freq=10.0, rough=0.35, metal=0.15):
    m, nt, p = new_mat(name)
    p.inputs['Base Color'].default_value = lin(color); p.inputs['Roughness'].default_value = rough; p.inputs['Metallic'].default_value = metal
    w = nt.nodes.new('ShaderNodeTexWave'); w.wave_type = 'BANDS'; w.bands_direction = axis
    w.inputs['Scale'].default_value = freq; w.inputs['Distortion'].default_value = 0
    nt.links.new(coord(nt), w.inputs['Vector'])
    nt.links.new(bump(nt, w.outputs['Fac'], 0.25, 0.004), p.inputs['Normal'])
    return m

def oak(name, tint='#d8c3a5', rough=0.55):
    m, nt, p = new_mat(name)
    t = image(nt, 'm/materials/oak-color.webp', 0.8)
    c = nt.nodes.new('ShaderNodeMix'); c.data_type = 'RGBA'; c.blend_type = 'MULTIPLY'; c.inputs[0].default_value = 1.0
    nt.links.new(t.outputs['Color'], c.inputs[6]); c.inputs[7].default_value = lin(tint)
    nt.links.new(c.outputs[2], p.inputs['Base Color']); p.inputs['Roughness'].default_value = rough
    return m

def vertex_color(name, rough=0.6, translucent=False):
    m, nt, p = new_mat(name)
    ca = nt.nodes.new('ShaderNodeAttribute'); ca.attribute_name = 'Color'
    nt.links.new(ca.outputs['Color'], p.inputs['Base Color']); p.inputs['Roughness'].default_value = rough
    if translucent:
        p.inputs['Subsurface Weight'].default_value = 0.25
    return m

def emissive(name, color, strength):
    m, nt, p = new_mat(name)
    p.inputs['Base Color'].default_value = lin(color); p.inputs['Emission Color'].default_value = lin(color)
    p.inputs['Emission Strength'].default_value = strength; return m

MATS = {
    'plaster': plaster('plaster', '#cdb89f'),
    'siteWall': plaster('siteWall', '#cdb89f'),
    'interior': plaster('interior', '#efebe4', 0.03, 0.06),
    'ceiling': simple('ceiling', '#f3f1ed', 0.85),
    'floor': bricks('floor', 0.6, 0.6, 0.004, '#e2ddd5', '#d9d3ca', '#b9b2a8', rough=0.22, offset=0.0, bstrength=0.3),
    'wallTile': bricks('wallTile', 0.3, 0.3, 0.004, '#ecebe7', '#e6e4df', '#c9c6c0', rough=0.15, offset=0.0, bstrength=0.3),
    'foundation': plaster('foundation', '#b5ac9e', 0.08, 0.3),
    'apron': plaster('apron', '#b2ada4', 0.12, 0.35),
    'curb': plaster('curb', '#aaa59b', 0.12, 0.35),
    'curbWhite': simple('curbWhite', '#e8e5de', 0.7),
    'pebbles': plaster('pebbles', '#e9e5dc', 0.25, 1.2),
    'sconce': simple('sconce', '#1c1c1e', 0.4, 0.7),
    'soffit': simple('soffit', '#f3f2ee', 0.55),
    'fascia': simple('fascia', '#f5f5f2', 0.45),
    'underlay': simple('underlay', '#3e2a22', 0.9),
    'alu': simple('alu', '#f1f1ee', 0.32, 0.25),
    'doorFrame': simple('doorFrame', '#f4f2ed', 0.45),
    'glass': glass('glass'),
    'frost': glass('frost', 0.35, '#eef2f3'),
    'sill': plaster('sill', '#d8d3c9', 0.05, 0.05),
    'shutter': grooves('shutter', '#f1f1ee', 'Z', 60.0, 0.4, 0.2),
    'doorAlu': grooves('doorAlu', '#f3f3f0', 'Z', 2.4, 0.35, 0.15),
    'doorWood': simple('doorWood', '#f4f2ed', 0.5),
    'handle': simple('handle', '#2a2a2c', 0.3, 0.9),
    'fabric': simple('fabric', '#8a8378', 0.95),
    'cushion': simple('cushion', '#9a9387', 0.95),
    'wood': oak('wood'),
    'wardrobe': oak('wardrobe', '#efe5d6', 0.5),
    'tv': simple('tv', '#0b0b0d', 0.15, 0.3),
    'cabinet': simple('cabinet', '#ebe8e2', 0.45),
    'counter': simple('counter', '#353433', 0.25),
    'steel': simple('steel', '#c8cbcd', 0.25, 1.0),
    'steelDark': simple('steelDark', '#3a3b3d', 0.35, 0.8),
    'linen': simple('linen', '#f0ece4', 0.95),
    'throw': simple('throw', '#8a6a4e', 0.95),
    'pillow': simple('pillow', '#faf8f3', 0.95),
    'ceramic': simple('ceramic', '#fbfbfa', 0.1),
    'mirror': simple('mirror', '#e5eaed', 0.02, 1.0),
    'lawn': grass_ground('lawn', '#6f8a3e'),
    'groundGrass': grass_ground('groundGrass', '#64843a'),
    'paving': bricks('paving', 0.4, 0.2, 0.006, '#bdb8ae', '#aca79d', '#8e8a82', rough=0.85, offset=0.5, bstrength=0.4),
    'street': bricks('street', 0.17, 0.11, 0.014, '#6d6b67', '#8a8781', '#3d3b38', rough=0.8, offset=0.5, bstrength=0.9),
    'tile': tiles_mat('tile'),
    'ridgecap': tiles_mat('ridgecap', False, '#a34b2e'),
    'plant': vertex_color('plant', 0.55, True),
}
for ob in list(bpy.data.objects):
    if ob.type != 'MESH': continue
    for slot in ob.material_slots:
        if slot.material is None: continue
        key = slot.material.name.split('.')[0]
        if key in MATS: slot.material = MATS[key]
    if ob.data.materials and ob.data.materials[0] and ob.data.materials[0].name.startswith('glass'):
        ob.visible_shadow = True

# ------------------------------------------------------------------ grama de verdade (instâncias em geometry nodes)
def blade_mesh(name, h, w, bend):
    import bmesh
    me = bpy.data.meshes.new(name); bm = bmesh.new()
    rows = 4; verts = []
    for i in range(rows + 1):
        t = i / rows; ww = w * (1 - t * 0.85); y = bend * t * t
        verts.append((bm.verts.new((-ww / 2, y, h * t)), bm.verts.new((ww / 2, y, h * t))))
    for i in range(rows): bm.faces.new((verts[i][0], verts[i][1], verts[i + 1][1], verts[i + 1][0]))
    bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(ob); ob.hide_render = True; ob.hide_viewport = True
    return ob

def grass_mat(name, c1, c2):
    m, nt, p = new_mat(name)
    oi = nt.nodes.new('ShaderNodeObjectInfo')
    ramp = nt.nodes.new('ShaderNodeValToRGB'); ramp.color_ramp.elements[0].color = lin(c1); ramp.color_ramp.elements[1].color = lin(c2)
    nt.links.new(oi.outputs['Random'], ramp.inputs[0])
    gr = nt.nodes.new('ShaderNodeTexCoord')
    sep = nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(gr.outputs['Generated'], sep.inputs[0])
    dark = nt.nodes.new('ShaderNodeMix'); dark.data_type = 'RGBA'; dark.blend_type = 'MULTIPLY'
    nt.links.new(ramp.outputs[0], dark.inputs[6]); dark.inputs[7].default_value = (0.35, 0.4, 0.25, 1)
    inv = nt.nodes.new('ShaderNodeMath'); inv.operation = 'SUBTRACT'; inv.inputs[0].default_value = 1.0
    nt.links.new(sep.outputs['Z'], inv.inputs[1]); nt.links.new(inv.outputs[0], dark.inputs[0])
    nt.links.new(dark.outputs[2], p.inputs['Base Color'])
    p.inputs['Roughness'].default_value = 0.55; p.inputs['Subsurface Weight'].default_value = 0.3
    return m

def scatter(name, pts, blade, mat, smin, smax):
    me = bpy.data.meshes.new(name + '-pts'); me.from_pydata(pts, [], [])
    ob = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(ob)
    blade.data.materials.append(mat)
    ng = bpy.data.node_groups.new(name + '-gn', 'GeometryNodeTree')
    ng.interface.new_socket('Geometry', in_out='INPUT', socket_type='NodeSocketGeometry')
    ng.interface.new_socket('Geometry', in_out='OUTPUT', socket_type='NodeSocketGeometry')
    N = ng.nodes; L = ng.links
    gi = N.new('NodeGroupInput'); go = N.new('NodeGroupOutput')
    m2p = N.new('GeometryNodeMeshToPoints')
    inst = N.new('GeometryNodeInstanceOnPoints')
    oinfo = N.new('GeometryNodeObjectInfo'); oinfo.inputs['Object'].default_value = blade
    rr = N.new('FunctionNodeRandomValue'); rr.data_type = 'FLOAT_VECTOR'
    vv = [i for i in rr.inputs if i.type == 'VECTOR' and i.name in ('Min', 'Max')]
    vv[0].default_value = (-0.35, -0.35, 0.0); vv[1].default_value = (0.35, 0.35, 6.283)
    rs = N.new('FunctionNodeRandomValue'); rs.data_type = 'FLOAT'
    fl = [i for i in rs.inputs if i.type == 'VALUE' and i.name in ('Min', 'Max')]
    fl[0].default_value = smin; fl[1].default_value = smax
    rs_out = next(o for o in rs.outputs if o.type == 'VALUE')
    rv_out = next(o for o in rr.outputs if o.type == 'VECTOR')
    L.new(gi.outputs[0], m2p.inputs['Mesh']); L.new(m2p.outputs[0], inst.inputs['Points'])
    L.new(oinfo.outputs['Geometry'], inst.inputs['Instance'])
    L.new(rv_out, inst.inputs['Rotation']); L.new(rs_out, inst.inputs['Scale'])
    L.new(inst.outputs[0], go.inputs[0])
    mod = ob.modifiers.new('grama', 'NODES'); mod.node_group = ng
    return ob

def inside_any(x, y, rects):
    return any(a < x < b and c < y < d for a, b, c, d in rects)

MIR = 15.09
def mir(r): return (MIR - r[1], MIR - r[0], r[2], r[3])
house = [(0.405, 3.696 + 0.0, 4.316, 10.062), (3.096, 7.191, 2.821, 11.868)]  # blocos + calçada de 0,60
beds = [(1.08, 2.24, 4.26, 4.95)]
excl = house + [mir(r) for r in house] + beds + [mir(r) for r in beds] + [(7.44, 7.56, 0, 14.0), (15.1, 15.4, 0, 14.2), (0, 15.4, 13.95, 14.2)]
lawn_pts = []
for _ in range(420000):
    x, y = random.uniform(0.03, 15.12), random.uniform(0.03, 13.97)
    if not inside_any(x, y, excl): lawn_pts.append(tuple(lot(x, y, 0.008)))
wild_rects = [(-2.5, 45, -2.5, -1.62), (-2.5, -1.62, -1.6, 45), (15.35, 45, 0.15, 32), (0, 15.35, 14.2, 32), (-35, 45, -32, -13.25), (-35, -12.25, -2.5, 45), (-35, 45, -11.38, -10.55), (-10.38, -9.55, -2.5, 45)]
wild_pts = []
for (a, b, c, d) in wild_rects:
    n = int((b - a) * (d - c) * 220)
    for _ in range(n):
        x, y = random.uniform(a, b), random.uniform(c, d)
        if math.hypot(x - 7.6, y - 7) < 42: wild_pts.append(tuple(lot(x, y, 0.0)))
b1 = blade_mesh('blade-lawn', 0.075, 0.006, 0.018)
b2 = blade_mesh('blade-wild', 0.16, 0.007, 0.05)
scatter('grama-lote', lawn_pts, b1, grass_mat('grama', '#4d6b2c', '#86a04a'), 0.7, 1.3)
scatter('grama-entorno', wild_pts, b2, grass_mat('mato', '#5b6b33', '#a3a45a'), 0.5, 1.4)
print('grama', len(lawn_pts), len(wild_pts))

# ------------------------------------------------------------------ árvores (mesmas da visita) e chão distante
before = set(bpy.data.objects)
bpy.ops.import_scene.gltf(filepath=os.path.join(ASSETS, 'priorita', 'production-v16', 'trees.glb'))
tree_objs = [o for o in bpy.data.objects if o not in before]
near = [o for o in tree_objs if o.type == 'MESH' and 'near' in o.name.lower()]
far = [o for o in tree_objs if o.type == 'MESH' and 'far' in o.name.lower()]
for o in tree_objs:
    o.hide_render = True; o.hide_viewport = True
def place_tree(src, x, y, size, rot):
    zs = [(src.matrix_world @ Vector(c)).z for c in src.bound_box]
    h = max(zs) - min(zs)
    t = src.copy(); bpy.context.collection.objects.link(t)
    t.hide_render = False; t.hide_viewport = False
    t.parent = None
    t.scale = tuple(v * size / h for v in src.matrix_world.to_scale())
    t.rotation_euler = (src.rotation_euler.x, src.rotation_euler.y, src.rotation_euler.z + rot)
    t.location = lot(x, y, 0)
    bpy.context.view_layer.update()
    pts = [t.matrix_world @ Vector(c) for c in t.bound_box]
    cx = (min(p.x for p in pts) + max(p.x for p in pts)) / 2; cy = (min(p.y for p in pts) + max(p.y for p in pts)) / 2
    target = lot(x, y, 0)
    t.location.x += target.x - cx; t.location.y += target.y - cy; t.location.z -= min(p.z for p in pts)
    return t
if near:
    for (x, y, size, rot) in [(-2.0, 13.5, 7.0, 0.4), (-13.5, 13.0, 6.5, 1.9), (30.0, 24.0, 7.0, 2.4), (-6.5, 30.0, 8.0, 0.8), (14.0, -12.4, 6.0, 2.0), (26.0, -12.3, 6.5, 1.1), (33.0, 2.0, 5.5, 2.8), (-16.0, 30.0, 7.5, 1.3), (20.0, 26.0, 7.5, 0.3), (-20.0, -18.0, 7.0, 1.0)]:
        for src in near: place_tree(src, x, y, size, rot)
if far:
    for i in range(30):
        a = i * 0.2094 + random.uniform(-0.05, 0.05); r = random.uniform(80, 140)
        for src in far: place_tree(src, 7.65 + math.cos(a) * r, 7 + math.sin(a) * r, random.uniform(7, 11), random.uniform(0, 6.28))
bpy.ops.mesh.primitive_plane_add(size=1200, location=(0, 0, -0.2))
gp = bpy.context.active_object; gp.name = 'chao-distante'; gp.data.materials.append(grass_ground('campo', '#64843a'))

# ------------------------------------------------------------------ luz: céu físico com o sol na posição calculada
world = bpy.data.worlds.new('ceu'); scene.world = world; world.use_nodes = True
wn = world.node_tree; wn.nodes.clear()
sky = wn.nodes.new('ShaderNodeTexSky'); bg = wn.nodes.new('ShaderNodeBackground'); wo = wn.nodes.new('ShaderNodeOutputWorld')
for t in ('MULTIPLE_SCATTERING', 'SINGLE_SCATTERING', 'NISHITA'):
    try: sky.sky_type = t; break
    except TypeError: pass
sky.sun_disc = True
wn.links.new(sky.outputs[0], bg.inputs[0]); wn.links.new(bg.outputs[0], wo.inputs[0])

def set_sun(d, strength=1.0):
    v = Vector(d).normalized()
    el = math.asin(max(-1, min(1, v.z)))
    sky.sun_elevation = el
    # rotação do sol no shader do céu: ângulo no plano a partir de +Y, sentido horário visto de cima
    sky.sun_rotation = math.atan2(v.x, v.y)
    bg.inputs['Strength'].default_value = strength
    try: print('SKYDIR quero', tuple(round(c, 3) for c in v), 'blender', tuple(round(c, 3) for c in sky.sun_direction))
    except Exception as e: print('SKYDIR', e)

# luzes de entardecer: arandelas (para cima e para baixo), ambientes e jardim
dusk = []
def spot(loc, rot, power, size_deg, color=(1.0, 0.72, 0.45)):
    ld = bpy.data.lights.new('arandela', 'SPOT'); ld.energy = power; ld.spot_size = math.radians(size_deg); ld.spot_blend = 0.6; ld.color = color; ld.shadow_soft_size = 0.02
    ob = bpy.data.objects.new('arandela', ld); bpy.context.collection.objects.link(ob)
    ob.location = loc; ob.rotation_euler = rot; dusk.append(ob); return ob
for s in SUN.get('sconces', []):
    p = Vector(s); out = Vector((0, -0.06, 0))
    spot(p + out - Vector((0, 0, 0.09)), (0.2, 0, 0), 28, 50)              # facho para baixo, rente à parede
    spot(p + out + Vector((0, 0, 0.09)), (math.pi - 0.2, 0, 0), 28, 50)    # facho para cima
for pl in SUN.get('plants', []):
    ob = spot(Vector(pl) + Vector((0, -0.25, 0.05)), (math.radians(-25), 0, 0), 6, 50, (1.0, 0.8, 0.55))
for side in (1, -1):
    X = (lambda v: v) if side > 0 else (lambda v: MIR - v)
    for (x, y) in [(2.4, 7.0), (5.15, 5.3), (5.15, 10.2)]:
        ld = bpy.data.lights.new('ambiente', 'POINT'); ld.energy = 90; ld.color = (1.0, 0.78, 0.55); ld.shadow_soft_size = 0.25
        ob = bpy.data.objects.new('ambiente', ld); bpy.context.collection.objects.link(ob); ob.location = lot(X(x), y, 2.4); dusk.append(ob)
def dusk_on(on):
    for o in dusk: o.hide_render = not on
    sc = next(n for n in MATS['sconce'].node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    sc.inputs['Emission Color'].default_value = (1.0, 0.7, 0.4, 1)
    sc.inputs['Emission Strength'].default_value = 6.0 if on else 0.0
dusk_on(False)

# ------------------------------------------------------------------ câmeras e render
cam_data = bpy.data.cameras.new('cam'); cam = bpy.data.objects.new('cam', cam_data); bpy.context.collection.objects.link(cam); scene.camera = cam
def aim(eye, target, lens, shift_y=0.0):
    cam.location = eye; d = (target - eye); cam.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
    cam_data.lens = lens; cam_data.sensor_width = 36; cam_data.shift_y = shift_y; cam_data.clip_start = 0.05; cam_data.clip_end = 3000

SHOTDEF = {
    'esquina':    dict(eye=lot(-4.2, -6.3, 1.55), target=lot(4.6, 6.4, 1.95), lens=30, sun='esquina', exp=-3.6, shift=0.04),
    'frente':     dict(eye=lot(7.55, -9.8, 1.45), target=lot(7.55, 6.0, 2.05), lens=30, sun='frente', exp=-3.6, shift=0.05),
    'aerea':      dict(eye=lot(-11.0, -13.5, 17.0), target=lot(8.2, 7.6, 0.0), lens=32, sun='aerea', exp=-3.8, shift=0.0),
    'quintal':    dict(eye=lot(18.5, 24.0, 7.2), target=lot(7.2, 9.6, 1.2), lens=30, sun='quintal', exp=-3.6, shift=0.0),
    'entardecer': dict(eye=lot(-3.8, -5.6, 1.5), target=lot(4.6, 6.6, 2.0), lens=28, sun='entardecer', exp=1.7, shift=0.05),
    'sala':       dict(eye=lot(1.42, 5.35, 1.45), target=lot(2.75, 9.2, 1.1), lens=16, sun='sala', exp=-0.2, shift=0.0),
}

def configure_render():
    scene.render.engine = 'CYCLES'
    prefs = bpy.context.preferences.addons['cycles'].preferences
    for t in ('OPTIX', 'CUDA'):
        try:
            prefs.compute_device_type = t; prefs.get_devices()
            for d in prefs.devices: d.use = d.type == t
            scene.cycles.device = 'GPU'; break
        except Exception: pass
    c = scene.cycles
    c.samples = SAMPLES; c.use_adaptive_sampling = True; c.adaptive_threshold = 0.012
    c.use_denoising = True
    try: c.denoiser = 'OPTIX'
    except Exception: pass
    c.max_bounces = 10; c.diffuse_bounces = 5; c.glossy_bounces = 4; c.transmission_bounces = 8
    c.sample_clamp_indirect = 8.0; c.caustics_reflective = False; c.caustics_refractive = False
    scene.render.resolution_x = int(1920 * SCALE); scene.render.resolution_y = int(1080 * SCALE); scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = 'PNG'; scene.render.image_settings.color_depth = '8'
    vs = scene.view_settings
    for vt in ('AgX', 'Filmic'):
        try: vs.view_transform = vt; break
        except TypeError: pass
    try: vs.look = 'AgX - Medium High Contrast'
    except TypeError: pass
    print('COR', vs.view_transform, vs.look)
configure_render()

out_dir = os.path.join(WORK, 'out'); os.makedirs(out_dir, exist_ok=True)
for name in SHOTS:
    s = SHOTDEF[name]
    aim(s['eye'], s['target'], s['lens'], s['shift'])
    sd = SUN[s['sun']]
    set_sun(sd['dir'], 1.0)
    dusk_on(name == 'entardecer')
    if name == 'sala':
        for o in dusk:
            if o.data.type == 'POINT': o.hide_render = False
    scene.view_settings.exposure = s['exp']
    scene.render.filepath = os.path.join(out_dir, name + '.png')
    bpy.ops.render.render(write_still=True)
    print('RENDER', name, sd['date'], sd['hour'], 'sol', round(sd['azimuth'], 1), round(sd['elevation'], 1), flush=True)
