"""Build the Skyway 200 series in a fresh Blender background process.

blender --background --factory-startup --python-exit-code 1 --python scripts/train.py
The GLB contains one car. The game couples a second instance in reverse.
"""
import bpy
from math import pi, sin, cos
from pathlib import Path
from mathutils import Vector

if not bpy.app.background or bpy.data.filepath:
    raise RuntimeError("Use a new background process, outside any open project")
root = Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.name = "First Coast • Skyway 200"
scene.render.engine = 'CYCLES'
scene.unit_settings.system = 'METRIC'
scene.unit_settings.scale_length = 1.0
# Input in diorama units, three units to a metre. Design in Three's Y-up axes.
white, silver, edge, trim = 0xF9FBFD, 0xCEDBE4, 0x90A5B7, 0x677C8D
blue, azure, aqua, navy = 0x0960BD, 0x148CE0, 0x19DBC7, 0x102E52
rubber, chassis, window, glare = 0x112030, 0x32455B, 0x102C4D, 0x2E5475
gold, glow = 0xFFAE27, 0xFFFCD2
doors = (-8.4, 8.4)
floor_y, header_y, half_opening = 1.50, 7.32, 1.90
pieces = {}
def part(name):
    global pts, faces, colors
    pts, faces, colors = pieces.setdefault(name, ([], [], []))
def face(points, tint, normal=None):
    if normal is not None:
        a, b, c = map(Vector, points[:3])
        if (b-a).cross(c-a).dot(Vector(normal)) < 0:
            points = points[::-1]
    first = len(pts)
    pts.extend((x/3, -z/3, y/3) for x,y,z in points)
    faces.append(tuple(range(first, len(pts))))
    colors.append(tint)
def flank(left, right):
    """Solid intervals on either side of the two sliding doorways."""
    for x in doors:
        if left < x-half_opening:
            yield left, min(right,x-half_opening)
        left = max(left,x+half_opening)
    if left < right:
        yield left,right

def split_panel(a, b, c, d, tint):
    # Side bands taper towards the nose. Follow each band's original edges
    # and split the lower skirt at the height of the vestibule floor.
    if a[0] > d[0]:
        a,b,c,d = d,c,b,a
    normal = (0,0,a[2])
    if a[1] < floor_y:
        t = (floor_y-a[1])/(b[1]-a[1])
        def at_sill(p, q):
            return tuple(v+t*(w-v) for v,w in zip(p,q))
        l, r = at_sill(a,b), at_sill(d,c)
        face([a, l, r, d], tint, normal)
        a,d = l,r
    for (x0,x1),(u0,u1) in zip(flank(a[0],d[0]), flank(b[0],c[0])):
        face([(x0,a[1],a[2]), (u0,b[1],b[2]), (u1,c[1],c[2]), (x1,d[1],d[2])], tint, normal)

def loft(rings, tints, ends=None, openings=False):
    for a,b,t in zip(rings, rings[1:], tints):
        for j in range(len(a)):
            i = j-1
            if openings and a[i][1] < header_y and b[i][1] > floor_y and abs(a[i][2]-a[j][2]) < 1e-6:
                split_panel(a[i], b[i], b[j], a[j], t)
            else:
                face([a[i], b[i], b[j], a[j]], t)
    if ends:
        face(rings[0], ends[0], (0,-1,0))
        face(rings[-1], ends[1], (0,1,0))
def rect(x,z,l,w,r=0):
    if not r:
        return [(x-l/2,z-w/2),(x+l/2,z-w/2),(x+l/2,z+w/2),(x-l/2,z+w/2)]
    corners = []
    for i, (sx, sz) in enumerate([(-1,-1),(1,-1),(1,1),(-1,1)]):
        for angle in (0, pi/4,pi/2):
            a = pi + i*pi/2 + angle
            corners.append((x + sx*(l/2-r) + r*cos(a), z + sz*(w/2-r) + r*sin(a)))
    return corners
def box(x,y,z,l,h,w,t,r=0):
    path = rect(x,z,l,w,r)
    loft([[(u,y+v,a) for u,a in path] for v in (-h/2,h/2)],[t],(t,t))
def side(points, z, tint):
    face([(x,y,z) for x,y in points], tint, (0,0,z))
