"""Assa a luz do apartamento em atlas, renderiza o panorama da vista e exporta o GLB do palco.

Fases (Blender 5.3 sem janela; os parâmetros de luz são os mesmos das prévias de apartamento.py):
  node dados-apartamento.mjs                    # pontos e laje vindos do palco (rodar de novo se pontos.js mudar)
  blender -b --factory-startup -P apartamento-assar.py -- fase=assar [amostras=256] [sol=35] [ceu=1.5] [exposicao=-0.5] [luzes=0.12] [look=Medium_High_Contrast] [exposicao_noite=-1.8] [noite=1]
  blender -b --factory-startup -P apartamento-assar.py -- fase=panorama [amostras=128]
  python limpar-assado.py                       # tira o ruído dos atlas e converte o panorama (depois das duas fases)
  blender -b assado/apartamento-assado.blend -P apartamento-assar.py -- fase=exportar

Atlas: a casa inteira (casca e móveis) vira uma malha, cortada em 4 faixas de profundidade (sacada/living/jantar,
cozinha/serviço, suítes 1 e 2, suíte 3 e banhos). Cada faixa tem uma UV de lightmap e um atlas COMBINED sem
reflexo especular (o reflexo depende de onde se olha e não pode ser assado). O atlas sai já com a transformação de cor
da cena (AgX), pronto para MeshBasicMaterial sem tone mapping no navegador.
"""
import bpy, bmesh, math, os, sys, random
from mathutils import Vector

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, AQUI)
ARGS = dict(a.split('=', 1) for a in (sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []) if '=' in a)
SAIDA = os.path.join(AQUI, 'assado')
PUBLICO = os.path.abspath(os.path.join(AQUI, '..', '..', '..', '..', 'public', 'assets', 'residencial-atlantico', '3d', 'apartamento'))
os.makedirs(SAIDA, exist_ok=True)

# faixas de profundidade (z local, m) e tamanho do atlas de cada uma
FAIXAS = [('a', -99, 6.6, 4096), ('b', 6.6, 11.6, 2048), ('c', 11.6, 17.2, 2048), ('d', 17.2, 99, 2048)]


def selecionar(obs, ativo=None):
    bpy.ops.object.select_all(action='DESELECT')
    for o in obs: o.select_set(True)
    bpy.context.view_layer.objects.active = ativo or obs[0]


def srgb_linear(c): return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def separar_folhas():
    """As copas das plantas não entram no atlas (milhares de ilhas minúsculas): viram uma malha com cor por vértice,
    verdes escuros variados (valores de tela convertidos para linear, como pede o COLOR_0 do glTF)."""
    copas = [o for c in bpy.data.collections['Assar'].children for o in c.objects if o.name.endswith('_copa')]
    if not copas: return None
    selecionar(copas); bpy.ops.object.join()
    f = bpy.context.view_layer.objects.active; f.name = 'folhas'
    for c in f.users_collection: c.objects.unlink(f)
    bpy.context.scene.collection.objects.link(f)
    at = f.data.color_attributes.new('cor', 'FLOAT_COLOR', 'CORNER')
    rnd = random.Random(3)
    for p in f.data.polygons:
        t = rnd.random()
        tela = (0.13 + 0.08 * t, 0.17 + 0.09 * t, 0.10 + 0.04 * t)
        cor = (*[srgb_linear(v) for v in tela], 1.0)
        for li in p.loop_indices: at.data[li].color = cor
    while f.data.uv_layers: f.data.uv_layers.remove(f.data.uv_layers[0])
    return f


def juntar_assar():
    """Aplica modificadores e junta tudo de Assar/* numa malha só, sem as faces que ninguém vê."""
    obs = [o for c in bpy.data.collections['Assar'].children for o in c.objects if o.type == 'MESH']
    selecionar(obs)
    bpy.ops.object.convert(target='MESH')
    selecionar(obs)
    bpy.ops.object.join()
    casa = bpy.context.view_layer.objects.active; casa.name = 'casa'
    import apartamento as A
    bm = bmesh.new(); bm.from_mesh(casa.data)
    some = [f for f in bm.faces if (f.normal.z > 0.9 and f.calc_center_median().z > A.PE + 0.1)   # topo da laje de cima
            or (f.normal.z < -0.9 and f.calc_center_median().z < 0.03)]                             # fundo da laje e dos móveis
    bmesh.ops.delete(bm, geom=some, context='FACES')
    bm.to_mesh(casa.data); bm.free()
    print('faces escondidas removidas', len(some), flush=True)
    return casa


