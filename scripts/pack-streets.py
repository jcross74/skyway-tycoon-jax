"""Rebuild the city furniture with python3 scripts/pack-streets.py "/path/to/Game Assets"."""
from pathlib import Path
from tempfile import TemporaryDirectory
from subprocess import run
from sys import argv
import tarfile

# Read only the named meshes. Never unpack an entire Unity project or run
# package scripts. The source FBX files never enter the game directory.
packs = {
    'Shopping_Plaza_Map': {'shelter': 'SM_Prop_Bus_Stop_01'},
    'Shops': {'chair': 'SM_Prop_Cafe_Chair_01', 'table': 'SM_Prop_Cafe_Table_Small_02'},
    'Palm_City': {'dock': 'SM_Bld_Dock_Platform_01', 'rail': 'SM_Bld_Dock_Railing_01'},
    'Pro_Racer': {'booth': 'SM_Prop_Ticket_Booth_01'},
}

def read_pack(folder, dest, pack, models):
    source = next(folder.glob(f'POLYGON_{pack}_Unity_*.unitypackage'))
    wanted = {name+'.fbx': key for key,name in models.items()}
    with tarfile.open(source, 'r:gz') as archive:
        for item in archive.getmembers():
            if not (item.isfile() and item.name.endswith('/pathname') and item.size < 2048):
                continue
            path = archive.extractfile(item).read().decode().strip()
            key = wanted.pop(Path(path).name, None)
            if not key:
                continue
            asset = archive.getmember(item.name[:-8]+'asset')
            if not asset.isfile() or asset.size > 4_000_000:
                raise ValueError(path)
            (dest/(key+'.fbx')).write_bytes(archive.extractfile(asset).read())
    if wanted:
        raise ValueError(f'Missing in {source.name}: {list(wanted)}')

if __name__ == '__main__':
    if len(argv)!=2:
        raise SystemExit(__doc__)
    with TemporaryDirectory() as tmp:
        for pack, models in packs.items():
            read_pack(Path(argv[1]), Path(tmp), pack, models)
        run(['node', str(Path(__file__).with_suffix('.mjs')), tmp], check=True)
