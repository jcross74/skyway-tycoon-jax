"""Render the level through Unreal Editor's game viewport after allowing Lumen to settle."""
import unreal as u, pathlib, time, traceback
out=pathlib.Path(u.Paths.convert_relative_path_to_full(u.Paths.project_dir()))/'Previews'
out.mkdir(exist_ok=True)
levels=u.get_editor_subsystem(u.LevelEditorSubsystem)
actors=u.get_editor_subsystem(u.EditorActorSubsystem)
if not levels.get_current_level().get_path_name().startswith('/Game/EastBay/EastBay.'):
    if not levels.load_level('/Game/EastBay/EastBay'):raise RuntimeError('No EastBay level')
shots=[('Bay Street','EastBay'),('Cowford Chophouse','Coffee'),('Westbound','Westbound'),('The block','Overview'),('Storefronts','Records')]
shots.extend([('Sedan','Sedan'),('Crossover','Crossover'),('Guideway','Guideway'),('Pickup','Pickup'),('South side','South'),('Terraces','Terraces'),('Brownstones','Brownstones')])
shots.extend((name,name) for name in ('Apex','Metro','Cove','Summit','Ridge','Trail'))
cams={a.get_actor_label():a for a in actors.get_all_level_actors() if isinstance(a,u.CameraActor)}
if not all(n in cams for n,_ in shots):raise RuntimeError(str(cams))
key=levels.get_active_viewport_config_key()
levels.editor_set_game_view(True)
u.log('EASTBAY ready for captures')
state={'shot':0,'frame':0,'start':time.time(),'task':None}
def finish():
    u.unregister_slate_post_tick_callback(state['handle'])
    u.EditorPythonScripting.set_keep_python_script_alive(False)
def run(dt):
    if state.get('busy'):return
    state['busy']=True
    try:
        if time.time()-state['start']>540: raise RuntimeError('Timed out')
        if state['shot']>=len(shots):
            u.log('EASTBAY Finished')
            finish()
            return
        name,file=shots[state['shot']]
        camera=cams[name]
        path=out/(file+'.png')
        if state['frame']==0:
            levels.set_level_viewport_camera_info(camera.get_actor_location(),camera.get_actor_rotation(),key)
            levels.set_level_viewport_fov(camera.camera_component.field_of_view,key)
            levels.editor_invalidate_viewports()
            u.log('EASTBAY warming '+name)
        if state['frame']==42:
            u.AutomationLibrary.finish_loading_before_screenshot()
            state['task']=u.AutomationLibrary.take_high_res_screenshot(3200,1800,str(path),camera=camera,delay=.55)
            u.log('EASTBAY request '+str(path))
        state['frame']+=1
        if state['frame']>48 and state['task'].is_task_done():
            u.log('EASTBAY captured '+name+' '+str(path.exists()))
            state.update(frame=0,shot=state['shot']+1,task=None)
    except Exception:
        u.log_error(traceback.format_exc())
        finish()
    finally:
        state['busy']=False
u.EditorPythonScripting.set_keep_python_script_alive(True)
state['handle']=u.register_slate_post_tick_callback(run)
