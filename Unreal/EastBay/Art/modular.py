"""South-side infill from the licensed ZID Modular City Street Pack.

Run through Art/export.py. Unity's package stays in its local download cache.
Only the selected mesh data and its original albedos enter the private build.
"""
from math import cos, sin, pi
from pathlib import Path
from tempfile import TemporaryDirectory
import tarfile

MODULES = (
    'GF_CafeArch_4m', 'GF_CafeArchDoor_4m', 'GF_Storefront_4m', 'GF_DoubleEntrance_4m',
    'UF_Brick2Win_4m', 'UF_Arch2Win_4m', 'SideWall_GF_4x4', 'SideWall_UF_4x3m2',
    'Cornice_Parapet_4m', 'Roof_FlatGravel_4x4', 'Awning_Shop_4m', 'Rooftop_HVAC_Unit',
    'ShopInterior_Cafe_Set', 'ShopInterior_Set', 'WindowInterior_Set',
)
STREET = ('NewspaperBox_Pair', 'Mailbox_DropBox', 'TrashBin_CastIron')


def read_pack():
    cache = Path.home() / 'Library/Unity/Asset Store-5.x/ZID'
    archive = next(cache.glob('*/Modular City Street Pack.unitypackage'), None)
    if archive is None:
        raise FileNotFoundError('Download Modular City Street Pack in Unity before exporting this scene')
    required = {'SM_Bldg_'+n+'.fbx' for n in MODULES} | {'SM_Prop_'+n+'.fbx' for n in STREET}
    with tarfile.open(archive, 'r:gz') as package:
        # Unity folders are GUIDs. Handle packages that append a newline and
        # version marker to the pathname. Never execute scripts from the pack.
        paths = {}
        for entry in package:
            if entry.name.endswith('/pathname'):
                name = Path(package.extractfile(entry).read().decode().splitlines()[0]).name
                if name in required or name.endswith('_Albedo.png'):
                    paths[entry.name.rsplit('/',1)[0]+'/asset'] = name
        missing = required - set(paths.values())
        if missing:
            raise ValueError(f'Missing street meshes: {sorted(missing)}')
        return {paths[e.name]: package.extractfile(e).read() for e in package if e.name in paths}


def load_geometry(assets):
    import bpy
    meshes = {}
    with TemporaryDirectory() as tmp:
        for name, data in assets.items():
            if not name.endswith('.fbx'):
                continue
            path = Path(tmp) / name
            path.write_bytes(data)
            bpy.ops.import_scene.fbx(filepath=str(path), use_image_search=False)
            objects = list(bpy.context.selected_objects)
            for obj in objects:
                if obj.type != 'MESH':
                    continue
                mesh = obj.data
                mesh.calc_loop_triangles()
                uv = mesh.uv_layers[0].data
                vertices = [tuple(obj.matrix_world @ v.co) for v in mesh.vertices]
                materials = [slot.name.split('.')[0].removeprefix('M_') for slot in obj.material_slots]
                faces = [(materials[f.material_index], tuple(f.vertices),
                          [tuple(uv[i].uv) for i in f.loops]) for f in mesh.loop_triangles]
                meshes[obj.name.removeprefix('SM_')] = vertices, faces
            for obj in objects:
                bpy.data.objects.remove(obj,do_unlink=True)
    return meshes


