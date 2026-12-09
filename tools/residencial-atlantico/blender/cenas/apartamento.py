"""Cena do apartamento (Final 01 do andar tipo) para o palco 3D do Residencial Atlântico.

Roda no Blender 5.3 sem janela:
  blender -b --factory-startup -P apartamento.py -- [--previa] [--salvar] [--amostras N]
--previa  renderiza câmeras de conferência em previa-<nome>.jpg, para comparar com os renders da Sonego
--salvar  grava apartamento.blend ao lado (usado por apartamento-assar.py)

Referencial: planta-01.webp recortada a partir de (370, 290), 46,2 px/m. X = x/46,2 (direita), Y = −y/46,2
(o mar fica em +Y, no alto da planta), Z para cima, piso em 0 e teto em 2,75 m. O glTF exportado volta ao
referencial local do three (x, z = y/46,2). Móveis e acabamentos aproximados dos renders da Sonego (ilustrativos).
"""
import bpy, bmesh, json, math, os, sys
from mathutils import Vector, geometry

AQUI = os.path.dirname(os.path.abspath(__file__))
PX = 46.2
PE = 2.75
ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
DADOS = json.load(open(os.path.join(AQUI, 'apartamento-dados.json'), encoding='utf-8'))
PAREDES = json.load(open(os.path.join(AQUI, 'apartamento-paredes.json'), encoding='utf-8'))
NUCLEO = (296 / PX, 365 / PX, (758 - 370 + 1) / PX, 842 / PX)   # x0, z0, x1, z1 (m), fora do apartamento


def m(px): return px / PX
def P(x, y, z=0.0): return Vector((m(x), -m(y), z))          # px da planta -> mundo
def M(x, zl, z=0.0): return Vector((x, -zl, z))               # metros locais (x, z da planta) -> mundo


# ---------------------------------------------------------------- cena e coleções
def limpar():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    for nome in ('Assar', 'Vidro', 'Luzes', 'Pontos', 'Camera'):
        c = bpy.data.collections.new(nome); sc.collection.children.link(c)
    for g in ('social', 'servico', 'intimo', 'casca'):
        c = bpy.data.collections.new('Assar/' + g); bpy.data.collections['Assar'].children.link(c)
    return sc


def col(nome): return bpy.data.collections[nome]


def objeto(nome, me, colecao):
    ob = bpy.data.objects.new(nome, me); col(colecao).objects.link(ob); return ob


# ---------------------------------------------------------------- materiais
MATS = {}


def no(nt, tipo): return next(n for n in nt.nodes if n.type == tipo)


def mat(nome, cor, rug=0.6, metal=0.0, emis=None, forca=0.0, textura=None, escala=1.0, var=0.08, alpha=None, transm=0.0):
    if nome in MATS: return MATS[nome]
    mt = bpy.data.materials.new(nome); mt.use_nodes = True
    nt = mt.node_tree; bsdf = no(nt, 'BSDF_PRINCIPLED')
    bsdf.inputs['Roughness'].default_value = rug
    bsdf.inputs['Metallic'].default_value = metal
    base = (*cor, 1.0)
    if textura:
        # variação procedural sutil (grão de madeira, veio de pedra, trama de tecido) entre a cor e uma mais escura
        rampa = nt.nodes.new('ShaderNodeValToRGB')
        rampa.color_ramp.elements[0].color = (*[c * (1 - var) for c in cor], 1)
        rampa.color_ramp.elements[1].color = base
        coord = nt.nodes.new('ShaderNodeTexCoord')
        if textura == 'madeira':
            t = nt.nodes.new('ShaderNodeTexWave'); t.inputs['Scale'].default_value = 3.0 * escala
            t.inputs['Distortion'].default_value = 6.0; t.inputs['Detail'].default_value = 4.0
            nt.links.new(coord.outputs['Object'], t.inputs['Vector'])
        elif textura == 'piso':
            t = nt.nodes.new('ShaderNodeTexBrick')
            t.inputs['Scale'].default_value = 1.0 / 0.9 * escala
            t.inputs['Mortar Size'].default_value = 0.003; t.offset = 0.0
            t.inputs['Color1'].default_value = base; t.inputs['Color2'].default_value = (*[c * 0.97 for c in cor], 1)
            t.inputs['Mortar'].default_value = (*[c * 0.78 for c in cor], 1)
            t.inputs['Brick Width'].default_value = 1.0; t.inputs['Row Height'].default_value = 1.0
            nt.links.new(coord.outputs['Object'], t.inputs['Vector'])
            nt.links.new(t.outputs['Color'], bsdf.inputs['Base Color'])
            t = None
        else:  # pedra, tecido, reboco: ruído
            t = nt.nodes.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = 8.0 * escala
            t.inputs['Detail'].default_value = 8.0
            nt.links.new(coord.outputs['Object'], t.inputs['Vector'])
        if t is not None:
            nt.links.new(t.outputs['Fac'], rampa.inputs['Fac'])
            nt.links.new(rampa.outputs['Color'], bsdf.inputs['Base Color'])
    else:
        bsdf.inputs['Base Color'].default_value = base
    if emis:
        bsdf.inputs['Emission Color'].default_value = (*emis, 1)
        bsdf.inputs['Emission Strength'].default_value = forca
    if transm:
        bsdf.inputs['Transmission Weight'].default_value = transm
    if alpha is not None:
        bsdf.inputs['Alpha'].default_value = alpha
    mt.diffuse_color = base
    MATS[nome] = mt
    return mt


