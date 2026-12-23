"""Model the St. Johns fleet. Run with --background --factory-startup --python-exit-code 1."""
from math import pi, sin, cos
from pathlib import Path

import bpy
from mathutils import Vector

if not bpy.app.background or bpy.data.filepath:
    raise RuntimeError("Launch this script in a fresh Blender background process")
root = Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.name = 'St. Johns River • Passenger fleet'
scene.unit_settings.system = 'METRIC'

# All dimensions are already in game units. Bow = +X, starboard = +Z, water = Y 0.
white, pearl, silver, steel = 0xFFFDF3, 0xE0E8EB, 0xAABDC8, 0x607688
navy, blue, glass, sky = 0x123455, 0x17699A, 0x102D47, 0x2A5878
black, deck, teak, seat = 0x172534, 0xE4DBBE, 0xB67849, 0x357EA4
amber, ring_red, green = 0xFFBA27, 0xF54826, 0x31DD9D
coral, cobalt, yellow = 0xED6D47, 0x236ED3, 0xFFAD1F
sides = (-1, 1)

material = bpy.data.materials.new('River fleet • marine enamel')
material.use_nodes = True
nodes = material.node_tree.nodes
attr = nodes.new('ShaderNodeVertexColor')
attr.layer_name = 'Color'
attr.location = (-525, 270)
material.node_tree.links.new(attr.outputs['Color'], nodes.get('Principled BSDF').inputs['Base Color'])

def face(points, color, normal=None):
    # Coordinate conversion is a proper rotation, preserving winding.
    if normal is not None:
        a,b,c = map(Vector, points[:3])
        if (b-a).cross(c-a).dot(Vector(normal)) < 0:
            points = points[::-1]
    first = len(vertices)
    vertices.extend((x,-z,y) for x,y,z in points)
    faces.append(tuple(range(first,len(vertices))))
    tints.append(color)

def loft(rings, colors, base, lid):
    # Rings run clockwise seen from above in the game.
    assert len(colors) == len(rings)-1
    for low,high,tint in zip(rings,rings[1:],colors):
        assert len(low) == len(high)
        for j in range(len(low)):
            i = j-1
            face([low[i],high[i],high[j],low[j]],tint)
    face(rings[0],base,(0,-1,0))
    face(rings[-1],lid,(0,1,0))

def rounded(y,x,z,length,width,r=0):
    a,b = length/2,width/2
    if not r:
        return [(x-a,y,z-b),(x+a,y,z-b),(x+a,y,z+b),(x-a,y,z+b)]
    assert 0 < r < min(a,b)
    outline = []
    for i,(sx,sz) in enumerate([(-1,-1),(1,-1),(1,1),(-1,1)]):
        for k in range(3):
            t = pi+i*pi/2+k*pi/4
            outline.append((x+sx*(a-r)+r*cos(t),y,z+sz*(b-r)+r*sin(t)))
    return outline

def box(x,y,z,length,height,width,color,r=0):
    loft([rounded(y+d*height/2,x,z,length,width,r) for d in sides],[color],color,color)

def tube(a,b,r,color,n=6,r2=None):
    start,end = Vector(a),Vector(b)
    axis = (end-start).normalized()
    u = axis.orthogonal().normalized()
    v = axis.cross(u)
    loop = [u*cos(2*pi*i/n)+v*sin(2*pi*i/n) for i in range(n)]
    lo = [start+d*r for d in loop]
    hi = [end+d*(r2 or r) for d in loop]
    for j in range(n):
        face([lo[j-1],lo[j],hi[j],hi[j-1]],color)
    face(lo[::-1],color)
    face(hi,color)

def rails(path,y,height,hand=white,post=silver):
    for x,z in path:
        tube((x,y,z),(x,y+height,z),.098,post)
    for (x,z),(u,w) in zip(path,path[1:]):
        for lift,r,c in [(.47,.064,post),(1,.111,hand)]:
            h = y+lift*height
            tube((x,h,z),(u,h,w),r,c)

def life_ring(x,y,z,r=1.08):
    # Orange rescue ring with four white reflective bands, mounted on a bracket.
    def loop(t):
        return [(x+(r+.23*r*cos(k*pi/3))*cos(t),y+(r+.23*r*cos(k*pi/3))*sin(t),
                 z+.23*r*sin(k*pi/3)) for k in range(6)]
    for i in range(16):
        a,b = loop(i*pi/8),loop((i+1)*pi/8)
        for j in range(6):
            face([a[j-1],b[j-1],b[j],a[j]],white if i%4==2 else ring_red)