def build(b):
    assets = read_pack()
    models = load_geometry(assets)
    output = Path(__file__).resolve().parent / 'Export'
    output.mkdir(exist_ok=True)
    textures = {name[2:].rsplit('_',2)[0]: data for name,data in assets.items()
                if name.endswith('_Albedo.png')}
    materials = {}
    aliases = {'Building_Window_Frame': 'Building_Window_Interior',
               'Storefront_Goods_Cafe': 'Storefront_Cafe'}

    def paint(name, navy):
        key = aliases.get(name,name)
        if navy:
            if key == 'Building_Classic_Wall':
                key = 'Building_Brownstone_Wall'
            if key in ('Storefront_Awning','Storefront_Trim'):
                key += '_Navy'
        if key not in materials:
            filename = 'T_Modular_'+key+'.png'
            file = output/filename
            if not file.exists() or file.read_bytes() != textures[key]:
                file.write_bytes(textures[key])
            window = key == 'Storefront_Glass'
            metal = key.endswith(('_Metal','_Brass','_Iron'))
            rough = .09 if window else .32 if metal else .69
            materials[key] = b.mat('Modular_'+key,0xffffff,rough,.54 if metal else 0,
                                   glass=window,texture=filename)
        return materials[key]

    def place(name,x,y,z=.15,angle=pi,navy=False):
        pts, faces = models[name]
        c,s = round(cos(angle)),round(sin(angle))
        coords = [(x+c*u-s*v,y+s*u+c*v,z+h) for u,v,h in pts]
        slots = {key:paint(key,navy) for key in sorted({f[0] for f in faces})}
        for key,indices,uv in faces:
            b.face(slots[key],[coords[i] for i in indices],uv=uv)

    # Pack facades face -Y. Turn them toward the north sidewalk and fit
    # the corresponding recessed display or blind behind each glass plane.
    paving = b.mat('Modular_Forecourt',0xffffff,.76,texture='T_Pavement.png')
    for cx,y,upper,navy in [(-34,-33,2,False),(-18,-33.8,1,True)]:
        top = .15+4+upper*3.2
        # Continue the street's slab joints from the existing sidewalk
        # (-20.7 - 4.71 metres) to each recessed threshold.
        step = (-25.41-y)/5
        for col in range(6):
            for row in range(5):
                b.box(paving, (cx+col*2-5, y+(row+.5)*step, .106),
                      (1.991,step-.01,.088),.005)
        for col in (-1,0,1):
            x = cx+4*col
            if navy:
                kind = 'GF_Storefront_4m' if col else 'GF_DoubleEntrance_4m'
                display = 'ShopInterior_S_Room_Books' if col<0 else 'ShopInterior_S_Room_Antiques'
            else:
                kind = 'GF_CafeArch_4m' if col else 'GF_CafeArchDoor_4m'
                display = 'ShopInterior_Cafe_A' if col<0 else 'ShopInterior_Cafe_B'
            place('Bldg_'+kind,x,y,navy=navy)
            if col:
                place('Bldg_'+display,x,y,navy=navy)
                place('Bldg_Awning_Shop_4m',x,y,3.44,navy=navy)
            for level in range(upper):
                z = 4.15+level*3.2
                kind = 'UF_Arch2Win_4m' if level==upper-1 else 'UF_Brick2Win_4m'
                place('Bldg_'+kind,x,y,z,navy=navy)
                for side in (-1,1):
                    blind = 'F_BlindHalf' if (level+col+side)%3 else 'B_CurtainsOpen'
                    place('Bldg_WinInterior_'+blind,x+.83*side,y,z+.614)
            place('Bldg_Cornice_Parapet_4m',x,y,top,navy=navy)
            for row in (2,6,10):
                place('Bldg_Roof_FlatGravel_4x4',x,y-row,top)
        for row in (2,6,10):
            for x,d,a in [(cx-6,y-row,-pi/2),(cx+6,y-row,pi/2),(cx+row-6,y-12,0)]:
                place('Bldg_SideWall_GF_4x4',x,d,.15,a,navy)
                for level in range(upper):
                    place('Bldg_SideWall_UF_4x3m2',x,d,4.15+level*3.2,a,navy)
        place('Bldg_Rooftop_HVAC_Unit',cx+1.9,y-4,top+.055)

    # Tuck the boxes between the boulevard trees, out of the walking lane.
    for x,prop in [(5.3,'NewspaperBox_Pair'),(23.3,'Mailbox_DropBox'),
                   (35.2,'TrashBin_CastIron'),(48.3,'NewspaperBox_Pair'),
                   (64.3,'TrashBin_CastIron')]:
        place('Prop_'+prop,x,-3.91)