def materiais():
    Q = (1.0, 0.72, 0.45)   # luz quente ~2700 K
    return {
        'piso': mat('piso', (0.80, 0.75, 0.68), 0.35, textura='piso'),
        'piso_sacada': mat('piso_sacada', (0.74, 0.69, 0.62), 0.5, textura='piso', escala=1.5),
        'parede': mat('parede', (0.86, 0.83, 0.78), 0.92, textura='ruido', escala=4, var=0.03),
        'teto': mat('teto', (0.90, 0.88, 0.85), 0.95),
        'madeira': mat('madeira', (0.42, 0.27, 0.16), 0.45, textura='madeira', var=0.25),
        'madeira_clara': mat('madeira_clara', (0.62, 0.45, 0.30), 0.5, textura='madeira', var=0.2),
        'pedra': mat('pedra', (0.84, 0.81, 0.76), 0.25, textura='ruido', escala=2, var=0.06),
        'pedra_bbq': mat('pedra_bbq', (0.66, 0.62, 0.56), 0.7, textura='ruido', escala=3, var=0.12),
        'tecido': mat('tecido', (0.86, 0.83, 0.78), 0.95, textura='ruido', escala=30, var=0.05),
        'almofada': mat('almofada', (0.78, 0.72, 0.62), 0.95, textura='ruido', escala=30, var=0.06),
        'manta_verde': mat('manta_verde', (0.12, 0.22, 0.20), 0.95),
        'couro': mat('couro', (0.50, 0.28, 0.13), 0.45, textura='ruido', escala=10, var=0.08),
        'palha': mat('palha', (0.70, 0.55, 0.36), 0.8, textura='ruido', escala=60, var=0.2),
        'escuro': mat('escuro', (0.03, 0.03, 0.035), 0.35),
        'bronze': mat('bronze', (0.20, 0.17, 0.13), 0.4),  # corrimão: escuro como nos renders, sem virar uma faixa preta
        'metal': mat('metal', (0.08, 0.08, 0.08), 0.35, metal=0.8),
        'armario': mat('armario', (0.58, 0.55, 0.51), 0.55),
        'branco': mat('branco', (0.92, 0.91, 0.89), 0.2),
        'tapete': mat('tapete', (0.80, 0.75, 0.66), 1.0, textura='ruido', escala=40, var=0.06),
        'lencol': mat('lencol', (0.93, 0.92, 0.89), 0.9),
        'manta': mat('manta', (0.62, 0.55, 0.46), 0.95, textura='ruido', escala=40, var=0.08),
        'folha': mat('folha', (0.10, 0.20, 0.08), 0.7, textura='ruido', escala=12, var=0.3),
        'vaso': mat('vaso', (0.80, 0.77, 0.72), 0.6),
        'vidro': mat('vidro', (0.85, 0.92, 0.95), 0.02, alpha=0.25, transm=1.0),
        'luz': mat('luz', (1, 1, 1), 0.5, emis=Q, forca=12.0),
        'luz_suave': mat('luz_suave', (1, 1, 1), 0.5, emis=Q, forca=4.0),
        'palha_luz': mat('palha_luz', (0.62, 0.45, 0.26), 0.85, emis=Q, forca=0.35, textura='ruido', escala=80, var=0.35),
        'cortina': mat('cortina', (0.90, 0.88, 0.84), 1.0, textura='ruido', escala=20, var=0.04),
        'quadro': mat('quadro', (0.04, 0.09, 0.18), 0.8, textura='ruido', escala=1.2, var=0.5),
    }


# ---------------------------------------------------------------- geometria
def prisma(nome, aneis, z0, z1, material, colecao='Assar/casca'):
    """Extruda um polígono com furos (aneis em metros locais [x, z]) de z0 a z1."""
    loops = [[Vector((x, -zl, 0)) for x, zl in a] for a in aneis]
    tris = geometry.tessellate_polygon(loops)
    pts = [p for l in loops for p in l]
    bm = bmesh.new()
    vb = [bm.verts.new((p.x, p.y, z0)) for p in pts]
    vt = [bm.verts.new((p.x, p.y, z1)) for p in pts]
    for a, b, c in tris:
        try: bm.faces.new((vb[c], vb[b], vb[a]))
        except ValueError: pass
        try: bm.faces.new((vt[a], vt[b], vt[c]))
        except ValueError: pass
    k = 0
    for l in loops:
        n = len(l)
        for i in range(n):
            a, b = k + i, k + (i + 1) % n
            try: bm.faces.new((vb[a], vb[b], vt[b], vt[a]))
            except ValueError: pass
        k += n
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(nome); bm.to_mesh(me); bm.free()
    me.materials.append(material)
    return objeto(nome, me, colecao)


def caixa(nome, x0, y0, x1, y1, z0, h, material, colecao, chanfro=0.01, seg=2):
    """Caixa pelo retângulo da planta (px) de z0 a z0 + h (m), com chanfro."""
    bpy.ops.mesh.primitive_cube_add(size=1)
    ob = bpy.context.active_object; ob.name = nome
    for c in ob.users_collection: c.objects.unlink(ob)
    col(colecao).objects.link(ob)
    w, d = abs(m(x1 - x0)), abs(m(y1 - y0))
    ob.scale = (w, d, h)
    ob.location = (m((x0 + x1) / 2), -m((y0 + y1) / 2), z0 + h / 2)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    ob.data.materials.append(material)
    if chanfro > 0:
        b = ob.modifiers.new('chanfro', 'BEVEL'); b.width = min(chanfro, w / 2 - 1e-3, d / 2 - 1e-3, h / 2 - 1e-3); b.segments = seg
        b.limit_method = 'ANGLE'; b.harden_normals = True
        for pl in ob.data.polygons: pl.use_smooth = True
    return ob


def caixa_m(nome, centro, tam, material, colecao, chanfro=0.01, seg=2, rot=0.0):
    """Caixa por centro (x, zl, z em metros locais) e tamanho (w, d, h)."""
    bpy.ops.mesh.primitive_cube_add(size=1)
    ob = bpy.context.active_object; ob.name = nome
    for c in ob.users_collection: c.objects.unlink(ob)
    col(colecao).objects.link(ob)
    ob.scale = tam; ob.rotation_euler = (0, 0, rot)
    ob.location = M(centro[0], centro[1], centro[2])
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    ob.data.materials.append(material)
    if chanfro > 0:
        b = ob.modifiers.new('chanfro', 'BEVEL'); b.width = min(chanfro, min(tam) / 2 - 1e-3); b.segments = seg
        b.limit_method = 'ANGLE'; b.harden_normals = True
        for pl in ob.data.polygons: pl.use_smooth = True
    return ob


