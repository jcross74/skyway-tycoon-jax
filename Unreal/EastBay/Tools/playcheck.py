"""Check native Play In Editor transforms independent of the offline preview."""
import unreal as u, traceback, time, pathlib, sys
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parent))
from roster import cars, validate
from traffic import pieces
from bay_lot import parking
validate()
expected = {label: mesh for label,mesh,_ in pieces()}
parked = {label: mesh for label,mesh,*_ in parking()}
paints = {label: 'MI_Paint_'+paint for label,model,paint,*_ in cars()}
levels=u.get_editor_subsystem(u.LevelEditorSubsystem)
actors=u.get_editor_subsystem(u.EditorActorSubsystem)
items=actors.get_all_level_actors()
tracks=[a for a in items if isinstance(a,u.LevelSequenceActor)]
assert len(tracks)==1 and tracks[0].get_editor_property('playback_settings').auto_play
seq=tracks[0].get_sequence()
count=len(seq.get_bindings())
assert count==len(expected)==204, count
checked = set()
stationary = set()
cams=[a for a in items if isinstance(a,u.CameraActor)]
for a in items:
    if not isinstance(a,u.StaticMeshActor):continue
    c=a.static_mesh_component
    name = c.static_mesh.get_name()
    if name.startswith(('SM_Fleet','SM_Rim','SM_Skyway')):
        label = a.get_actor_label()
        if label in parked:
            assert parked[label]==name and label not in stationary
            assert c.get_editor_property('mobility')==u.ComponentMobility.STATIC
            stationary.add(label)
        else:
            assert expected.get(label)==name and label not in checked, (label,name)
            checked.add(label)
        if label in paints:
            installed = [c.get_material(i).get_name() for i in range(c.get_num_materials())]
            assert [m for m in installed if m.startswith('MI_Paint_')]==[paints[label]], label
    for i in range(c.get_num_materials()):
        mat=c.get_material(i)
        assert mat and mat.get_path_name().startswith('/Game/EastBay/Materials/'),a.get_actor_label()
assert stationary==parked.keys(),parked.keys()-stationary
assert checked==expected.keys(),expected.keys()-checked
u.log(f'EASTBAY Verified {len(paints)} paint assignments, all surfaces, {len(cams)} cameras, {count} bindings')
state={'ticks':0,'active':False,'start':time.time()}
def finish():
    u.unregister_slate_post_tick_callback(state['handle'])
    if levels.is_in_play_in_editor():levels.editor_request_end_play()
    u.EditorPythonScripting.set_keep_python_script_alive(False)
def run(dt):
    if state['active']:return
    state['active']=True
    try:
        if time.time()-state['start']>60:raise RuntimeError('PIE timeout')
        world=u.get_editor_subsystem(u.UnrealEditorSubsystem).get_game_world()
        if not world:return
        state['ticks']+=1
        if state['ticks'] not in [10,52]:return
        positions={}
        for actor in u.GameplayStatics.get_all_actors_of_class(world,u.StaticMeshActor):
            name=actor.static_mesh_component.static_mesh.get_name()
            if not name.startswith(('SM_Fleet','SM_Rim','SM_Skyway')):continue
            if actor.static_mesh_component.get_editor_property('mobility')==u.ComponentMobility.STATIC:continue
            positions[actor.get_name()]=(name,actor.get_actor_location().x,actor.get_actor_rotation().pitch)
        if state['ticks']==10:
            state['first']=positions
            return
        moved={k for k,p in positions.items() if abs(p[1]-state['first'][k][1])>1 and
               (not p[0].startswith('SM_Rim') or abs(p[2]-state['first'][k][2])>.1)}
        assert len(moved)==len(positions)==count, (len(moved),positions.keys()-moved)
        u.log(f'EASTBAY PLAY CONFIRMED all {len(moved)} moving parts, including all wheel rotations')
        finish()
    except Exception:
        u.log_error(traceback.format_exc())
        finish()
    finally:state['active']=False
u.EditorPythonScripting.set_keep_python_script_alive(True)
state['handle']=u.register_slate_post_tick_callback(run)
levels.editor_play_simulate()
