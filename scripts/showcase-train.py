"""Build the standalone Acosta showcase coach from Skyway-200 running gear.
Run Blender --background --factory-startup --python-exit-code 1 --python scripts/showcase-train.py
Append -- --compact to export just the reduced graphics coach.
The procedural wrap and car numbers are applied at load time in showcase-train.js.
"""
import bpy
import sys
from pathlib import Path
from mathutils import Vector
from math import sin, cos, pi

if not bpy.app.background or bpy.data.filepath:
    raise RuntimeError("Run in a fresh background session")
bpy.ops.wm.read_factory_settings(use_empty=True)
root = Path(__file__).resolve().parents[1]
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'
scene.name = 'Acosta · JTA Skyway'
parts = {}
compact = '--compact' in sys.argv
white, navy, blue = 0xffffff, 0x002342, 0x007cd9
black, gasket, alloy, pewter = 0x10151b, 0x162029, 0xcdd4d6, 0x627687
lit, gold = 0xfff5d4, 0xf7b325
sides = [-1, 1]

# Model in Y-up metres. Face winding is set from an outward-facing vector.
def face(part, points, tint, out=None, smooth=False):
    if out is not None:
        a, b, c = map(Vector, points[:3])
        if (b-a).cross(c-a).dot(Vector(out)) < 0:
            points = points[::-1]
    ids, indices, faces = parts.setdefault(part, ({}, [], []))
    poly = []
    for x, y, z in points:
        key = (round(x,6), round(-z,6), round(y,6))
        poly.append(ids.setdefault(key, len(ids)))
    if len(set(poly)) == len(poly):
        indices.append(poly)
        faces.append((tint, smooth))

def ring(x, y, w, h, r=0, n=5):
    if not r:
        return [(x-w/2,y-h/2),(x+w/2,y-h/2),(x+w/2,y+h/2),(x-w/2,y+h/2)]
    points = []
    for i,(a,b) in enumerate([(-1,-1),(1,-1),(1,1),(-1,1)]):
        for j in range(n+1):
            u = pi+i*pi/2+j*pi/(2*n)
            points.append((x+a*(w/2-r)+r*cos(u), y+b*(h/2-r)+r*sin(u)))
    return points

def band(part, a, b, tint, normal=None, smooth=False):
    for i in range(len(a)):
        face(part, [a[i-1],b[i-1],b[i],a[i]],tint,normal,smooth)

def box(x,y,z,w,h,d,c,p='Satin',r=0):
    if compact:
        # Louvres and vent slats are too thin for their bevels or sides to
        # be seen from the map camera. Retain the face that catches the sun.
        if y > 4.5:
            face(p,[(u,y+h/2,v) for u,v in ring(x,z,w,d)],c,(0,1,0))
            return
        if h < .04 and y < .72:
            side = 1 if z > 0 else -1
            face(p,[(u,v,z+side*d/2) for u,v in ring(x,y,w,h)],c,(0,0,side))
            return
        r=0
    path=ring(x,z,w,d,r,3)
    a,b=([(u,y+t*h/2,v) for u,v in path] for t in sides)
    band(p,a,b,c)
    face(p,a,c,(0,-1,0))
    face(p,b,c,(0,1,0))

def pipe(start,end,r,c,p='Satin',n=10):
    if compact:
        n=4 if r < .08 else 8
    a,b=map(Vector,[start,end])
    v=(b-a).normalized()
    u=v.orthogonal().normalized()
    w=v.cross(u)
    points=[r*(u*cos(2*pi*i/n)+w*sin(2*pi*i/n)) for i in range(n)]
    low,high=([q+m for m in points] for q in (a,b))
    band(p,high,low,c,None,True)
    if compact and r < .08:
        return
    face(p,low,c,-v)
    face(p,high,c,v)

def pane(p,path,proj,tint,normal):
    face(p,[proj(u,v) for u,v in path],tint,normal)

