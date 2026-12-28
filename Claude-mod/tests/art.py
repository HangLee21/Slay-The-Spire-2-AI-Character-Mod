"""Check the art used by the album, the simulator and the future Godot pack."""
from hashlib import sha256
import json
from pathlib import Path
import runpy
from struct import unpack
from io import BytesIO
from PIL import Image

ROOT=Path(__file__).resolve().parents[1]
def read(path):
    return json.loads((ROOT/path).read_text(encoding='utf-8-sig'))

rows=read('art/album.json')
cards=read('design/cards.json')
plates={r['id']:r for r in rows}
assert len(plates)==len(rows)==len(cards)==93
third={row['id'] for row in rows if row.get('batch')==3}
assert len(third)==75
guide=read('art/reading.json')
assert len(set(guide['featured']))==len(guide['featured'])==18
assert set(guide['featured'])<=set(plates)
members=[k for a,b,_ in guide['pairs'] for k in (a,b)]
assert len(members)==len(set(members)) and set(members)<=set(plates)
assert all(title.strip() for a,b,title in guide['pairs'])
pack=runpy.run_path(str(ROOT/'prototype/Pack/pack.py'))
native=pack['card_sources'](cards)
assert set(plates)==native.keys()
assert native['B01']=='cards/B01-fan' and native['B02']=='cards/B02-fan'
index=read('web/prints/index.json')
manifest={p['id']:p['file'] for p in rows}
alternates={p['id']+'-old':p['alternative']['file'] for p in rows if 'alternative' in p}
assert {'B01-old','B02-old','R13-old'}==alternates.keys()
icons=read('art/icons.json')
items=read('design/items.json')
badges={k['id'] for k in cards if k['type']=='能力'}|{'R13'}|{i['id'] for i in items}
assert len(icons)==len(badges)==25 and badges=={i['id'] for i in icons}
assert set(index)==set(manifest)|set(alternates)|{'hero','cup'}|{'icon-'+k for k in badges}
sheet=(ROOT/'design/卡面分镜.md').read_text(encoding='utf-8')
hashes=set()
for key,name in {**manifest,**alternates}.items():
    if key in manifest:
        assert native[key]+'.png'==name
        assert f'](../art/{name})' in sheet and plates[key]['caption'] in sheet
    source=(ROOT/'art'/name).read_bytes()
    h=sha256(source).hexdigest().upper()
    assert h not in hashes and h==index[key]['source'],key
    hashes.add(h)
    assert source[:8]==b'\x89PNG\r\n\x1a\n'
    w,height=unpack('>II',source[16:24])
    assert min(w,height)>=1000 and abs(w/height-25/19)<.005,(key,w,height)
    image=(ROOT/'web/prints'/(key+'.webp')).read_bytes()
    assert sha256(image).hexdigest().upper()==index[key]['encoded']
    assert image[8:16]==b'WEBPVP8 ' and image[23:26]==b'\x9d\x01\x2a',key
    assert unpack('<HH',image[26:30])==(w,height),key

for d in read('design/decks.json'):
    assert all(k.removesuffix('+') in plates for k in d['deck']),d['id']
assert 'T01' in plates
new=set()
recorded=set()
for log in (ROOT/'art/prompts/cards').glob('*.json'):
    data=read(log)
    for entry in (data if isinstance(data,list) else [data]):
        assert (ROOT/entry['file']).is_file()
        if '第三批' in log.name:
            key=entry['id']
            assert key not in new and entry['file']=='art/'+manifest[key] and entry['caption']==plates[key]['caption']
            new.add(key)
        recorded.add(entry['file'])
        for step in entry['steps']:
            assert step['prompt'].strip() and step['transparent_background'] is False
            for ref in step['referenced_image_paths']:
                assert (ROOT/ref).is_file(),ref
            if 'saved' in step:
                assert (ROOT/step['saved']).is_file(),step['saved']
        if 'id' in entry:
            assert entry['steps'][-1]['saved']==entry['file']
assert {'art/'+path for path in manifest.values()}<=recorded
assert new==third
badge_logs={}
for log in (ROOT/'art/prompts/icons').glob('*.json'):
    data=read(log)
    for entry in data if isinstance(data,list) else [data]:
        code=Path(entry['file']).stem
        assert code not in badge_logs and entry.get('id',code)==code
        for step in entry['steps']:
            assert step['prompt'].strip() and step['transparent_background'] is True
            for ref in step['referenced_image_paths']:
                assert (ROOT/ref).is_file(),ref
            assert (ROOT/step.get('saved',entry['file'])).is_file()
        assert entry['steps'][-1].get('saved',entry['file'])==entry['file']
        badge_logs[code]=entry
assert badge_logs.keys()==badges
symbols=(ROOT/'design/图标一览.md').read_text(encoding='utf8')
for ref in icons:
    k=ref['id']
    assert badge_logs[k]['file']=='art/'+ref['file']=='art/icons/'+k+'.png'
    assert ref['caption']==badge_logs[k].get('caption',ref['caption'])
    assert f"](../art/{ref['file']})" in symbols and ref['caption'] in symbols
    src=(ROOT/'art'/ref['file']).read_bytes()
    web=(ROOT/'web/prints'/('icon-'+k+'.webp')).read_bytes()
    h=sha256(src).hexdigest().upper()
    assert h not in hashes
    hashes.add(h)
    assert index['icon-'+k]=={'source':h,'encoded':sha256(web).hexdigest().upper()}
    # Inspect source and delivery copy without modifying either one.
    with Image.open(BytesIO(src)) as png,Image.open(BytesIO(web)) as encoded:
        assert png.format=='PNG' and encoded.format=='WEBP'
        assert png.mode==encoded.mode=='RGBA' and png.size==encoded.size
        assert png.width==png.height and png.width>=256
        alpha=png.getchannel('A')
        assert alpha.tobytes()==encoded.getchannel('A').tobytes(),k
        hist=alpha.histogram()
        total=png.width*png.height
        assert sum(hist[:8])/total>.10 and sum(hist[220:])/total>.10,k
        assert max(alpha.getpixel((x,y)) for x in (0,png.width-1) for y in (0,png.height-1))<16,k

# Only resolve source paths in the project. Never build, mount or install a PCK here.
textures,_=pack['collect']()
for k in badges:
    kind='powers' if k in plates else 'items'
    uri='res://ClaudeLady/art/'+kind+'/'+k+'.png'
    assert Path(textures[uri]['src'])==ROOT/'art/icons'/f'{k}.png',k
print('ART_OK',len(plates),'active,',len(alternates),'alternates,',len(guide['pairs']),'pairs,',len(icons),'transparent symbols')