def fatiar(casa):
    """Corta nas divisas das faixas e separa uma malha por faixa."""
    bm = bmesh.new(); bm.from_mesh(casa.data)
    for _, z0, _, _ in FAIXAS[1:]:
        geo = bm.verts[:] + bm.edges[:] + bm.faces[:]
        bmesh.ops.bisect_plane(bm, geom=geo, plane_co=(0, -z0, 0), plane_no=(0, 1, 0))
    bm.to_mesh(casa.data); bm.free()
    partes = {}
    for nome, z0, z1, _ in FAIXAS:
        selecionar([casa])
        bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='DESELECT'); bpy.ops.object.mode_set(mode='OBJECT')
        n = 0
        for p in casa.data.polygons:
            zc = -p.center.y
            p.select = z0 <= zc < z1; n += p.select
        if not n: continue
        bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.separate(type='SELECTED'); bpy.ops.object.mode_set(mode='OBJECT')
        nova = [o for o in bpy.context.selected_objects if o != casa][0]
        nova.name = 'faixa_' + nome; partes[nome] = nova
    bpy.data.objects.remove(casa)
    return partes


def uv_lightmap(ob):
    me = ob.data
    while me.uv_layers: me.uv_layers.remove(me.uv_layers[0])
    me.uv_layers.new(name='lightmap')
    selecionar([ob])
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=0.002, area_weight=0.0, scale_to_bounds=False)
    bpy.ops.uv.pack_islands(margin=0.003)
    bpy.ops.object.mode_set(mode='OBJECT')


def alvo_em_todos_materiais(img):
    for mt in bpy.data.materials:
        if not mt.node_tree: continue
        nt = mt.node_tree
        n = nt.nodes.get('alvo') or nt.nodes.new('ShaderNodeTexImage')
        n.name = 'alvo'; n.image = img
        nt.nodes.active = n


def assar(sc):
    import apartamento as A
    A.montar()
    A.render(sc := bpy.context.scene, int(ARGS.get('amostras', 256)))
    sc.cycles.use_denoising = False
    rb = sc.render.bake
    rb.use_pass_direct = rb.use_pass_indirect = True
    rb.use_pass_diffuse = rb.use_pass_emit = rb.use_pass_transmission = True
    rb.use_pass_glossy = False
    rb.margin = 6
    try: rb.margin_type = 'EXTEND'
    except Exception: pass
    sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_depth = '8'
    separar_folhas()
    partes = fatiar(juntar_assar())
    for nome, *_ in FAIXAS:
        if partes.get(nome): uv_lightmap(partes[nome])

    def assar_faixas(sufixo):
        for nome, z0, z1, tam in FAIXAS:
            ob = partes.get(nome)
            if not ob: continue
            tam //= int(ARGS.get('reduzir', 1))
            img = bpy.data.images.new(f'atlas_{nome}{sufixo}', tam, tam, float_buffer=True)
            alvo_em_todos_materiais(img)
            selecionar([ob])
            print('assando', nome + sufixo, len(ob.data.polygons), 'faces', tam, flush=True)
            bpy.ops.object.bake(type='COMBINED')
            img.save_render(os.path.join(SAIDA, f'atlas-{nome}{sufixo}.png'), scene=sc)

    # dia: luz do céu pelas janelas, luminárias quase apagadas (luzes=0.12) e o look de contraste das prévias
    A.escala_luzes(float(ARGS.get('luzes', 1.0)))
    assar_faixas('')
    # a noite mantém a calibração que já estava aprovada: tudo aceso, exposição própria, sem look
    A.escala_luzes(1.0)
    sc.view_settings.exposure = float(ARGS.get('exposicao_noite', -1.8))
    try: sc.view_settings.look = 'None'
    except Exception: pass
    # noite: o mesmo apartamento, na mesma UV, só com as luzes da casa acesas e um céu escuro de lua nas janelas
    if ARGS.get('noite', '1') == '1':
        nt = sc.world.node_tree; bg = next(n for n in nt.nodes if n.type == 'BACKGROUND')
        for l in list(bg.inputs['Color'].links): nt.links.remove(l)
        bg.inputs['Color'].default_value = (0.012, 0.02, 0.04, 1); bg.inputs['Strength'].default_value = 1.0
        assar_faixas('-noite')
    # material final de cada faixa: o atlas na UV de lightmap
    for nome, ob in partes.items():
        mt = bpy.data.materials.new('assado_' + nome); mt.use_nodes = True
        nt = mt.node_tree; bsdf = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
        tx = nt.nodes.new('ShaderNodeTexImage')
        tx.image = bpy.data.images.load(os.path.join(SAIDA, f'atlas-{nome}.png'))
        nt.links.new(tx.outputs['Color'], bsdf.inputs['Base Color'])
        bsdf.inputs['Roughness'].default_value = 1.0
        ob.data.materials.clear(); ob.data.materials.append(mt)
        for p in ob.data.polygons: p.material_index = 0
    # vidros numa malha só
    vid = [o for o in bpy.data.collections['Vidro'].objects if o.type == 'MESH']
    selecionar(vid); bpy.ops.object.convert(target='MESH'); selecionar(vid); bpy.ops.object.join()
    v = bpy.context.view_layer.objects.active; v.name = 'vidros'
    for l in v.data.uv_layers[:]: v.data.uv_layers.remove(l)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(SAIDA, 'apartamento-assado.blend'))
    print('ok assar', flush=True)


