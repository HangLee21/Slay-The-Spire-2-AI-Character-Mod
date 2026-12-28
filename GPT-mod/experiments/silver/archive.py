"""Assemble the optional visual demo separately from the no-install comparison."""
from pathlib import Path
import zipfile,sys,hashlib,subprocess,json,re,shutil,difflib,tempfile
from html.parser import HTMLParser
from urllib.parse import unquote,urlsplit
from publish import build,HERE,M,read,emit
out,lab=map(lambda s: Path(s).resolve(),sys.argv[1:3])
assert out.parent.parent==M/'outputs' and out.name=='银结双相'
assert lab.name=='knots-035' and Path(tempfile.gettempdir()).resolve() in lab.parents
def digest(p):
    with p.open('rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
def verify_links():
    class Local(HTMLParser):
        def handle_starttag(self,tag,attrs):
            for key,value in attrs:
                if not value or key not in ('src','poster','href'):continue
                r=urlsplit(value)
                assert not r.scheme and not r.netloc, value
                if r.path:
                    p=(out/unquote(r.path)).resolve()
                    assert out in p.parents and p.is_file(),p
    for f in out.glob('*.html'):Local().feed(read(f))
    for f in (out/'src').glob('*.js'):
        subprocess.run(['node','--check',str(f)],check=True)
        assert not re.search(r'https?:|fetch\(|XMLHttpRequest|navigator\.sendBeacon|WebSocket\(',read(f)),f
    for k in ('cc','ww','cw','wc'):
        for ext in ['.png','.webm']:assert (out/'结饰'/(k+ext)).stat().st_size>200000
    for folder in ['claw','wing']:
        assert digest(out/('画稿/'+folder+'.png'))==digest(out/('结饰/'+folder+'.png'))
    for d in json.loads(read(out/'画稿/修画记录.json')):
        for name in [*d['inputs'],d['output']]:assert (out/'画稿'/name).is_file(),name
    assert digest(out/'画稿/R05.png')==digest(out/'画稿/借来的明天.png')==digest(lab/'GPT-mod/art/cards/R05.png')
    assert digest(out/'画稿/原稿.png')!=digest(out/'画稿/R05.png')
    assert read(lab/'bench-hash.txt').strip().lower()==digest(out/'校验/同局试打.json')
    assert 'LIUBAI_VERIFY_OK textures=282 scenes=6' in read(lab/'pack.log')
    for k in ('gl_compatibility','forward_plus'):assert 'KNOT_OK 615' in read(lab/('tip_'+k+'.log'))
    assert 'SILK_CLEARANCE total=907 occupied=0' in read(lab/'film.log')
    assert 'STAGE_OK 822 frames' in read(lab/'film.log')
    assert len(read(lab/'video.txt').strip().splitlines())==5
def ship(dest,entries):
    # Write and read every member, avoiding re-compression of PNGs and verified Godot containers.
    dup=[n.lower() for n in entries]
    assert len(dup)==len(set(dup))
    with zipfile.ZipFile(dest,'w',allowZip64=True) as z:
        for name,p in entries.items():
            assert '\\' not in name and not name.startswith('/') and '..' not in name
            z.write(p,name,compress_type=zipfile.ZIP_STORED if p.suffix in ('.pck','.png','.mp4','.webm') else zipfile.ZIP_DEFLATED)
    with zipfile.ZipFile(dest,'r') as z:
        assert set(z.namelist())==set(entries)
        for k,p in entries.items():
            with z.open(k) as stream:
                assert hashlib.file_digest(stream,'sha256').hexdigest()==digest(p),k
    emit(dest.with_suffix('.zip.sha256'),digest(dest)+'  '+dest.name+'\n',False)
    print('Archive verified',dest.name,len(entries),dest.stat().st_size)
def visuals():
    demo=out/'视觉候选'
    demo.mkdir(exist_ok=True)
    stage=lab/'GPT-mod'
    kit=lab/'pack/Liubai'
    game={s.name:s for s in kit.iterdir() if s.is_file() and s.suffix in ('.json','.dll','.pck')}
    assert set(game)=={'Liubai.dll','Liubai.json','Liubai.pck'}
    assert digest(game['Liubai.pck']) in read(lab/'pack.log')
    changes=['Visuals/KnotCharms.cs','Visuals/KnotRibbon.cs']
    for f in (M/'prototype').rglob('*.cs'):
        rel=f.relative_to(M/'prototype')
        if 'obj' in rel.parts or 'bin' in rel.parts:continue
        assert (digest(f)!=digest(stage/'prototype'/rel))==(rel.as_posix() in changes),rel
    for a in (stage/'art').rglob('*.png'):
        rel=a.relative_to(stage)
        assert (digest(a)!=digest(M/rel))==(rel.as_posix()=='art/cards/R05.png'),rel
    pkg=json.loads(read(game['Liubai.json']))
    pkg['name']='留白 · 银结动效试映'
    pkg['description']='v0.3.3 视觉候选。仅更换银结双相、解结动效和《借来的明天》卡面，白龙与双生仍按现版结算。'
    emit(lab/'visual.json',json.dumps(pkg,ensure_ascii=False,indent=2)+'\n',False)
    game['Liubai.json']=lab/'visual.json'
    emit(demo/'样包说明.txt','''银结双相 · 独立视觉候选

仅供后续选择是否实装。它和 Steam 现版共用同一个留白角色与模组标识，请勿把两个副本并排加载。网页试玩不需要此包。

基于 v0.3.3。两种银结共用六瓣结原画，续写分出尾击和防御光弧，转意有翻牌。替换了《借来的明天》的插画。战斗规则、白龙形态、双生龙结与上一版一致。含留白自身的 DLL、PCK 和说明清单，不含原游戏、运行库或存档。

已编译，资源包可被独立 Godot 验证器挂载。已在独立战斗场景检查显示与动作，尚未启动游戏实测。原尺寸按游戏图标导入，网页放大镜头使用同一原画的较大采样。
''',False)
    patch=''
    for rel in changes:
        s=read(M/'prototype'/rel).splitlines(keepends=True);u=read(stage/'prototype'/rel).splitlines(keepends=True)
        patch+=''.join(difflib.unified_diff(s,u,fromfile='a/prototype/'+rel,tofile='b/prototype/'+rel))
    emit(demo/'银结动效.diff',patch,False)
    ship(demo/'留白-仅视觉候选.zip',{**{'Liubai/'+k:v for k,v in game.items()},'样包说明.txt':demo/'样包说明.txt'})
def main():
    build(out,True);verify_links()
    report=subprocess.check_output(['node',str(out/'校验/verify.cjs'),str(out)],encoding='utf8').strip()
    assert report.startswith('SILVER_OK') and read(lab/'testsuite.log').strip()==report
    print(report)
    visuals()
    emit(out/'先读我.md',read(HERE/'site/start.md'),False)
    emit(out/'校验/验证记录.md',f'''# 本地验证范围

- 对照规则以 v0.3.3 训练场为基准，白龙三种试案与现版各自维护牌堆。17 个局面中有 16 个带演示，另一个可以自选牌组。256 组脚本覆盖双生、长夜与升级的开关组合，1058 次复盘一致。88 次分岔来自牌序、手牌或能量差异，不能继续时保留最后可执行状态。
- 已核对手动出牌、能力、自动打出、重放、反向系结、半句话置顶、同名不同张、跨回合刷新、虚无与升级、落鳞和回费。不限版在两张零费、六张小牌组、双生打击防御三个局面内各连续打 48 张仍有 3 费。
- 256 种固定乱序的试打汇总已重新生成，逐字节一致。每组使用固定策略，详细时点与牌表见强度笔记。
- 浏览器实际点过四种解结、五张接力、撤回重做、落鳞分岔、错过变身、修画切换、借来的明天排序与放大查看、三种牌组和五个统计时点。桌面与 375、390 像素宽的窄屏均有检查。视频支持暂停、拖动和半速。
- 独立测试场采用角色自身骨骼动作，使用两套渲染模式测试银结，每套 615 项检查通过。12 段角色动作共 907 个采样点，在原检查区内无角色占用。检查区针对常规挂点。不同模组、皮肤或屏幕缩放可能影响实际观感。
- 视频全部完成逐帧解码校验。视觉样包单独编译，在独立资源检查中通过 282 个纹理、6 个场景、23 项材质与资源、14 份本地化文本的检查。没有启动游戏，未模拟游戏原生类与其他模组的实际组合。

## 复核记录

~~~text
{report}
{read(lab/'video.txt').strip()}
~~~

本地有 Node.js 时可在解压目录运行 \`node 校验/verify.cjs .\` 复核牌序与复盘。浏览器浏览无需这些工具。
''',False)
    files={p.relative_to(out).as_posix():p for p in sorted(out.rglob('*')) if p.is_file() and p.suffix not in ('.zip','.sha256') and '视觉候选' not in p.parts and p.name!='SHA256SUMS.txt'}
    sums=out/'SHA256SUMS.txt'
    emit(sums,''.join(digest(p)+'  '+k+'\n' for k,p in files.items()),False)
    files[sums.name]=sums
    ship(out/'留白-银结与白龙-离线试玩.zip',{'银结双相/'+k:p for k,p in files.items()})
if __name__=='__main__':main()

