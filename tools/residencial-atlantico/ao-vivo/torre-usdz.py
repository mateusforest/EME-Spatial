"""Executar no Blender: blender -b --factory-startup --python torre-usdz.py."""
from pathlib import Path
import bpy
from mathutils import Vector
from pxr import Usd, UsdGeom

publico = Path(__file__).resolve().parents[3] / 'public' / 'visitar' / 'residencial-atlantico'
entrada = publico / 'decimo-andar' / 'entorno' / 'torre.glb'
saida = publico / 'ao-vivo' / 'torre.usdz'
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(entrada))
pontos = [o.matrix_world @ Vector(v) for o in bpy.context.scene.objects if o.type == 'MESH' for v in o.bound_box]
altura = max(v.z for v in pontos) - min(v.z for v in pontos)
print('Altura no GLB: %.3f m' % altura)
bpy.ops.wm.usd_export(filepath=str(saida), convert_orientation=True,
                      export_global_up_selection='Y', export_global_forward_selection='NEGATIVE_Z',
                      convert_scene_units='METERS', export_cameras=False, export_lights=False)
stage = Usd.Stage.Open(str(saida))
bounds = UsdGeom.BBoxCache(Usd.TimeCode.Default(), [UsdGeom.Tokens.default_]).ComputeWorldBound(stage.GetPseudoRoot()).ComputeAlignedBox()
metros = UsdGeom.GetStageMetersPerUnit(stage)
assert UsdGeom.GetStageUpAxis(stage) == UsdGeom.Tokens.y
assert abs(bounds.GetSize()[1] * metros - altura) < 0.02
print('USDZ conferido: %.3f m / %s m por unidade' % (bounds.GetSize()[1] * metros, metros))