def cilindro(nome, cx, cy, r, z0, h, material, colecao, verts=24, chanfro=0.0):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=h)
    ob = bpy.context.active_object; ob.name = nome
    for c in ob.users_collection: c.objects.unlink(ob)
    col(colecao).objects.link(ob)
    ob.location = (m(cx), -m(cy), z0 + h / 2)
    ob.data.materials.append(material)
    if chanfro:
        b = ob.modifiers.new('chanfro', 'BEVEL'); b.width = chanfro; b.segments = 2; b.limit_method = 'ANGLE'
    return ob


def esfera(nome, cx, cy, z, r, material, colecao, sub=2, achatar=1.0):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=sub, radius=r)
    ob = bpy.context.active_object; ob.name = nome
    for c in ob.users_collection: c.objects.unlink(ob)
    col(colecao).objects.link(ob)
    ob.location = (m(cx), -m(cy), z); ob.scale = (1, 1, achatar)
    ob.data.materials.append(material)
    bpy.ops.object.shade_smooth()
    return ob


def toro(nome, cx, cy, z, R, r, material, colecao):
    bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, major_segments=48, minor_segments=8)
    ob = bpy.context.active_object; ob.name = nome
    for c in ob.users_collection: c.objects.unlink(ob)
    col(colecao).objects.link(ob)
    ob.location = (m(cx), -m(cy), z); ob.data.materials.append(material)
    bpy.ops.object.shade_smooth()
    return ob


def painel_segmento(nome, a, b, z0, z1, esp, material, colecao):
    """Placa vertical ao longo do segmento a-b (metros locais), espessura esp."""
    ax, az = a; bx, bz = b
    L = math.hypot(bx - ax, bz - az)
    if L < 0.05: return None
    cx, cz = (ax + bx) / 2, (az + bz) / 2
    ang = math.atan2(-(bz - az), bx - ax)
    return caixa_m(nome, (cx, cz, (z0 + z1) / 2), (L, esp, z1 - z0), material, colecao, chanfro=0, rot=ang)


# ---------------------------------------------------------------- casca: laje, teto, paredes, vergas, vidros, guarda-corpo
def recortar_nucleo(ob):
    x0, z0, x1, z1 = NUCLEO
    bpy.ops.mesh.primitive_cube_add(size=1)
    cx = bpy.context.active_object
    cx.scale = (x1 - x0, z1 - z0, 10); cx.location = ((x0 + x1) / 2, -(z0 + z1) / 2, 0)
    b = ob.modifiers.new('nucleo', 'BOOLEAN'); b.operation = 'DIFFERENCE'; b.object = cx; b.solver = 'EXACT'
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.modifier_apply(modifier='nucleo')
    bpy.data.objects.remove(cx)


def casca(MT):
    laje = DADOS['laje']
    piso = prisma('piso', [laje], -0.2, 0.0, MT['piso']); recortar_nucleo(piso)
    teto = prisma('teto', [laje], PE, PE + 0.2, MT['teto']); recortar_nucleo(teto)
    for i, aneis in enumerate(PAREDES['paredes']):
        prisma(f'parede{i}', aneis, 0.0, PE, MT['parede'])
    for i, a in enumerate(PAREDES['vergas']):
        prisma(f'verga{i}', [a], 2.20, PE, MT['parede'])
    # vidros de piso a teto com caixilho escuro (montantes a cada ~1,2 m)
    for i, (a, b) in enumerate(PAREDES['vidros']):
        painel_segmento(f'vidro{i}', a, b, 0.0, PE, 0.012, MT['vidro'], 'Vidro')
        L = math.hypot(b[0] - a[0], b[1] - a[1]); n = max(1, round(L / 1.2))
        for k in range(n + 1):
            t = k / n; p = (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)
            caixa_m(f'montante{i}_{k}', (p[0], p[1], PE / 2), (0.05, 0.06, PE), MT['escuro'], 'Assar/casca', chanfro=0)
        painel_segmento(f'trilho{i}', a, b, 0.0, 0.04, 0.07, MT['escuro'], 'Assar/casca')
        painel_segmento(f'travessa{i}', a, b, PE - 0.06, PE, 0.07, MT['escuro'], 'Assar/casca')
    # guarda-corpo de vidro de 1,10 m com corrimão escuro
    for i, (a, b) in enumerate(PAREDES['guardas']):
        painel_segmento(f'guarda{i}', a, b, 0.05, 1.05, 0.012, MT['vidro'], 'Vidro')
        painel_segmento(f'corrimao{i}', a, b, 1.065, 1.10, 0.04, MT['bronze'], 'Assar/casca')
        painel_segmento(f'rodape{i}', a, b, 0.0, 0.05, 0.05, MT['escuro'], 'Assar/casca')


# ---------------------------------------------------------------- móveis, por ambiente (px da planta)
def planta_vaso(nome, cx, cy, h, colecao, MT, folhas=420):
    """Vaso com planta: tronco fino e uma copa de folhas pequenas (uma malha só), sorteio fixo por nome."""
    import random
    rnd = random.Random(nome)
    cilindro(nome + '_vaso', cx, cy, 0.2, 0, 0.45, MT['vaso'], colecao, verts=24, chanfro=0.015)
    cilindro(nome + '_terra', cx, cy, 0.18, 0.44, 0.02, MT['escuro'], colecao, verts=24)
    cilindro(nome + '_tronco', cx, cy, 0.018, 0.45, h * 0.55, MT['madeira'], colecao, verts=8)
    bm = bmesh.new()
    centro = Vector((m(cx), -m(cy), 0.45 + h * 0.62))
    raio = (0.16 + h * 0.1, 0.16 + h * 0.1, h * 0.26)
    for i in range(folhas):
        d = Vector((rnd.gauss(0, 1), rnd.gauss(0, 1), rnd.gauss(0, 1))).normalized() * rnd.uniform(0.55, 1.0) ** 0.5
        pos = centro + Vector((d.x * raio[0], d.y * raio[1], d.z * raio[2]))
        L, W = rnd.uniform(0.06, 0.1), rnd.uniform(0.02, 0.035)
        ang, incl = rnd.uniform(0, math.tau), rnd.uniform(-0.6, 0.6)
        eixo = Vector((math.cos(ang), math.sin(ang), incl)).normalized()
        lado = eixo.cross(Vector((0, 0, 1))).normalized() * W
        v = [bm.verts.new(pos), bm.verts.new(pos + eixo * L * 0.5 + lado), bm.verts.new(pos + eixo * L), bm.verts.new(pos + eixo * L * 0.5 - lado)]
        bm.faces.new(v)
    me = bpy.data.meshes.new(nome + '_copa'); bm.to_mesh(me); bm.free()
    me.materials.append(MT['folha'])
    objeto(nome + '_copa', me, colecao)


