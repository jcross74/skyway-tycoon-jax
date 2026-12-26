"""Offline, frame-accurate Metal views with the same traffic transforms as LS_EastBay."""
import sys, pathlib, traceback, math
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parent))
from traffic import *
editor=u.get_editor_subsystem(u.LevelEditorSubsystem)
actors=u.get_editor_subsystem(u.EditorActorSubsystem)
editor.editor_set_game_view(True)
key=editor.get_active_viewport_config_key()
registry={a.get_actor_label():a for a in actors.get_all_level_actors()}
moving=[(registry[name],params) for name,model,params in pieces()]
camera=registry['Sedan']
# Match by body and finish so camera tracking uses the actual lane velocity.
# Times before frame zero allow the westbound cars to roll into the block.
fleet={(body,paint):(x,y,speed) for _,body,paint,x,y,speed in cars()}
order=[0,'Apex',1,'Trail',5,'Summit','Metro',4,'Cove','Ridge',3,2]
tracking={
    # Paint, start in seconds, longitudinal and lateral offsets, height, aim, FOV
    'Apex': ('Marigold',-1.67,-6.45,-3.72,1.06,.90,52),
    'Summit': ('Spruce',-4.29,-6.88,-4.13,1.34,1.12,53),
    'Metro': ('Atlantic',-1.98,-6.72,3.64,1.13,.99,52),
    'Trail': ('Solar',-.93,7.09,-4.04,1.43,1.08,52),
    'Cove': ('Mist',-1.67,6.13,-3.41,1.24,1.01,51),
    'Ridge': ('Glacier',-2.68,7.38,-2.44,1.49,1.13,51),
}
def loc(x,y,z):return u.Vector(100*x,-100*y,100*z)
def shot(i,p):
    if i in tracking:
        paint,start,dx,dy,height,aim,fov=tracking[i]
        x,y,speed=fleet[i,paint]
        t=start+p*2.75
        x+=speed*t
        return t,(x+dx*(1.04-.08*p),y+dy,height-.2*p),(x,y,aim),fov
    if i==0:
        t=-.86+p*2.75
        x=32+12*t
        return t,(x+21,-24.4,15.93+.5*p),(x-1,-13.6,6.7),68
    if i==1:
        t=-1.48+p*2.75
        x=28-8.9*t
        return t,(x-6.45+p*.9,-10.85-.23*p,1.17),(x+.19,-7.68,1.03),54
    if i==2:
        t=-.85+p*2.75
        x=32+12*t
        return t,(x+18,-8.7,11.67-.78*p),(x+3,-17.6,8.6),61
    if i==4:
        t=-.47+p*2.75
        x=52-8.9*t
        return t,(x-6.33,-11.16+.35*p,1.47-.28*p),(x+.05,-7.54,1.09),58
    if i==5:
        t=-.61+p*2.75
        x=41-10.6*t
        return t,(x,-10.96,1.53),(x-20,-8.32,2.40),70
    t=-1.15+p*2.75
    x=40+8.6*t
    return t,(x+6.8,-20.23,1.2),(x-.25,-17.7,1.12),55
def frame(i,p):
    t,eye,at,fov=shot(i,p)
    for actor,(x,y,z,yaw,speed,spin) in moving:
        actor.set_actor_location_and_rotation(loc(x+t*speed,y,z),u.Rotator(roll=0,pitch=spin*t,yaw=yaw),False,True)
    pos=loc(*eye)
    rot=u.MathLibrary.find_look_at_rotation(pos,loc(*at))
    camera.camera_component.set_field_of_view(float(fov))
    camera.set_actor_location_and_rotation(pos,rot,False,True)
    editor.set_level_viewport_camera_info(pos,rot,key)
    editor.set_level_viewport_fov(float(fov),key)
    editor.editor_invalidate_viewports()
actors.select_nothing()
scout='-Scout' in u.SystemLibrary.get_command_line()
dest=root/'Saved'/('Scout' if scout else 'Drive')
dest.mkdir(exist_ok=True)
steps=4 if scout else 66
state=dict(num=0,tick=0,task=None,busy=False)
def finish():
    u.unregister_slate_post_tick_callback(state['handle'])
    u.EditorPythonScripting.set_keep_python_script_alive(False)
def run(dt):
    if state['busy']:return
    state['busy']=True
    try:
        num=state['num']
        i,n=divmod(num,steps)
        if i>=len(order):
            u.log('EASTBAY movie done')
            finish()
            return
        file=dest/('drive-%04d.png'%num)
        if state['tick']==0:
            frame(order[i],n/(steps-1))
            if num==0:u.AutomationLibrary.finish_loading_before_screenshot()
        state['tick']+=1
        if state['tick']==(18 if n==0 or scout else 3):
            state['task']=u.AutomationLibrary.take_high_res_screenshot(960 if scout else 1600,540 if scout else 900,str(file),camera=camera,delay=0.)
        if state['task'] and state['task'].is_task_done() and file.exists():
            if num%10==0 or scout:u.log('EASTBAY movie '+str(num))
            state.update(num=num+1,tick=0,task=None)
        if state['tick']>1200:raise RuntimeError('Capture stalled '+str(file))
    except Exception:
        u.log_error(traceback.format_exc())
        finish()
    finally:state['busy']=False
u.EditorPythonScripting.set_keep_python_script_alive(True)
state['handle']=u.register_slate_post_tick_callback(run)