def panorama():
    """Entorno visto do living do 10º andar: céu de entardecer, mar, praia, avenida e um casario baixo atrás."""
    import apartamento as A
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    for nome in ('Luzes', 'Entorno'):
        c = bpy.data.collections.new(nome); sc.collection.children.link(c)
    A.mundo(sc)
    bpy.data.objects.remove(bpy.data.objects['chao_longe'])
    # referencial do mundo do palco (viewer.js): x atravessa o prédio, z para o fundo (mar em −z), y para cima.
    # No Blender: X = x, Y = −z, Z = y.
    def plano(nome, x0, x1, z0, z1, y, mt):
        me = bpy.data.meshes.new(nome); bm = bmesh.new()
        vs = [bm.verts.new((x0, -z0, y)), bm.verts.new((x1, -z0, y)), bm.verts.new((x1, -z1, y)), bm.verts.new((x0, -z1, y))]
        bm.faces.new(vs); bm.to_mesh(me); bm.free(); me.materials.append(mt)
        ob = bpy.data.objects.new(nome, me); bpy.data.collections['Entorno'].objects.link(ob); return ob
    agua = A.mat('agua', (0.02, 0.09, 0.12), 0.04)
    nt = agua.node_tree; bsdf = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    onda = nt.nodes.new('ShaderNodeTexWave'); onda.inputs['Scale'].default_value = 0.05; onda.inputs['Distortion'].default_value = 8
    bump = nt.nodes.new('ShaderNodeBump'); bump.inputs['Strength'].default_value = 0.15
    nt.links.new(onda.outputs['Fac'], bump.inputs['Height']); nt.links.new(bump.outputs['Normal'], bsdf.inputs['Normal'])
    plano('mar', -4000, 4000, -96, -6000, -0.75, agua)
    plano('areia', -4000, 4000, -18, -98, -0.3, A.mat('areia', (0.62, 0.55, 0.45), 0.95, textura='ruido', escala=0.3, var=0.12))
    plano('calcadao', -4000, 4000, -15.1, -18.3, 0.06, A.mat('calcadao', (0.72, 0.68, 0.62), 0.9))
    plano('asfalto', -4000, 4000, -5.7, -15.1, 0.0, A.mat('asfalto', (0.07, 0.07, 0.08), 0.85))
    plano('calcada', -4000, 4000, 0, -5.7, 0.06, A.mat('calcada', (0.66, 0.63, 0.58), 0.9))
    plano('cidade_chao', -4000, 4000, 4000, 0, -0.02, A.mat('chao_cidade', (0.22, 0.21, 0.19), 0.95))
    # postes do calçadão com luminária acesa (a cada 30 m, como no viewer)
    poste = A.mat('poste', (0.1, 0.1, 0.11), 0.5, metal=0.5)
    lampada = A.mat('lampada', (1, 1, 1), 0.5, emis=(1.0, 0.78, 0.5), forca=30)
    for i in range(-40, 41):
        x = i * 30
        bpy.ops.mesh.primitive_cylinder_add(vertices=6, radius=0.09, depth=7, location=(x, 15.6, 3.5))
        o = bpy.context.active_object; o.data.materials.append(poste)
        bpy.ops.mesh.primitive_cube_add(size=1, location=(x, 15.2, 6.95)); o = bpy.context.active_object
        o.scale = (0.9, 0.32, 0.12); o.data.materials.append(lampada)
    # casario atrás do prédio (a oeste, +z no viewer): casas e prédios baixos com janelas acesas aqui e ali
    rnd = random.Random(7)
    fachada = A.mat('fachada', (0.70, 0.66, 0.60), 0.85)
    janelas = bpy.data.materials.new('janelas'); janelas.use_nodes = True
    nt = janelas.node_tree; bsdf = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    bsdf.inputs['Base Color'].default_value = (0.66, 0.62, 0.56, 1)
    tij = nt.nodes.new('ShaderNodeTexBrick'); tij.inputs['Scale'].default_value = 0.33; tij.inputs['Mortar Size'].default_value = 0.6
    tij.inputs['Color1'].default_value = (1, 1, 1, 1); tij.inputs['Color2'].default_value = (0, 0, 0, 1); tij.inputs['Mortar'].default_value = (0, 0, 0, 1)
    co = nt.nodes.new('ShaderNodeTexCoord'); nt.links.new(co.outputs['Object'], tij.inputs['Vector'])
    mul = nt.nodes.new('ShaderNodeMath'); mul.operation = 'MULTIPLY'; mul.inputs[1].default_value = 6.0
    nt.links.new(tij.outputs['Color'], mul.inputs[0])
    bsdf.inputs['Emission Color'].default_value = (1.0, 0.72, 0.45, 1)
    nt.links.new(mul.outputs['Value'], bsdf.inputs['Emission Strength'])
    for k in range(700):
        x = rnd.uniform(-700, 700); z = rnd.uniform(25, 900)
        if abs(x) < 30 and z < 40: continue
        alto = rnd.random() < 0.07
        h = rnd.uniform(18, 45) if alto else rnd.uniform(4, 10)
        w, d = rnd.uniform(8, 18), rnd.uniform(8, 18)
        bpy.ops.mesh.primitive_cube_add(size=1, location=(x, -z, h / 2)); o = bpy.context.active_object
        o.scale = (w, d, h); o.data.materials.append(janelas if rnd.random() < 0.6 else fachada)
    # câmera equirretangular no living do Final 01, no 10º andar (mundo do viewer: x = local − 8,4; z = local − 0,22)
    p = next(p for p in A.DADOS['pontos'] if p['id'] == 'living')
    x = p['x'] - A.DADOS['eixoX']; z = p['z'] - A.DADOS['frenteZ']
    cam = bpy.data.cameras.new('pano'); cam.type = 'PANO'
    for alvo in (cam, getattr(cam, 'cycles', None)):
        try: alvo.panorama_type = 'EQUIRECTANGULAR'; break
        except Exception: continue
    ob = bpy.data.objects.new('pano', cam); sc.collection.objects.link(ob)
    ob.location = (x, -z, A.DADOS['alturaAndar'] + A.DADOS['olhos'])
    ob.rotation_euler = (math.radians(90), 0, 0)      # centro da imagem olhando o mar (leste, +Y)
    sc.camera = ob
    A.render(sc, int(ARGS.get('amostras', 128)))
    sc.render.resolution_x, sc.render.resolution_y = 4096, 2048
    sc.render.image_settings.file_format = 'PNG'
    sc.render.filepath = os.path.join(SAIDA, 'vista.png')
    bpy.ops.render.render(write_still=True)
    print('ok panorama', flush=True)