# Preserve the wheel layout, traction unit and inter-car bellows of the
# original model. Chassis meets the running surface at y=0.
with bpy.data.libraries.load(str(root/'models'/'Skyway-200.blend')) as (_,to):
    to.meshes=['RunningGear']
mesh = to.meshes[0]
colors = mesh.color_attributes.get('Color')
for poly in mesh.polygons:
    pts=[]
    for vi in poly.vertices:
        x,z,y=mesh.vertices[vi].co
        pts.append((x*1.668, y*1.71, -z*1.53))
    tint=colors.data[poly.loop_start].color_srgb
    dark=tint[0] < .16
    face('Trim' if dark else 'Satin',pts,black if dark else 0x425363)
for s in sides:
    for x in [-5.36,5.36]:
        for d in sides:
            pipe((x+d*1.0,.49,s*1.42),(x+d*1.0,.49,s*1.5),.23,0x525a63)
            if compact: continue
            for k in range(6):
                v=k*pi/3
                u=x+d*1.0+.16*cos(v)
                y=.49+.16*sin(v)
                pipe((u,y,s*1.5),(u,y,s*1.515),.022,0x99a0ac,n=6)
    for x in [-2.45,-.82,.82,2.45]:
        box(x,.49,s*1.54,1.59,.72,.12,0x202932,'Trim')
        for i in range(8):
            box(x,.31+i*.055,s*1.609,1.37,.022,.035,0x3d4b58)
    for i in range(6):
        box(-8.12-.078*i,2.6,s*1.64,.045,3.24,.105,0x28343d,'Trim',.02)
box(-.12,.89,0,15.8,.18,3.45,gasket,'Trim',.26)
box(-8.09,2.59,0,.04,3.22,3.63,black,'Trim')

# The rake of the windshield continues into the roof. The side sheet
# terminates just before the radius of the cab cheeks.
rows = [
    (.64,8.05,1.69,.42),(.74,8.20,1.78,.46),(.90,8.28,1.85,.49),
    (1.03,8.30,1.89,.50),(1.20,8.30,1.89,.50),(1.86,8.30,1.89,.50),
    (3.89,7.36,1.89,.50),(3.98,7.31,1.884,.50),(4.09,7.23,1.846,.52),
    (4.20,7.11,1.765,.55),(4.29,6.99,1.63,.55),(4.34,6.84,1.42,.55),
    (4.36,6.74,1.22,.55)]
def horseshoe(y,x,w,r):
    points=[(-8.10,y,-w)]
    for s in sides:
        for i in (range(13) if s<0 else reversed(range(13))):
            a=i*pi/24
            points.append((x-r+r*sin(a),y,s*(w-r+r*cos(a))))
    points.append((-8.10,y,w))
    return points

for a,b in zip(rows,rows[1:]):
    lo,hi=horseshoe(*a),horseshoe(*b)
    for i in range(1,len(lo)-2):
        if i==13 and a[0]==1.86: continue
        face('Enamel',[lo[i],hi[i],hi[i+1],lo[i+1]],blue,None,True)
    for s in sides:
        x0, x1 = a[1]-a[3], b[1]-b[3]
        for left,right in [(-8.1,-5.79),(-3.79,3.79),(5.79,None)] if a[0]>=1.03 and b[0]<=3.89 else [(-8.1,None)]:
            if a[0]==1.86: continue
            pts=[(left,a[0],s*a[2]),(right or x0,a[0],s*a[2]),
                 (right or x1,b[0],s*b[2]),(left,b[0],s*b[2])]
            face('Wrap',pts,white,(0,0,s),True)
face('Satin',horseshoe(*rows[-1]),0xe6e8e7,(0,1,0))
face('Trim',horseshoe(*rows[0]),black,(0,-1,0))