def cadeira_palha(nome, cx, cy, rot, colecao, MT, alt_assento=0.46):
    """Cadeira de palha com estrutura de madeira, de frente para rot (rad)."""
    import math as _m
    def L(dx, dz):  # local da cadeira -> px
        c, s = _m.cos(rot), _m.sin(rot)
        return cx + (dx * c - dz * s) * PX, cy + (dx * s + dz * c) * PX
    x, y = L(0, 0)
    caixa_m(nome + '_assento', (m(x), m(y), alt_assento - 0.03), (0.46, 0.44, 0.06), MT['palha'], colecao, chanfro=0.015, rot=-rot)
    x, y = L(0, 0.21)
    caixa_m(nome + '_encosto', (m(x), m(y), alt_assento + 0.22), (0.44, 0.035, 0.36), MT['palha'], colecao, chanfro=0.012, rot=-rot)
    for k, (dx, dz) in enumerate([(-0.2, -0.19), (0.2, -0.19), (-0.2, 0.2), (0.2, 0.2)]):
        x, y = L(dx, dz)
        caixa_m(f'{nome}_pe{k}', (m(x), m(y), (alt_assento - 0.06) / 2), (0.035, 0.035, alt_assento - 0.06), MT['madeira_clara'], colecao, chanfro=0.005, rot=-rot)


def sacada(MT):
    C = 'Assar/social'
    # churrasqueira em pedra com boca escura e coifa até o teto (bloco da planta entre x 170 e 215)
    caixa('bbq_base', 172, 75, 214, 148, 0, 0.9, MT['pedra_bbq'], C, chanfro=0.01)
    caixa('bbq_tampo', 170, 73, 216, 150, 0.9, 0.04, MT['pedra'], C, chanfro=0.005)
    caixa('bbq_boca', 170, 92, 172, 130, 0.95, 0.45, MT['escuro'], C, chanfro=0)
    caixa('bbq_coifa', 174, 80, 214, 143, 1.45, PE - 1.45, MT['pedra_bbq'], C, chanfro=0.01)
    caixa('pia_sacada', 176, 42, 212, 72, 0, 0.9, MT['armario'], C, chanfro=0.008)
    caixa('pia_sacada_tampo', 174, 40, 214, 74, 0.9, 0.04, MT['pedra'], C, chanfro=0.005)
    # mesa redonda com 4 cadeiras de palha
    cilindro('mesa_sacada_tampo', 78, 68, 0.5, 0.72, 0.04, MT['madeira_clara'], C, verts=48, chanfro=0.01)
    cilindro('mesa_sacada_pe', 78, 68, 0.06, 0, 0.72, MT['madeira_clara'], C)
    for k, (dx, dy) in enumerate([(-22, -18), (22, -18), (-22, 18), (22, 18)]):
        cadeira_palha(f'cad_sacada{k}', 78 + dx, 68 + dy, math.atan2(dy, dx) - math.pi / 2, C, MT)
    planta_vaso('planta_sacada1', 50, 125, 1.3, C, MT)
    planta_vaso('planta_sacada2', 205, 135, 1.0, C, MT)


def cortina(nome, a, b, C, MT, ondas=6):
    """Cortina leve, ondulada, do piso ao teto, ao longo de a-b (px)."""
    bm = bmesh.new()
    n = ondas * 8
    A, B = P(*a), P(*b)
    d = (B - A); L = d.length; t = d.normalized(); nrm = Vector((-t.y, t.x, 0))
    linhas = []
    for i in range(n + 1):
        u = i / n
        off = nrm * 0.035 * math.sin(u * ondas * math.tau)
        base = A + d * u + off
        linhas.append((bm.verts.new((base.x, base.y, 0.02)), bm.verts.new((base.x, base.y, PE - 0.05))))
    for (a0, a1), (b0, b1) in zip(linhas, linhas[1:]):
        bm.faces.new((a0, b0, b1, a1))
    me = bpy.data.meshes.new(nome); bm.to_mesh(me); bm.free()
    for pl in me.polygons: pl.use_smooth = True
    me.materials.append(MT['cortina'])
    ob = objeto(nome, me, C)
    s = ob.modifiers.new('esp', 'SOLIDIFY'); s.thickness = 0.008
    return ob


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


def estofar_mobiliario(sc):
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