def glass(x,y,z,l,h,rad,light=False):
    s = 1 if z>0 else -1
    side(rect(x,y,l,h,rad),z,rubber)
    side(rect(x,y,l-.17,h-.17,rad-.055),z+s*.022,window)
    a,b = x-l/2+.1,x+l/2-.1
    side([(a,y+.04*h),(b,y+.27*h),(b,y+.5*h-.25),(b-.14,y+.5*h-.1),
          (a+.16,y+.5*h-.1),(a,y+.5*h-.25)],z+s*.036,glare if light else 0x1F4263)
    if light:
        side([(a+.15,y-.5*h+.15),(a+l*.28,y-.5*h+.15),(a+l*.78,y+.5*h-.15),
              (a+l*.65,y+.5*h-.15)],z+s*.047,0x335979)
def rim(y, end, w, r, rear=-14.55):
    corners = [(rear,-w+.44),(rear+.44,-w)]
    for sign in [-1,1]:
        for k in (range(5) if sign==-1 else reversed(range(5))):
            a = k*pi/8
            corners.append((end-r+r*sin(a),sign*(w-r+r*cos(a))))
    corners += [(rear+.44,w),(rear,w-.44)]
    return [(x,y,z) for x,z in corners]
part('Shell')
loft([rim(.56,14.66,3.09,.80),rim(1.30,15.02,3.44,.89),
      rim(1.56,15.10,3.55,.93),rim(2.53,15.18,3.59,.94),
      rim(2.71,15.22,3.60,.96),rim(3.18,15.24,3.60,.98),
      rim(3.29,15.24,3.60,.98),rim(7.32,14.26,3.60,1.12),
      rim(7.79,14.0,3.55,1.05),rim(8.14,13.80,3.35,.95),
      rim(8.38,13.53,2.97,.83),rim(8.49,13.38,2.5,.75)],
     [chassis,navy,blue,aqua,white,edge,white,white,white,white,white],(rubber,white),openings=True)
# Floating black mask across the curved cab, bordered by slim porcelain pillars.
part('Windshield')
def front(y,z):
    return (15.24 - (y-3.29)*.98/4.03 + .046, y, z)
def windshield(z,y,w,h,r,t,offset):
    face([(x+offset,b,a) for a,b in rect(z,y,w,h,r) for x,_,_ in [front(b,a)]],t,(1,0,0))
windshield(0,5.35,5.06,4.39,.47, rubber,0)
windshield(0,5.34,4.79,4.09,.32,0x0B213A,.025)
face([(x+.054,v,w) for y,z in [(4.2,-2.26),(5.46,2.26),(7.07,2.26),(7.11,-2.26)] for x,v,w in [front(y,z)]],
     0x233E5C,(1,0,0))
windshield(0,6.98,3.65,.71,.115,0x0A1924,.075)
def segment(a,b,r,t,n=8,under_floor=False):
    start, end = Vector(a),Vector(b)
    along = (end-start).normalized()
    up = along.orthogonal().normalized()*r
    out = along.cross(up)
    loop = [up*cos(2*pi*i/n)+out*sin(2*pi*i/n) for i in range(n)]
    if under_floor:
        # Close the hidden top of the wheel with a chord beneath the floor.
        loop = [v for v in loop if start.y+v.y < floor_y]
    for j,v in enumerate(loop):
        u = loop[j-1]
        face([start+u,start+v,end+v,end+u],t)
    face([start+v for v in loop[::-1]],t)
    face([end+v for v in loop],t)
def line(y,z,d):
    x,_,_ = front(y,z)
    return (x+d,y,z)
for s in [-1,1]:
    # Raked side cheeks and quarter glass
    side([(10.40,1.57),(13.95,1.57),(14.15,3.2),(13.0,7.32),(10.4,7.32)],s*3.613,blue)
    side([(10.42,2.54),(13.94,2.54),(14.0,2.71),(10.42,2.71)],s*3.625,aqua)
    side([(10.86,3.58),(13.69,3.58),(12.78,7.0),(10.86,7.0)],s*3.64,rubber)
    side([(11.0,3.74),(13.5,3.74),(12.67,6.83),(11.0,6.83)],s*3.655,window)
    side([(11,5.32),(13.10,5.58),(12.66,6.82),(11,6.82)],s*3.67,glare)
    segment(line(3.54,1.35*s,.09),line(4.78,.25*s,.09),.063,rubber)
    segment(line(4.05,.87*s,.16),line(5.98,.75*s,.16),.052,0x081725)
    # The recessed front lamp clusters
    box(15.19,2.45,s*1.94,.18,.84,1.04,navy,.08)
    for t in (-.22,.22):
        segment((15.28,2.49,s*(1.93+t)),(15.36,2.49,s*(1.93+t)),.175,glow if t<0 else 0xFF5739)
    box(15.2,1.61,s*1.52,.16,.14,1.51,0xD7F9FF)