def cleat(x,y,z):
    box(x,y+.1,z,.52,.22,.45,steel)
    box(x,y+.32,z,1.32,.23,.34,silver,.1)

def hull(l,w,y,paint,sport=False):
    # A fine entry, flared bow, straight midbody and narrowing transom.
    plan = [(-1,.55 if sport else .68),(-.969,.76 if sport else .85),
            (-.87,.91 if sport else .97),(-.62,1),(.33,1),(.54,.93),
            (.70,.79),(.83,.56),(.94,.26),(.998,.046)]
    def section(h,a,b):
        half = [(x*a,h,-z*b) for x,z in plan]
        return half+[(x,h,-z) for x,_,z in half[::-1]]
    rings = [section(-1.8,l*.87,w*.59),section(.14,l*.94,w*.865),
             section(.67,l*.952,w*.89),section(.94,l*.959,w*.90),
             section(y-.90,l*.99,w*.977),section(y-.66,l,w),
             section(y-.29,l,w),section(y,l*.994,w*.993)]
    loft(rings,[black,navy,white,paint,white,black,pearl],black,white)
    loft([section(y+.003,l-.55,w-.52),section(y+.045,l-.55,w-.52)],[pearl],white,deck)

def cabin(y,h,a,b,w,trim):
    # Raked pilothouse, chamfered quarter lights and framed wraparound glass.
    def ring(v):
        end = b-.17*v
        return [(x,y+v,z) for x,z in [(a,-w+.59),(a+.59,-w),(end-2.5,-w),
                (end,-w+2.4),(end,w-2.4),(end-2.5,w),(a+.59,w),(a,w-.59)]]
    loft([ring(v) for v in (0,.32,h*.29,h*.65,h*.93,h)],
         [trim,white,glass,sky,pearl],steel,white)
    for bottom,top in zip(ring(h*.29),ring(h*.93)):
        tube(bottom,top,.145,white)
    for s in sides:
        for t in (-.51,0,.51):
            z = (w-2.4)*t
            x = b if s==1 else a
            tube((x-.17*h*.29*(s>0),y+h*.29,z),(x-.17*h*.93*(s>0),y+h*.93,z),.102,pearl)
        span = b-a-3.3-h*.17
        count = max(2,round(span/4.4))
        for i in range(1,count):
            x = a+.58+span*i/count
            box(x,y+.6*h,w*s,.27,.69*h,.19,white)
        # Running lights are red to port and green to starboard.
        box(b-3.75,y+h-.32,(w+.1)*s,.88,.44,.43,green if s==1 else ring_red,.11)

def bench(x,y,z,length,back):
    for dx in sides:
        box(x+dx*length*.34,y+.39,z,.21,.79,.97,steel)
    box(x,y+.91,z,length,.34,1.27,seat,.14)
    box(x,y+1.4,z+back*.57,length,1.16,.24,navy)
    box(x,y+1.93,z+back*.56,length,.17,.32,pearl)