for s in sides:
    normal=(0,0,s)
    def plane(offset):
        return lambda x,y:(x,y,s*(1.89+offset))
    def window(outline, corners, center):
        p=[plane(0)(x,y) for x,y in outline]
        cx,cy=center
        q=[plane(.005)(x*.942+cx*.058,y*.941+cy*.059) for x,y in outline]
        # Join the rounded rebate to the rectangular opening.
        for i in range(4):
            corner=plane(0)(*corners[i])
            for j in range(i*6,i*6+5):
                face('Wrap',[corner,p[j],p[j+1]],white,normal)
            k=(i+1)%4
            face('Wrap',[corner,p[i*6+5],p[k*6],plane(0)(*corners[k])],white,normal)
        band('Trim',p,q,black,normal)
        face('Windows',q,0x294361,normal)
    for l,r in [(-8.1,-5.79),(-3.79,3.79),(5.79,7.8)]:
        if l>5:
            path=ring(6.795,2.875,1.78,1.86,.155)
            outline=[(x-(y-1.86)*.470*(x-5.79)/2.01,y) for x,y in path]
            window(outline,[(l,1.86),(r,1.86),(6.86,3.89),(l,3.89)],(6.59,2.87))
        else:
            window(ring((l+r)/2,2.875,r-l-.16,1.86,.145),ring((l+r)/2,2.875,r-l,2.03),((l+r)/2,2.875))
    for x in [-1.85,0,1.85]:
        box(x,2.88,s*1.89,.068,1.80,.039,black,'Trim')
        box(x,2.88,s*1.911,.019,1.79,.006,0x445466)
    # Thin vinyl extends onto the glass at the crowns of the two towers.
    for u,y,w,h in [(-.01,1.99,.68,.38),(-.01,2.24,.46,.12),
                    (-.01,2.3425,.32,.085),(-.01,2.41,.144,.05),
                    (-.01,2.4825,.019,.095)]:
        pane('Wrap',ring(u,y,w,h),plane(.032),white,normal)
    pane('Wrap',[(1.23,1.81),(1.70,1.81),(1.70,2.235),(1.23,2.09)],plane(.032),white,normal)
    box(-.64,.942,s*1.86,14.82,.043,.055,0x87cefa)
    box(-.68,3.94,s*1.887,14.74,.019,.023,0x8bdaff)
    for x in [-4.79,4.79]:
        box(x,1.001,s*1.879,2.11,.065,.17,alloy)
        box(x,1.034,s*1.84,2,.008,.032,gold,'Cabin')
        for d in sides:
            box(x+d*1.022,2.47,s*1.85,.056,2.9,.11,black,'Trim')
            pipe((x+d*1.07,1.03,s*1.57),(x+d*1.07,3.88,s*1.57),.029,gold)
            # Each moving leaf carries its own part of the wrap at rest.
            leaf='Panel%d%d'%(s,d)
            glass='Pane%d%d'%(s,d)
            u=x+.5*d
            box(u,1.49,s*1.939,.995,.913,.036,white,leaf)
            box(u,3.774,s*1.939,.995,.215,.036,white,leaf)
            for j in sides:
                box(u+.45*j,2.806,s*1.939,.095,1.727,.036,white,leaf)
                box(u+.396*j,2.81,s*1.948,.055,1.72,.024,black,leaf)
            box(u-.485*d,2.45,s*1.957,.037,2.83,.018,gasket,leaf)
            pane(glass,ring(u,2.806,.79,1.735),plane(.057),0x2a4767,normal)
            box(u,1.983,s*1.948,.79,.075,.024,black,leaf)
            box(u,3.634,s*1.948,.79,.075,.024,black,leaf)
            box(u-d*.31,1.831,s*1.958,.093,.048,.025,0x8594a2,leaf)
        box(x,3.977,s*1.892,.33,.067,.043,gasket,'Trim')
        box(x,3.98,s*1.918,.255,.033,.012,gold,'Lamps')

# Brushed roof hatch, twin ventilator cassettes, louvres and drain channels.
for s in sides:
    box(-.60,4.337,s*1.42,14.51,.033,.08,0x667580)
    box(-.60,4.36,s*1.40,14.46,.042,.035,alloy)
