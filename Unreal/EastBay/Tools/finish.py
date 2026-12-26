"""East Bay master materials and parameter variations."""
from assets import *
from roster import palette
edit=u.MaterialEditingLibrary
base_path=package+'/Materials'
def make(name,cls,factory):
    path=base_path+'/'+name
    if lib.does_asset_exist(path):return lib.load_asset(path)
    return tools.create_asset(name,base_path,cls,factory())
def save(a):
    if not lib.save_loaded_asset(a,only_if_is_dirty=False): raise RuntimeError('Failed saving '+a.get_name())
    return a
def texture(key):
    t=lib.load_asset(package+'/Surfaces/'+key)
    if key.endswith(('_N','_R')):
        setting=u.TextureCompressionSettings.TC_NORMALMAP if key.endswith('_N') else u.TextureCompressionSettings.TC_MASKS
        if t.get_editor_property('compression_settings')!=setting or t.get_editor_property('srgb'):
            setp(t,srgb=False,compression_settings=setting)
            save(t)
    return t

def master(kind):
    mat=make('M_EastBay_'+kind,u.Material,u.MaterialFactoryNew)
    edit.delete_all_material_expressions(mat)
    setp(mat,two_sided=True)
    def node(cls,x,y,**fields):
        return setp(edit.create_material_expression(mat,cls,x,y),**fields)
    def prop(src,prop,channel=''):
        if not edit.connect_material_property(src,channel,getattr(u.MaterialProperty,'MP_'+prop)):
            raise RuntimeError('Material connection failed '+kind+' '+prop)
    def scalar(name,default,y):
        return node(u.MaterialExpressionScalarParameter,-540,y,parameter_name=name,default_value=default)
    def color(name,y,default=1.):
        return node(u.MaterialExpressionVectorParameter,-920,y,parameter_name=name,default_value=u.LinearColor(default,default,default,1.))
    def sample(name,default,y,mode='COLOR'):
        return node(u.MaterialExpressionTextureSampleParameter2D,-1050,y,parameter_name=name,texture=texture(default),sampler_type=getattr(u.MaterialSamplerType,'SAMPLERTYPE_'+mode))
    def multiply(a,b,y):
        res=node(u.MaterialExpressionMultiply,-410,y)
        for n,port in [(a,'A'),(b,'B')]:edit.connect_material_expressions(n,'',res,port)
        return res
    tint=color('Tint',-400)
    if kind in ('People','Cladding'):
        if kind=='People':setp(mat,blend_mode=u.BlendMode.BLEND_MASKED,opacity_mask_clip_value=.4)
        tex=sample('Diffuse','T_rosita',-80)
        if kind=='People':prop(tex,'OPACITY_MASK','A')
        prop(multiply(tint,tex,-280),'BASE_COLOR')
    elif kind=='Paving':
        prop(multiply(tint,sample('Diffuse','T_Cast',-120),-380),'BASE_COLOR')
        prop(sample('Normal','T_Cast_N',560,'NORMAL'),'NORMAL','RGB')
        prop(sample('Rough','T_Cast_R',204,'MASKS'),'ROUGHNESS','R')
    else:
        prop(tint,'BASE_COLOR')
        if kind=='Glass':
            setp(mat,blend_mode=u.BlendMode.BLEND_TRANSLUCENT,translucency_lighting_mode=u.TranslucencyLightingMode.TLM_SURFACE_PER_PIXEL_LIGHTING)
            prop(scalar('Opacity',.26,560),'OPACITY')
            prop(scalar('Specular',.8,760),'SPECULAR')
        else:prop(color('Emission',400,0),'EMISSIVE_COLOR')
    if kind!='Paving':prop(scalar('Roughness',.55,40),'ROUGHNESS')
    prop(scalar('Metallic',0,230),'METALLIC')
    edit.recompile_material(mat)
    return save(mat)
def linear(rgb,mul=1):
    return u.LinearColor(*[mul*(((rgb>>n)&255)/255.)**2.2 for n in [16,8,0]],1)
def finishes():
    for tex in sorted(folder.glob('T_*.*')):load_file(tex)
    masters={name:master(name) for name in ['Opaque','Glass','People','Cladding','Paving']}
    result={}
    cabin_glass = {slot for name,mesh in data['meshes'].items()
                   if name.startswith('SM_Fleet') and name.endswith('_Glass')
                   for slot in mesh['slots']}
    specs = dict(data['materials'])
    for paint, (rgb, rough, metal) in palette.items():
        specs['M_Paint_'+paint] = dict(rgb=rgb, rough=rough, metal=metal, glow=0, glass=False)
    for key,v in specs.items():
        pbr=v.get('texture')
        rgb=v['rgb']
        if key in ('M_Bay_Limestone','M_Bay_Keystone','M_Bay_Travertine','M_Bay_Granite'):pbr='T_Cast.png'
        kind='Opaque'
        if v['glass']:kind='Glass'
        elif key.startswith('M_Walker'):kind='People'
        elif pbr:kind='Paving' if pbr.startswith(('T_Cast','T_Pavement','T_Asphalt')) else 'Cladding'
        inst=make('MI_'+key[2:],u.MaterialInstanceConstant,u.MaterialInstanceConstantFactoryNew)
        edit.set_material_instance_parent(inst,masters[kind])
        def scalar(k,v):edit.set_material_instance_scalar_parameter_value(inst,k,v)
        def vector(k,v):edit.set_material_instance_vector_parameter_value(inst,k,v)
        def tex(k,v):edit.set_material_instance_texture_parameter_value(inst,k,texture(v))
        vector('Tint',linear(rgb,2.05 if key.startswith('M_Bay_') and pbr else 1))
        scalar('Metallic',v['metal'])
        if kind!='Paving':scalar('Roughness',v['rough'])
        if kind=='Opaque':vector('Emission',linear(rgb,v['glow']*1.7))
        if kind=='Glass':
            opacity = .62 if key.startswith('M_Skyway_') else .26
            scalar('Opacity',.42 if key in cabin_glass else opacity)
        if pbr:
            stem=pathlib.Path(pbr).stem
            tex('Diffuse',stem)
            if kind=='Paving':
                tex('Normal',stem+'_N')
                tex('Rough',stem+'_R')
        edit.update_material_instance(inst)
        result[key]=save(inst)
    u.log('EASTBAY finishes '+str(len(result)))
    return result
