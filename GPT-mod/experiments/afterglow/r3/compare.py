"""Use the two on-disk packs' matching poses. No resampling of the stills."""
from pathlib import Path
import json, base64, sys, shutil

root, dest = map(Path, sys.argv[1:])
source = Path(__file__).resolve().parents[1]
dest.mkdir(parents=True, exist_ok=True)
base = root / "frames/frames"
rows = [
    [20,"五景合开","龙首与留白同向，龙身从背后绕出，尾梢从裙前收回来。",76],
    [16,"守龙","看肩后的弧线。尾梢近，脊背远，留白站在回环中间。",105],
    [28,"晨门","门和守龙都在身后，只有尾梢游到身前。",195],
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
    ('照影<span>同一瞬间','留白<span>守龙回环'),('照影对照.html">同步慢放','守龙回环.mp4">12 秒近景'),
    ('留白-照影.mp4">看 25 秒演出','回环全景.mp4">25 秒全景'),
    ('照影 · 0.3.9','回环'),('月落 · 0.3.8','照影修订'),('月落','照影修订'),('照影，新版','回环'),('照影占','回环占'),
    ('Godot 离线录制','近景时刻'),('#note{font-size:16px;', '#note{flex:1 1 0;min-width:0;font-size:15px;'),
    ('#note{order:3;', '#note{order:3;flex-basis:100%;'),
    ('___SLIDES___',json.dumps(rows,ensure_ascii=False,separators=(',',':')))]:
    if old not in html:raise ValueError(old)
    html=html.replace(old,new)
# The two rejected pose tests are optional. The upper wipe always compares
# identical times in actual packages. Keep loose rehearsals separate.
drafts = root.parent/'frames'
if all((drafts/d/'stage-016.png').is_file() for d in ('arc','bow')):
    notes = [
        ('高弧','龙首和留白朝向一致。尾梢过平，远看像一条横带。',drafts/'arc/stage-016.png'),
        ('探肩','龙首贴近肩侧，尾尖上扬。弧线收在角边，两个轮廓挨得太近。',drafts/'bow/stage-016.png'),
        ('回环','将龙首稍稍抬起，前后两段鳞片连成一条弧线。',base/'close/stage-016.png')]
    choices=['<details><summary>看三次试姿 · 守龙单开</summary><div class="choice">']
    for j,(name,note,file) in enumerate(notes):
        if j==2:
            src=rows[1][-1]
        else:
            src='data:image/png;base64,'+base64.b64encode(file.read_bytes()).decode('ascii')
        choices.append(f'<input class="pose" id="pose{j}" type="radio" name="variant" {"checked" if j==2 else ""}><label for="pose{j}">{name}</label><div class="candidate"><img alt="{name}" src="{src}"><p>{note}</p></div>')
    choices.append('</div></details>')
    html=html.replace('</footer>','</footer>'+''.join(choices)).replace('</style>',"""
details{margin:18px 0 32px;border-top:1px solid var(--line);padding-top:14px}
summary{cursor:pointer;color:var(--warm);text-align:center}
.choice{display:grid;grid-template-columns:repeat(3,1fr);margin-top:16px;position:relative;gap:6px}
.choice label{grid-row:1;cursor:pointer;padding:8px;text-align:center;border:1px solid var(--line);border-radius:7px}
.choice .pose{position:absolute;inset:0 auto auto 0;opacity:0;width:1px;height:1px;pointer-events:none}
.pose:focus-visible+label{outline:2px solid var(--warm)}
.pose:checked+label{border-color:var(--warm);color:var(--warm)}
.candidate{display:none;grid-area:2/1/3/-1;text-align:center}
.candidate img{width:100%;border-radius:10px;margin:8px auto}
.pose:checked+label+.candidate{display:block}
</style>""")
(dest/'守龙回环.html').write_text(html,encoding='utf8',newline='\n')
print("COMPARISON_OK",len(rows))

