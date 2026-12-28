"""Exercise original scenes in a throw-away, stock Godot project. Never launch the game."""
import argparse
import hashlib
import os
from pathlib import Path
import runpy
import shutil
import tempfile

ROOT = Path(__file__).resolve().parents[1]
PACK = runpy.run_path(str(ROOT/'prototype/Pack/pack.py'))


def run(binary, packages=()):
    textures, assets = ({}, {}) if packages else PACK["collect"]()
    work = ROOT/'output/qa'
    work.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=work, prefix='theatre-') as scratch:
        temp = Path(scratch)
        user = temp/'private'
        project = temp/'empty'
        project.mkdir()
        user.mkdir()
        env = os.environ.copy()
        env.update({k: str(user) for k in ('HOME', 'APPDATA', 'LOCALAPPDATA', 'TEMP', 'TMP',
                                         'XDG_CONFIG_HOME', 'XDG_CACHE_HOME', 'XDG_DATA_HOME')})
        # Limit concurrent PNG imports in the isolated rehearsal only.
        (project/'project.godot').write_text(PACK['PROJECT'] +
            '\n[threading]\nworker_pool/max_threads=2\n' +
            '\n[display]\nwindow/size/viewport_width=1920\nwindow/size/viewport_height=1080\n', encoding='utf8')
        for uri, info in textures.items():
            if '/art/cards/' in uri or ('/powers' in uri and not uri.endswith('/powers/R13.png')):
                continue
            dest = project / uri.removeprefix("res://")
            dest.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(info['src'], dest)
            assert hashlib.sha256(dest.read_bytes()).hexdigest() == info['sha'], dest
            mips = 'false' if '/art/world/select' in uri else 'true'
            dest.with_suffix('.png.import').write_text(
                PACK['IMPORT'].format(mips=mips, size=info['limit']), encoding='utf8')
        for uri, asset in assets.items():
            if '/scenes/' in uri and not uri.endswith('/thread.tscn'):
                dest = project / uri.removeprefix('res://')
                dest.parent.mkdir(parents=True, exist_ok=True)
                shutil.copyfile(asset, dest)
        shutil.copyfile(ROOT/'prototype/Pack/verify.gd', project/'verify.gd')
        shutil.copyfile(ROOT/'tests/stage.gd', project/'check.gd')
        engine = PACK['run_engine']
        args = ['--script', 'res://check.gd']
        if packages:
            args += ['--'] + [path.resolve(strict=True).as_posix() for path in packages]
        else:
            engine(binary, project, env, 'import', ['--import'])
        engine(binary, project, env, 'perform', args, 'CLAUDELADY_REHEARSAL_OK')


if __name__ == '__main__':
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--godot', type=Path, required=True, help='Stock Godot 4.5 executable')
    ap.add_argument('--pack',type=Path,action='append',default=[],
                    help='Mount trusted local PCKs in order instead of importing art from sources.')
    opt = ap.parse_args()
    assert opt.godot.is_file() and 'godot' in opt.godot.name.lower(), 'Specify a stock Godot executable.'
    run(opt.godot.resolve(),opt.pack)