def exportar():
    sc = bpy.context.scene
    for nome, *_ in FAIXAS:
        img = bpy.data.images.get(f'atlas-{nome}.png')
        limpo = os.path.join(SAIDA, f'atlas-{nome}-limpo.png')
        if img and os.path.exists(limpo): img.filepath = limpo; img.reload()
    os.makedirs(PUBLICO, exist_ok=True)
    obs = [o for o in sc.objects if o.name.startswith('faixa_') or o.name in ('vidros', 'folhas') or o.name.startswith('ponto:')]
    selecionar(obs)
    kw = dict(filepath=os.path.join(PUBLICO, 'apartamento.glb'), export_format='GLB', use_selection=True,
              export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=6,
              export_image_format='WEBP', export_image_quality=80, export_lights=False, export_cameras=False,
              export_apply=True, export_texcoords=True, export_normals=False,
              export_vertex_color='ACTIVE', export_all_vertex_colors=False)
    while True:
        try: bpy.ops.export_scene.gltf(**kw); break
        except TypeError as e:
            ruim = next((k for k in kw if k in str(e)), None)
            if not ruim or ruim == 'filepath': raise
            print('sem opção', ruim); kw.pop(ruim)
    tri = sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in obs if o.type == 'MESH')
    print('ok exportar', tri, 'triangulos', os.path.getsize(kw['filepath']) // 1024, 'KB', flush=True)


if __name__ == '__main__':
    fase = ARGS.get('fase', 'assar')
    {'assar': lambda: assar(bpy.context.scene), 'panorama': panorama, 'exportar': exportar}[fase]()
