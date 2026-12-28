"""Use the two on-disk packs' matching poses. No resampling of the stills."""
from pathlib import Path
import json, base64, sys, shutil

root, dest = map(Path, sys.argv[1:])
source = Path(__file__).resolve().parents[1]
dest.mkdir(parents=True, exist_ok=True)
base = root / "frames/frames"
rows = [
    [16,"指尖","白龙低头碰到指尖。顺着鬃毛看过去，颈背从留白头顶绕向身后。",0],
    [216,"归位","留白收手，龙身从裙前掠过，尾端的几缕长毛最后才转向。",0],
    [128,"突进","指尖相接时打出攻击。龙首上提，尾影变淡，出手的时间不变。",0],
    [20,"五景合开","龙身在晨门背后隐入云里，从裙前浮现，在城楼上方收尾。",0],
    [120,"格挡","用防御打断抬手，原有的护翼动作优先。",0],
]
for index, row in enumerate(rows):
    key = f'stage-{row[0]:03}.png'
    for group in ['before','close']:
        data = (base/group/key).read_bytes()
        assert data[:8]==b'\x89PNG\r\n\x1a\n' and data[16:24]==bytes.fromhex('00000310000002ac')
        row.append("data:image/png;base64,"+base64.b64encode(data).decode('ascii'))
    assert row[-2] != row[-1]
    shutil.copyfile(base/'close'/key,dest/(row[1]+'.png'))
    row[0]=[79,174,346,559,586][index]
for key,title in [(1430,'全景'),(541,'出招'),(989,'晨门与长城')]:
    shutil.copyfile(base/f'stage/stage-{key:03}.png',dest/(title+'.png'))
html=(source/'still.html').read_text('utf8')
for old,new in [
    ('1280/603','784/684'),('1280px,max(704px,calc((100svh - 260px)*2.12))','865px,max(505px,calc((100svh - 242px)*1.146))'),
    ('照影<span>同一瞬间','留白<span>行云 · 白龙环游'),('照影对照.html">同步慢放','行云近景.mp4">12 秒近景'),
    ('留白-照影.mp4">看 25 秒演出','行云全景.mp4">25 秒全景'),
    ('照影 · 0.3.9','行云'),('月落 · 0.3.8','照掌'),('月落','照掌'),('照影，新版','行云'),('照影占','行云占'),
    ('<nav>', '<nav><button type="button" id="twin" aria-pressed="false">并排看</button>'),
    ('left.onclick=()=>move(x===1000?500:1000);right.onclick=()=>move(x===0?500:0);',''),
    ('x===1000);right.setAttribute("aria-pressed",x===0);','x===1000&&!line.closest(".paired"));right.setAttribute("aria-pressed",x===0&&!line.closest(".paired"));'),
    ('Godot 离线录制','近景时刻'),('#note{font-size:16px;', '#note{flex:1 1 0;min-width:0;font-size:15px;'),
    ('#note{order:3;', '#note{order:3;flex-basis:100%;'),
    ('___SLIDES___',json.dumps(rows,ensure_ascii=False,separators=(',',':')))]:
    if old not in html:raise ValueError(old)
    html=html.replace(old,new)
html=html.replace('</style>',"""
#twin {font-size:14px;padding:3px 10px;color:var(--warm)}
#twin[aria-pressed=true] {border-color:var(--warm)}
main.paired{width:min(96%,1550px,max(720px,calc((100svh - 245px)*2.292)))}
@media(min-width:706px) and (max-width:960px){main{width:94%}}
.paired figure::before,.paired figure::after{position:absolute;z-index:2;top:10px;padding:2px 11px;border-radius:5px;background:#171624bb;letter-spacing:.12em}
.paired figure::before{content:'照掌';left:10px;color:var(--cool)}
.paired figure::after{content:'行云';left:calc(50% + 10px);color:var(--warm)}
.paired figure{cursor:auto;aspect-ratio:1568/684;display:grid;grid-template-columns:1fr 1fr}
.paired #rule,.paired input{display:none}
.paired figure img{position:static;clip-path:none!important;display:block;width:100%;height:auto;min-width:0}
.paired #before{grid-column:1;grid-row:1}
.paired #after{grid-column:2;grid-row:1}
.paired #note{text-align:center}
@media(max-width:705px){
 .paired{padding-top:10px}
 .paired .tabs{margin:9px 0}
 .paired figure{aspect-ratio:784/1368;grid-template-columns:1fr;}
 .paired #after{grid-column:1;grid-row:2}
 .paired figure::after{top:calc(50% + 10px);left:10px}
}
</style>""").replace('shot(0);',"""
const toggle=one('#twin'), main=one('main'), info=one('footer span'), tip=info.textContent;
function pair(on){
 main.classList.toggle('paired',on);
 move(x);
 toggle.setAttribute('aria-pressed',on);
 toggle.textContent=on?'拖动看':'并排看';
 info.textContent=on?'照掌在前，行云在后。点版本名看单张。':tip;
}
toggle.onclick=()=>pair(!main.classList.contains('paired'));
left.onclick=()=>{const both=main.classList.contains('paired');pair(false);move(!both&&x===1000?500:1000)};
right.onclick=()=>{const both=main.classList.contains('paired');pair(false);move(!both&&x===0?500:0)};
shot(0);
""")
(dest/'行云对照.html').write_text(html,encoding='utf8',newline='\n')
print("COMPARISON_OK",len(rows))