box(15.03,1.09,0,.43,.85,1.58,rubber,.1)
box(15.28,1.02,0,.43,.44,.92,trim)
# 3x5 destination lettering, mirrored in Z because the sign faces east
letters={'S':[7,4,7,1,7],'K':[5,5,6,5,5],'Y':[5,5,2,2,2],'W':[5,5,5,7,5],'A':[2,5,7,5,5]}
for i,ch in enumerate('SKYWAY'):
    for row,mask in enumerate(letters[ch]):
        for col in range(3):
            if mask & (4>>col):
                y=7.18-.1*row
                x,_,z=front(y, (11-4*i-col)*.132)
                box(x+.108,y,z,.056,.086,.103, gold)
def vestibule(x, s):
    # Each opening leads to a recessed bay. The two bays share an opaque
    # central partition so the opposite platform cannot show through.
    left, right = x-half_opening, x+half_opening
    back, front = .40*s, 3.635*s
    low, high = floor_y, header_y
    side([(left,low),(right,low),(right,high),(left,high)],back,0x354C61)
    side(rect(x-.13,5.18,2.88,2.91,.22),s*.418,rubber)
    side(rect(x-.13,5.18,2.63,2.66,.16),s*.433,0x1C354B)
    side(rect(x,1.74,3.8,.46),s*.414,chassis)
    face([(left,low,back),(right,low,back),(right,low,front),(left,low,front)],trim,(0,1,0))
    face([(left,high,back),(right,high,back),(right,high,front),(left,high,front)],chassis,(0,-1,0))
    for d in (-1,1):
        jamb = x+d*half_opening
        for za,zb,t in [(.4,3.26,0x52697E),(3.26,3.48,edge),(3.48,3.635,rubber)]:
            face([(jamb,low,s*za),(jamb,high,s*za),(jamb,high,s*zb),(jamb,low,s*zb)],t,(-d,0,0))
        # The dark rubber gasket wraps the opening without crossing it.
        side([(jamb,low),(x+d*2.04,low),(x+d*2.04,7.30),(x+d*1.96,7.42),
              (jamb,high)],front,rubber)
    side([(left,high),(right,high),(x+1.96,7.42),(x+1.82,7.51),
          (x-1.82,7.51),(x-1.96,7.42)],front,rubber)
    box(x,low-.065,s*3.755,3.97,.13,.24,gold)
    # A handhold near the passenger's right shoulder, clear of the door sweep.
    grip = x+s*1.84
    segment((grip,2.58,s*2.88),(grip,6.45,s*2.88),.047,0xF7C451)
    for h in (2.58,6.45):
        segment((grip,h,s*2.88),(x+s*1.91,h,s*2.88),.052,silver)
    box(x,7.63,s*3.57,.94,.13,.15,navy)
    box(x,7.64,s*3.66,.75,.08,.047,gold)

part('Windows')
for s in [-1,1]:
    for i,x in enumerate([-12.25,-4.79,-1.60,1.60,4.79]):
        glass(x,5.31,s*3.618,3.06 if i else 3.33,3.48,.29,i in (0,2,3))
        box(x,7.55,s*3.599,3.07,.071,.053,silver)
    for a,b in flank(-13.73,9.93):
        box((a+b)/2,3.31,s*3.61,b-a,.067,.05,silver)
    for x in doors:
        vestibule(x,s)
for direction in [-1,1]:
    part('DoorL' if direction<0 else 'DoorR')
    for s in [-1,1]:
        for origin in doors:
            x=origin+direction*.976
            box(x,4.49,s*3.727,1.90,5.72,.083,silver)
            glass(x,5.23,s*3.78,1.58,3.39,.2)
            box(x,2.01,s*3.79,1.90,.71,.054,blue)
            box(x,2.46,s*3.79,1.90,.15,.054,aqua)
            box(x-direction*.933,4.52,s*3.803,.06,5.72,.038,rubber)
            box(x+direction*.9,4.51,s*3.80,.066,5.71,.034,white)
            box(x-direction*.63,3.11,s*3.8,.19,.12,.055,trim)
