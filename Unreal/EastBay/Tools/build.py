"""Run with UnrealEditor -ExecutePythonScript, only writes the generated EastBay map."""
import sys, pathlib, math
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parent))
from finish import *
from grade import grade
from build_parts import assemble
import traffic

actors=u.get_editor_subsystem(u.EditorActorSubsystem)
levels=u.get_editor_subsystem(u.LevelEditorSubsystem)
maps=u.EditorLoadingAndSavingUtils
target=package+'/EastBay'
def position(p):
    x,y,z=p
    return u.Vector(100*x,-100*y,100*z)
def spawn(cls,label,p=(0,0,0),r=None,group='Lighting'):
    actor=actors.spawn_actor_from_class(cls,position(p),r or u.Rotator())
    actor.set_actor_label(label)
    actor.set_folder_path(group)
    return actor
def daylight():
    sun=spawn(u.DirectionalLight,'Sun   |   afternoon',(32,-12,12),u.Rotator(pitch=-34,yaw=-57,roll=0))
    light=sun.get_component_by_class(u.DirectionalLightComponent)
    light.set_mobility(u.ComponentMobility.MOVABLE)
    setp(light,intensity=9.0,light_source_angle=1.18,atmosphere_sun_light=True,
         dynamic_shadow_distance_movable_light=13000.,dynamic_shadow_cascades=4,
         use_temperature=True,temperature=5250.)
    spawn(u.SkyAtmosphere,'River sky')
    fill=spawn(u.SkyLight,'Sky reflection',(32,-12,9)).get_component_by_class(u.SkyLightComponent)
    fill.set_mobility(u.ComponentMobility.MOVABLE)
    setp(fill,real_time_capture=True,intensity=1.1)
    fog=spawn(u.ExponentialHeightFog,'Haze',(0,0,0)).get_component_by_class(u.ExponentialHeightFogComponent)
    setp(fog,fog_density=.014,fog_height_falloff=.21,start_distance=2800.)
    u.log('EASTBAY sky OK')
views=[
    ('Bay Street',(55,-24.1,15.65),(32,-11.8,6.61),66),
    ('Cowford Chophouse',(-7.8,-11.96,3.61),(7.44,0,6.12),72),
    ('Westbound',(43.4,-10.85,1.45),(26.9,-7.4,2.56),68),
    ('The block',(61,-26,17.65),(24,-7.9,5.21),73),
    ('Storefronts',(35.46,-9.96,3.49),(45.45,-.32,4.38),67),
    ('Sedan',(21.8,-10.84,1.03),(28.2,-7.38,1.02),51),
    ('South side',(36.62,-22.7,2.53),(25.6,-35.05,1.956),69),
    ('Terraces',(52.19,-10.87,2.45),(57.44,-.4,3.847),76),
    ('Crossover',(45.4,-10.7,1.28),(52,-7.61,1.02),52),
    ('Guideway',(5,-8,11.15),(32,-16,8.38),55),
    ('Pickup',(47,-20.05,1.12),(40,-17.6,1.1),52),
    ('Apex',(-2.2,-11.63,.94),(4.1,-7.55,.94),50),
    ('Summit',(-27.85,-11.94,1.34),(-21,-7.64,1.12),50),
    ('Metro',(57.5,-7.24,1.19),(64,-11.05,.94),50),
    ('Cove',(54.24,-18.37,1.22),(48,-14.31,1.01),49),
    ('Trail',(20.98,-18.59,1.32),(14,-14.18,1.11),51),
    ('Ridge',(75.49,-22.08,1.42),(68,-17.71,1.19),52),
    ('Brownstones',(10.2,-10.33,5.37),(31.3,-.331,5.726),77)]
def cameras():
    for index,(name,loc,at,fov) in enumerate(views):
        r=u.MathLibrary.find_look_at_rotation(position(loc),position(at))
        camera=spawn(u.CameraActor,name,loc,r,'Views')
        setp(camera.camera_component,constrain_aspect_ratio=False,field_of_view=float(fov))
        if not index:
            levels.set_level_viewport_camera_info(position(loc),r,levels.get_active_viewport_config_key())
            levels.set_level_viewport_fov(float(fov),levels.get_active_viewport_config_key())
            spawn(u.PlayerStart,'Start',loc,r,'Views')
    actors.select_nothing()
def main():
    world=maps.new_blank_map(False)
    daylight()
    cameras()
    assemble(spawn)
    grade(actors)
    actors.select_nothing()
    if not maps.save_map(world,target):raise RuntimeError('Map could not be saved')
    u.log('EASTBAY SAVED '+world.get_path_name())
    traffic.animate(actors,spawn)
    actors.select_nothing()
    if not maps.save_map(world,target):raise RuntimeError('Animation could not be saved')
    u.log('EASTBAY PLAYBACK SAVED')
main()
