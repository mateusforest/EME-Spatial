"""Decorado ILUSTRATIVO do Village Prime Eldorado: 2 quartos de ~43 m², no estilo dos renders do anúncio.
A planta foi inventada (não há planta da Canopus): serve só para mostrar o formato da visita 360°.

Uso: blender -b -P decorado.py -- <pasta de saída> [previa]
Grava <saída>/<ponto>.jpg (equirretangular 2:1) e decorado.blend. x = leste, y = norte, z = cima, em metros.
"""
import bpy, math, os, sys

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
SAIDA = os.path.abspath(argv[0] if argv else 'saida')
PREVIA = 'previa' in argv
SO = [a.split('=')[1] for a in argv if a.startswith('so=')]
os.makedirs(SAIDA, exist_ok=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
Z0 = 8.7            # 3º andar
PD = 2.6            # pé-direito
E = 0.12            # espessura das paredes


# ---------- materiais ----------
def mat(nome, cor, rough=0.6, metal=0.0, emis=None, forca=0.0, transm=0.0, alpha=1.0):
    m = bpy.data.materials.new(nome); m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value = (*cor, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    if emis: b.inputs['Emission Color'].default_value = (*emis, 1); b.inputs['Emission Strength'].default_value = forca
    if transm: b.inputs['Transmission Weight'].default_value = transm
    if alpha < 1: b.inputs['Alpha'].default_value = alpha
    return m

def srgb(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)

M = dict(
    parede=mat('parede', srgb('ebe5dc'), 0.85), parede_cimento=mat('cimento', srgb('8f8a84'), 0.9),
    piso=mat('porcelanato', srgb('e9e3d8'), 0.18), teto=mat('teto', srgb('f3f0ea'), 0.9),
    madeira=mat('madeira', srgb('a27a55'), 0.5), madeira_esc=mat('madeira_esc', srgb('6e5038'), 0.5),
    branco=mat('branco', srgb('f2f0ec'), 0.35), tecido=mat('tecido', srgb('8e8a83'), 0.95), tecido_cl=mat('tecido_cl', srgb('cfc7bb'), 0.95),
    verde=mat('verde', srgb('4f6a49'), 0.95), azul=mat('azul', srgb('3a4a63'), 0.95), tapete=mat('tapete', srgb('6b665f'), 1.0),
    preto=mat('preto', srgb('1d1d1e'), 0.35), inox=mat('inox', srgb('c7c9cb'), 0.25, 0.9), granito=mat('granito', srgb('2b2b2c'), 0.25),
    vidro=mat('vidro', (0.9, 0.95, 0.97), 0.02, transm=1.0), led=mat('led', (1, 0.8, 0.55), 0.5, emis=(1, 0.78, 0.5), forca=9),
    painel=mat('painel', (1, 1, 1), 0.5, emis=(1, 0.93, 0.83), forca=14), grama=mat('grama', srgb('5c7a3d'), 0.95),
    asfalto=mat('asfalto', srgb('3a3b3c'), 0.9), fachada=mat('fachada', srgb('e6dfd2'), 0.8), cinza=mat('cinza', srgb('8b8f92'), 0.7),
    planta=mat('planta', srgb('3e6a35'), 0.8), azulejo=mat('azulejo', srgb('f1f1ef'), 0.2), quadro=mat('quadro', srgb('b7c6cc'), 0.5),
)


def caixa(nome, x0, y0, z0, x1, y1, z1, m, sombra=True):
    bpy.ops.mesh.primitive_cube_add(size=1, location=((x0 + x1) / 2, (y0 + y1) / 2, Z0 + (z0 + z1) / 2))
    o = bpy.context.object; o.name = nome; o.scale = (abs(x1 - x0), abs(y1 - y0), abs(z1 - z0))
    bpy.ops.object.transform_apply(scale=True); o.data.materials.append(M[m] if isinstance(m, str) else m)
    if not sombra: o.visible_shadow = False
    return o


def cilindro(nome, x, y, z0, z1, r, m, v=32):
    bpy.ops.mesh.primitive_cylinder_add(vertices=v, radius=r, depth=z1 - z0, location=(x, y, Z0 + (z0 + z1) / 2))
    o = bpy.context.object; o.name = nome; o.data.materials.append(M[m]); return o


# ---------- paredes com vãos ----------
def parede(nome, x0, y0, x1, y1, vaos=(), m='parede'):
    """parede reta em x ou em y; vaos = [(de, até, base, topo)] medidos ao longo da parede a partir de (x0, y0)."""
    horiz = abs(y1 - y0) < 1e-6; L = abs(x1 - x0) if horiz else abs(y1 - y0)
    pos = lambda a: (x0 + a, y0) if horiz else (x0, y0 + a)
    def bloco(a, b, z0, z1, n):
        if b - a < 1e-3 or z1 - z0 < 1e-3: return
        (xa, ya), (xb, yb) = pos(a), pos(b)
        if horiz: caixa(n, xa, ya - E / 2, z0, xb, ya + E / 2, z1, m)
        else: caixa(n, xa - E / 2, ya, z0, xa + E / 2, yb, z1, m)
    corte = 0
    for i, (a, b, base, topo) in enumerate(sorted(vaos)):
        bloco(corte, a, 0, PD, f'{nome}_{i}a'); bloco(a, b, 0, base, f'{nome}_{i}p'); bloco(a, b, topo, PD, f'{nome}_{i}v')
        if base > 0.05:   # janela: vidro no vão
            (xa, ya), (xb, yb) = pos(a), pos(b)
            if horiz: caixa(f'{nome}_{i}g', xa, ya - 0.01, base, xb, ya + 0.01, topo, 'vidro', sombra=False)
            else: caixa(f'{nome}_{i}g', xa - 0.01, ya, base, xa + 0.01, yb, topo, 'vidro', sombra=False)
        corte = b
    bloco(corte, L, 0, PD, f'{nome}_fim')


# planta (ilustrativa): estar e cozinha x0–4,2 y0–3,4 | casal x4,3–7,2 y0–3,3 | quarto 2 x0–3 y3,5–6,2
# hall x3,05–4,25 y3,45–6,2 | banho x4,25–6,05 y3,3–5 | área de serviço x6,05–7,2 y3,3–6,2 | varanda ao sul do estar
W, D = 7.2, 6.2
parede('sul', 0, 0, W, 0, [(1.6, 3.8, 0, 2.2), (5.0, 6.5, 1.0, 2.2)])
parede('norte', 0, D, W, D, [(0.8, 2.2, 1.0, 2.2), (6.3, 7.0, 1.0, 2.2)])
parede('oeste', 0, 0, 0, D)
parede('leste', W, 0, W, D, [(3.8, 4.6, 1.5, 2.1)])
parede('estar_casal', 4.25, 0, 4.25, 3.3, [(2.4, 3.2, 0, 2.1)])
parede('casal_n', 4.25, 3.3, W, 3.3)
parede('estar_q2', 0, 3.45, 3.05, 3.45)
parede('q2_hall', 3.05, 3.45, 3.05, D, [(0.15, 0.95, 0, 2.1)])
parede('hall_banho', 4.25, 3.3, 4.25, D, [(0.2, 0.95, 0, 2.1), (2.0, 2.75, 0, 2.1)])
parede('banho_n', 4.25, 5.0, 6.05, 5.0)
parede('banho_l', 6.05, 3.3, 6.05, D, [(1.8, 2.6, 0, 2.1)])
caixa('piso', -0.1, -1.3, -0.25, W + 0.1, D + 0.1, 0, 'piso')
caixa('teto', -0.1, -0.05, PD, W + 0.1, D + 0.1, PD + 0.25, 'teto')
caixa('rebaixo', 4.3, 3.35, PD - 0.3, 6.0, 4.95, PD, 'teto')

# varanda: laje, guarda-corpo de vidro com perfil branco, teto
caixa('varanda_teto', 1.2, -1.3, PD, 4.4, 0, PD + 0.25, 'branco')
caixa('gc_vidro', 1.2, -1.3, 0, 4.4, -1.27, 1.05, 'vidro', sombra=False)
caixa('gc_topo', 1.2, -1.32, 1.05, 4.4, -1.25, 1.1, 'branco')
for x in (1.2, 4.4): caixa(f'gc_lado{x}', x - 0.06, -1.3, 0, x + 0.06, 0, 1.1, 'branco')
caixa('varanda_mesa', 2.5, -0.95, 0, 3.0, -0.45, 0.72, 'madeira')
for x in (2.0, 3.5): caixa(f'varanda_cad{x}', x - 0.22, -0.92, 0, x + 0.22, -0.48, 0.45, 'madeira_esc')
cilindro('varanda_vaso', 4.05, -0.25, 0, 0.5, 0.18, 'cinza'); cilindro('varanda_folha', 4.05, -0.25, 0.5, 1.2, 0.3, 'planta', 12)

# ---------- estar ----------
caixa('sofa_base', 3.35, 0.5, 0, 4.15, 2.4, 0.42, 'tecido'); caixa('sofa_encosto', 3.95, 0.5, 0.42, 4.15, 2.4, 0.85, 'tecido')
for y in (0.5, 2.25): caixa(f'sofa_braco{y}', 3.35, y, 0.42, 4.15, y + 0.15, 0.62, 'tecido')
for i, y in enumerate((0.9, 1.5, 2.0)): caixa(f'almofada{i}', 3.8, y - 0.2, 0.42, 3.93, y + 0.2, 0.78, 'azul' if i % 2 else 'tecido_cl')
caixa('tapete_estar', 1.4, 0.5, 0, 3.3, 2.4, 0.01, 'tapete'); cilindro('mesa_centro', 2.55, 1.45, 0, 0.38, 0.38, 'madeira')
caixa('rack', 0.05, 0.5, 0.25, 0.45, 2.4, 0.55, 'madeira'); caixa('painel_tv', 0.0, 0.35, 0.55, 0.08, 2.55, 2.3, 'madeira_esc')
caixa('tv', 0.08, 0.85, 1.05, 0.12, 2.05, 1.75, 'preto'); caixa('led_rack', 0.44, 0.5, 0.24, 0.46, 2.4, 0.26, 'led', sombra=False)
caixa('quadro_estar', 4.18, 0.8, 1.2, 4.2, 2.1, 1.95, 'quadro')
# mesa de jantar de 4 lugares
cilindro('mesa_jantar', 2.0, 2.15, 0.7, 0.74, 0.5, 'madeira'); cilindro('mesa_pe', 2.0, 2.15, 0, 0.7, 0.05, 'preto')
for k in range(4):
    a = k * math.pi / 2 + math.pi / 4; x, y = 2.0 + 0.62 * math.cos(a), 2.15 + 0.62 * math.sin(a)
    caixa(f'cadeira{k}', x - 0.2, y - 0.2, 0.43, x + 0.2, y + 0.2, 0.47, 'branco'); caixa(f'cadeira{k}_pe', x - 0.02, y - 0.02, 0, x + 0.02, y + 0.02, 0.43, 'preto')
cilindro('pendente', 2.0, 2.15, 1.85, 2.05, 0.18, 'preto'); cilindro('pendente_luz', 2.0, 2.15, 1.84, 1.85, 0.16, 'led')

# ---------- cozinha (encostada na parede do quarto 2) ----------
caixa('bancada', 0.05, 2.8, 0, 2.6, 3.39, 0.9, 'branco'); caixa('tampo', 0.05, 2.78, 0.9, 2.6, 3.39, 0.93, 'granito')
caixa('cuba', 1.0, 2.95, 0.88, 1.5, 3.3, 0.935, 'inox'); caixa('cooktop', 1.85, 2.95, 0.93, 2.4, 3.3, 0.94, 'preto')
caixa('armario_alto', 0.05, 3.05, 1.55, 2.6, 3.39, 2.3, 'madeira'); caixa('led_cozinha', 0.05, 3.03, 1.53, 2.6, 3.05, 1.55, 'led', sombra=False)
caixa('azulejo', 0.05, 3.37, 0.93, 2.6, 3.39, 1.55, 'azulejo'); caixa('geladeira', 2.65, 2.75, 0, 3.0, 3.39, 1.85, 'inox')

# ---------- quarto de casal (como o render: painel de madeira com LED atrás da cama) ----------
caixa('cabeceira', 4.45, 3.15, 0, 7.15, 3.24, 1.25, 'madeira'); caixa('led_cab', 4.45, 3.14, 1.25, 7.15, 3.24, 1.27, 'led', sombra=False)
caixa('cama_base', 5.0, 1.15, 0, 6.6, 3.15, 0.3, 'madeira'); caixa('colchao', 5.03, 1.2, 0.3, 6.57, 3.12, 0.55, 'tecido_cl')
caixa('edredom', 5.0, 1.1, 0.5, 6.6, 2.6, 0.6, 'tecido')
for x in (5.3, 6.3): caixa(f'trav{x}', x - 0.3, 2.75, 0.55, x + 0.3, 3.05, 0.78, 'tecido_cl'); caixa(f'alm{x}', x - 0.25, 2.6, 0.55, x + 0.25, 2.78, 0.72, 'azul')
for x0, x1 in ((4.5, 4.95), (6.65, 7.1)): caixa(f'criado{x0}', x0, 2.7, 0.35, x1, 3.14, 0.5, 'madeira')
cilindro('tapete_casal', 5.8, 1.6, 0, 0.01, 1.3, 'tapete', 48)
caixa('guarda_roupa', 4.32, 0.05, 0, 4.92, 2.3, 2.4, 'branco'); caixa('quadro_casal', 7.13, 0.7, 1.2, 7.15, 1.9, 1.8, 'quadro')

# ---------- quarto 2 (duas camas de solteiro de colcha verde, prateleiras com LED, como o render) ----------
for x0 in (0.15, 1.95):
    caixa(f'cama2_{x0}', x0, 4.2, 0, x0 + 0.95, 6.1, 0.3, 'madeira'); caixa(f'colchao2_{x0}', x0 + 0.02, 4.25, 0.3, x0 + 0.93, 6.08, 0.5, 'tecido_cl')
    caixa(f'colcha2_{x0}', x0, 4.15, 0.45, x0 + 0.95, 5.6, 0.55, 'verde'); caixa(f'trav2_{x0}', x0 + 0.15, 5.7, 0.5, x0 + 0.8, 6.05, 0.68, 'verde')
caixa('criado2', 1.2, 5.6, 0, 1.85, 6.12, 0.5, 'madeira')
for i, z in enumerate((1.4, 1.75, 2.1)):
    caixa(f'prat{i}', 0.6, 3.52, z, 2.5, 3.75, z + 0.03, 'madeira'); caixa(f'led_prat{i}', 0.6, 3.52, z - 0.01, 2.5, 3.75, z, 'led', sombra=False)
    for k in range(9): caixa(f'livro{i}_{k}', 0.7 + k * 0.17, 3.56, z + 0.03, 0.73 + k * 0.17 + 0.06, 3.72, z + 0.26, 'tecido_cl' if k % 3 else 'verde')
caixa('tapete_q2', 0.9, 4.0, 0, 2.2, 5.9, 0.01, 'tecido_cl')

# ---------- banho e serviço ----------
caixa('box_piso', 4.35, 4.1, 0, 5.3, 4.95, 0.02, 'azulejo'); caixa('box_vidro', 5.3, 4.1, 0, 5.32, 4.95, 2.0, 'vidro', sombra=False)
cilindro('chuveiro', 4.8, 4.85, 2.0, 2.03, 0.12, 'inox')
caixa('bancada_banho', 5.45, 3.4, 0.55, 6.0, 4.0, 0.85, 'granito'); caixa('gab_banho', 5.45, 3.4, 0.3, 6.0, 4.0, 0.55, 'madeira')
caixa('espelho', 5.98, 3.45, 1.05, 6.0, 3.95, 1.85, 'inox'); caixa('vaso', 5.55, 4.3, 0, 5.95, 4.7, 0.42, 'branco')
for nome, (x0, y0, x1, y1) in {'az_b1': (4.31, 3.36, 4.33, 4.95), 'az_b2': (4.35, 4.93, 5.99, 4.95)}.items(): caixa(nome, x0, y0, 0, x1, y1, 2.2, 'azulejo')
caixa('tanque', 6.2, 5.6, 0.0, 6.8, 6.12, 0.9, 'branco'); caixa('maquina', 6.85, 5.5, 0, 7.15, 6.12, 0.85, 'branco')

# luminárias quadradas de sobrepor (como nos renders), uma por ambiente
for nome, x, y in [('l_estar', 2.6, 1.0), ('l_coz', 1.3, 3.0), ('l_casal', 5.8, 1.6), ('l_q2', 1.55, 4.8), ('l_banho', 5.2, 4.1), ('l_hall', 3.65, 4.6), ('l_serv', 6.6, 4.6), ('l_var', 2.8, -0.65)]:
    zt = PD - 0.3 if nome == 'l_banho' else PD
    caixa(nome, x - 0.22, y - 0.22, zt - 0.03, x + 0.22, y + 0.22, zt, 'painel', sombra=False)

# ---------- entorno visto pelas janelas: as outras torres, o lazer e a cidade ----------
bpy.ops.mesh.primitive_plane_add(size=600, location=(0, 0, 0)); bpy.context.object.data.materials.append(M['grama'])
def predio(x, y, w, d, h):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(x, y, h / 2)); o = bpy.context.object; o.scale = (w, d, h); o.data.materials.append(M['fachada'])
    for k in range(1, int(h / 2.9)):
        bpy.ops.mesh.primitive_cube_add(size=1, location=(x, y, k * 2.9)); f = bpy.context.object; f.scale = (w + 0.15, d + 0.15, 0.2); f.data.materials.append(M['cinza'])
predio(-24, 40, 24, 13, 30); predio(34, 46, 24, 13, 30); predio(8, -48, 24, 13, 30); predio(-50, -10, 24, 13, 30)
bpy.ops.mesh.primitive_plane_add(size=1, location=(3, -22, 0.02)); o = bpy.context.object; o.scale = (34, 9, 1); o.data.materials.append(M['asfalto'])
for i in range(14):
    x, y = -60 + i * 9.5, -70 - (i % 3) * 18; h = 4 + (i * 7) % 10
    bpy.ops.mesh.primitive_cube_add(size=1, location=(x, y, h / 2)); o = bpy.context.object; o.scale = (8, 8, h); o.data.materials.append(M['fachada'])
for i in range(22):
    x, y = -40 + (i * 13) % 90, -14 - (i * 7) % 30
    bpy.ops.mesh.primitive_uv_sphere_add(radius=2.2, location=(x, y, 4.2)); bpy.context.object.data.materials.append(M['planta'])

# ---------- luz: sol da manhã de São Luís (vem de leste/nordeste, alto) e céu ----------
w = bpy.data.worlds.new('ceu'); sc.world = w; w.use_nodes = True
nt = w.node_tree; bg = next(n for n in nt.nodes if n.type == 'BACKGROUND')
try:
    sky = nt.nodes.new('ShaderNodeTexSky')
    try: sky.sky_type = 'NISHITA'
    except TypeError: pass
    sky.sun_elevation = math.radians(48); sky.sun_rotation = math.radians(70)
    nt.links.new(sky.outputs[0], bg.inputs[0]); bg.inputs[1].default_value = 0.35
except Exception as e:
    print('céu simples:', e); bg.inputs[0].default_value = (0.6, 0.75, 1.0, 1); bg.inputs[1].default_value = 1.0
bpy.ops.object.light_add(type='SUN', rotation=(math.radians(42), 0, math.radians(160)))
sol = bpy.context.object.data; sol.energy = 3.2; sol.angle = math.radians(1.5); sol.color = (1, 0.95, 0.87)

# ---------- render ----------
sc.render.engine = 'CYCLES'
cy = sc.cycles
try:
    pref = bpy.context.preferences.addons['cycles'].preferences
    for t in ('OPTIX', 'CUDA'):
        try: pref.compute_device_type = t; break
        except TypeError: continue
    pref.get_devices(); [setattr(d, 'use', True) for d in pref.devices]; cy.device = 'GPU'
except Exception as e: print('sem GPU:', e)
cy.samples = 48 if PREVIA else 160; cy.use_denoising = True; cy.max_bounces = 8
sc.view_settings.view_transform = 'AgX'; sc.view_settings.exposure = 0.6
sc.render.resolution_x, sc.render.resolution_y = (1600, 800) if PREVIA else (4096, 2048)
sc.render.image_settings.file_format = 'JPEG'; sc.render.image_settings.quality = 90

bpy.ops.object.camera_add(rotation=(math.radians(90), 0, 0)); cam = bpy.context.object; sc.camera = cam
cd = cam.data; cd.type = 'PANO'
try: cd.panorama_type = 'EQUIRECTANGULAR'
except Exception: cd.cycles.panorama_type = 'EQUIRECTANGULAR'

# pontos da visita (olho a 1,55 m). A rotação em z deixa o centro da imagem olhando para o sul (varanda)
PONTOS = {'estar': (2.4, 1.3), 'cozinha': (1.5, 2.3), 'varanda': (2.8, -0.65), 'casal': (5.8, 0.75), 'quarto2': (1.55, 4.05), 'banho': (4.9, 3.75), 'hall': (3.65, 4.1)}
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(SAIDA, 'decorado.blend'))
for nome, (x, y) in PONTOS.items():
    if SO and nome not in SO: continue
    cam.location = (x, y, Z0 + 1.55); cam.rotation_euler = (math.radians(90), 0, math.radians(180))
    sc.render.filepath = os.path.join(SAIDA, nome + '.jpg')
    bpy.ops.render.render(write_still=True); print('ok', nome, flush=True)
