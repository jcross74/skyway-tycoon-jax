"""Blender --background --factory-startup --python scripts/pack-commuters.py -- "/path/to/NPC Characters"

Pack the purchased FBX meshes in the same +Z forward coordinates as the game.
Keep one draw per person and four influences per vertex. The game animates
limbs, palms and relaxed fingers, so the facial and twist joints can share
their parent's transform. No Unity code or original FBX files are shipped.
"""
import json
from pathlib import Path
from struct import pack
import sys

import bpy

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).parent))
from commuter_atlas import atlas_uv

source = Path(sys.argv[sys.argv.index('--') + 1])
destination = Path(__file__).resolve().parents[1] / 'public' / 'commuters'
destination.mkdir(parents=True, exist_ok=True)
joints = ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'head']
for side in ('_l', '_r'):
    joints.extend(name + side for name in (
        'thigh', 'calf', 'foot', 'ball', 'clavicle', 'upperarm', 'lowerarm', 'hand', 'middle_01', 'middle_02',
    ))


def make(f):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.fbx(filepath=str(f), use_image_search=False, use_anim=False)
    scene = bpy.context.scene
    arm = next(o for o in scene.objects if o.type == 'ARMATURE')
    meshes = [o for o in scene.objects if o.type == 'MESH' and not any(
        key in o.name.lower() for key in ('teeth', 'tongue', 'male_brow_2'))]
    base = min((o.matrix_world @ v.co).z for o in meshes for v in o.data.vertices)
    # Account for different authored heights, in particular the shorter rig.
    height = max((o.matrix_world @ v.co).z for o in meshes for v in o.data.vertices) - base
    factor = max(1.67, min(1.84, height)) / height

    def xyz(p):
        return tuple(round(n * factor, 5) for n in (p.x, p.z - base, -p.y))

    def joint(name):
        bone = arm.data.bones.get(name)
        while bone:
            if bone.name in joints:
                return joints.index(bone.name)
            if bone.name.startswith(('ring_', 'index_', 'pinky_')):
                return joints.index('middle_' + ('01' if '_01_' in bone.name else '02') + bone.name[-2:])
            bone = bone.parent
        return 0

    def skin(v, groups):
        weights = {}
        for item in v.groups:
            key = groups[item.group]
            weights[key] = weights.get(key, 0.) + item.weight
        best = sorted(weights, key=weights.get, reverse=True)[:4]
        total = sum(weights[i] for i in best)
        if not total:
            raise ValueError(f'Unbound vertex in {f}')
        parts = [round(weights[i] * 255 / total) for i in best]
        parts[0] += 255 - sum(parts)
        pad = [0] * (4 - len(parts))
        return bytes(best + pad + parts + pad)

    rig = {k: xyz(arm.matrix_world @ arm.data.bones[k].head_local) for k in joints}
    vertices = {}
    coords, normals, uv, weights, indices = [bytearray() for _ in range(5)]
    shoes = []
    for obj in meshes:
        mesh = obj.data
        mesh.calc_loop_triangles()
        group_map = [joint(g.name) for g in obj.vertex_groups]
        basis = obj.matrix_world.to_3x3().inverted().transposed()
        points = [xyz(obj.matrix_world @ v.co) for v in mesh.vertices]
        shoes += [p[2] for p in points if p[1] < .055]
        influences = [skin(v, group_map) for v in mesh.vertices]
        texcoords = mesh.uv_layers.active.uv
        corners = mesh.corner_normals
        materials = [m.name for m in mesh.materials]
        packed = {}
        for tri in mesh.loop_triangles:
            mat = materials[tri.material_index]
            for loop in tri.loops:
                if loop not in packed:
                    v = mesh.loops[loop].vertex_index
                    n = (basis @ corners[loop].vector).normalized()
                    u, t = atlas_uv(f.stem, obj.name, mat, *texcoords[loop].vector)
                    key = (
                        pack('<3h', *(round(i * 10000) for i in points[v])),
                        pack('bbb', *(round(i * 127) for i in (n.x, n.z, -n.y))),
                        pack('<2H', *(min(65535, max(0, round(i * 65535))) for i in (u, t))),
                        influences[v],
                    )
                    if key not in vertices:
                        vertices[key] = len(vertices)
                        for buf, block in zip((coords, normals, uv, weights), key):
                            buf.extend(block)
                    packed[loop] = pack('<H', vertices[key])
                indices.extend(packed[loop])
    header = json.dumps(dict(name=f.stem, joints=rig, sole=[min(shoes), max(shoes)]),
                        separators=(',', ':')).encode()
    header += b' ' * (-len(header) % 4)
    if len(normals) % 2:
        normals.append(0)
    with (destination / (f.stem.lower() + '.bin')).open('wb') as out:
        out.write(pack('<4sII', b'JXP1', len(header), len(vertices)))
        out.write(header + coords + normals + uv + weights + indices)
    print('Commuter', f.stem, len(vertices), 'vertices,', len(indices)//6, 'tris')


files = sorted(source.glob('*_*/*.[fF]bx'))
if len(files) != 11:
    raise ValueError('Expected 11 models in the imported NPC Characters folder')
for model in files:
    make(model)
