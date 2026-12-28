"""Zip the exact local install tree. Optionally check another Godot 4.5 mod's path index."""
from pathlib import Path
from hashlib import file_digest
import argparse
import json
import struct
import tempfile
import zipfile

ROOT = Path(__file__).resolve().parents[1]
BUILD = ROOT/'dist/ClaudeLady'
OUT = ROOT/'output'


def index(path):
    # Read names only, never load or execute code from the other mod.
    with path.open('rb') as src:
        magic, version, _, _, _, flags, _, offset = struct.unpack('<4s5I2Q',src.read(40))
        if magic != b'GDPC' or version != 3 or flags & 1:
            raise ValueError(f'Expected a plain Godot v3 directory in {path}')
        src.seek(offset)
        count, = struct.unpack('<I',src.read(4))
        assert 0 < count < 100000
        names=set()
        for _ in range(count):
            n, = struct.unpack('<I',src.read(4))
            assert 0 < n <= 8192
            name=src.read(n).rstrip(b'\0').decode('utf8').casefold()
            assert name not in names
            names.add(name)
            assert len(src.read(36))==36
        return names


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--beside',type=Path)
    args=parser.parse_args()
    files=sorted(BUILD.iterdir())
    assert {p.name for p in files}=={'ClaudeLady.'+k for k in ('json','dll','pck')}
    assert all(p.is_file() and not p.is_symlink() and p.stat().st_size for p in files)
    data=json.loads((BUILD/'ClaudeLady.json').read_text(encoding='utf-8-sig'))
    assert data['id']=='ClaudeLady' and data['has_pck'] and data['has_dll']
    version=data['version']
    assert version.startswith('v') and all(k.isdigit() for k in version[1:].split('.'))
    names=index(BUILD/'ClaudeLady.pck')
    assert all(k.startswith(('claudelady/','.godot/imported/')) for k in names)
    portraits={k for k in names if k.startswith('claudelady/art/cards/') and k.endswith('.png.import')}
    assert len(portraits)==94 and 'claudelady/art/cards/d01.png.import' in portraits
    assert 'claudelady/art/cards/d02.png.import' not in portraits
    if args.beside:
        other=index(args.beside)
        overlap=names & other
        assert not overlap,sorted(overlap)[:5]
        print('PACK_PATHS_OK',len(names),len(other),'0 duplicates')
    dest=OUT/f'ClaudeLady-{version}.zip'
    OUT.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory(dir=OUT) as tmp:
        stage=Path(tmp)/dest.name
        with zipfile.ZipFile(stage,'w',zipfile.ZIP_STORED) as z:
            for src in files:
                z.write(src,'ClaudeLady/'+src.name)
        with zipfile.ZipFile(stage) as z:
            assert z.namelist()==['ClaudeLady/'+src.name for src in files]
            for name,src in zip(z.namelist(),files):
                with z.open(name) as member,src.open('rb') as raw:
                    assert file_digest(member,'sha256').digest()==file_digest(raw,'sha256').digest()
        stage.replace(dest)
    with dest.open('rb') as f:
        print('MOD_ZIP_OK',dest,dest.stat().st_size,file_digest(f,'sha256').hexdigest())


if __name__=='__main__':
    main()
