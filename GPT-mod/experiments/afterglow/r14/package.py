"""Confirm the four scene edits and both 60Hz rehearsals before publishing."""
from pathlib import Path
import json, hashlib, subprocess, shutil, sys, zipfile
from PIL import Image
import numpy as np

old, build, work, dest, ffmpeg = map(Path, sys.argv[1:])
film=work/'Proof'
here=Path(__file__).resolve().parent
def read(p): return p.read_text('utf-8-sig')
def sha(p):
    with p.open('rb') as file:
        return hashlib.file_digest(file,'sha256').hexdigest()
def need(test,msg):
    if not test: raise ValueError(msg)

def compare(home, clip, ids):
    src=home/(clip+'.mp4')
    need('60 fps' in read(home/('movie-'+clip+'.log')),clip)
    need('ARCHIVE_OK frames=720 clips=3' in read(home/('render-'+clip+'-archive-stdout.log')),clip)
    shots={i*240+f:idx+base for i,idx in enumerate(ids) for f,base in
           [(79,0),(106,100),(174,200)] }
    stats={}
    cmd=[str(ffmpeg),'-v','error','-xerror','-threads','3','-i',str(src),'-pix_fmt','rgb24','-f','rawvideo','-']
    with subprocess.Popen(cmd,stdout=subprocess.PIPE) as proc:
        try:
            for pos in range(720):
                raw=proc.stdout.read(784*684*3)
                need(len(raw)==784*684*3,f'Bad video frame {pos}')
                if pos not in shots:continue
                target=home/'frames'/clip/f'stage-{shots[pos]:03}.png'
                diff=np.abs(np.asarray(Image.open(target).convert('RGB'),np.int16)-np.frombuffer(raw,np.uint8).reshape(684,784,3))
                stats[pos]=round(float(diff.mean()),4)
                need(stats[pos]<5,stats)
            need(not proc.stdout.read(1) and proc.wait()==0,clip)
        finally:
            if proc.poll() is None:proc.kill()
    return stats

baseline,now=[json.loads(read(f/'v039.json')) for f in (old,build)]
edits={p for p in set(baseline)|set(now) if baseline.get(p)!=now.get(p)}
need(edits=={'scenes/place_dragon.gd','scenes/ink_place.gdshader','scenes/scenery.gd','scenes/place_shore.gd'},'Unexpected changes')
for p in edits:need(sha(here/p)==now[p],p)
need(sum(p.endswith('.png') for p in now)==296,'Texture count')
need(read(old/'source-check.json')==read(build/'source-check.json'),'Changed game source')
parts=['Liubai/Liubai.'+ext for ext in ('dll','json','pck')]
files={n:sha(build/'release'/n) for n in parts}
for n in parts[:2]:need(files[n]==sha(old/'release'/n),n)
for name in ('pack','mount','motion'):
    need(files[parts[-1]] in read(build/(name+'.log')).lower(),name)
checks={'Checks':'9736 次断言，0 组失败','CueChecks':'334 次断言','PortraitChecks':'462 项','compare':'2604 个单牌局面','compare_lines':'10056 组跨回合牌序'}
for key,text in checks.items():need(text in read(build/f'test-{key}.log'),key)
stress=read(film/'test/render-release-stress-stdout.log')
need('TIDE_OK stress new=true frames=42063' in stress,'Stress')
log=read(film/'interrupt/render-contact-stress-stdout.log')
need("TIDE_OK stress new=true frames=" in log,'Cut test incomplete')
interrupt=json.loads(next(l.split(' ',1)[1] for l in log.splitlines() if l.startswith('CONTACT_OK ')))
need(interrupt['interrupts']==84 and interrupt['stale']==0 and interrupt['max_gap']<6.,'Interrupt tests')
scene=json.loads(next(l[14:] for l in stress.splitlines() if l.startswith('SCENERY_CHECK ')))
need(scene['neck_gap_px']==0 and scene['samples']==301 and scene['powers']==19,'Scenery')

pairs=[('archiveDawn',[10,8,20],work,'长夜与长城对照.mp4'),('archive',[16,28,20],film/'album','白龙身姿对照.mp4')]
stats={}
for clip,ids,base,name in pairs:
    stats[name]=dict(error=compare(base,clip,ids),sha256=sha(dest/name))
idle='云中十二秒.mp4'
need(sha(dest/idle)==sha(work/'archiveCalm.mp4') and 'ARCHIVE_OK frames=720 clips=1' in read(work/'render-archiveCalm-archive-stdout.log'),idle)
stats[idle]=dict(sha256=sha(dest/idle),source='R11 + R14 scenes overlay')
for key,name in [(10,'长夜将尽'),(8,'龙骨长城'),(20,'云回同场'),(16,'白龙独景'),(128,'出击'),(120,'格挡')]:
    base=(work/'frames/archiveDawn') if key in (10,8,20) else (film/'album/frames/archive')
    shutil.copyfile(base/f'stage-{key:03}.png',dest/(name+'.png'))
shutil.copyfile(work/'archiveDawn.mp4',dest/'晓月与烽火.mp4')
shutil.copyfile(film/'album/archive.mp4',dest/'白龙游身.mp4')
out=dest/'留白-v0.3.9-云回.zip'
with zipfile.ZipFile(out,'w',zipfile.ZIP_STORED) as z:
    for part in parts:z.write(build/'release'/part,part)
with zipfile.ZipFile(out) as z:
    need(set(z.namelist())==set(parts) and z.testzip() is None,'Bad ZIP')
    for part in parts:
        with z.open(part) as f:need(hashlib.file_digest(f,'sha256').hexdigest()==files[part],part)
mesh_log=read(work/'render-bend-stress-stdout.log')
n,dx,front,peak=json.loads(next(line[5:] for line in mesh_log.splitlines() if line.startswith('VEIL ')))
need(n==1542 and dx>28 and peak<1.0,'Spine fold or facing')
arc_check=dict(frames=n,forward_min_px=dx,peak_width_to_bend=peak)
report=dict(curve=arc_check,source='Godot 4.5.1 offline, R11 to R14',edits=sorted(edits),files=files,tests=list(checks.values()),scenery=scene,interrupt=interrupt,videos=stats,zip_sha256=sha(out))
(dest/'验证.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),'utf-8')
print('R14_OK',report['zip_sha256'])