def ferry():
    hull(32,10.65,4.5,coral)
    cabin(4.52,6.34,-23.7,22.0,8.51,navy)
    # Full walk-around lower deck and open stern. Lifesaving equipment,
    # boarding doors and rubber fenders on both sides.
    for s in sides:
        rails([(-30,6.9*s),(-27,9*s),(-23,9.83*s),(-19,10*s)],4.51,2.31)
        rails([(-14,10*s),(-8,10*s),(-2,10*s),(4,10*s),(10,10*s)],4.51,2.31)
        rails([(15,9.68*s),(19,9.04*s),(22,7.94*s),(26,5.86*s),(29,3.43*s),(31,.4*s)],4.51,2.31)
        for x in (-16.5,12.5):
            box(x,7.56,8.59*s,3.57,6.04,.24,white)
            box(x,7.59,8.73*s,3.14,5.95,.085,silver)
            box(x,8.39,8.8*s,2.83,3.48,.084,glass)
            box(x,7.52,8.87*s,.13,5.71,.065,white)
            box(x,5.27,8.82*s,3.13,.73,.08,coral)
            box(x,4.59,9.56*s,3.9,.13,1.63,amber)
        for x in [-18,-7,6]:
            tube((x,1.59,10.27*s),(x,4.35,10.6*s),.36,black,8)
            tube((x,4.29,10.6*s),(x,6.76,10*s),.052,steel)
        for x in [-12.5,7.62]:
            life_ring(x,6.38,10.11*s,.81)
        for x in [-25.7,24]:
            cleat(x,4.56,(7.18 if x<0 else 5.85)*s)
        bench(-26.75,4.52,6*s,4.22,s)
        for x in (-20,-13,-6,1,8,15):
            tube((x,2.52,10.08*s),(x,2.52,10.36*s),.48,pearl,10)
            tube((x,2.52,10.35*s),(x,2.52,10.43*s),.34,navy,10)
    rails([(-30,-6.9),(-30,0),(-30,6.9)],4.51,2.31)
    tube((26.1,4.5,0),(26.1,5.98,0),.78,steel,10)
    tube((26.1,5.86,0),(26.1,6.15,0),.99,navy,10)
    # Promenade deck, raised wheelhouse and radar.
    box(-2.33,10.98,0,48.8,.57,19,navy,2.75)
    box(-2.33,11.53,0,48.97,.86,19.21,white,2.8)
    box(-2.33,11.99,0,47.7,.12,18.1,deck,2.31)
    for s in sides:
        rails([(-25.35,7.18*s),(-22,8.83*s),(-16,8.83*s),(-10,8.83*s),(-4,8.83*s),
               (2,8.83*s),(8,8.83*s),(14,8.83*s),(18.35,8.5*s),(20.8,6.41*s)],12,2.17)
        for x in (-22.5,-16,-9):
            bench(x,12.05,6.86*s,5.1,s)
        life_ring(-7.06,13.66,8.89*s,.85)
    for x in [-25.35,20.8]:
        rails([(x,-6.41),(x,0),(x,6.41)],12,2.17)
    cabin(12.05,5.53,-3.65,18.31,6.83,coral)
    box(6.99,17.53,0,22.71,.38,14.9,navy,1.34)
    box(6.99,17.93,0,22.85,.62,15.16,white,1.47)
    box(6.99,18.29,0,20.32,.19,13.03,pearl,1.29)
    for s in sides:
        box(3.8,18.61,3.95*s,5.16,.57,3.64,white,.52)
        for j in range(7):
            box(2.15+.54*j,18.94,3.95*s,.22,.11,2.56,steel)
        tube((9.66,18.1,2.63*s),(9.66,22.99,2.63*s),.076,steel)
    tube((8.7,18.15,0),(8.7,24.65,0),.34,white,10,.15)
    tube((8.7,21.9,-3.72),(8.7,21.9,3.72),.18,silver)
    tube((8.7,23.68,0),(8.7,24.92,0),.51,white,12)
    tube((10.3,18.2,0),(10.3,19.75,0),1.19,white,12,.83)
    # Raked exhaust stack with inset twin exhausts, casing stripes and vents.
    def stack(h,l,w):
        return rounded(h,-13.55-.21*(h-12),0,l,w,1.52)
    loft([stack(12,7.31,7.75),stack(17.7,6.98,7.16),stack(18.67,6.95,7.11),
          stack(20.35,6.87,7.04),stack(21.45,6.83,6.98)],[coral,white,coral,navy],navy,black)
    for s in sides:
        tube((-15.57,21.2,1.61*s),(-15.57,22.06,1.61*s),1.32,steel,10)
        tube((-15.57,22.05,1.61*s),(-15.57,22.16,1.61*s),1.06,black,10)
        for j in range(4):
            box(-14.52,14.91+j*.47,(3.77-j*.023)*s,3.96,.22,.12,navy)
    box(-21.22,12.98,0,4.48,2,5.98,white,.38)
    box(-21.22,13.98,0,4.16,.17,5.63,silver,.37)

