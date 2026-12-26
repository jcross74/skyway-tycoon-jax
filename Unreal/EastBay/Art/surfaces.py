"""Prepare a 2K copy for each Unreal texture. Originals remain in Downloads."""
import bpy, numpy as np, zipfile, pathlib, shutil
out=pathlib.Path(__file__).resolve().parent/'Export'
out.mkdir(exist_ok=True)
home=pathlib.Path.home()/'Downloads'
base=home/'Game Assets'/'Asphalt032_2K-JPG'
for suffix,key in [('Color',''),('NormalDX','_N'),('Roughness','_R')]:
    shutil.copyfile(base/('Asphalt032_2K-JPG_'+suffix+'.jpg'),out/('T_Asphalt'+key+'.jpg'))
for key,stem in [('Pavement','concrete_pavement'),('Cast','concrete')]:
    with zipfile.ZipFile(home/(stem+'_4k.blend.zip')) as zf:
        for name,suffix in [('diff',''),('nor_gl','_N'),('rough','_R')]:
            path=next(n for n in zf.namelist() if n.startswith('textures/'+stem+'_'+name+'_'))
            source=out/('input'+pathlib.Path(path).suffix)
            source.write_bytes(zf.read(path))
            image=bpy.data.images.load(str(source),check_existing=False)
            image.colorspace_settings.name='Non-Color'
            image.scale(2048,2048)
            if name=='nor_gl':
                pix=np.empty(len(image.pixels),dtype=np.float32)
                image.pixels.foreach_get(pix)
                pix[1::4]=1-pix[1::4]
                image.pixels.foreach_set(pix)
            image.filepath_raw=str(out/('T_'+key+suffix+'.png'))
            image.file_format='PNG'
            image.save()
            bpy.data.images.remove(image)
            source.unlink()
