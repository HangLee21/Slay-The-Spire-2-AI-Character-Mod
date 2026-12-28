"""Replay the original Cloud and the new ink pass on the same cues."""
import json, shutil, sys
from pathlib import Path

cloud, out=map(Path,sys.argv[1:])
page=(Path(__file__).resolve().parents[1]/'compare.html').read_text('utf8')
cues=[
 [0,79,'守龙','云息的龙影止于左肩后。游墨从那里回转，穿过身后，尾锋在右侧提起。'],
 [89,106,'续写','金线前送，龙首微抬，背鳍跟着掠过。'],
 [157,174,'转意','看龙首低下后，尾梢怎样继续向后舒展。'],
 [240,319,'晨门','开门时龙脊从左侧绕过门楣，前后有虚实。'],
 [480,559,'五景合开','城楼加高约三成，白龙尾尖从书与右塔之间掠过。'],
 [637,654,'收势','先看龙尾和右塔的前后关系，再看五景如何一同淡出。']]
page=page[:page.index('const cues=')]+ 'const cues='+json.dumps(cues,ensure_ascii=False)+';\n'+page[page.index('const steps='):]
for a,b in [
 ('___NEW___','游墨近景.mp4'),('___OLD___','云息近景.mp4'),
 ('frame=56','frame=559'),('mode="now"','mode="pair"'),('<main class="now">','<main class="pair">'),
 ('data-view="now" aria-pressed="true"','data-view="now" aria-pressed="false"'),
 ('data-view="pair" aria-pressed="false"','data-view="pair" aria-pressed="true"'),
 ('月落','云息'),('照影','游墨'),('零点三点八','零点三点九'),('0.3.8','0.3.9'),
 ('相同的出牌与命中时刻','相同的待机与解结时刻'),('25 秒','12 秒'),('1499','719'),('1500','720'),
 ('aspect-ratio:16/9','aspect-ratio:784/684'),('725px,calc((100svh - 278px)*1.778)','455px,calc((100svh - 278px)*1.146)'),
 ('main.pair{width:min(96%,1710px)}','main.pair{width:min(96%,max(900px,calc((100svh - 287px)*2.29)))}'),
 ('<a href="同帧对照.html">拖动比较同一帧 ↗</a><a href="能力图鉴.html">能力图鉴 ↗</a>','<a href="游墨对照.html">与短身版霁影同帧对照 ↗</a><a href="游墨全景.mp4">25 秒全景 ↗</a>'),
 ('两版用同一组出牌与命中时刻离线录制。木桩和字幕只在试演中出现。','两版为同一组动作的离线录制。暂停后用左右方向键逐帧查看。'),
 ('</style>',' .chapters{grid-template-columns:repeat(6,1fr)} @media(max-width:720px){.chapters{grid-template-columns:repeat(3,1fr)}} </style>')]:
    if a not in page:raise ValueError(a)
    page=page.replace(a,b)
shutil.copyfile(cloud/'云息近景.mp4',out/'云息近景.mp4')
(out/'双屏慢放.html').write_text(page,encoding='utf8',newline='\n')
