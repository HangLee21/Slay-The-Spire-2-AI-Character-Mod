"""Publish a verified Afterglow trial in a separate folder. No Steam or save access."""
from pathlib import Path
import argparse,hashlib,json,zipfile,shutil,re
import folio
HERE=Path(__file__).resolve().parent
KEYS={
    'detail':{56:'白虹贯日',221:'追光',373:'送灯',847:'晨门',989:'龙骨长城',1345:'五景中出招',1430:'五景回归'},
    'archive':{16:'守龙',116:'守龙续写',216:'守龙转意',20:'五景合开',4:'枕书',6:'掉书袋',19:'书页与悬笔'}
}
def read(p):return p.read_text(encoding='utf-8-sig')
def save(f,data):f.write_text(data,encoding='utf-8',newline='\n')
def sha(p):
    with p.open('rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
def need(test,why):
    if not test:raise ValueError(why)
def verify_rebuild(work,other,report):
    """Only attach a second build after matching its files, inventories and tests."""
    if other.resolve()==work.resolve():
        raise ValueError('Use a separate prepare.ps1 work directory')
    copies={}
    for name,digest in report['files'].items():
        source=work/'release'/name
        copy=other/'release'/name
        need(not source.samefile(copy) and sha(copy)==digest,'Rebuilt file mismatch '+name)
        copies[name]=digest
    for name in ('v038.json','v039.json','source-check.json'):
        need(json.loads(read(work/name))==json.loads(read(other/name)),'Rebuilt inventory mismatch '+name)
    passed=[]
    for name,expected in report['tests'].items():
        if name in ('binary','mount') or name.startswith('test-'):
            need(expected in read(other/(name+'.log')),'Rebuilt test failed '+name)
            passed.append(name)
    motion=read(other/'motion.log')
    need(copies['Liubai/Liubai.pck'] in motion.lower(),'Rebuilt motion test used another pack')
    rejected=[line.split(': ',1)[1] for line in motion.splitlines() if line.startswith('Rejected injected fault: ')]
    need(rejected==report['negative_controls'],'Rebuilt motion controls differ')
    return dict(files=copies,source_and_inventories_equal=True,passed=passed,negative_controls=len(rejected))

def publish(work,prev,out,rebuilt=None):
    pack=work/'release/Liubai'
    names=['Liubai.'+s for s in ['json','dll','pck']]
    need(sorted(p.name for p in pack.iterdir())==sorted(names),'Trial layout')
    need(json.loads(read(pack/names[0]))['version']=='v0.3.9','Wrong trial')
    pck=sha(pack/names[-1])
    log=lambda name:read(work/(name+'.log'))
    for name in ('mount','motion'):
        need(pck in log(name).lower(),'Unverified PCK '+name)
    checks={
        'binary':'METADATA_OK v0.3.9 cards=93 powers=19',
        'mount':'LIUBAI_VERIFY_OK textures=296',
        'render-release-stress-stdout':'TIDE_OK stress new=true',
        'render-release-film-stdout':'TIDE_OK film new=true',
        'render-earlier-film-stdout':'TIDE_OK film new=false',
        'render-archive-archive-stdout':'ARCHIVE_OK frames=6720 clips=28',
        'test-Checks':'9736 次断言，0 组失败',
        'test-CueChecks':'334 次断言',
        'test-PortraitChecks':'通过 462 项',
        'test-compare':'2604 个单牌局面',
        'test-compare_lines':'10056 组跨回合牌序',
    }
    for name,text in checks.items():need(text in log(name),name)
    for key in ('SUN_CUES_OK','SCENERY_OK','WING_BRIDGE_OK'):need(key in log('test-CueChecks'),key)
    previous=json.loads(read(prev))
    new=json.loads(read(work/'v039.json'))
    changed={p for p in previous.keys()|new.keys() if new.get(p)!=previous.get(p)}
    paint={'art/glow/'+s+'.png' for s in ('vault','corona','citadel','scriptorium','winter','valise','station')}
    scripts={'scenes/'+p.name for p in (HERE/'scenes').iterdir() if p.suffix in {'.gd','.gdshader'}}
    need(len(scripts)==11 and changed==scripts|paint and not previous.keys()-new.keys(),'Unexpected resource changes')
    need(set(previous)&changed=={'scenes/combat.gd','scenes/highwater.gd','scenes/strike.gd'},'Earlier asset changed')
    need(sum(k.endswith('.png') for k in new)==296,'Incorrect texture inventory')
    for key in paint:
        need(sha(HERE/'art'/Path(key).name)==new[key][0]==sha(work/'GPT-mod'/key),'Painting changed '+key)
    for key in scripts:
        need(sha(HERE/key)==new[key]==sha(work/'GPT-mod/prototype/Visuals'/key),'Script changed '+key)
    for folder,sub in [('checks','CueChecks'),('visuals','Visuals')]:
        for f in (HERE/folder).glob('*.cs'):
            need(sha(f)==sha(work/'GPT-mod/prototype'/sub/f.name),'Stale '+f.name)
    source=json.loads(read(work/'source-check.json'))
    videos=json.loads(read(work/'movie-check.json'))
    proof=json.loads(read(work/'render-check.json'))
    need(source['cs_files']==61 and len(source['mask_bits'])==19 and not source['gameplay_cs_diff'],'Gameplay changed')
    need(proof['identical']==proof['repeated']==94 and len(proof['protected'])==14 and proof['gl']==15 and proof['cleared_at']==1499,'Frame proof')
    need(len(videos['animation'])==11 and all(item['longest_near_still']<3 for item in videos['animation'].values()),'Motion')
    need(videos['edges']=={'wide':0,'classic':0},'Edges')
    for tag in ['release','earlier','archive']:
        f=videos['video'][tag]
        need(f['sha256']==sha(work/(tag+'.mp4')),'Recording changed '+tag)
        movie=log('movie-'+tag)
        frames,spec=(6720,'784x684') if tag=='archive' else (1500,'1280x720')
        need(f['samples']==frames and '60 fps' in movie and spec in movie and 'h264' in movie and re.search(r'frame=\s*'+str(frames)+r'\s',movie),tag)
    need(len(videos['gallery'])==28,'Gallery missing clips')
    for i,clip in enumerate(videos['gallery']):
        need(clip['frames']==240 and clip['sha256']==sha(work/f'clips/{i:02}.mp4'),f'Clip {i}')
    negative=[line.split(': ')[1] for line in log('motion').splitlines() if line.startswith('Rejected injected fault: ')]
    report=dict(version='v0.3.9',parent='v0.3.8',scope='Offline only. Godot rehearsal uses scripted cues. Game, multiplayer and live frame rate not measured.',
        files={'Liubai/'+n:sha(pack/n) for n in names},unchanged_textures=289,changed=sorted(changed),new_paint=sorted(paint),
        output_files=len(new),render=proof,source=source,captures=videos,negative_controls=negative,tests=checks)
    for name in ('motion','render-release-stress-stdout'):
        for line in log(name).splitlines():
            key,_,value=line.partition(' ')
            if key in {'TIDE_STRESS','SURF_CHECK','SIGNALS_OK','HARBOR_OK','RIG_OK','SCENERY_CHECK'}:report[key]=json.loads(value)
            if key in {'VIEW_OK','SOLAR_OK'} or line.startswith('TIDE_OK stress '):report[key]=line
    need(report['SURF_CHECK']['freeze_cases']==5 and report['TIDE_STRESS']['cuts']==120,'Stage incomplete')
    need(len(negative)==4 and report['SCENERY_CHECK']['samples']==301 and report['SCENERY_CHECK']['powers']==19,'Controls')
    need('receipts=112 groups=28 limits=7 freeze=true' in report['SOLAR_OK'],'Sun cases incomplete')
    if rebuilt is not None:
        report['independent_rebuild']=verify_rebuild(work,rebuilt,report)
    out.mkdir(parents=True,exist_ok=True)
    final=out/'留白-v0.3.9-照影试用.zip'
    archive=work/'checked-Liubai-v039.zip'
    with zipfile.ZipFile(archive,'w',zipfile.ZIP_STORED) as z:
        for name in names:z.write(pack/name,'Liubai/'+name)
    with zipfile.ZipFile(archive) as z:
        need(z.namelist()==list(report['files']) and z.testzip() is None,'Invalid archive')
        for name,digest in report['files'].items():
            with z.open(name) as f:need(hashlib.file_digest(f,'sha256').hexdigest()==digest,name)
    if final.exists():need(sha(archive)==sha(final),'A different trial already exists. Choose a fresh output folder.')
    else:shutil.copyfile(archive,final)
    need(sha(archive)==sha(final),'Archive copy mismatch')
    report['archive_sha256']=sha(final)
    replay=work/'archive-render.json'
    if replay.is_file():
        run=json.loads(read(replay))
        need(run['archive_sha256']==report['archive_sha256'] and run['pack_sha256']==pck,'Stale remount proof')
        need(run['same_renderer_exact']==15 and len(run['original_image_comparison'])==15,'Incomplete remount')
        report['remounted_archive']=run
    folio.build(work,out)
    reviewed=work/'output/playwright/site'
    for f in ('能力图鉴.html','照影对照.html','同帧对照.html'):
        if (reviewed/f).is_file():need(sha(reviewed/f)==sha(out/f),'Browser test file stale '+f)
    web=work/'players-check.json'
    if web.is_file():
        players=json.loads(read(web))
        need(len(players['media'])==33 and all(sha(out/n)==h for n,h in players['media'].items()),'Stale browser proof')
        report['players']=players
    for group,shots in KEYS.items():
        for i,name in shots.items():
            shutil.copyfile(work/f'frames/{group}/stage-{i:03}.png',out/(name+'.png'))
    shutil.copyfile(HERE/'guide.md',out/'试用说明.md')
    save(out/'离线检查.json',json.dumps(report,indent=2,ensure_ascii=False)+'\n')
    hashes=[f"{sha(f)}  {f.relative_to(out).as_posix()}" for f in sorted(out.rglob('*')) if f.is_file() and f.name!='SHA256SUMS.txt']
    save(out/'SHA256SUMS.txt','\n'.join(hashes)+'\n')
    print('PUBLISH_OK',len(hashes),sha(final))
if __name__=='__main__':
    ap=argparse.ArgumentParser()
    ap.add_argument('work',type=Path)
    ap.add_argument('previous_inventory',type=Path)
    ap.add_argument('out',type=Path)
    ap.add_argument('--rebuilt',type=Path,help='Independent prepare.ps1 work directory to compare')
    args=ap.parse_args()
    publish(args.work,args.previous_inventory,args.out,args.rebuilt)
