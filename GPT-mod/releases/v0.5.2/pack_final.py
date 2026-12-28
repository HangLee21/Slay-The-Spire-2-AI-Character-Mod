from pathlib import Path
import sys,struct,json
home=Path(__file__).resolve().parent
base=home.parent/'v0.5.0'
art=base/'卡面定稿'
sys.path.insert(0,str(base/'GPT-mod/prototype/Pack'))
import pack
collect_base=pack.collect
def collect(preview):
    textures, assets=collect_base(preview)
    rows=json.loads((art/'定稿来源.json').read_text(encoding='utf-8'))
    assert len(rows)==132 and len({r['file'] for r in rows})==132
    changed=[]
    for r in rows:
        uri=pack.PREFIX+r['file']
        f=art/r['file']
        sha=pack.digest(f)
        assert sha==r['sha256'] and textures[uri]['sha']==r['original'],uri
        if sha==r['original']:continue
        assert r['file'].startswith('art/cards/')
        with f.open('rb') as handle:
            head=handle.read(24)
        assert head[:8]==b'\x89PNG\r\n\x1a\n'
        w,h=struct.unpack('>II',head[16:24])
        assert w>h and 1.30 < w/h < 1.33,(r,w,h)
        textures[uri].update(src=f.as_posix(),sha=sha,w=w,h=h)
        changed.append(r['id'])
    assert len(changed)==18 and 'M01' in changed
    print('Approved portraits: 132, replaced',changed,flush=True)
    for p in sorted((home/"scenes").glob("*.gd")):
        uri=pack.PREFIX+"scenes/"+p.name
        assert uri in assets
        assets[uri]=p
    return textures,assets
pack.collect=collect
pack.main()
