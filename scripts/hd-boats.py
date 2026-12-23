"""Build the close-up fleet from the editable game boats.
Blender --background --factory-startup --python-exit-code 1 --python scripts/hd-boats.py
"""
from math import sin, cos, pi
from pathlib import Path
import bpy
from mathutils import Vector

if not bpy.app.background or bpy.data.filepath:
    raise RuntimeError('Use a fresh headless Blender session')
root = Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'
with bpy.data.libraries.load(str(root/'models'/'Skyway-Boats.blend')) as (src, dest):
    dest.objects = ['ferry', 'sail', 'taxi']

# Source coordinates are in map units. Here, the wheelhouse doors are
# 3.3 m tall, guardrails 1.25 m and helm wheels 1.24 m across.
size = .59
enamel, pearl, dark, rubber = 0xf2f1e9, 0xcbd3d6, 0x162b39, 0x141b21
nickel, steel, teak, gold = 0xc4c9cc, 0x7d8789, 0x9b6b47, 0xcba06a
glazing, orange = 0x193141, 0xc74228
sides = (-1,1)
palette = {
    0xfffdf3:enamel, 0xe0e8eb:pearl, 0x172534:rubber, 0x123455:dark,
    0xaabdc8:nickel, 0x607688:steel, 0xe4dbbe:0xb39f82, 0xb67849:teak,
    0x357ea4:0x386074, 0x102d47:glazing, 0x2a5878:0x274155,
    0xed6d47:0x9e392b, 0x236ed3:0x183c65, 0xffad1f:0xdb8e12,
}
finishes = {'Hull':(.31,.08), 'Metal':(.21,.72), 'Glass':(.085,.31), 'Cloth':(.72,0), 'Lights':(.21,0)}
materials = {}
for label, (rough, metal) in finishes.items():
    material = bpy.data.materials.new(label)
    if bpy.app.version < (5,0,0):
        material.use_nodes = True
    nodes = material.node_tree.nodes
    shader = nodes.get('Principled BSDF')
    attr = nodes.new('ShaderNodeVertexColor')
    attr.layer_name = 'Paint'
    material.node_tree.links.new(attr.outputs['Color'],shader.inputs['Base Color'])
    shader.inputs['Roughness'].default_value = rough
    shader.inputs['Metallic'].default_value = metal
    materials[label] = material


def panel(points, paint, finish='Hull'):
    vertices, faces, colors = parts.setdefault(finish, ({},[],[]))
    indices = []
    for x,y,z in points:
        key = (round(size*x,5),round(-size*z,5),round(size*y,5))
        idx = vertices.setdefault(key,len(vertices))
        if idx not in indices:
            indices.append(idx)
    # Adjacent lengths of handrail share an end cap after welding.
    key = (finish,tuple(sorted(indices)))
    if len(indices) > 2 and key not in seen:
        seen.add(key)
        faces.append(indices)
        colors.append(paint)


def tube(a,b,radius,paint=nickel,finish='Metal',n=8):
    a, b = Vector(a), Vector(b)
    axis = (b-a).normalized()
    u = axis.orthogonal().normalized()*radius
    v = axis.cross(u)
    ring = [u*cos(2*pi*k/n)+v*sin(2*pi*k/n) for k in range(n)]
    for i, d in enumerate(ring):
        c = ring[i-1]
        panel([a+c,a+d,b+d,b+c],paint,finish)
    panel([a+d for d in reversed(ring)],paint,finish)
    panel([b+d for d in ring],paint,finish)


def box(x,y,z,w,h,d,paint,finish='Hull'):
    center = Vector((x,y,z))
    axes = [Vector((w*.5,0,0)),Vector((0,h*.5,0)),Vector((0,0,d*.5))]
    for i,n in enumerate(axes):
        a,b = axes[i-2],axes[i-1]
        for s in sides:
            p = center+n*s
            panel([p+b+a*s,p+b-a*s,p-b-a*s,p-b+a*s],paint,finish)


def lines(path,radius,paint=nickel,finish='Metal'):
    for a,b in zip(path,path[1:]):
        tube(a,b,radius,paint,finish,6)