def taxi():
    hull(24,7.87,3.69,yellow)
    # Open-sided water taxi with two rows of transverse seats and a pilot cabin.
    cabin(3.74,5.70,7.08,17.1,5.2,navy)
    for s in sides:
        for x in (-13.3,-9.5,-5.7,-1.9,1.9,5.7):
            # Paired padded seats flanking a central aisle
            z = 3.75*s
            for d in sides:
                box(x,4.22,z+d*1.26,.86,.99,.29,steel)
            box(x,4.85,z,1.86,.37,4.6,seat,.21)
            box(x-.83,5.47,z,.36,1.63,4.63,navy,.12)
            box(x-.83,6.29,z,.41,.18,4.62,pearl)
        rails([(-22,4.95*s),(-19,6.54*s),(-16,7.04*s)],3.72,2.17)
        rails([(-12,7.07*s),(-7,7.07*s),(-2,7.07*s),(3,7.07*s),(7,7.07*s)],3.72,2.17)
        rails([(10.5,7.04*s),(14.6,6.3*s),(18,4.98*s),(21,2.67*s),(22.98,.32*s)],3.72,2.17)
        for x in [-16,-9,-2,5,10.5]:
            tube((x,3.72,6.52*s),(x+.6,9.59,6.43*s),.195,pearl)
        box(-14.1,3.78,6.95*s,3.52,.12,1.33,amber)
        life_ring(-8.6,6.34,6.88*s,.93)
        life_ring(4.8,6.34,6.88*s,.93)
        for x in (-19.18,17):
            cleat(x,3.75,(5.44 if x<0 else 4.6)*s)
        # Checker band set into the sheer, clear of the round bilge.
        for j in range(26):
            x = -14.37+.86*j
            for i in (0,1):
                box(x,1.86+i*.43,(7.49+i*.132)*s,.86,.434,.169,
                    black if (i+j)%2 else white)
    rails([(-22,-4.95),(-22,0),(-22,4.95)],3.72,2.17)
    # Aft boarding gate and a pair of engine covers.
    for s in sides:
        box(-19.46,4.56,2.04*s,3.34,1.86,2.17,navy,.69)
        box(-19.46,5.49,2.04*s,3.05,.21,1.99,steel,.68)
    box(-.91,9.53,0,35.63,.34,13.68,navy,1.92)
    loft([rounded(9.64,-.91,0,35.63,13.68,1.92),
          rounded(10.47,-.91,0,35.48,13.40,1.97),
          rounded(10.89,-.91,0,34.85,11.97,2.21)],[yellow,yellow],pearl,yellow)
    for s in sides:
        box(-.97,10.91,4.94*s,30.73,.09,.37,white)
        for x in (-13.16,11.09):
            box(x,11.03,2.26*s,3.13,.34,3.23,white,.46)
            for k in range(5):
                box(x-1.12+k*.55,11.24,2.26*s,.25,.09,2.52,steel)
    # Roof lettering is built from inlaid strokes, readable from the starboard side.
    for a,b in [((-8.24,2.61),(-4.66,2.61)),((-6.45,2.61),(-6.45,-2.61)),
                ((-4.21,-2.61),(-2.51,2.61)),((-2.51,2.61),(-.81,-2.61)),
                ((-3.66,-.85),(-1.4,-.85)),((.46,-2.61),(4.28,2.61)),
                ((.46,2.61),(4.28,-2.61)),((6.44,-2.61),(6.44,2.61))]:
        tube((a[0],10.86,-a[1]),(b[0],10.86,-b[1]),.405,navy,8)
    tube((14.42,10.69,0),(14.42,12.39,0),.23,steel)
    tube((14.42,12.27,0),(14.42,12.86,0),.43,white,10)

def sailcloth(peak,tack,clew,billow,main):
    # Ruled panels approximate a sail under load. Give the cloth a thin edge
    # and a reverse face so it works with single-sided game materials.
    peak,tack,clew = map(Vector,(peak,tack,clew))
    down = [0,.063,.17,.28,.398,.526,.64,.745,.83,.858,.882,.979,1]
    across = [0,.15,.34,.55,.77,.96,1]
    def point(t,u):
        p = peak.lerp(tack.lerp(clew,u),t)
        p.z += billow*sin(pi*u)*sin(pi*.655*t)
        return p
    def off(p,d):
        return p+Vector((0,0,d*.039))
    def panel(points,color):
        for d in sides:
            face([off(p,d) for p in points],color,(0,0,d))
    for t,v in zip(down,down[1:]):
        for u,w in zip(across,across[1:]):
            a,b,c,d = point(t,u),point(v,u),point(v,w),point(t,w)
            color = white if u<.96 else pearl
            if main and t>=.882:
                color = cobalt
            elif main and t==.83:
                color = amber
            elif not main and t>=.979:
                color = cobalt
            if not t:
                panel([a,b,c],color)
            else:
                panel([a,b,c,d],color)
    # The projected triangle is clockwise on +Z (both clews lie aft of the tack).
    border = ([point(t,0) for t in down[:-1]]+
              [point(1,u) for u in across[:-1]]+
              [point(t,1) for t in reversed(down[1:])])
    for a,b in zip(border,border[1:]+border[:1]):
        face([off(a,1),off(b,1),off(b,-1),off(a,-1)],pearl)
    for v in [.28,.526,.745]:
        for u,w in zip(across,across[1:]):
            tube(point(v,u),point(v,w),.074,pearl,5)

