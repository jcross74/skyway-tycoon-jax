"""Reusable wheel pivots and motion in metres. Positive X runs east."""
import math
import unreal as u
from assets import *
from roster import cars, models, validate, validate_meshes


def pieces():
    for ident,model,paint,x,y,speed in cars():
        direction=1 if speed>0 else -1
        yaw=0 if direction>0 else 180
        for tag in ('','_Glass'):
            yield ident+tag,'SM_Fleet'+model+tag,(x,y,0,yaw,speed,0)
        _,front,rear,dy,r=models[model]
        for axle,dx in [('F',front),('R',rear)]:
            for side in (1,-1):
                yield ident+'_'+axle+('N' if side>0 else 'S'),'SM_Rim'+model,(
                    x+dx*direction,y+dy*side,r,180 if side>0 else 0,speed,math.degrees(side*speed/r))
    for direction,x,y,speed in [('East',32,-17.8,12.0),('West',-45,-13.65,-11.8),('Inbound',59,-13.65,-11.8)]:
        for part in [n for n in data['meshes'] if n.startswith('SM_Skyway')]:
            yield direction+part[2:],part,(x,y,7.75,0 if speed>0 else 180,speed,0)
def place(spawn_mesh):
    validate()
    validate_meshes(data['meshes'])
    finishes = {label: (models[name].paint_slot, 'M_Paint_'+paint)
                for label,name,paint,*_ in cars()}
    for label,model,params in pieces():
        x,y,z,yaw,_,_=params
        a=spawn_mesh(model,label,(x,y,z),yaw,True,finishes.get(label))
        a.static_mesh_component.set_mobility(u.ComponentMobility.MOVABLE)
def animate(actors,spawn):
    path=package+'/LS_EastBay'
    if lib.does_asset_exist(path):
        seq=lib.load_asset(path)
        for binding in seq.get_bindings():binding.remove()
    else:
        seq=tools.create_asset('LS_EastBay',package,u.LevelSequence,u.LevelSequenceFactoryNew())
    seq.set_display_rate(u.FrameRate(30,1))
    seq.set_playback_start(0)
    seq.set_playback_end(480)
    moving={a.get_actor_label():a for a in actors.get_all_level_actors()}
    for label,model,(x,y,z,yaw,speed,spin) in pieces():
        actor=moving[label]
        binding=seq.add_possessable(actor)
        section=binding.add_track(u.MovieScene3DTransformTrack).add_section()
        section.set_range(0,480)
        channels=section.get_channels_by_type(u.MovieSceneScriptingDoubleChannel)
        for channel,initial,rate in zip(channels,[100*x,-100*y,100*z,0.,0.,yaw,1.,1.,1.],[100*speed,0,0,0,spin,0,0,0,0]):
            if not rate:
                channel.set_default(float(initial))
                continue
            for frame in [0,480]:
                channel.add_key(u.FrameNumber(frame),float(initial+rate*frame/30),interpolation=u.MovieSceneKeyInterpolation.LINEAR)
    lib.save_loaded_asset(seq,False)
    player=spawn(u.LevelSequenceActor,'Bay Street traffic',group='Motion')
    player.set_sequence(seq)
    settings=player.get_editor_property('playback_settings')
    setp(settings,auto_play=True,loop_count=setp(u.MovieSceneSequenceLoopCount(),value=-1))
    setp(player,playback_settings=settings)
    u.log('EASTBAY SEQUENCE '+str(len(seq.get_bindings())))
