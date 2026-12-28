"""Publish the offline gallery and original PNGs. This is separate from the game packer."""
from hashlib import sha256
from pathlib import Path
import json
import subprocess
import sys
from tempfile import TemporaryDirectory
from zipfile import ZIP_DEFLATED, ZIP_STORED, ZipFile
from playwright.sync_api import sync_playwright

ROOT=Path(__file__).resolve().parents[1]
BOOK=ROOT/'Claude大小姐-随身设计稿.html'
OUT=ROOT/'output'
def load(path):
    return json.loads((ROOT/path).read_text(encoding='utf-8-sig'))

def sheets(selection, overview, emblems, rows, featured):
    """Render the reader's own print gallery at two sizes, with navigation hidden."""
    with sync_playwright() as p:
        browser=p.chromium.launch(channel='chrome',headless=True)
        page=browser.new_page(viewport={'width':1366,'height':920},device_scale_factor=2,
                              offline=True,reduced_motion='reduce')
        errors=[]
        page.on('pageerror',lambda error:errors.append(str(error)))
        page.on('request',lambda req:errors.append(req.url[:120]) if req.url.startswith(('http:','https:')) else None)
        page.goto(BOOK.resolve().as_uri()+'#album',timeout=60000)
        page.mouse.move(0,0)
        page.add_style_tag(content="""
            #printNav,#footprints,#noPrint,#iconbook .bookmark{display:none!important}
            #iconbook .album-heading small{letter-spacing:.15em}
            #album .mount:before{display:none}
            #album .proof{transform:none!important;align-self:start;pointer-events:none}
            #album.whole .proofs{grid-template-columns:repeat(8,minmax(0,1fr));gap:1.1rem .85rem}
            #album.whole .printTitle{font-size:14px;letter-spacing:0;gap:.46em}
            #album .variant .printTitle,#album .variant .printTitle i{color:#9adbd5}
            #album .variant .mount:after{border-color:#8ecdc6}
        """)
        page.locator('#album .album-heading small').evaluate(
            "(el)=>el.textContent='Claude 大小姐　／　橙花怀表'")
        page.locator('#album .album-heading p').evaluate(
            """(el,n)=>{el.textContent='“……椅子本来就在那里。”';
              const sub=document.createElement('span');
              sub.textContent='茶会精选　／　'+n+' 幅';el.appendChild(sub)}""",len(featured))
        def capture(path,expected):
            ids=page.evaluate("""async ()=>{
                const prints=[...document.querySelectorAll('.proof:not([hidden])')];
                await document.fonts.ready;
                const images=prints.map(btn=>btn.querySelector('img'));
                for (const image of images) image.loading='eager';
                for (let i=0;i<images.length;i+=6)await Promise.all(images.slice(i,i+6).map(img=>img.decode()));
                if(images.some(img=>img.naturalHeight<1000))throw Error('Missing image');
                return prints.map(btn=>btn.dataset.art);
            }""")
            assert ids==expected and not errors,(ids,errors)
            page.locator('#album').screenshot(path=path,animations='disabled',timeout=60000)
        capture(selection,featured)
        # 93 main paintings plus three labelled studies fill twelve rows of eight.
        ordered=sorted((row['id'] for row in rows),key=lambda k:('BCURATM'.index(k[0]),k))
        old=[k for k in ordered if any(r['id']==k and 'alternative' in r for r in rows)]
        page.evaluate("""([keys,old])=>{
            document.querySelector('[data-shelf="all"]').click();
            document.getElementById('album').classList.add('whole');
            const gallery=document.getElementById('proofs');
            const get=id=>document.getElementById('plate-'+id).closest('.proof');
            for(const key of keys)gallery.append(get(key));
            for(const key of old){
                const copy=get(key).cloneNode(true);
                copy.dataset.art=key+'-old';
                copy.classList.add('variant');
                const pic=copy.querySelector('img');
                pic.removeAttribute('id');
                pic.src=pic.dataset.previous;
                pic.alt=pic.dataset.oldCaption;
                copy.querySelector('i').textContent='旧稿';
                gallery.append(copy);
            }
            document.querySelector('#album .album-heading p span').textContent=
                '全册　／　'+keys.length+' 幅正稿　·　'+old.length+' 幅对照稿';
        }""",[ordered,old])
        capture(overview,ordered+[key+'-old' for key in old])
        page.locator('#iconbook .album-heading small').evaluate(
            "(el)=>el.textContent='Claude 大小姐　／　橙花怀表'")
        page.evaluate("""async ()=>{
            const icons=[...document.querySelectorAll('#emblems img')];
            for(const el of icons){el.loading='eager';await el.decode();}
            if(icons.length!==25||icons.some(el=>!el.naturalWidth))throw Error('Missing symbol');
        }""")
        page.locator('#iconbook').screenshot(path=emblems,animations='disabled',timeout=60000)
        assert not errors,errors
        browser.close()

