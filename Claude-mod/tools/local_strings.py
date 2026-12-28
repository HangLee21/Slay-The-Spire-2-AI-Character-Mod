"""Read only the public Chinese and English string tables in an installed build.
Never write the original strings, card assets, or the game files. Reject encrypted files.
"""
from pathlib import Path
import struct
import json

def read_strings(game, name='cards'):
    files = {f'localization/{lang}/{name}.json':lang for lang in ['eng', 'zhs']}
    data = {}
    with (Path(game)/'SlayTheSpire2.pck').open('rb') as f:
        magic = f.read(4)
        version, _, _, _, flags, base, directory = struct.unpack('<5I2Q', f.read(36))
        if magic != b'GDPC' or version != 3 or flags & 1:
            raise ValueError('Need an unencrypted local v3 resource directory')
        f.seek(directory)
        count = struct.unpack('<I',f.read(4))[0]
        for _ in range(count):
            length=struct.unpack('<I', f.read(4))[0]
            if length>16384:
                raise ValueError('Unexpected directory record')
            key=f.read(length).rstrip(b'\0').decode('utf-8').removeprefix('res://')
            position,size,_,flags=struct.unpack('<QQ16sI',f.read(36))
            if key not in files: continue
            if flags & 1 or size>16*1024*1024:
                raise ValueError('Expected readable localization JSON')
            origin=f.tell()
            f.seek(base+position)
            data[files[key]]=json.loads(f.read(size).decode('utf-8-sig'))
            f.seek(origin)
            if len(data)==len(files): break
    if set(data)!=set(files.values()): raise FileNotFoundError(list(files))
    return data