def living(MT):
    C = 'Assar/social'
    # painel de madeira com TV e duas arandelas redondas, na face leste do bloco da churrasqueira (x = 216)
    caixa('painel_tv', 216, 48, 222, 150, 0, PE, MT['madeira'], C, chanfro=0.004)
    caixa('tv', 222, 75, 224, 125, 1.05, 0.62, MT['escuro'], C, chanfro=0.003)
    caixa('rack', 222, 60, 240, 140, 0.18, 0.32, MT['pedra'], C, chanfro=0.01)
    caixa('rack_led', 223, 62, 239, 138, 0.16, 0.02, MT['luz_suave'], C, chanfro=0)
    for k, y in enumerate((62, 138)):
        cilindro(f'arandela{k}', 223, y, 0.11, 1.5, 0.03, MT['madeira_clara'], C, verts=32).rotation_euler = (0, math.pi / 2, 0)
        cilindro(f'arandela_luz{k}', 224, y, 0.07, 1.5, 0.02, MT['luz'], C, verts=32).rotation_euler = (0, math.pi / 2, 0)
    # sofá em L claro encostado na parede leste (x ~ 372), com chaise no alto
    caixa('sofa_base', 329, 85, 362, 148, 0.06, 0.22, MT['tecido'], C, chanfro=0.03, seg=3)
    caixa('sofa_rodape', 330, 85, 370, 146, 0, 0.07, MT['escuro'], C, chanfro=0)
    for k, (y0, y1) in enumerate(((86, 107), (107, 128), (128, 148))):
        caixa(f'sofa_assento{k}', 329, y0, 361, y1, 0.27, 0.16, MT['tecido'], C, chanfro=0.06, seg=4)
    caixa('sofa_encosto', 360, 52, 374, 150, 0.06, 0.72, MT['tecido'], C, chanfro=0.06, seg=4)
    caixa('sofa_chaise', 306, 52, 362, 86, 0.06, 0.37, MT['tecido'], C, chanfro=0.06, seg=4)
    caixa('sofa_braco', 329, 147, 374, 154, 0.06, 0.55, MT['tecido'], C, chanfro=0.06, seg=4)
    for k, y in enumerate((78, 100, 123)):
        caixa(f'sofa_almofada{k}', 352, y, 360, y + 18, 0.42, 0.38, MT['almofada'], C, chanfro=0.04, seg=3)
    caixa('sofa_manta', 334, 86, 346, 147, 0.42, 0.03, MT['manta_verde'], C, chanfro=0.01)
    # poltronas de couro caramelo de frente para o sofá
    for k, x in enumerate((248, 290)):
        caixa(f'poltrona{k}_base', x + 1, 164, x + 29, 196, 0.1, 0.32, MT['couro'], C, chanfro=0.07, seg=4)
        caixa(f'poltrona{k}_encosto', x, 186, x + 30, 199, 0.18, 0.62, MT['couro'], C, chanfro=0.07, seg=4)
        for j, xx in enumerate((x, x + 26)):
            caixa(f'poltrona{k}_braco{j}', xx, 168, xx + 4, 198, 0.1, 0.45, MT['couro'], C, chanfro=0.02, seg=3)
        for j, (xx, yy) in enumerate(((x + 3, 167), (x + 26, 167), (x + 3, 194), (x + 26, 194))):
            cilindro(f'poltrona{k}_pe{j}', xx, yy, 0.015, 0, 0.1, MT['metal'], C, verts=8)
    cilindro('mesa_lateral', 344, 178, 0.23, 0, 0.36, MT['branco'], C, verts=48, chanfro=0.02)
    caixa('tapete_living', 237, 54, 372, 163, 0, 0.012, MT['tapete'], C, chanfro=0)
    # estar junto à janela: tapete redondo, duas poltronas brancas e mesinha
    cilindro('tapete_redondo', 302, 272, 0.98, 0, 0.012, MT['tapete'], C, verts=64)
    for k, (x, y) in enumerate(((280, 250), (345, 262))):
        # poltrona arredondada de tecido claro, virada para o centro do tapete
        rot = math.atan2(-(272 - y), 302 - x) - math.pi / 2
        c, s_ = math.cos(rot), math.sin(rot)
        caixa_m(f'poltrona_branca{k}', (m(x), m(y), 0.21), (0.74, 0.7, 0.42), MT['tecido'], C, chanfro=0.16, seg=5, rot=rot)
        bx, by = m(x) - s_ * 0.3, m(y) - c * 0.3
        caixa_m(f'poltrona_branca{k}_enc', (bx, by, 0.52), (0.74, 0.16, 0.36), MT['tecido'], C, chanfro=0.07, seg=4, rot=rot)
    cilindro('mesinha', 313, 245, 0.2, 0, 0.5, MT['branco'], C, verts=32, chanfro=0.01)
    planta_vaso('planta_living1', 355, 210, 1.4, C, MT)
    caixa('quadro_living', 374, 70, 376, 132, 1.25, 0.85, MT['quadro'], C, chanfro=0.004)
    cortina('cortina_l1', (225, 46), (250, 45), C, MT)
    cortina('cortina_l2', (318, 43), (345, 42), C, MT)
    # plafon circular de LED no teto do living
    toro('plafon_living', 300, 110, PE - 0.06, 0.6, 0.05, MT['madeira_clara'], C)
    cilindro('plafon_living_luz', 300, 110, 0.56, PE - 0.07, 0.02, MT['luz'], C, verts=48)


def jantar(MT):
    C = 'Assar/social'
    # Tampo medido no desenho humanizado (x 87–197, y 208–249), com oito cadeiras.
    t = cilindro('mesa_jantar', 142, 228.5, 1.0, 0.72, 0.045, MT['madeira'], C, verts=64, chanfro=0.012)
    t.scale = (m(55), m(20.5), 1)
    p = caixa('mesa_jantar_pe', 118, 220, 166, 237, 0, 0.72, MT['madeira'], C, chanfro=0.02)
    for k, x in enumerate((110, 141, 171)):
        cadeira_palha(f'cad_j_n{k}', x, 201, math.pi, C, MT)
        cadeira_palha(f'cad_j_s{k}', x, 255, 0, C, MT)
    cadeira_palha('cad_j_o', 78, 228, math.pi / 2, C, MT)
    cadeira_palha('cad_j_l', 207, 228, -math.pi / 2, C, MT)
    caixa('tapete_jantar', 64, 181, 220, 273, 0, 0.012, MT['tapete'], C, chanfro=0)
    # três pendentes de palha sobre a mesa
    for k, x in enumerate((110, 141, 171)):
        esfera(f'pendente_j{k}', x, 228, 1.95, 0.2, MT['palha_luz'], C, sub=3, achatar=1.1)
        caixa(f'pendente_j_fio{k}', x - 0.3, 227.7, x + 0.3, 228.3, 2.15, PE - 2.15, MT['escuro'], C, chanfro=0)
    planta_vaso('planta_jantar', 58, 165, 1.2, C, MT)


