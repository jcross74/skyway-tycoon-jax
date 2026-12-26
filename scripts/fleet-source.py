"""Extract only original vehicle meshes from the local East Bay Blender build.
Run with Blender -b Unreal/EastBay/Art/Export/EastBay.blend -P scripts/fleet-source.py.
The intermediate and original Blender scene stay outside of the public directory.
"""
import sys
from pathlib import Path
import json
import bpy
import numpy as np

assert bpy.app.background
base = Path(__file__).resolve().parents[1] / 'Unreal' / 'EastBay'
sys.path[:0] = [str(base/'Tools'), str(base/'Art')]
from roster import models, palette
from fleet import SEATS

out = base/'Art'/'Export'
materials = json.loads((out/'scene.json').read_text())['materials']
data = {'cars': {}, 'palette': [entry[0] for entry in palette.values()]}
# Outside door width, belt line, glazing at base and top, floor, roof apex.
profiles = {
    'Metro': (1.87,.93,[-1.90,-1.016,.235,1.051],.14,1.462),
    'Apex': (1.93,.93,[-1.825,-.91,-.027,.832],.12,1.375),
    'GT': (1.98,.89,[-2.065,-1.035,.197,1.065],.14,1.45),
    'Cross': (1.90,1.02,[-1.94,-1.39,.102,.914],.205,1.60),
    'Cove': (1.86,1.07,[-1.943,-1.51,.159,.887],.202,1.694),
    'Summit': (1.995,1.16,[-2.235,-1.941,.287,.985],.224,1.838),
    'Volt': (2.065,1.216,[-1.074,-.951,.527,1.152],.275,1.81),
    'Trail': (1.94,1.204,[-1.012,-.798,.40,1.068],.317,1.835),
    'Ridge': (2.08,1.284,[-1.207,-1.126,.708,1.284],.283,1.932),
}

def array(collection, field, size=1, dtype=np.float32):
    a = np.empty(len(collection)*size, dtype)
    collection.foreach_get(field, a)
    return a.reshape(-1,size) if size>1 else a

def extract(name, model, center, wheel=False):
    g = bpy.data.objects[name].data
    g.calc_loop_triangles()
    corners = array(g.loop_triangles,'loops',3,np.int32)
    mats = array(g.loop_triangles,'material_index',dtype=np.int32)
    vertices = array(g.loops,'vertex_index',dtype=np.int32)
    coords = array(g.vertices,'co',3)[vertices]
    normals = array(g.corner_normals,'vector',3)
    coords[:,0] -= center
    if wheel: coords /= models[model].radius
    # Blender +Z up, -Y on the passenger side. Three.js +Y up, +Z passenger.
    def convert(v):return v[:,[0,2,1]]*[1,1,-1]
    packed = np.column_stack((convert(coords),convert(normals))).astype('<f4')
    parts=[]
    for idx,material in enumerate(g.materials):
        key=material.name
        if key.startswith('M_Driver'):continue  # use the game's four posed drivers
        info=materials[key]
        faces=corners[mats==idx]
        if not faces.size:continue
        part='Wheel' if wheel else ('Paint' if key==models[model].paint_slot else 'Glass' if info['glass'] else 'Trim')
        chunk=packed[faces].copy()
        if part=='Glass':
            # These panes are rendered single sided in reduced graphics.
            mid=chunk[:,:,:3].mean(axis=1)-[0,profiles[model][1],0]
            direction=np.cross(chunk[:,1,:3]-chunk[:,0,:3],chunk[:,2,:3]-chunk[:,0,:3])
            reverse=(mid*direction).sum(axis=1)<0
            chunk[reverse]=chunk[reverse,::-1]
            chunk[reverse,:,3:]*=-1
        parts.append(dict(start=stream.tell(),count=len(faces)*3,kind=part,slot=key,
                          color=info['rgb'],glow=info['glow']))
        stream.write(chunk.tobytes())
    return parts

with open(out/'fleet-source.bin','wb') as stream:
    for model,spec in models.items():
        center=(spec.front+spec.rear)/2
        width,belt,cabin,floor,height=profiles[model]
        pose,back,hub,left,steer,crown=SEATS[model]
        name='SM_Fleet'+model
        data['cars'][model]=dict(
            extras=dict(model=model, width=width,height=height,axle=(spec.front-spec.rear)/2,
                        radius=spec.radius,track=spec.track_half,belt=belt,base=floor,
                        cabin=[x-center for x in cabin],seat=[back-center, left, crown],
                        pose='Sport' if model=='Apex' else pose),
            parts=extract(name,model,center)+extract(name+'_Glass',model,center))
    data['wheel']=extract('SM_RimGT','GT',0,True)
(out/'fleet-source.json').write_text(json.dumps(data))
print('Extracted',len(data['cars']),'Skyway vehicles')