def hull(source):
    # Make an interpolated waterline through the source's original stations
    # instead of leaving a faceted bow. The transom remains hard-edged.
    def spline(points):
        pts = [points[0],*points,points[-1]]
        result = []
        for p,q,r,s in zip(pts,pts[1:],pts[2:],pts[3:]):
            for t in (0,.25,.5,.75):
                result.append(q+.5*t*((r-p)+t*((2*p-5*q+4*r-s)+t*(3*(q-r)+s-p))))
        return result+[points[-1]]
    def section(p):
        ring = [Vector((x,h,-z)) for x,z,h in (source.vertices[i].co for i in source.polygons[p].vertices)]
        return spline(ring[:10])+spline(ring[10:])
    # Polygon 140 closes the keel. Polygon 141 caps the deck. Rebuild the
    # intermediate strakes from the top vertices of each row of side faces.
    def row(level):
        pts = []
        for j in range(20):
            face = source.polygons[level*20+j]
            x,z,y = source.vertices[face.vertices[2]].co
            pts.append(Vector((x,y,-z)))
        return spline(pts[:10])+spline(pts[10:])
    rings = [section(140)]+[row(i) for i in range(7)]
    finish = {'ferry':0x1e4a58, 'taxi':0xe5a129, 'sail':0x183450}[kind]
    colors = [0x1a2228,dark,0xf2ece1,finish,gold,rubber,pearl]
    for i,(a,b) in enumerate(zip(rings,rings[1:])):
        for j in range(len(a)):
            panel([a[j-1],b[j-1],b[j],a[j]],colors[i])
    panel(rings[0],rubber)
    panel(rings[-1][::-1],pearl)
    base=section(163)
    panel(base,0xb7a385)
    for i,p in enumerate(base):
        q=base[i-1]
        panel([q,p,p-Vector((0,.06,0)),q-Vector((0,.06,0))],teak)


def refit(source):
    hull(source)
    colors = source.color_attributes.active_color
    for poly in list(source.polygons)[164:]:
        c = colors.data[poly.loop_start].color_srgb
        original = sum(round(c[i]*255) << (16-8*i) for i in range(3))
        pts = [(x,y,-z) for x,z,y in (source.vertices[i].co for i in poly.vertices)]
        paint = palette.get(original, original)
        finish = 'Hull'
        if original in (0x102d47,0x2a5878):
            finish = 'Glass'
        elif original in (0xaabdc8,0x607688):
            finish = 'Metal'
        elif kind == 'sail' and min(p[1] for p in pts) > 8 and poly.area > .19:
            finish = 'Cloth'
        elif original in (0x31dd9d,0xf54826) and abs(poly.center.x-({'ferry':18.25,'taxi':13.35,'sail':4.62}[kind])) < .8:
            finish = 'Lights'
        panel(pts,paint,finish)


def wipers(nose,base,height,half):
    # Paired wipers on the raked wheelhouse glass.
    def point(t,z):
        return (nose-.17*t*height+.106,base+t*height,z*half)
    for side in sides:
        tube(point(.3,side*.46),point(.57,side*.21),.041,rubber)
        tube(point(.34,side*.12),point(.84,side*.29),.047,rubber)
    for t in [.29,.93]:
        for side in sides:
            end = point(t,side)
            tube(point(t,0),end,.063,rubber)


def canister(x,y,z):
    # A fiberglass life raft pod, webbing straps and cradle.
    box(x,y+.102,z,3.1,.19,1.45,steel,'Metal')
    h=y+.98
    tube((x-1.75,h,z),(x+1.75,h,z),.84,pearl,'Hull',16)
    for side in sides:
        tube((x+side*1.75,h,z),(x+side*1.83,h,z),.73,enamel,'Hull',16)
        tube((x+side*1.06,h,z),(x+side*1.25,h,z),.876,dark,'Hull',16)
        box(x,h+.05,z+side*.84,1.25,.35,.045,orange)