def cozinha(MT):
    C = 'Assar/servico'
    # bancada de madeira com 4 banquetas (lado do jantar) e bancada de pedra com cooktop
    caixa('balcao_madeira', 50, 315, 215, 340, 0, 0.9, MT['madeira_clara'], C, chanfro=0.01)
    caixa('balcao_madeira_tampo', 48, 313, 217, 342, 0.9, 0.05, MT['madeira_clara'], C, chanfro=0.008)
    for k, x in enumerate((88, 118, 148, 178)):
        cilindro(f'banqueta{k}', x, 304, 0.2, 0.62, 0.06, MT['palha'], C, verts=24, chanfro=0.01)
        cilindro(f'banqueta{k}_pe', x, 304, 0.025, 0, 0.62, MT['metal'], C, verts=12)
    caixa('bancada', 50, 340, 222, 372, 0, 0.88, MT['armario'], C, chanfro=0.006)
    caixa('bancada_tampo', 48, 340, 224, 374, 0.88, 0.04, MT['pedra'], C, chanfro=0.004)
    caixa('cooktop', 98, 345, 132, 365, 0.92, 0.008, MT['escuro'], C, chanfro=0)
    # bancada em L junto à fachada com cuba, e torre de armários/geladeira ao fundo
    caixa('bancada_l', 48, 372, 78, 452, 0, 0.88, MT['armario'], C, chanfro=0.006)
    caixa('bancada_l_tampo', 46, 372, 80, 454, 0.88, 0.04, MT['pedra'], C, chanfro=0.004)
    caixa('cuba', 54, 398, 72, 425, 0.9, 0.025, MT['metal'], C, chanfro=0)
    for k, x in enumerate((130, 158, 186)):
        caixa(f'torre{k}', x, 417, x + 27, 448, 0, 2.3, MT['armario'], C, chanfro=0.006)
    caixa('torre_sobre', 130, 417, 214, 448, 2.3, PE - 2.3, MT['armario'], C, chanfro=0.006)
    # dois pendentes sobre a bancada
    for k, x in enumerate((95, 160)):
        esfera(f'pendente_c{k}', x, 357, 1.85, 0.17, MT['palha_luz'], C, sub=3, achatar=1.2)
        caixa(f'pendente_c_fio{k}', x - 0.3, 356.7, x + 0.3, 357.3, 2.02, PE - 2.02, MT['escuro'], C, chanfro=0)


def servico_banhos(MT):
    C = 'Assar/servico'
    # área de serviço: máquinas e tanque
    caixa('lavadora', 70, 500, 98, 538, 0, 0.85, MT['branco'], C, chanfro=0.02)
    caixa('secadora', 100, 500, 128, 538, 0, 0.85, MT['branco'], C, chanfro=0.02)
    caixa('tanque', 52, 460, 80, 498, 0, 0.88, MT['branco'], C, chanfro=0.01)
    # lavabo
    caixa('lavabo_bancada', 170, 458, 205, 470, 0.8, 0.05, MT['pedra'], C, chanfro=0.005)
    caixa('lavabo_vaso', 170, 515, 190, 540, 0, 0.42, MT['branco'], C, chanfro=0.04, seg=3)
    I = 'Assar/intimo'
    # banheiros das suítes: bancada com cuba, vaso e box de vidro
    for nome, (x0, y0, x1, y1) in {'banho1': (62, 552, 195, 610), 'banho2': (42, 927, 125, 1030), 'banho3': (132, 927, 228, 1030)}.items():
        caixa(f'{nome}_bancada', x0 + 2, y0 + 2, x0 + 40, y0 + 14, 0, 0.85, MT['madeira'], I, chanfro=0.006)
        caixa(f'{nome}_tampo', x0 + 1, y0 + 1, x0 + 41, y0 + 15, 0.85, 0.03, MT['pedra'], I, chanfro=0.004)
        caixa(f'{nome}_vaso', x1 - 24, y0 + 2, x1 - 6, y0 + 26, 0, 0.42, MT['branco'], I, chanfro=0.04, seg=3)
        caixa(f'{nome}_box', x0 + 2, y1 - 40, x1 - 2, y1 - 39, 0, 2.0, MT['vidro'], 'Vidro', chanfro=0)


def cama(nome, x0, y0, x1, y1, cabeceira, C, MT, casal=True):
    """Cama no retângulo da planta; cabeceira em 'n', 's', 'l' ou 'o'."""
    caixa(nome + '_base', x0, y0, x1, y1, 0, 0.32, MT['madeira_clara'], C, chanfro=0.01)
    caixa(nome + '_colchao', x0 + 1, y0 + 1, x1 - 1, y1 - 1, 0.32, 0.22, MT['lencol'], C, chanfro=0.04, seg=3)
    if cabeceira in ('n', 's'):
        yc = y0 if cabeceira == 'n' else y1
        caixa(nome + '_cab', x0 - 4, yc - 3, x1 + 4, yc + 3 if cabeceira == 'n' else yc + 3, 0, 1.15, MT['tecido'], C, chanfro=0.03, seg=3)
        yp = y0 + 8 if cabeceira == 'n' else y1 - 18
        for k, xx in enumerate((x0 + 6, (x0 + x1) / 2 + 2) if casal else ((x0 + x1) / 2 - 10,)):
            caixa(f'{nome}_trav{k}', xx, yp, xx + (x1 - x0) / 2 - 8 if casal else xx + 20, yp + 10, 0.54, 0.14, MT['lencol'], C, chanfro=0.05, seg=3)
        ym = y1 - 30 if cabeceira == 'n' else y0 + 4
        caixa(nome + '_manta', x0, ym, x1, ym + 26, 0.54, 0.03, MT['manta'], C, chanfro=0.01)
    else:
        xc = x1 if cabeceira == 'l' else x0
        caixa(nome + '_cab', xc - 3, y0 - 4, xc + 3, y1 + 4, 0, 1.15, MT['tecido'], C, chanfro=0.03, seg=3)
        xp = x1 - 18 if cabeceira == 'l' else x0 + 8
        caixa(f'{nome}_trav', xp, y0 + 6, xp + 10, y1 - 6, 0.54, 0.14, MT['lencol'], C, chanfro=0.05, seg=3)
        xm = x0 + 4 if cabeceira == 'l' else x1 - 30
        caixa(nome + '_manta', xm, y0, xm + 26, y1, 0.54, 0.03, MT['manta'], C, chanfro=0.01)