part('Roof')
for s in [-1,1]:
    box(-.59,8.39,2.82*s,26.64,.105,.105,silver)
    box(-.7,8.428,2.6*s,26.4,.088,.078,edge)
for x in (-11.7,-4.2,4.2,11.6):
    box(x,8.492,0,.059,.044,5.05,edge)
for x in (-7.85,7.85):
    box(x,8.51,0,6.1,.12,4.14,edge,.22)
    box(x,8.69,0,5.98,.34,4.04,white,.23)
    for j in [-1,1]:
        box(x+j*1.35,8.87,0,2.47,.05,3.26,trim,.16)
        for k in range(11):
            box(x+j*1.35+(k-5)*.212,8.925,0,.09,.087,3.02,silver)
        for k in [-1,0,1]:
            box(x+j*1.35,8.976,k*1.15,2.34,.042,.062,edge)
box(0,8.52,0,5.74,.12,3.8,silver,.2)
box(0,8.61,0,5.53,.09,3.63,white,.23)
part('RunningGear')
for x in [-9.4,9.4]:
    box(x, .7, 0, 6.2,1.05,5.07,chassis,.19)
    for d in [-1,1]:
        for s in [-1,1]:
            a=x+d*1.93
            segment((a,.87,1.57*s),(a,.87,2.66*s),.87,rubber,16,under_floor=abs(a)<10)
            segment((a,.87,2.66*s),(a,.87,2.78*s),.58,trim,12)
            segment((a,.87,2.78*s),(a,.87,2.85*s),.25,chassis,12)
        box(x,.78,d*2.94,4.68,.24,.2,trim)
box(0,.71,0,10.13,1.27,5.66,0x253A4D,.19)
box(-14.83,4.24,0,.97,6.67,5.63,rubber,.2)
for i in range(4):
    box(-14.53-i*.23,4.28,0,.135,6.94,5.92,chassis,.046)

# Use one vertex-colour material. Keep the assemblies separate for editing.
material=bpy.data.materials.new('Skyway • enamel')
material.use_nodes=True
nodes=material.node_tree.nodes
shader=nodes.get('Principled BSDF')
attr=nodes.new('ShaderNodeVertexColor')
attr.layer_name='Color'
attr.location=(-530,270)
material.node_tree.links.new(attr.outputs['Color'],shader.inputs['Base Color'])
source=bpy.data.collections.new('200A')
scene.collection.children.link(source)
for name,(points,faces,tints) in pieces.items():
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(points,[],faces)
    mesh.update()
    mesh.materials.append(material)
    colors=mesh.color_attributes.new(name='Color',type='BYTE_COLOR',domain='CORNER')
    for poly,t in zip(mesh.polygons,tints):
        rgba=tuple(((t>>shift)&255)/255 for shift in [16,8,0]) + (1.,)
        for i in poly.loop_indices:
            colors.data[i].color_srgb=rgba
    obj=bpy.data.objects.new(name,mesh)
    source.objects.link(obj)
    obj.select_set(True)
bpy.context.view_layer.update()
bpy.ops.export_scene.gltf(filepath=str(root/'public'/'skyway.glb'), export_format='GLB',
    use_selection=True, export_vertex_color='ACTIVE',export_cameras=False,export_lights=False)
# Keep the coupled pair in the source file with shared component meshes.
rear=bpy.data.collections.new('200B')
scene.collection.children.link(rear)
for obj in source.objects:
    obj.select_set(False)
    twin=obj.copy()
    rear.objects.link(twin)
    twin.rotation_euler.z=pi
    twin.location.x=-5
    obj.location.x=5
for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D':
        view=area.spaces.active
        view.shading.color_type='VERTEX'
        view.region_3d.view_distance=18
        view.region_3d.view_rotation=Vector((-0.52,-1,.62)).to_track_quat('Z','Y')
        view.region_3d.view_perspective='ORTHO'
        view.region_3d.view_location=(0,0,1.4)
        view.overlay.show_overlays=False
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(root/'models'/'Skyway-200.blend'),compress=True)