def publish():
    for cmd in (['tools/book.py','--check'],['tests/art.py']):
        subprocess.run([sys.executable,'-B','-X','utf8',*cmd],check=True,cwd=ROOT)
    rows=load('art/album.json')
    cards={c['id']:c for c in load('design/卡牌设计稿.json')}
    OUT.mkdir(parents=True,exist_ok=True)
    count=len(rows)
    with TemporaryDirectory(dir=OUT) as work:
        temp=Path(work)
        selection=temp/'Claude大小姐-茶会精选.png'
        overview=temp/'Claude大小姐-全卡面一览.png'
        guide=load('art/reading.json')
        assert count==len(cards) and set(cards)=={r['id'] for r in rows}
        emblems=temp/'Claude大小姐-茶会图标.png'
        sheets(selection,overview,emblems,rows,guide['featured'])
        files={selection.name:selection,overview.name:overview,emblems.name:emblems,BOOK.name:BOOK}
        lines=['Claude 大小姐　／　橙花怀表','她把座位留给了谁','',
               '解压后，用浏览器打开《Claude大小姐-随身设计稿.html》。全册可以离线看。',
               '先看精选的《替我说一声》。想找其他牌，可切到对页、本批新画、全册或指定牌池，也可以搜编号和牌名。',
               '画页里带箭头的短句，会带你去看同一件事的另一面。比如从《不肯散席》能看到《临时加座》。',
               '点画放大，左右滑动或按方向键翻页。《打击》《防御》和《SUSPENDED》可切换旧稿。',
               '点“放到手里试”会开启一局。手牌上的图和文字都能直接出牌。','',
               '第一次试，选「夜莺 · 最后一费」。先收手，再撤回，试试把最后一费花在打击上。',
               '想看红章，就去「红章 · 两只茶壶」。先选对手，再打《倒数第二块糖》和《SUSPENDED》。',
               '',f'收录 {count} 幅原画，另附 3 幅对照稿。插画使用内置 image_gen 生成。非官方设计稿，仅供离线试牌。','',
               '画册目录','']
        notes={k:f'另见《{cards[other]["name"]}》　·　{label}' for a,b,label in guide['pairs'] for k,other in [(a,b),(b,a)]}
        for i,row in enumerate(rows,1):
            code=row['id']
            c=cards[code]
            title=code+'-'+c['name']
            files['原画/'+title+'.png']=ROOT/'art'/row['file']
            if 'alternative' in row:
                alt=row['alternative']
                files['对照稿/'+title+'-'+alt['label']+'.png']=ROOT/'art'/alt['file']
            lines.extend([f'{i:02}　{code}　{c["name"]}',c['flavor']])
            if code in notes:lines.append(notes[code])
            lines.append('')
        lines.extend(['图标集',''])
        objects={**cards,**{c['id']:c for c in load('design/items.json')}}
        for token in load('art/icons.json'):
            code=token['id']
            name=objects[code]['name']
            files['透明图标/'+code+'-'+name+'.png']=ROOT/'art'/token['file']
            lines.extend([code+'　'+name,token['caption'],''])
        info=temp/'翻开画册.txt'
        info.write_text('\n'.join(lines),encoding='utf-8-sig')
        files[info.name]=info
        archive=temp/f'Claude大小姐-橙花茶会-{count}幅卡面.zip'
        with ZipFile(archive,'w') as z:
            for name,file in files.items():
                z.write(file,name,compress_type=ZIP_STORED if file.suffix=='.png' else ZIP_DEFLATED)
        with ZipFile(archive) as z:
            assert z.namelist()==list(files)
            for name,file in files.items():
                assert sha256(z.read(name)).digest()==sha256(file.read_bytes()).digest(),name
        for item in (selection,overview,emblems,archive):
            print('VERIFIED',item.name,item.stat().st_size,'bytes',sha256(item.read_bytes()).hexdigest())
            item.replace(OUT/item.name)

if __name__=='__main__':
    publish()
