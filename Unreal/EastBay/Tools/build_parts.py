from finish import *
from traffic import place
from bay_lot import parking
def assemble(spawn):
    materials=finishes()
    meshes={}
    surfaces={}
    for name,meta in data['meshes'].items():
        mesh=get_mesh(name)
        slots=mesh.get_editor_property('static_materials')
        assert set(slot_name(s) for s in slots)==set(meta['slots']), name+' material mismatch'
        meshes[name]=mesh
        surfaces[name]=[slot_name(s) for s in slots]
    def part(name,label,loc=(0,0,0),yaw=0,moving=False,paint=None):
        actor=spawn(u.StaticMeshActor,label,loc,u.Rotator(pitch=0,roll=0,yaw=float(yaw)),'Motion' if moving else 'City')
        comp=actor.static_mesh_component
        comp.set_static_mesh(meshes[name])
        if paint and surfaces[name].count(paint[0]) != 1:
            raise RuntimeError(f'{name} requires one paint slot named {paint[0]}')
        for i,slot in enumerate(surfaces[name]):
            material=materials[paint[1] if paint and slot==paint[0] else slot]
            comp.set_material(i,material)
            if comp.get_material(i)!=material:raise RuntimeError('Assignment failed: '+material.get_name())
        if name.endswith('_Glass'):comp.set_cast_shadow(False)
        return actor
    for name in meshes:
        if not name.startswith(('SM_Skyway','SM_Fleet','SM_Rim')):part(name,name[3:])
    for label,name,loc,yaw,paint in parking():
        actor = part(name,label,loc,yaw,paint=paint)
        actor.static_mesh_component.set_mobility(u.ComponentMobility.STATIC)
        if name.endswith('_Glass'):
            # The rolling models have baked occupants. Use opaque reflective
            # glass for parked vehicles so no drivers show through the cabin.
            actor.static_mesh_component.set_material(0,materials['M_LotGlass'])
    place(part)
