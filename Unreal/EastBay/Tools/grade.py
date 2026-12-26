import unreal as u
def grade(actors):
    light=next(a for a in actors.get_all_level_actors() if isinstance(a,u.DirectionalLight)).get_component_by_class(u.DirectionalLightComponent)
    light.set_editor_property('dynamic_shadow_cascades',6)
    light.set_editor_property('temperature',5680.)
    volume=actors.spawn_actor_from_class(u.PostProcessVolume,u.Vector(3400,1380,150))
    volume.set_actor_label('St Johns   |   daylight exposure')
    volume.set_folder_path('Lighting')
    volume.set_editor_property('unbound',True)
    settings=volume.get_editor_property('settings')
    values=dict(auto_exposure_bias=.20,bloom_intensity=.20,lumen_front_layer_translucency_reflections=True,local_exposure_highlight_contrast_scale=.82)
    for k,v in values.items():
        settings.set_editor_property('override_'+k,True)
        settings.set_editor_property(k,v)
    volume.set_editor_property('settings',settings)
    for name in ['Bay_WindowGlass','Bay_DisplayGlass']:
        material=u.EditorAssetLibrary.load_asset('/Game/EastBay/Materials/MI_'+name)
        u.MaterialEditingLibrary.set_material_instance_vector_parameter_value(material,'Tint',u.LinearColor(.026,.054,.071,1))
        u.MaterialEditingLibrary.set_material_instance_scalar_parameter_value(material,'Opacity',.18 if name=='Bay_DisplayGlass' else .36)
        u.MaterialEditingLibrary.update_material_instance(material)
        u.EditorAssetLibrary.save_loaded_asset(material,False)
    actors.select_nothing()