def armario(nome, x0, y0, x1, y1, C, MT, portas_em='x'):
    caixa(nome, x0, y0, x1, y1, 0, 2.4, MT['armario'], C, chanfro=0.004)
    caixa(nome + '_topo', x0, y0, x1, y1, 2.4, PE - 2.4, MT['parede'], C, chanfro=0)


def suites(MT):
    I = 'Assar/intimo'
    # suíte 1 (x 60-230, y 620-770): cama com cabeceira na parede de baixo, armários à direita
    caixa('tapete_s1', 66, 650, 190, 772, 0, 0.012, MT['tapete'], I, chanfro=0)
    cama('cama_s1', 88, 672, 172, 765, 's', I, MT)
    for k, x in enumerate((70, 176)):
        caixa(f'criado_s1_{k}', x, 750, x + 16, 768, 0, 0.5, MT['madeira'], I, chanfro=0.006)
    armario('arm_s1', 200, 664, 230, 772, I, MT)
    caixa('bancada_s1', 60, 622, 150, 638, 0.74, 0.04, MT['madeira'], I, chanfro=0.006)
    # suíte 2 (x 40-230, y 785-915): cabeceira em cima
    caixa('tapete_s2', 50, 800, 165, 900, 0, 0.012, MT['tapete'], I, chanfro=0)
    cama('cama_s2', 61, 792, 155, 885, 'n', I, MT)
    for k, x in enumerate((44, 158)):
        caixa(f'criado_s2_{k}', x, 792, x + 14, 808, 0, 0.5, MT['madeira'], I, chanfro=0.006)
    armario('arm_s2', 200, 828, 230, 912, I, MT)
    # suíte 3 (x 240-385, y 830-1030): duas camas de solteiro com cabeceira na parede leste
    caixa('tapete_s3', 265, 885, 365, 1012, 0, 0.012, MT['tapete'], I, chanfro=0)
    cama('cama_s3a', 288, 897, 378, 945, 'l', I, MT, casal=False)
    cama('cama_s3b', 288, 962, 378, 1008, 'l', I, MT, casal=False)
    caixa('criado_s3', 356, 946, 374, 957, 0, 0.5, MT['madeira'], I, chanfro=0.006)
    armario('arm_s3', 352, 828, 382, 892, I, MT)
    # plafons e abajures
    for nome, (x, y) in {'s1': (130, 700), 's2': (110, 850), 's3': (320, 930)}.items():
        cilindro(f'plafon_{nome}', x, y, 0.3, PE - 0.04, 0.03, MT['luz_suave'], I, verts=32)
    for k, (x, y) in enumerate(((78, 759), (184, 759), (51, 800), (165, 800), (365, 951))):
        cilindro(f'abajur{k}', x, y, 0.1, 0.5, 0.26, MT['palha_luz'], I, verts=24)


# ---------------------------------------------------------------- luzes (só valem para a assadura e as prévias)
def escala_luzes(k):
    """Luzes da casa a uma fração da força de projeto (k=1: tudo aceso, como à noite). De dia a luz vem do céu
    pelas janelas; as luminárias quase apagadas deixam piso, parede e madeira com o tom de cada um."""
    for l in bpy.data.lights:
        if 'base' not in l: l['base'] = l.energy
        l.energy = l['base'] * k
    for m in bpy.data.materials:
        if not m.use_nodes: continue
        b = next((n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None)
        if not b: continue
        if 'forca' not in m:
            if b.inputs['Emission Strength'].default_value <= 0: continue
            m['forca'] = b.inputs['Emission Strength'].default_value
        b.inputs['Emission Strength'].default_value = m['forca'] * max(k, 0.25)


def luzes():
    Q = (1.0, 0.74, 0.5)

    def area(nome, x, y, z, tam, w, forma='DISK'):
        l = bpy.data.lights.new(nome, 'AREA'); l.shape = forma; l.size = tam; l.energy = w; l.color = Q
        ob = objeto(nome, l, 'Luzes'); ob.location = P(x, y, z); return ob

    def ponto(nome, x, y, z, w, r=0.05):
        l = bpy.data.lights.new(nome, 'POINT'); l.energy = w; l.color = Q; l.shadow_soft_size = r
        ob = objeto(nome, l, 'Luzes'); ob.location = P(x, y, z); return ob

    area('l_plafon_living', 300, 110, PE - 0.09, 1.1, 260)
    for k, x in enumerate((110, 141, 171)): ponto(f'l_pend_j{k}', x, 220, 1.9, 60, 0.08)
    for k, x in enumerate((95, 160)): ponto(f'l_pend_c{k}', x, 357, 1.8, 50, 0.08)
    for k, y in enumerate((62, 138)): ponto(f'l_arandela{k}', 226, y, 1.5, 12)
    ponto('l_rack', 232, 100, 0.12, 20, 0.3)
    # spots embutidos (luz quente que lava paredes), um a cada ~2 m nas áreas sociais e corredores
    spots = [(250, 60), (250, 160), (360, 200), (360, 300), (60, 180), (60, 260), (140, 290), (90, 400), (200, 395),
             (100, 70), (130, 125), (260, 470), (262, 600), (262, 760), (262, 900), (120, 580), (85, 980), (180, 980),
             (90, 480), (185, 495)]
    for k, (x, y) in enumerate(spots):
        area(f'l_spot{k}', x, y, PE - 0.02, 0.12, 40)
    for nome, (x, y) in {'s1': (130, 700), 's2': (110, 850), 's3': (320, 930)}.items():
        area(f'l_plafon_{nome}', x, y, PE - 0.06, 0.6, 90)
    for k, (x, y) in enumerate(((78, 759), (184, 759), (51, 800), (165, 800), (365, 951))):
        ponto(f'l_abajur{k}', x, y, 0.65, 10)


def mundo(sc):
    """Céu de entardecer sobre o mar, sem sol direto (o sol se pôs atrás da torre, a oeste)."""
    w = bpy.data.worlds.new('entardecer'); sc.world = w; w.use_nodes = True
    nt = w.node_tree; bg = no(nt, 'BACKGROUND')
    sky = nt.nodes.new('ShaderNodeTexSky')
    tipos = [i.identifier for i in sky.bl_rna.properties['sky_type'].enum_items]
    for t in ('MULTIPLE_SCATTERING', 'NISHITA', 'SINGLE_SCATTERING'):
        if t in tipos: sky.sky_type = t; break
    # sol=<graus>: -1.5 é o entardecer das prévias; o dia assado usa o sol alto, sem disco (luz de céu neutra, sem
    # mancha de sol fixa no piso, que estaria errada nas outras horas)
    elev = float(dict(a.split('=') for a in ARGS if '=' in a).get('sol', -1.5))
    for attr, val in (('sun_disc', False), ('sun_elevation', math.radians(elev)), ('sun_rotation', math.radians(180)),
                      ('altitude', 40.0), ('air_density', 1.2), ('aerosol_density', 2.0), ('dust_density', 2.0)):
        if hasattr(sky, attr):
            try: setattr(sky, attr, val)
            except Exception: pass
    nt.links.new(sky.outputs['Color'], bg.inputs['Color'])
    bg.inputs['Strength'].default_value = float(dict(a.split('=') for a in ARGS if '=' in a).get('ceu', 6.0))
    # chão distante (areia e avenida) para a luz que volta de baixo
    me = bpy.data.meshes.new('chao_longe')
    bm = bmesh.new(); bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=400); bm.to_mesh(me); bm.free()
    ob = objeto('chao_longe', me, 'Luzes'); ob.location = (0, 0, -DADOS['alturaAndar'])
    me.materials.append(mat('areia_longe', (0.45, 0.40, 0.34), 0.9))


