"""Check the isolated sixth pass against Haze before creating a new ZIP."""
from pathlib import Path
import json, hashlib, subprocess, shutil, sys, zipfile
from PIL import Image
import numpy as np

old, build, film, dest, ffmpeg = map(Path, sys.argv[1:])
here=Path(__file__).resolve().parent
def read(p): return p.read_text('utf-8-sig')
def sha(p):
    with p.open('rb') as file:
        return hashlib.file_digest(file,'sha256').hexdigest()
def need(test,msg):
    if not test: raise ValueError(msg)
def capture(tag,clip,w,h,amount,shots):
    src=film/tag/(clip+'.mp4')
    log=read(film/tag/f'movie-{clip}.log')
    need('60 fps' in log and 'Video: h264' in log and f'{w}x{h}' in log,clip)
    check='MOVIE_OK frames=1500' if amount==1500 else 'ARCHIVE_OK frames=720 clips=3'
    mode='film' if amount==1500 else 'archive'
    need(check in read(film/tag/f'render-{clip}-{mode}-stdout.log'),check)
    cmd=[str(ffmpeg),'-v','error','-xerror','-threads','3','-i',str(src),'-pix_fmt','rgb24','-f','rawvideo','-']
    means={}
    with subprocess.Popen(cmd,stdout=subprocess.PIPE) as proc:
        try:
            for pos in range(amount):
                raw=proc.stdout.read(w*h*3)
                need(len(raw)==w*h*3,f'Bad video frame {pos}')
                if pos not in shots:continue
                folder='stage' if amount==1500 else 'close'
                image=film/'frames/frames'/folder/f'stage-{shots[pos]:03}.png'
                target=np.asarray(Image.open(image).convert('RGB'),np.int16)
                rect=np.s_[:595,:510,:] if amount==1500 else np.s_[:,:,:]
                decoded=np.frombuffer(raw,np.uint8).reshape(h,w,3)
                diff=np.abs(target[rect]-decoded[rect])
                means[pos]=round(float(diff.mean()),4)
                need(means[pos] < 6, f'Failed image comparison {tag} {pos}: {means[pos]}')
            need(not proc.stdout.read(1) and proc.wait()==0,'Frame count')
        finally:
            if proc.poll() is None:proc.kill()
    print('VIDEO_OK',tag,amount,means,flush=True)
    return dict(sha256=sha(src),frames=amount,rate=60,mean_rgb_error=means)

baseline,now=[json.loads(read(f/'v039.json')) for f in (old,build)]
edits={p for p in set(baseline)|set(now) if baseline.get(p)!=now.get(p)}
need(edits=={'scenes/place_dragon.gd','scenes/ink_place.gdshader'},'Unexpected changes')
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
scene=json.loads(next(l[14:] for l in stress.splitlines() if l.startswith('SCENERY_CHECK ')))
need(scene['neck_gap_px']==0 and scene['samples']==301 and scene['powers']==19,'Scenery')
trace=[json.loads(l.split(' ',1)[1]) for l in read(film/'frames/render-stage-naked-stdout.log').splitlines() if l.startswith('MIST_FRAME ')]
need(len(trace)>800 and all(r[6]<.001 and r[7]<.001 for r in trace),'Broken neck curve')
previous=[json.loads(l.split(' ',1)[1]) for l in read(film/'frames/render-original-naked-stdout.log').splitlines() if l.startswith('MIST_FRAME ')]
need([r[:4] for r in previous]==[r[:4] for r in trace],'Dragon head timing or trajectory changed')
growth=np.array([r[9]/base[9] for r,base in zip(trace,previous)])
need(growth.min()>1.15,'No longer than the cloud study')
excursion=max(trace,key=lambda r:r[1])
need(excursion[1]>50 and excursion[2]>excursion[1],'Head left behind')
samples=dict(spine_ratio_median=round(float(np.median(growth)),3),spine_ratio_min=round(float(growth.min()),3),frames=len(trace),peak_travel=excursion[1],peak_frame=excursion[0],max_joint_gap=max(r[6] for r in trace),max_neck_gap=max(r[7] for r in trace))
frames=film/'frames/frames'
# Inspect screens in local rig coordinates for unintended edits.
def delta(index):
    key=f'stage-{index:03}.png'
    new,old=(np.asarray(Image.open(frames/k/key).convert('RGB'),np.int16) for k in ('close','before'))
    return np.max(np.abs(new-old),axis=2)
for i in (16,20,28):
    changes=delta(i)
    need(changes[190:380,:165].max()>10,'Far shoulder missing')
    need(changes[320:532,514:].max()>10,'Tail missing')
    need(not changes[548:].any(),'Effects obscured the feet')
    need(not changes[220:340,366:399].any(),'Ink on the face')
for i in (56,1499):
    name=f'stage-{i:03}.png'
    need(sha(frames/'stage'/name)==sha(frames/'original'/name),'Unexpected changes outside of powers')
for f in (frames/'close').glob('*.png'):
    need(sha(f)==sha(film/'album/frames/archive'/f.name),'Still capture mismatch '+f.name)
video=capture('album','archive',784,684,720,{79:16,106:116,174:216,319:28,346:128,414:228,559:20,586:120,654:220})
wide=capture('film','release',1280,720,1500,{i:i for i in (56,480,541,617,847,989,1020,1241,1345,1430,1499)})
for src,name in [('album/archive.mp4','游墨近景.mp4'),('film/release.mp4','游墨全景.mp4')]:
    shutil.copyfile(film/src,dest/name)
    need(sha(film/src)==sha(dest/name),name)
out=dest/'留白-v0.3.9-游墨.zip'
if not out.exists():
    with zipfile.ZipFile(out,'x',zipfile.ZIP_STORED) as z:
        for n in parts:z.write(build/'release'/n,n)
with zipfile.ZipFile(out) as z:
    need(z.namelist()==parts and z.testzip() is None,'ZIP')
    for name,h in files.items():
        with z.open(name) as f:need(hashlib.file_digest(f,'sha256').hexdigest()==h,name)
report=dict(scope='Offline Godot trial only',trial='v0.3.9 R6',checked_files=files,archive_sha256=sha(out),
            changed=sorted(edits),textures_unchanged=296,tests=checks,scenery=scene,cloud=samples,close=video,wide=wide)
(dest/'验证.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n','utf8')
print('PACKAGE_OK',sha(out))

