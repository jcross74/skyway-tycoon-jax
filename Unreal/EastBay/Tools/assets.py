import unreal as u, pathlib, json
root=pathlib.Path(u.Paths.convert_relative_path_to_full(u.Paths.project_dir()))
folder=root/'Art'/'Export'
data=json.loads((folder/'scene.json').read_text())
tools=u.AssetToolsHelpers.get_asset_tools()
lib=u.EditorAssetLibrary
package='/Game/EastBay'
def setp(obj,**props):
    for key,value in props.items():obj.set_editor_property(key,value)
    return obj
def load_file(path):
    mesh=path.suffix=='.fbx'
    destination=package+('/Meshes' if mesh else '/Surfaces')
    package_name=destination+'/'+path.stem
    if lib.does_asset_exist(package_name) and (root/'Content'/package_name[6:]).with_suffix('.uasset').stat().st_mtime>path.stat().st_mtime:
        return lib.load_asset(package_name)
    task=setp(u.AssetImportTask(),filename=str(path),destination_path=destination,automated=True,save=True,replace_existing=True)
    if mesh:
        opts=setp(u.FbxImportUI(),automated_import_should_detect_type=False,
            mesh_type_to_import=u.FBXImportType.FBXIT_STATIC_MESH,import_mesh=True,
            import_as_skeletal=False,import_materials=False,import_textures=False)
        setp(opts.static_mesh_import_data,combine_meshes=True,build_nanite=False,
             auto_generate_collision=False,generate_lightmap_u_vs=False,convert_scene=True,
             convert_scene_unit=True,transform_vertex_to_absolute=True,
             normal_import_method=u.FBXNormalImportMethod.FBXNIM_IMPORT_NORMALS)
        setp(task,options=opts,factory=u.FbxFactory())
    tools.import_asset_tasks([task])
    keys=task.get_editor_property('imported_object_paths')
    if not keys:raise RuntimeError('Import failed '+str(path))
    return lib.load_asset(keys[0])
def slot_name(s):
    return str(s.get_editor_property('imported_material_slot_name'))
def get_mesh(name):
    obj=load_file(folder/(name+'.fbx'))
    bounds=obj.get_bounding_box()
    u.log('EASTBAY '+name+' '+str(bounds.min)+' '+str(bounds.max)+' '+str([slot_name(s) for s in obj.get_editor_property('static_materials')][:3]))
    return obj
