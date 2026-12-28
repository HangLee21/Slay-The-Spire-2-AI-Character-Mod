"""Single-file local theatre. Encode portable copies without repainting or resizing any original."""
import argparse
from base64 import b64encode
from hashlib import sha256
import json
from pathlib import Path
import shutil
import subprocess
from tempfile import TemporaryDirectory

ROOT = Path(__file__).resolve().parents[1]
ART = ROOT/'art'
WEB = ROOT/'web'
CACHE = WEB/'stage-prints'
NATIVE = ROOT/'prototype/Visuals/scenes'
OUT = ROOT/'Claude大小姐-初见.html'
GROUPS = {
    'rig': 'visages gauntlets couture night cadence silk',
    'world': 'camp camp-peek shop shop-look bird bird-down rehearsal salon select-blink select-fan select-listen select-shy select-sip',
    'emotes': 'joy calm alarm sleep shy stamp',
    'special': 'select cookie map',
    'hands': 'point rock paper scissors'
}
PLATES = 'B01 B02 R04 U11 R13 R26'.split()
EMBLEMS = 'L01 R13 R26 P01'.split()
ASSETS = {k: ART/group/(k+'.png') for group, keys in GROUPS.items() for k in keys.split()}
ASSETS['portrait'] = ART/'portrait.png'


def read(p):
    return p.read_text(encoding='utf-8-sig')


def data(p):
    return json.loads(read(p))


def digest(p):
    return sha256(p.read_bytes()).hexdigest()


def encode(binary):
    if not binary:
        binary = shutil.which('ffmpeg')
    if not binary:
        import imageio_ffmpeg
        binary = imageio_ffmpeg.get_ffmpeg_exe()
    CACHE.mkdir(parents=True, exist_ok=True)
    previous = data(CACHE/'index.json') if (CACHE/'index.json').exists() else {}

    def convert(key):
        original = ASSETS[key]
        src = digest(original)
        path = CACHE/(key+'.webp')
        info = previous.get(key, {})
        if info.get('source') != src or not path.exists() or digest(path) != info.get('webp'):
            subprocess.run([str(binary), '-nostdin', '-hide_banner', '-loglevel', 'error', '-y',
                            '-i', str(original), '-frames:v', '1', '-c:v', 'libwebp', '-quality',
                            '93', '-compression_level', '5', str(path)], check=True)
        return key, {'source':src, 'webp':digest(path)}
    results = dict(map(convert, ASSETS))
    (CACHE/'index.json').write_text(json.dumps(results, indent=2)+'\n', encoding='utf8')
    print('STAGE_WEBP_OK', len(results), 'at original resolution')


def pictures():
    index = data(CACHE/'index.json')
    for key, source in ASSETS.items():
        path = CACHE/(key+'.webp')
        assert {'source':digest(source), 'webp':digest(path)} == index[key], 'Re-encode '+key
        yield key, path
    copies = WEB/'prints'
    book_index = data(copies/'index.json')
    for key in ['hero', *PLATES, *('icon-'+code for code in EMBLEMS)]:
        path = copies/(key+'.webp')
        assert digest(path).upper() == book_index[key]['encoded'], 'Re-encode '+key
        yield key, path


def chunks():
    """Keep only one compressed sheet and its base64 text in memory at a time."""
    text = read(WEB/'stage.html')
    inserts = {
        'STYLE':read(WEB/'stage.css'),
        'SCORE':read(NATIVE/'score.json'),
        'TEA':read(NATIVE/'tea.json'),
        'ACTOR':read(WEB/'actor.js'),
        'SCRIPT':'\n'.join(read(WEB/('stage'+part+'.js')) for part in ('-fx','-arrival','-battle','-visit','')),
    }
    for key, value in inserts.items():
        tag = '/*@'+key+'@*/'
        assert text.count(tag) == 1, tag
        text = text.replace(tag, value)
    head, tail = text.split('/*@PICTURES@*/')
    assert '/*@' not in head+tail and 'https://' not in text and 'http://' not in text
    yield head.encode('utf8')
    for key, path in pictures():
        yield f'<script type="application/octet-stream" data-plate="{key}">'.encode('ascii')
        yield b64encode(path.read_bytes())
        yield b'</script>\n'
    yield tail.encode('utf8')


def verify(path=OUT):
    with path.open('rb') as f:
        for part in chunks():
            assert f.read(len(part))==part, 'Outdated '+path.name
        assert not f.read(1), 'Trailing data in '+path.name


def write():
    with TemporaryDirectory(dir=ROOT, prefix='stage-build-') as directory:
        tmp = Path(directory) / OUT.name
        with tmp.open('wb') as f:
            for part in chunks():f.write(part)
        verify(tmp)
        tmp.replace(OUT)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--encode', action='store_true')
    parser.add_argument('--encode-only', action='store_true')
    parser.add_argument('--ffmpeg', type=Path)
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    if args.encode or args.encode_only:
        encode(args.ffmpeg)
    if not args.encode_only:
        if args.check:
            verify()
        else:
            write()
        print('STAGE_OK', OUT.name, OUT.stat().st_size, 'bytes')