def enhancements():
    if kind == 'ferry':
        wipers(18.31,12.05,5.53,4.43)
        for side in sides:
            # Twin solar arrays on the forward roof and rescue equipment.
            z=side*3.91
            box(12.86,18.53,z,7.08,.23,4.22,nickel,'Metal')
            for i in range(6):
                for j in range(3):
                    box(9.98+i*1.15,18.677,z+(j-1)*1.33,1.096,.066,1.268,0x173047,'Glass')
            canister(-21.5,14.11,side*1.32)
            # Cables, antennae and a recessed pilothouse rub rail.
            lines([(14.1,12.4,side*6.94),(-3.1,12.4,side*6.94),(-3.57,12.4,side*6.52)],.093)
            tube((-2.08,18.29,side*5.52),(-2.8,25.3,side*5.52),.052)
            lines([(9.7,22.4,side*2.63),(8.7,21.9,side*3.72),(8.7,24.61,0)],.028)
            for x in [-24.43,-21,-18,-14,-10,-6,-2,2,6,10,14]:
                box(x,11.53,side*9.601,.7,.185,.05,0xffdb95,'Lights')
            for x in [-10,-3,3]:
                box(x,10.15,side*8.7,4.5,.21,.11,nickel,'Metal')
            for x in [-6.5,-3.9]:
                tube((x,12.02,side*5.45),(x,12.84,side*5.45),.105)
        tube((8.7,24.88,0),(8.7,25.25,0),.196,0xfff4cc,'Lights')
        box(8.7,23.96,0,.53,.42,7.45,enamel)
    if kind == 'taxi':
        wipers(17.1,3.74,5.7,2.8)
        for side in sides:
            for x in (-15,-9,-3,3,9):
                box(x,9.333,side*5.71,1.47,.077,.365,0xffdfa2,'Lights')
            for x in (-16,-2,7):
                z=side*7.78
                tube((x,1.35,z),(x,3.37,z),.38,0x20303c,'Hull',10)
                tube((x,3.37,z),(x,5.83,side*7.07),.039,teak,'Hull')
            tube((-21.5,3.79,side*.44),(-21.5,4.47,side*.44),.08)
        box(13.88,12.83,0,.49,.37,4.5,enamel)
        tube((15.3,10.71,0),(15.3,14.66,0),.044)
        tube((15.3,14.53,0),(15.3,14.9,0),.126,0xffefac,'Lights')
    if kind == 'sail':
        for side in sides:
            lines([(-18.82,3.32,side*2.14),(-16.94,9.37,6.03),(-12.28,3.64,side*2.5)],.033,teak,'Hull')
            lines([(.61,31,0),(-2.67,5.26,side*3.42),(-8.2,4.77,side*3.16)],.043)
            tube((.6,23.46,4.18*side),(.6,23.46,4.56*side),.10,0xfff4dc,'Lights')
            for x in (-3.4,-2.2,-1,.2,1.4):
                tube((x,5.26,side*3.13),(x,5.62,side*3.13),.064)
            tube((-3.67,5.62,side*3.13),(1.66,5.62,side*3.13),.092,teak,'Hull')
            for i in range(5):
                box(-12.37,4.11,(2.85+.206*i)*side,9.2,.03,.038,0x503c2c)
        for i in range(6):
            box(-8.11,3.09+.328*i,0,.052,.052,2.35,0x583622)
        # Topstitched mainsail panels follow the curvature of the canvas.
        for t in [.28,.526,.745,.83,.88]:
            seam=[]
            for u in [0,.15,.34,.55,.77,.96,1]:
                p=Vector((.28,41.2,.09)).lerp(Vector((.16,9.69,0)).lerp(Vector((-16.54,9.69,5.89)),u),t)
                p.z += 2.62*sin(pi*u)*sin(pi*.655*t)+.048
                seam.append(p)
            lines(seam,.018,0xaaa9a0,'Cloth')


for original in dest.objects:
    kind = original.name
    seen = set()
    parts = {}
    refit(original.data)
    enhancements()
    for layer,(verts,faces,tints) in parts.items():
        name = kind+'_'+layer
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(list(verts),[],faces)
        mesh.update()
        if mesh.validate(verbose=True):
            raise ValueError('Invalid fleet geometry: '+name)
        paint = mesh.color_attributes.new(name='Paint',type='BYTE_COLOR',domain='CORNER')
        for poly,tint in zip(mesh.polygons,tints):
            rgba = tuple(((tint>>k)&255)/255 for k in [16,8,0])+(1.,)
            for i in poly.loop_indices:
                paint.data[i].color_srgb = rgba
            poly.use_smooth = True
        mesh.set_sharp_from_angle(angle=.47 if layer=='Glass' else 1.1)
        mesh.materials.append(materials[layer])
        obj = bpy.data.objects.new(name,mesh)
        scene.collection.objects.link(obj)
        print(name, sum(len(f)-2 for f in faces),'triangles')
bpy.context.view_layer.update()
bpy.ops.export_scene.gltf(filepath=str(root/'public'/'river-fleet.glb'),export_format='GLB',
    export_vertex_color='ACTIVE',export_cameras=False,export_lights=False)
for obj in scene.objects:
    obj.location.y = {'ferry':0,'taxi':-18,'sail':14}[obj.name.split('_')[0]]
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(root/'models'/'River-Fleet.blend'),compress=True)
