"""Package the comparison pages in their own folder. Never target the installed mod."""
from __future__ import annotations
from pathlib import Path
import argparse,hashlib,json,re,subprocess,zipfile
from build import HERE,ROOT,read,require,digest,copy,emit,PLAY,EYES,build,ENGINE_HASH,DATA_HASH
NAME="留白-白龙与修画-对比试玩.zip"
SCREENS={'deliverEyes':'愚行耳位','deliverWhole':'愚行全画','deliverPlay':'白龙试打','deliverNight':'长夜对照','deliverRain':'双生与倾盆'}
def check_paths(out):
    require(out.is_relative_to(ROOT/'outputs') and out.name=='白龙试打与修画','Wrong output directory')
    for file in [PLAY,EYES,'先读我.md','逐幅复核.md','验证记录.md']:
        path=out/file
        html=read(path)
        for k in re.findall(r'(?:src|href)="([^"]+)"|\]\(([^)]+)\)',html):
            name=(k[0] or k[1]).split('#')[0]
            if name:require((out/name).resolve().is_relative_to(out) and (out/name).is_file(),'Unresolved '+name+' in '+file)
    for uri in re.findall(r'url\("([^"]+)"\)',read(out/'src/style.css')):
        require((out/'src'/uri).is_file(),'Unresolved stylesheet asset '+uri)
    for file in (out/'src').glob('*.js'):
        t=read(file)
        require(not any(word in t for word in ['fetch(', 'XMLHttpRequest','WebSocket(','import(', 'http://','https://']),file.name)
    for file in out.rglob('*'):
        require(not file.is_symlink() and file.resolve().is_relative_to(out),str(file))
        if file.is_file():
            require(file.suffix in {'.html','.js','.cjs','.css','.md','.txt','.png','.json','.zip','.sha256'},file.name)

def report(r:dict):
    return f"""# 验证记录

[试牌桌](白龙形态试打.html)　[五官对照](五官修画对照.html)　[读法](先读我.md)

用随包的离线规则执行测试。数值只用来确认触发顺序、分岔和回放一致性，未在 Steam 客户端进行本轮实战。

| 检查 | 结果 |
| --- | --- |
| 规则与样例 | {r['basics']} 项定值断言通过，包含爪翼反写、倒悬自动打出、重读、X 费、0 费、空过、后变身与长夜收笔。 |
| 预设组合 | 7 个局面 × 2 种顺序 × 3 种旧结 × 2 档升级 × 2 档长夜 × 2 种遗物，共 {r['scripted_orders']} 组。 |
| 牌序分开 | 有 {r['expected_divergences']} 组按预期分岔。长局木偶改成爪结开局，双解升级后会多抽 1 张。贴地先被抽走，下一轮在第 4 步时手中没有它，因此停在前一步。 |
| 卡牌覆盖 | 93 张牌 × 原版与升级 × 4 案，共 {r['variants_tested']} 次单牌场景。 |
| 整局木偶战 | 8 种开局 × 2 档升级 × 4 案，共 {r['full_battles']} 局、{r['total_turns']} 个回合。按从左到右第一张可打牌出手，能结束战斗即可，胜负没有排名意义。 |
| 复盘 | {r['replay_roundtrips']} 次链接重新载入，逐案检查状态、统计与分岔位置。其中含 {r['switch_checks']} 次中途切换初始能力、遗物或升级后再恢复。 |
| 画稿 | 核对横画 93 幅、先古竖画 2 幅与状态和诅咒 38 幅。11 幅新稿分开保存，均有独立校验值。 |

## 浏览器实看

在本机回环地址打开同一份静态文件。测试了演示与替代牌序、手动出牌、选目标、回合结束、切换形态、暂停后的操作、撤销重做、牌组输入、选牌、过滤、方向键翻页、放大和三视图。查看了 1366 × 768 和 1440 像素宽的桌面布局，也检查了 390 像素宽的窄屏布局。

- [白龙试牌桌](预览/白龙试打.png)　[长夜单开与搭配](预览/长夜对照.png)　[双生与倾盆](预览/双生与倾盆.png)
- [愚行耳位](预览/愚行耳位.png)　[愚行全画](预览/愚行全画.png)　[11 幅修画记录](修画记录.json)

## 复查

两页采用相对路径和普通脚本。直接浏览不需要 Node 或 Python。需要复跑规则测试时，可在解压后的根目录用 Node.js 运行 `node 校验/test.cjs .`。压缩包内的 SHA256SUMS.txt 列出所有内容文件。

现版对照保留原 v0.3.3 训练规则。下列 SHA-256 是构建所用两份正式输入文件的校验值。

- design/training/engine.js　{ENGINE_HASH.lower()}
- design/data/cards.json　{DATA_HASH.lower()}
"""

def package(out:Path,shots:Path,verify:bool):
    out=out.resolve()
    require(out.is_relative_to(ROOT/'outputs') and out.name=='白龙试打与修画','Wrong drop')
    build(out,True)
    for key,label in SCREENS.items():
        dst=out/'预览'/(label+'.png')
        if verify:require(dst.is_file(),str(dst))
        else:copy(dst,shots/(key+'.png'),False)
    test=subprocess.run(['node',str(out/'校验/test.cjs'),str(out)],capture_output=True,encoding='utf-8',cwd=out)
    require(test.returncode==0,test.stderr[:2000])
    print(test.stdout.strip(),flush=True)
    require(test.stdout.startswith('CHECK_OK '),test.stdout)
    r=json.loads(test.stdout.split('CHECK_OK ')[1])
    emit(out/'验证记录.md',report(r),verify)
    check_paths(out)
    archive=out/NAME
    checksum=out/(NAME+'.sha256')
    sums=out/'SHA256SUMS.txt'
    meta={archive,checksum,sums}
    files=sorted(p for p in out.rglob('*') if p.is_file() and p not in meta)
    allowed={PLAY,EYES,'先读我.md','逐幅复核.md','验证记录.md','修画记录.json','src','校验','修画','画稿','预览'}
    require(all(p.relative_to(out).parts[0] in allowed for p in files),'Unexpected files found')
    hashes={p.relative_to(out).as_posix():digest(p).lower() for p in files}
    emit(sums,''.join(h+'  '+k+'\n' for k,h in hashes.items()),verify)
    hashes[sums.name]=digest(sums).lower()
    if not verify:
        with zipfile.ZipFile(archive,'w',allowZip64=True) as z:
            for name in hashes:
                z.write(out/name,name,compress_type=zipfile.ZIP_STORED if name.endswith('.png') else zipfile.ZIP_DEFLATED)
    with zipfile.ZipFile(archive,'r') as z:
        require(len(z.namelist())==len(set(z.namelist())) and set(z.namelist())==hashes.keys(),'Wrong archive listing')
        for name,h in hashes.items():
            with z.open(name) as f:
                require(hashlib.file_digest(f,'sha256').hexdigest()==h,'Packed bytes differ: '+name)
    sha=digest(archive).lower()
    emit(checksum,sha+'  '+NAME+'\n',verify)
    print('ARCHIVE_OK',len(hashes),'files verified,',archive.stat().st_size,'bytes,',sha,flush=True)

if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('--output',required=True,type=Path)
    p.add_argument('--screens',type=Path)
    p.add_argument('--verify',action='store_true')
    a=p.parse_args()
    package(a.output,a.screens,a.verify)