def sail():
    hull(21,5.95,2.63,cobalt,True)
    # Teak cockpit, raised cabin and skylights.
    box(-12.51,2.71,0,10.74,.12,6.77,teak,.83)
    box(-12.54,2.79,0,7.79,.12,4.02,steel,.72)
    for s in sides:
        box(-12.45,3.33,3.28*s,10.04,1.37,1.48,pearl,.37)
        box(-12.45,4.02,3.28*s,9.65,.16,1.25,teak,.28)
        rails([(-19,3.04*s),(-15,4.72*s),(-9,5.39*s),(-4,5.39*s),(2,5.39*s),
               (7,5.39*s),(12,4.89*s),(16,3.46*s),(19,1.74*s),(20,.36*s)],2.67,1.61,steel)
        cleat(-17.28,2.71,3.68*s)
        cleat(15.94,2.71,2.8*s)
        tube((-9.3,4.1,3.28*s),(-9.3,4.85,3.28*s),.43,steel,8,.35)
        tube((-9.3,4.80,3.28*s),(-9.3,5.01,3.28*s),.48,navy,8)
    rails([(-19,-3.04),(-19,0),(-19,3.04)],2.67,1.61,steel)
    cabin(2.65,2.42,-7.95,8.37,3.41,pearl)
    box(.15,5.09,0,16.36,.37,7.21,white,1.53)
    for x in (-5.21,4.16):
        box(x,5.31,0,3.15,.24,3.26,steel,.32)
        box(x,5.44,0,2.74,.15,2.87,sky,.28)
    box(-7.99,3.8,0,.19,2.32,2.42,teak)
    # Mast, boom, stays and spreaders.
    tube((.61,5.07,0),(.61,43.01,0),.39,white,10,.212)
    tube((.64,9.37,0),(-17.01,9.37,6.03),.285,silver,8)
    tube((.61,41.5,0),(-18.74,3.84,0),.068,steel,5)
    tube((.61,39.58,0),(19.77,4.07,0),.082,steel,5)
    tube((.61,23.46,-4.28),(.61,23.46,4.28),.118,silver)
    for s in sides:
        tube((.61,36.41,0),(.61,23.46,4.28*s),.071,steel,5)
        tube((.61,23.46,4.28*s),(.61,2.68,5.28*s),.071,steel,5)
    sailcloth((.28,41.2,.09),(.16,9.69,0),(-16.54,9.69,5.89),2.62,True)
    sailcloth((1.59,37.34,.04),(19.13,4.93,.1),(2.23,7.52,3.39),2.36,False)
    # Narrow masthead pennant and cockpit helm.
    pennant = [(.63,43.02,0),(-6.77,41.96,.86),(.63,40.85,0)]
    for s in sides:
        face([(x,h,z+s*.045) for x,h,z in pennant],ring_red,(0,0,s))
    tube((-14.21,2.77,0),(-14.21,5.28,0),.23,pearl)
    tube((-14.48,5.21,0),(-13.98,5.21,0),.51,steel,10)
    for i in range(10):
        def rim(k):
            return (-14.48,5.21+1.06*cos(pi*k/5),1.06*sin(pi*k/5))
        tube(rim(i),rim(i+1),.13,teak)
        if not i%2:
            tube((-14.48,5.21,0),rim(i),.073,steel)

fleet = []
for build in [ferry,sail,taxi]:
    vertices,faces,tints = [],[],[]
    build()
    name = build.__name__
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(vertices,[],faces)
    mesh.update()
    assert not mesh.validate(verbose=True), name
    mesh.materials.append(material)
    color = mesh.color_attributes.new(name='Color',type='BYTE_COLOR',domain='CORNER')
    for poly,tint in zip(mesh.polygons,tints):
        rgba = tuple(((tint>>k)&255)/255 for k in [16,8,0])+(1.,)
        for i in poly.loop_indices:
            color.data[i].color_srgb = rgba
    obj = bpy.data.objects.new(name,mesh)
    scene.collection.objects.link(obj)
    obj.select_set(True)
    fleet.append(obj)
    print(name, 'triangles:',sum(len(p.vertices)-2 for p in mesh.polygons))
bpy.context.view_layer.update()
bpy.ops.export_scene.gltf(filepath=str(root/'public'/'boats.glb'),export_format='GLB',
    use_selection=True,export_vertex_color='ACTIVE',export_cameras=False,export_lights=False)
# Store the working file with the three boats laid out side by side.
for obj,pos in zip(fleet,[(3,-27,0),(0,23,0),(-7,0,0)]):
    obj.select_set(False)
    obj.location = pos
for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D':
        view = area.spaces.active
        view.shading.color_type='VERTEX'
        view.region_3d.view_distance=106
        view.region_3d.view_rotation=Vector((.56,-1,.86)).to_track_quat('Z','Y')
        view.region_3d.view_perspective='ORTHO'
        view.region_3d.view_location=(0,0,10)
        view.overlay.show_overlays=False
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(root/'models'/'Skyway-Boats.blend'),compress=True)