def render(sc, amostras):
    sc.render.engine = 'CYCLES'
    sc.cycles.samples = amostras
    sc.cycles.use_denoising = True
    try:
        prefs = bpy.context.preferences.addons['cycles'].preferences
        for tipo in ('OPTIX', 'CUDA'):
            try:
                prefs.compute_device_type = tipo; prefs.get_devices()
                if any(d.type == tipo for d in prefs.devices):
                    for d in prefs.devices: d.use = d.type == tipo
                    sc.cycles.device = 'GPU'; break
            except TypeError: continue
    except Exception as e:
        print('GPU indisponível, usando CPU:', e)
    try: sc.view_settings.view_transform = 'AgX'
    except TypeError: sc.view_settings.view_transform = 'Filmic'
    sc.view_settings.exposure = float(dict(a.split('=') for a in ARGS if '=' in a).get('exposicao', 0.0))
    look = dict(a.split('=') for a in ARGS if '=' in a).get('look')  # ex.: look=Medium_High_Contrast
    if look:
        nome = look.replace('_', ' ')
        for alvo in (f'AgX - {nome}', nome, f'Filmic - {nome}'):
            try: sc.view_settings.look = alvo; print('look', alvo, flush=True); break
            except TypeError: continue
    sc.cycles.max_bounces = 6


CAMERAS = {
    # nome: (x, y px, z, mira x, y px, z)  — para comparar com os renders da Sonego
    'living': (205, 245, 1.45, 330, 60, 1.2),
    'jantar': (330, 330, 1.5, 120, 210, 1.0),
    'cozinha': (300, 140, 1.5, 120, 360, 0.9),
    'sacada': (155, 132, 1.55, 40, 30, 1.0),
    'suite1': (215, 640, 1.5, 100, 740, 0.7),
    'corredor': (262, 520, 1.5, 262, 860, 1.0),
}


def cameras(sc):
    for nome, (x, y, z, tx, ty, tz) in CAMERAS.items():
        c = bpy.data.cameras.new('cam_' + nome); c.lens = 18; c.sensor_width = 36
        ob = objeto('cam_' + nome, c, 'Camera'); ob.location = P(x, y, z)
        d = P(tx, ty, tz) - ob.location
        ob.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()


def pontos():
    for p in DADOS['pontos']:
        e = bpy.data.objects.new('ponto:' + p['id'], None); col('Pontos').objects.link(e)
        e.location = M(p['x'], p['z'], 0)


def montar():
    sc = limpar()
    MT = materiais()
    casca(MT); sacada(MT); living(MT); jantar(MT); cozinha(MT); servico_banhos(MT); suites(MT)
    estofar_mobiliario(sc)
    luzes(); mundo(sc); cameras(sc); pontos()
    return sc


if __name__ == '__main__':
    sc = montar()
    amostras = int(dict(a.split('=') for a in ARGS if '=' in a).get('amostras', 64))
    render(sc, amostras)
    if any(a.startswith('luzes=') for a in ARGS):
        escala_luzes(float(dict(a.split('=') for a in ARGS if '=' in a)['luzes']))
    if '--salvar' in ARGS:
        bpy.ops.wm.save_as_mainfile(filepath=os.path.join(AQUI, 'apartamento.blend'))
    if '--previa' in ARGS:
        so = [a.split('=')[1] for a in ARGS if a.startswith('cam=')]
        sc.render.resolution_x, sc.render.resolution_y = 960, 540
        sc.render.image_settings.file_format = 'JPEG'
        for nome in CAMERAS:
            if so and nome not in so: continue
            sc.camera = bpy.data.objects['cam_' + nome]
            sc.render.filepath = os.path.join(AQUI, f'previa-{nome}.jpg')
            bpy.ops.render.render(write_still=True)
            print('previa', nome)
    tri = sum(sum(len(p.vertices) - 2 for p in o.evaluated_get(bpy.context.evaluated_depsgraph_get()).data.polygons)
              for o in sc.objects if o.type == 'MESH' and o.name != 'chao_longe')
    print('triangulos ~', tri)
