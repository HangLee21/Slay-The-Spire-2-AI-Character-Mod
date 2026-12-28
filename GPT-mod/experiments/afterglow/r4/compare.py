"""Use the two on-disk packs' matching poses. No resampling of the stills."""
from pathlib import Path
import json, base64, sys, shutil

root, dest = map(Path, sys.argv[1:])
source = Path(__file__).resolve().parents[1]
dest.mkdir(parents=True, exist_ok=True)
base = root / "frames/frames"
rows = [
    [16,"守龙","龙首在留白的额角前上方。沿着鬃毛往回看，几片银鳞渐渐隐入薄云。",80],
    [20,"五景合开","守龙往高处去，城垛留在裙边。看两条尾巴原本交叠的位置。",96],
    [28,"晨门","门亮起来时云尾上收，露出门楣和远山。",105],
    [120,"续写","守龙朝前探出，金线由龙吻送出。",118],
    [220,"转意","龙首微俯，青光从翼侧回流，鳞片在颈后浮现。",110],
]
for index, row in enumerate(rows):
    key = f'stage-{row[0]:03}.png'
    for group in ['before','close']:
        data = (base/group/key).read_bytes()
        assert data[:8]==b'\x89PNG\r\n\x1a\n' and data[16:24]==bytes.fromhex('00000310000002ac')
        row.append("data:image/png;base64,"+base64.b64encode(data).decode('ascii'))
    assert row[-2] != row[-1]
    shutil.copyfile(base/'close'/key,dest/(row[1]+'.png'))
    row[0]=[79,559,319,586,654][index]
for key,title in [(1430,'全景'),(541,'出招'),(989,'晨门与长城')]:
    shutil.copyfile(base/f'stage/stage-{key:03}.png',dest/(title+'.png'))
html=(source/'still.html').read_text('utf8')
for old,new in [
    ('1280/603','784/684'),('1280px,max(704px,calc((100svh - 260px)*2.12))','865px,max(505px,calc((100svh - 242px)*1.146))'),
    ('照影<span>同一瞬间','留白<span>守龙 · 云息'),('照影对照.html">同步慢放','云息近景.mp4">12 秒近景'),
    ('留白-照影.mp4">看 25 秒演出','云息全景.mp4">25 秒全景'),
    ('照影 · 0.3.9','云息'),('月落 · 0.3.8','回环'),('月落','回环'),('照影，新版','云息'),('照影占','云息占'),
    ('<nav>', '<nav><a href="守龙画室.html">三张概念稿 ↗</a>'),
    ('Godot 离线录制','近景时刻'),('#note{font-size:16px;', '#note{flex:1 1 0;min-width:0;font-size:15px;'),
    ('#note{order:3;', '#note{order:3;flex-basis:100%;'),
    ('___SLIDES___',json.dumps(rows,ensure_ascii=False,separators=(',',':')))]:
    if old not in html:raise ValueError(old)
    html=html.replace(old,new)
(dest/'云息对照.html').write_text(html,encoding='utf8',newline='\n')
for name in ('01-云息','02-依偎','03-乘风'):
    assert (dest/'概念稿'/(name+'.png')).is_file(),name
shutil.copyfile(source/'r4/gallery.html',dest/'守龙画室.html')
print("COMPARISON_OK",len(rows))

