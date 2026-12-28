"""Project-local, portable tea set. The art archive and game build stay separate."""
from hashlib import file_digest
from pathlib import Path
import json
import tempfile
from zipfile import ZipFile, ZIP_STORED, ZIP_DEFLATED
from playwright.sync_api import sync_playwright

ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'output'
ART=ROOT/'art/emotes'
BOOK=ROOT/'Claude大小姐-随身设计稿.html'
STAGE=ROOT/'Claude大小姐-初见.html'
VIDEO=OUT/'Claude大小姐-橙花赴约.mp4'
SHEET=OUT/'Claude大小姐-扇后小事.png'
ZIP=OUT/'Claude大小姐-随身茶会.zip'
MOODS=[
    ('calm','端茶','约定的时间，还没到。'),
    ('shy','躲扇','……你还在看。'),
    ('alarm','慌张','谁，谁说我在等你了？'),
    ('stamp','退信','很遗憾。请原路返回。'),
    ('sleep','犯困','最后一页。念完就睡。'),
    ('joy','偷笑','钟慢了一点。你来得正好。')
]


def render():
    labels=''.join('<article><img src="'+(ART/(id+'.png')).as_uri()+'" alt=""><h2>'+name+
        '</h2><p>“'+line+'”</p></article>' for id,name,line in MOODS)
    sheet="""<!DOCTYPE html><html lang="zh-CN"><meta charset="UTF-8">
    <style>
      *{box-sizing:border-box}
      body{margin:0;text-align:center;background:#101c29;color:#ffe8bd;
           font-family:Georgia,"SimSun",serif;}
      main{margin:24px;border:1px solid #c87d4144;outline-offset:7px;outline:1px solid #c87d412b;
           padding:28px 53px 34px;background:
           radial-gradient(ellipse at 48% 36%,#24415685,transparent 83%),
           linear-gradient(158deg,#16202e,#13212f 48%,#201825)}
      header{display:flex;gap:28px;justify-content:center;align-items:center}
      i{font-size:48px;letter-spacing:-3px;color:#fff4d8}
      h1{font:600 26px SimSun;letter-spacing:.3em;margin:0}
      header::before,header::after{content:"";height:1px;width:25%;background:linear-gradient(90deg,transparent,#daaa707d)}
      header::after{transform:rotate(180deg)}
      section{display:grid;grid-template-columns:repeat(3,1fr);row-gap:30px;margin:16px 0 12px}
      h2{font:600 23px 'SimSun';color:#f8c581;margin:11px 0 6px;letter-spacing:.25em;text-indent:.25em}
      p{font:500 16px 'SimSun';color:#f9ebcf;margin:0;letter-spacing:.05em}
      img{display:block;width:268px;height:268px;object-fit:contain;margin:auto;filter:drop-shadow(0 9px 11px #040b1766)}
    </style><main><header><i>Claude</i><h1>扇后小事</h1></header><section>"""+labels+'</section></main></html>'
    with tempfile.TemporaryDirectory(dir=OUT/'qa') as d, sync_playwright() as pw:
        f=Path(d)/'moods.html'
        f.write_text(sheet,encoding='utf8')
        b=pw.chromium.launch(channel='chrome',headless=True,args=[
            '--disable-gpu','--disable-accelerated-2d-canvas','--disable-software-rasterizer',
            '--renderer-process-limit=1','--force-color-profile=srgb'])
        page=b.new_page(viewport=dict(width=1254,height=960),device_scale_factor=1.5,offline=True)
        page.goto(f.resolve().as_uri())
        page.evaluate('Promise.all([...document.images].map(i=>i.decode())).then(()=>null)')
        height=page.evaluate('document.querySelector("main").offsetHeight+48')
        page.set_viewport_size(dict(width=1254,height=height))
        page.screenshot(path=SHEET)
        b.close()


def hash_path(path):
    with path.open('rb') as stream:
        return file_digest(stream,'sha256').hexdigest()


def archive():
    film=json.loads((OUT/'qa/film.json').read_text(encoding='utf8'))
    assert hash_path(STAGE)==film['html']
    assert VIDEO.name==film['file'] and hash_path(VIDEO)==film['sha256']
    content={p.name:p for p in (STAGE,VIDEO,BOOK,SHEET)}
    for key,title,_ in MOODS:
        content['透明表情/'+title+'.png']=ART/(key+'.png')
    welcome='''橙花茶会  ·  给准时赴约的你

解压后，用浏览器打开《Claude大小姐-初见.html》。
先碰一碰她的怀表。第三次的时候，别错过她的眼睛。
想看完整的一段，点“看一段演出”，也可以直接播放无声短片。
选“启程”进入试招。按 H 隐藏界面，按 Esc 返回。手机请用页面上的按钮。
旅途中可以猜拳分一块糖霜饼干。

《Claude大小姐-随身设计稿.html》里能翻 93 幅卡面、25 枚图标和 40 组对页。
放大任意一幅，点“放到手里试”。打完还能回到这一页。

两份 HTML 都可单独带走，无需联网。透明表情是原尺寸 PNG。
这份茶会只供离线看画、看演出和试牌，无需安装到游戏。
'''
    with tempfile.TemporaryDirectory(dir=OUT/'qa') as tmp:
        dest=Path(tmp)/'show.zip'
        with ZipFile(dest,'w') as z:
            z.writestr('请柬.txt',welcome.encode('utf-8-sig'),compress_type=ZIP_DEFLATED)
            for name,source in content.items():
                z.write(source,name,compress_type=ZIP_DEFLATED if source.suffix=='.html' else ZIP_STORED)
        with ZipFile(dest) as z:
            assert set(z.namelist())=={'请柬.txt',*content} and z.testzip() is None
            for name,source in content.items():
                with z.open(name) as member:
                    assert file_digest(member,'sha256').hexdigest()==hash_path(source),name
        dest.replace(ZIP)
    print('TEA_SET_OK',ZIP.name,len(content)+1,'files,',ZIP.stat().st_size,'bytes')


if __name__=='__main__':
    (OUT/'qa').mkdir(exist_ok=True,parents=True)
    render()
    archive()