for x in [-6.13,-2.27,0,2.27,6.13]:
    box(x,4.36,0,.021,.014,2.73,pewter)
for x in [-4.2,4.2]:
    box(x,4.38,0,3.34,.055,2.25,0x425264,r=.087)
    box(x,4.44,0,3.31,.097,2.23,alloy,r=.084)
    for s in sides:
        ux=x+s*.799
        box(ux,4.488,0,1.466,.013,1.92,black,'Trim',.06)
        for k in range(23):
            box(ux+(k-11)*.062,4.51,0,.025,.029,1.85,0x788792)
        for k in range(3):
            box(ux,4.525,(k-1)*.70,1.46,.018,.025,alloy)
box(-.16,4.397,0,3.40,.065,1.95,0xefece6,r=.1)

# Cabin fittings are visible through the smoked glazing and open doors.
box(-.4,1.013,0,15.31,.03,3.76,0x50555a,'Cabin')
box(-.68,3.953,0,14.8,.127,3.63,0xebe9de,'Cabin')
for s in sides:
    box(-.31,3.872,s*.948,14.93,.024,.089,lit,'Lamps')
    for x in [-6.75,-3.02,-2.23,-1.44,-.65,.14,.93,1.72,2.51,6.1]:
        box(x,1.486,s*1.331,.735,.168,.76,0x256288,'Cabin',.084)
        box(x,1.856,s*1.67,.74,.718,.123,0x266a90,'Cabin',.056)
        box(x,1.232,s*1.47,.08,.42,.45,pewter)
    for x in [-6.08,-3.24,0,3.24,6.08]:
        pipe((x,1.03,s*.87),(x,3.84,s*.87),.026,alloy)
    pipe((-7.86,3.2,s*.87),(6.23,3.2,s*.87),.026,alloy)
    for i in range(16):
        if compact and i % 2: continue
        x=i*.8-6.35
        pipe((x,3.2,s*.87),(x,3.02,s*.87),.014,black,'Trim')
        pipe((x-.085,2.91,s*.87),(x+.085,2.91,s*.87),.018,gold)
        for d in sides:
            pipe((x+.085*d,2.91,s*.87),(x,3.02,s*.87),.013,gold)

# Wraparound windscreen, segmented LED ribbons and articulated wiper.
def cab(offset):
    return lambda z,y:(8.30-.94*(y-1.86)/2.03+offset,y,-z)
forward=(1,.45,0)
outer=ring(0,2.933,2.79,2.318,.249)
inner=ring(0,2.932,2.654,2.131,.208)
band('Trim',[cab(.014)(*v) for v in outer],[cab(.025)(*v) for v in inner],black,forward)
for s in sides:
    # Back the rounded corners with the same rubber seal.
    pane('Trim',[(1.39*s,1.86),(1.13*s,1.86),(1.39*s,2.14)],cab(.006),black,forward)
    pane('Trim',[(1.39*s,3.89),(1.13*s,3.89),(1.39*s,3.61)],cab(.006),black,forward)
def pane_point(u,y):
    return cab(.027+.039*(1-(u/1.327)**2))(-u,y)
def sill(u):
    return 2.074-(.208**2-max(0,abs(u)-1.119)**2)**.5
for i in range(36):
    u,v=[1.327*(k/18-1) for k in (i,i+1)]
    face('Shield',[pane_point(u,sill(u)),pane_point(v,sill(v)),pane_point(v,3.461),pane_point(u,3.461)],
         0x284563,forward,True)
