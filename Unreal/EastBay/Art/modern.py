"""Recessed background of the 100 block, from ZID's purchased Modern City Street Pack."""
import gzip
from pathlib import Path
import tarfile
from tempfile import TemporaryDirectory

# Unity GUIDs for the full-resolution MC_CompleteBldg meshes. Centre X and
# roof height in metres. The south walk's live oaks are on a 12 m grid.
BUILDINGS = {
    '40ae6e328dce353459828e39a4cf7144': ('TerracedWoodOffice', 13, 17.9),
    '0d7165eb447f5d24698b0e10d4ee1f2b': ('CurvedGlassCorner', 37, 18),
    '8da25d569ea7eff458e1490aadd516f8': ('ConcreteCornerGallery', 49, 15),
    '5e5214322e5e2b547af69590ecfd2571': ('FlutedFlagship', 61, 15.6),
}
ALBEDO = {
    '90bcb23197f2a8a499d6e2f83372b714': 'BuildingTrim',
    '77d3a5e3eef6330479ad5761b37c8f36': 'BrickStone',
    '6b864a57343e21745ad209c0410c0820': 'BrickStone2',
}


def _extract(folder, export):
    src = next(Path.home().glob('Library/Unity/Asset Store-5.x/ZID/*/Modern City Street Pack*.unitypackage'))
    paths = {key: folder / (name + '.fbx') for key, (name, _, _) in BUILDINGS.items()}
    paths.update({key: export / ('T_Modern' + name + '.png') for key, name in ALBEDO.items()})
    with gzip.open(src) as raw, tarfile.open(fileobj=raw, mode='r|') as archive:
        for entry in archive:
            key, _, kind = entry.name.partition('/')
            if kind == 'asset' and key in paths:
                paths.pop(key).write_bytes(archive.extractfile(entry).read())
                if not paths:
                    return
    raise ValueError(f'Missing Modern City Street Pack assets: {paths.keys()}')


def _building(b, path, x, height, mats):
    # Blender's bundled FBX reader keeps temporary objects out of the scene.
    from io_scene_fbx import parse_fbx

    def child(parent, tag):
        return next(node for node in parent.elems if node.id == tag)

    def array(parent, tag):
        return child(parent, tag).props[0]

    doc, _ = parse_fbx.parse(str(path))
    objects = child(doc, b'Objects')
    geometry = child(objects, b'Geometry')
    slots = [mats[node.props[1].split(b'\0')[0].decode()] for node in objects.elems if node.id == b'Material']
    indices = array(child(geometry, b'LayerElementMaterial'), b'Materials')
    uv0 = child(geometry, b'LayerElementUV')
    uv, uv_indices = array(uv0, b'UV'), array(uv0, b'UVIndex')
    vertices = array(geometry, b'Vertices')
    xs, ys, zs = vertices[::3], vertices[1::3], vertices[2::3]
    mid, front, base = (min(xs) + max(xs)) / 2, max(zs), min(ys)
    scale = height / (max(ys) - base)
    # Kit FBX has +Y up and +Z storefront. Turn both axes without mirroring.
    points = [(x + (mid - u)*scale, -54 + (w - front)*scale, .12 + (v - base)*scale)
              for u, v, w in zip(xs, ys, zs)]
    faces = iter(indices)
    corners, coords = [], []
    for vertex, tex in zip(array(geometry, b'PolygonVertexIndex'), uv_indices, strict=True):
        corners.append(points[vertex if vertex >= 0 else ~vertex])
        coords.append((uv[2*tex], uv[2*tex+1]))
        if vertex < 0:
            b.face(slots[next(faces)], corners, uv=coords)
            corners, coords = [], []


def build(b):
    export = Path(__file__).resolve().parent / 'Export'
    export.mkdir(exist_ok=True)
    with TemporaryDirectory() as tmp:
        folder = Path(tmp)
        _extract(folder, export)
        mats = {'MC_' + name + '_Mat': b.mat('Modern' + name, 0xffffff, rough=.59,
                                              texture='T_Modern' + name + '.png')
                for name in ALBEDO.values()}
        mats['MC_BuildingGlass_Mat'] = b.mat('ModernBuildingGlass', 0x1c2630, rough=.05, glass=True)
        mats['MC_UpperGlass_Mat'] = b.mat('ModernUpperGlass', 0x172129, rough=.06, glass=True)
        b.group('SM_Modern')
        for name, x, height in BUILDINGS.values():
            _building(b, folder / (name + '.fbx'), x, height, mats)
