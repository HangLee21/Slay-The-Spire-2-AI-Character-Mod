"""Use the two on-disk packs' matching poses. No resampling of the stills."""
from pathlib import Path
import json, base64, sys, shutil

root, dest = map(Path, sys.argv[1:])
source = Path(__file__).resolve().parents[1]
dest.mkdir(parents=True, exist_ok=True)
base = root / "frames/frames"
rows = [
    [20,"五景合开","守龙停在门楣上方。两座烽火台移到身前，墙垛之间留出一步。",76],
    [16,"守龙","从下颌沿鬃毛往下看。鳞片绕过肩颈，沿弧线逐渐收细。",105],
    [8,"长城","两侧城墙往后延伸，塔楼分开升起。留白的尾尖仍露在左塔旁。",314],
    [120,"续写","龙首抬起，金线从龙吻送出。",213],
    [220,"转意","龙首略低，青线从翼侧收回。",279],
]
for index, row in enumerate(rows):
    key = f'stage-{row[0]:03}.png'
    for group in ['before','close']:
        data = (base/group/key).read_bytes()
        assert data[:8]==b'\x89PNG\r\n\x1a\n' and data[16:24]==bytes.fromhex('00000310000002ac')
        row.append("data:image/png;base64,"+base64.b64encode(data).decode('ascii'))
    assert row[-2] != row[-1]
    shutil.copyfile(base/'close'/key,dest/(row[1]+'.png'))
    row[0]=[559,79,319,586,654][index]
for key,title in [(1430,'全景'),(541,'出招'),(989,'晨门与长城')]:
    shutil.copyfile(base/f'stage/stage-{key:03}.png',dest/(title+'.png'))
html=(source/'still.html').read_text('utf8')
for old,new in [
    ('1280/603','784/684'),('1280px,max(704px,calc((100svh - 260px)*2.12))','865px,max(505px,calc((100svh - 242px)*1.146))'),
    ('照影<span>同一瞬间','照影<span>守龙与长城'),('照影对照.html">同步慢放','守龙与长城.mp4">12 秒近景'),
    ('留白-照影.mp4">看 25 秒演出','照影修订.mp4">25 秒全景'),
    ('照影 · 0.3.9','修订版'),('月落 · 0.3.8','初版'),('月落','初版'),('照影，新版','修订版'),('照影占','修订版占'),
    ('Godot 离线录制','近景时刻'),('#note{font-size:16px;', '#note{flex:1 1 0;min-width:0;font-size:15px;'),
    ('#note{order:3;', '#note{order:3;flex-basis:100%;'),
    ('___SLIDES___',json.dumps(rows,ensure_ascii=False,separators=(',',':')))]:
    if old not in html:raise ValueError(old)
    html=html.replace(old,new)
(dest/'守龙与长城.html').write_text(html,encoding='utf8',newline='\n')
print("COMPARISON_OK",len(rows))

