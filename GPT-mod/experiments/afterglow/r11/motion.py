"""Replay the old and new greeting poses on the same cues."""
import json, shutil, sys
from pathlib import Path

cloud, out=map(Path,sys.argv[1:])
page=(Path(__file__).resolve().parents[1]/'compare.html').read_text('utf8')
cues=[
 [0,79,'指尖','留白掌心托起一点灯火，白龙朝着前方，轻轻低头。'],
 [98,115,'送灯','金光从指尖飘到龙吻。她放下手，白龙抬起头。'],
 [240,319,'晨门','两版以相同时间开门，接下来在抬手时打出攻击。'],
 [335,346,'突进','以固定的晨门为参照。留白突进时，右边的白龙留在起手处。'],
 [480,586,'格挡','看留白抬手后立刻收翼防御，城楼留在原地。'],
 [637,648,'追击','格挡后追击，白龙在身后吐出一缕金光。']]
page=page[:page.index('const cues=')]+ 'const cues='+json.dumps(cues,ensure_ascii=False)+';\n'+page[page.index('const steps='):]
for a,b in [
 ('___NEW___','照夜近景.mp4'),('___OLD___','游霭同场.mp4'),
 ('frame=56','frame=79'),('mode="now"','mode="pair"'),('<main class="now">','<main class="pair">'),
 ('data-view="now" aria-pressed="true"','data-view="now" aria-pressed="false"'),
 ('data-view="pair" aria-pressed="false"','data-view="pair" aria-pressed="true"'),
 ('月落','游霭'),('照影','照夜'),('零点三点八','零点三点九'),('0.3.8','0.3.9'),
 ('相同的出牌与命中时刻','相同的待机与解结时刻'),('25 秒','12 秒'),('1499','719'),('1500','720'),
 ('aspect-ratio:16/9','aspect-ratio:784/684'),('725px,calc((100svh - 278px)*1.778)','455px,calc((100svh - 278px)*1.146)'),
 ('main.pair{width:min(96%,1710px)}','main.pair{width:min(96%,max(900px,calc((100svh - 287px)*2.29)))}'),
 ('<a href="同帧对照.html">拖动比较同一帧 ↗</a><a href="能力图鉴.html">能力图鉴 ↗</a>','<a href="照夜对照.html">拖动看动作差别 ↗</a><a href="照夜全景.mp4">25 秒全景 ↗</a><a href="篝火小憩.mp4">篝火小憩 ↗</a>'),
 ('两版用同一组出牌与命中时刻离线录制。木桩和字幕只在试演中出现。','两版为同一组动作的离线录制。暂停后用左右方向键逐帧查看。'),
 ('</style>',' .chapters{grid-template-columns:repeat(6,1fr)} @media(max-width:720px){.chapters{grid-template-columns:repeat(3,1fr)}} </style>')]:
    if a not in page:raise ValueError(a)
    page=page.replace(a,b)
shutil.copyfile(cloud/'游霭近景.mp4',out/'游霭同场.mp4')
(out/'白龙环游.html').write_text(page,encoding='utf8',newline='\n')