box(7.47,1.46,0,1.06,1.02,2.88,0x374045,'Cabin',.16)
box(7.48,1.976,0,1.23,.079,2.89,0x1a2834,'Trim',.16)
for s in sides:
    box(7.18,2.031,s*.9,.46,.05,.78,0x455765,'Cabin',.065)
    box(7.181,2.058,s*.9,.425,.014,.74,0x19232c,'Trim',.065)
    for i in range(12):
        if compact: break
        box(7.181,2.067,s*.90+i*.055-.315,.36,.012,.01,0x64747f)
    pipe((6.57,1.016,s*1.38),(6.57,3.92,s*1.38),.042,pewter)
    pipe((6.57,2.15,s*1.38),(6.57,2.15,s*.4),.032,alloy)
box(6.57,2.15,0,.03,.055,.85,alloy)
box(6.52,3.62,0,.08,.51,3.71,black,'Trim')
box(-7.95,2.43,0,.12,2.86,1.72,pewter,'Cabin',.035)
box(-7.87,2.84,0,.04,1.58,1.5,0x142938,'Cabin')
pane('Trim',ring(0,3.687,2.69,.682,.095),cab(.073),0x09131d,forward)
for a,b,r,c in [((-.19,1.86),(.42,2.65),.028,gasket),
                 ((-.085,1.85),(.49,2.67),.018,pewter),
                 ((.42,2.65),(.72,2.74),.025,black),
                 ((.126,2.17),(1.023,3.24),.025,black)]:
    pipe(cab(.08)(*a),cab(.08)(*b),r,c,'Trim')
for s in sides:
    for h,c,o in [(.118,black,.0),(.080,pewter,.014),(.061,lit,.023)]:
        p=[(.65*s,1.33-h),(.83*s,1.33+h),(1.47*s,1.387+h),(1.46*s,1.387-h)]
        pane('Lamps' if c==lit else 'Trim',p,lambda z,y:(8.313+o,y,z),c,(1,0,0))
    for i in range(5):
        box(8.339,1.355+i*.009,s*(.852+.13*i),.019,.133,.011,0x294c64,'Trim')
    box(8.276,1.063,s*.986,.106,.057,.98,0x092b4c,'Trim')
box(8.294,.837,0,.15,.43,1.47,black,'Trim')
box(8.388,.835,0,.197,.34,.909,pewter)
box(8.484,.835,0,.068,.228,.757,black,'Trim')
for x in range(10):
    box(8.522,.835,(x-4.5)*.061,.037,.155,.014,pewter)
for s in sides:
    for d in sides:
        pipe((8.486,.835+s*.137,.399*d),(8.506,.835+s*.137,.399*d),.021,alloy,n=6)

for name,(vertices,indices,faces) in parts.items():
    geo=bpy.data.meshes.new(name)
    geo.from_pydata(list(vertices),[],indices)
    geo.update()
    colors=geo.color_attributes.new(name='Paint',type='BYTE_COLOR',domain='CORNER')
    for poly,(color,smooth) in zip(geo.polygons,faces):
        rgba=tuple(((color>>shift)&255)/255 for shift in [16,8,0])+(1.,)
        for i in poly.loop_indices:
            colors.data[i].color_srgb=rgba
        poly.use_smooth=smooth
    mat=bpy.data.materials.new(name)
    mat.use_nodes=True
    shader=mat.node_tree.nodes.get('Principled BSDF')
    attr=mat.node_tree.nodes.new('ShaderNodeVertexColor')
    attr.layer_name='Paint'
    mat.node_tree.links.new(attr.outputs['Color'],shader.inputs['Base Color'])
    shader.inputs['Roughness'].default_value=.25 if name in ('Shield','Enamel','Wrap') else .45
    geo.materials.append(mat)
    obj=bpy.data.objects.new(name,geo)
    scene.collection.objects.link(obj)
    obj.select_set(True)
bpy.context.view_layer.update()
filename = 'skyway-compact.glb' if compact else 'showcase-train.glb'
bpy.ops.export_scene.gltf(filepath=str(root/'public'/filename), export_format='GLB',
    use_selection=True, export_vertex_color='ACTIVE',export_cameras=False,export_lights=False)
if not compact:
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(root/'models'/'Showcase-102.blend'),compress=True)
