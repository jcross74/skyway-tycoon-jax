"""Build metre-scale Skyway scenery in a clean Blender process. No live file is modified."""
import bpy, sys, json, re, importlib, math, pathlib
from mathutils import Vector, Euler
from math import sin,cos,pi
from collections import defaultdict
if not bpy.app.background or bpy.data.filepath: raise RuntimeError('Use Blender --background --factory-startup')
bpy.ops.wm.read_factory_settings(use_empty=True)
base=pathlib.Path(__file__).resolve().parent
sys.path.insert(0,str(base))
dest=base/'Export'
dest.mkdir(exist_ok=True)

class Builder:
    def __init__(self):
        self.materials={}
        self.parts={}
        self.fonts={}
        self.group('SM_Paving')
    def mat(self,name,hex_integer,rough=.60,metal=0,glow=0,glass=False,texture=None):
        name='M_'+re.sub('[^a-zA-Z0-9_]+','_',name)
        self.materials[name]=dict(rgb=hex_integer,rough=rough,metal=metal,glow=glow,glass=glass,texture=texture)
        return name
    def group(self,name):
        self.name=name
    def face(self,mat,points,smooth=False,uv=None):
        key=self.name+('_Glass' if self.materials[mat]['glass'] else '')
        verts,faces,info,weld=self.parts.setdefault(key,([],[],[],{}))
        idx=[]
        tex=[] if uv is not None else None
        for n,p in enumerate(points):
            p=tuple(p)
            if smooth:
                q=tuple(round(v,6) for v in p)
                if q in weld: i=weld[q]
                else:
                    i=weld[q]=len(verts)
                    verts.append(p)
            else:
                i=len(verts)
                verts.append(p)
            if i not in idx:
                idx.append(i)
                if tex is not None:tex.append(uv[n])
        if len(idx)<3: return
        faces.append(idx)
        info.append((mat,smooth,tex))
    def box(self,mat,center,size,bevel=0,yaw=0):
        x,y,z=center
        a,h,r=[abs(t)*.5 for t in size]
        if min(a,h,r)<.00001: return
        c,s=cos(yaw),sin(yaw)
        w=min(bevel,.7*min(a,h,r))
        def p(q):
            u,v,k=q
            return (x+c*u-s*v,y+s*u+c*v,z+k)
        if not w:
            vs=[p((i*a,j*h,k*r)) for k in (-1,1) for j in (-1,1) for i in (-1,1)]
            for face in [(0,2,3,1),(4,5,7,6),(0,1,5,4),(3,2,6,7),(2,0,4,6),(1,3,7,5)]:
                self.face(mat,[vs[i] for i in face])
            return
        # Chamfer all twelve edges. Keep walls planar so specular rolls only at a corner.
        size=(a,h,r)
        def corner(signs,axis):
            return p(tuple(t*(size[i]-(0 if i==axis else w)) for i,t in enumerate(signs)))
        for axis in range(3):
            j,k=(axis+1)%3,(axis+2)%3
            for sign in (-1,1):
                face=[]
                for t,u in ((-1,-1),(1,-1),(1,1),(-1,1)):
                    v=[sign]*3
                    v[j],v[k]=t,u*sign
                    face.append(corner(v,axis))
                self.face(mat,face)
            for t in (-1,1):
                for u in (-1,1):
                    v=[-t*u]*3
                    v[j],v[k]=t,u
                    verts=[corner(v,j),corner(v,k)]
                    v[axis]*=-1
                    self.face(mat,verts+[corner(v,k),corner(v,j)])
        for i in (-1,1):
            for j in (-1,1):
                for k in (-1,1):
                    self.face(mat,[corner((i,j,k),q) for q in range(3)][::i*j*k])
    def rod(self,mat,a,b,radius,sides=10,end_radius=None):
        a,b=Vector(a),Vector(b)
        v=(b-a).normalized()
        if not v.length:return
        u=v.orthogonal().normalized()
        t=v.cross(u)
        rays=[u*cos(2*pi*i/sides)+t*sin(2*pi*i/sides) for i in range(sides)]
        start=[a+d*radius for d in rays]
        end=[b+d*(radius if end_radius is None else end_radius) for d in rays]
        self.face(mat,start[::-1])
        if end_radius!=0:self.face(mat,end)
        for i in range(sides):
            self.face(mat,[start[i-1],start[i],end[i],end[i-1]],True)
    def ball(self,mat,center,radii,segments=10):
        def p(i,t):
            a=2*pi*i/segments
            return [x+r*k for x,r,k in zip(center,radii,(cos(a)*cos(t),sin(a)*cos(t),sin(t)))]
        bands=max(3,segments//2)
        for n in range(bands):
            u,v=(n/bands-.5)*pi,((n+1)/bands-.5)*pi
            for i in range(segments):
                self.face(mat,[p(i-1,u),p(i,u),p(i,v),p(i-1,v)],True)
    def text(self,mat,string,center,width,height,font='bold',depth=.025,rear=False,north=False):
        if font not in self.fonts:
            path={'bold':'Arial Bold.ttf','italic':'Georgia Bold Italic.ttf','serif':'Georgia Bold.ttf'}[font]
            self.fonts[font]=bpy.data.fonts.load('/System/Library/Fonts/Supplemental/'+path)
        cu=bpy.data.curves.new('lettering','FONT')
        cu.body=string
        cu.font=self.fonts[font]
        cu.align_x=cu.align_y='CENTER'
        cu.extrude=depth/2
        cu.resolution_u=5
        ob=bpy.data.objects.new('lettering',cu)
        bpy.context.collection.objects.link(ob)
        bpy.context.view_layer.update()
        m=ob.to_mesh()
        m.calc_loop_triangles()
        xs=[v.co.x for v in m.vertices];ys=[v.co.y for v in m.vertices]
        x,y,z=center
        def point(i):
            a,b,c=m.vertices[i].co
            along = ((a-minx)/dx-.5)*width
            up = z+((b-miny)/dy-.5)*height
            if rear:return (x-c,y-along,up)
            if north:return (x-along,y+c,up)
            return (x+along,y-c,up)
        minx,miny=min(xs),min(ys);dx,dy=max(xs)-minx,max(ys)-miny
        for tri in m.loop_triangles:self.face(mat,[point(i) for i in tri.vertices])
        ob.to_mesh_clear()
        bpy.data.objects.remove(ob,do_unlink=True)
    def registration(self,ink,x,z,code):
        # Rear plate on the three original cars, using the existing metal backing.
        self.text(ink,code,(x,0,z),.246,.068,depth=.002,rear=True)
        self.text(ink,'FLORIDA',(x,0,z+.055),.12,.015,depth=.002,rear=True)
        for side in (-1,1):
            self.ball(ink,(x,.112*side,z+.056),(.002,.005,.005),8)
    def save(self):
        mats={}
        for name,d in self.materials.items():
            m=mats[name]=bpy.data.materials.new(name)
            m.diffuse_color=tuple(((d['rgb']>>i&255)/255)**2.2 for i in (16,8,0))+(1,)
            m.roughness=d['rough'];m.metallic=d['metal']
        manifest=dict(materials=self.materials,meshes={})
        for name,(verts,faces,info,_) in self.parts.items():
            g=bpy.data.meshes.new(name)
            g.from_pydata(verts,[],faces)
            g.update()
            obj=bpy.data.objects.new(name,g)
            bpy.context.collection.objects.link(obj)
            names=list(dict.fromkeys(f[0] for f in info))
            for t in names:g.materials.append(mats[t])
            ids={s:i for i,s in enumerate(names)}
            g.polygons.foreach_set('material_index',[ids[t] for t,s,uv in info])
            g.polygons.foreach_set('use_smooth',[s for t,s,uv in info])
            tex=g.uv_layers.new(name='TexCoord')
            coords=[]
            for poly,(t,s,uv),tri in zip(g.polygons,info,faces):
                if uv:
                    for a,b in uv:coords.extend([a,b])
                else:
                    r=4 if 'Asphalt' in t else 2.8
                    axis=max(range(3),key=lambda i:abs(poly.normal[i]))
                    for v in tri:
                        x,y,z=verts[v]
                        coords.extend(((y if axis==0 else x)/r,(z if axis!=2 else y)/r))
            tex.data.foreach_set('uv',coords)
            g.validate()
            g.update()
            bpy.ops.object.select_all(action='DESELECT')
            obj.select_set(True)
            bpy.context.view_layer.objects.active=obj
            target=dest/(name+'.fbx')
            if not (keep and target.exists() and name not in args):
                bpy.ops.export_scene.fbx(filepath=str(target),use_selection=True,object_types={'MESH'},
                    apply_scale_options='FBX_SCALE_UNITS',axis_forward='-Z',axis_up='Y',bake_anim=False,
                    mesh_smooth_type='FACE',use_triangles=True,add_leaf_bones=False)
            manifest['meshes'][name]=dict(slots=names,bounds=[list(v) for v in obj.bound_box],tris=sum(len(f)-2 for f in faces))
            print('EASTBAY_MESH',name,manifest['meshes'][name]['tris'],len(names),flush=True)
        (dest/'scene.json').write_text(json.dumps(manifest,indent=1))
        bpy.ops.wm.save_as_mainfile(filepath=str(dest/'EastBay.blend'),compress=True)

b=Builder()
args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
keep='--only-new' in args
modules=[a for a in args if a!='--only-new' and not a.startswith('SM_')] or ['street','frontage','planting','pedestrians','terrace','backdrop','modular','modern','fleet','gt','evpickup','crossover','cars','suvs','trucks','alloys','skyway','guideway']
for module in modules:
    b.group('SM_'+module.title())
    importlib.import_module(module).build(b)
b.save()
