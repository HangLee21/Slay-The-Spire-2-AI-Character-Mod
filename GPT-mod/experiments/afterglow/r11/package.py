"""Check the isolated eleventh pass against the over-shoulder pose before creating a new ZIP."""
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
need(edits=={'scenes/place_dragon.gd','scenes/ink_place.gdshader','scenes/camp.tscn','scenes/nightlight.gd','scenes/nightlight.gdshader'},'Unexpected changes')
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
trace=[json.loads(l.split(' ',1)[1]) for l in read(film/'frames/render-stage-naked-stdout.log').splitlines() if l.startswith('MIST_FRAME ')]
need(len(trace)>800 and all(r[6]<.001 and r[7]<.001 for r in trace),'Broken neck curve')
previous=[json.loads(l.split(' ',1)[1]) for l in read(film/'frames/render-original-naked-stdout.log').splitlines() if l.startswith('MIST_FRAME ')]
need([r[:2] for r in previous]==[r[:2] for r in trace],'Combat travel or activation timing changed')
def read_bows(p):
    return [json.loads(l.split(' ',1)[1]) for l in read(p).splitlines() if l.startswith('BOW ')]
greeting=read_bows(film/'frames/render-close-album-stdout.log')
need(greeting==read_bows(film/'album/render-archive-archive-stdout.log'),'Pause/record pose mismatch')
need(len(greeting)==522 and all(row[7]<.001 for row in greeting),'Layer separation')
byframe={(row[0],row[1]):row for row in greeting}
for chapter in (16,28,20):
    for f in range(80,93):
        row=byframe[chapter,f]
        need(row[2]<6 and row[3]>.98,'Missed greeting')
for chapter,action,start in ((28,'Attack',95),(20,'Guard',96),(20,'Attack',157)):
    row=byframe[chapter,start]
    need(row[8]==action and row[3]==0,'Interrupted action failed')
excursion=max(trace,key=lambda r:r[1])
# The old cue bound the snout to the lunge. Verify the opposite in R10
# by cancelling only stride and rebuilding the same pose in the fixture.
def anchor(rows):
    probes=[r for r in rows if r[1]>60.]
    need(len(probes)>0 and all(r[17]>=0 for r in probes),'Missing stride probe')
    return dict(probes=len(probes),max_artificial_motion=max(r[17] for r in probes),
                neck_turn_degrees=max(r[16] for r in rows),peak_nose_x=max(rows,key=lambda r:r[1])[2])
old_anchor,new_anchor=map(anchor,(previous,trace))
need(excursion[1]>130 and old_anchor['max_artificial_motion']<.001,'Missing lunge control')
need(all(row[2]>115. for row in trace) and new_anchor['peak_nose_x']>old_anchor['peak_nose_x']+40.,'Forward pose missing')
need(new_anchor['max_artificial_motion']<.001,'Body still follows player stride')
need(new_anchor['neck_turn_degrees']<19.,'Tight neck')
samples=dict(greeting_frames=len(greeting),contact_peak=max(row[2] for row in greeting if 80<=row[1]<=92),front_gap=max(row[7] for row in greeting),frames=len(trace),peak_travel=excursion[1],peak_frame=excursion[0],max_joint_gap=max(r[6] for r in trace),max_neck_gap=max(r[7] for r in trace))
def geometry(rows):
    return dict(length_min=min(r[9] for r in rows),length_max=max(r[9] for r in rows),
                interval_min=min(r[10] for r in rows),interval_max=max(r[11] for r in rows),
                peak_step=max(abs(a[9]-b[9]) for a,b in zip(rows,rows[1:]) if b[0]==a[0]+1))
samples['anchor']={'R10':old_anchor,'R11':new_anchor}
samples['spine']={'R10':geometry(previous),'R11':geometry(trace)}
need(all(0.95*826. < r[9] < 1.05*826. and 5.<r[10]<=r[11]<5.8 for r in trace),'Body length or spacing')
frames=film/'frames/frames'
for i in (16,20,128,120,220):
    frame=f'stage-{i:03}.png'
    need(sha(frames/'close'/frame)!=sha(frames/'before'/frame),'Missing pose change')
# Character and framing are the same in both rehearsals. Compare the face
# after compositing the foreground, before the video codec introduces noise.
clear=[]
border_changes={}
for key,x,y in [(16,380,237),(216,380,237),(28,316,249),(20,316,249),(128,544,291),(120,319,258),(220,551,241)]:
    def face(folder):
        with Image.open(frames/folder/f'stage-{key:03}.png') as im:
            return np.asarray(im)[y-15:y+14,x-12:x+14,:3]
    a,b=face('before'),face('close')
    # During the lunge the old test rectangle also contains a few pixels
    # of wing and the scenery behind the jaw at the lower left. Keep an
    # exact check over the eyes, cheeks and all other pixels in the box.
    if np.array_equal(a,b):
        clear.append(key)
    else:
        err=np.max(np.abs(a.astype(np.int16)-b),axis=2)
        outside=err.copy()
        outside[-3:,:3]=0
        need(key==128 and not outside.any() and err.max()<=9,f'Cloud over face on {key}')
        border_changes[key]=dict(changed_pixels=int((err>0).sum()),max_rgb_delta=int(err.max()))
samples['portrait_border']=border_changes
samples['unchanged_face_centers']=clear
for i in (56,1499):
    name=f'stage-{i:03}.png'
    need(sha(frames/'stage'/name)==sha(frames/'original'/name),'Unexpected changes outside of powers')
for f in (frames/'close').glob('*.png'):
    need(sha(f)==sha(film/'album/frames/archive'/f.name),'Still capture mismatch '+f.name)
video=capture('album','archive',784,684,720,{79:16,106:116,174:216,319:28,346:128,414:228,559:20,586:120,654:220})
wide=capture('film','release',1280,720,1500,{i:i for i in (56,480,541,617,847,989,1020,1241,1345,1430,1499)})
for src,name in [('album/archive.mp4','照夜近景.mp4'),('film/release.mp4','照夜全景.mp4')]:
    shutil.copyfile(film/src,dest/name)
    need(sha(film/src)==sha(dest/name),name)
out=dest/'留白-v0.3.9-照夜.zip'
if not out.exists():
    with zipfile.ZipFile(out,'x',zipfile.ZIP_STORED) as z:
        for n in parts:z.write(build/'release'/n,n)
with zipfile.ZipFile(out) as z:
    need(z.namelist()==parts and z.testzip() is None,'ZIP')
    for name,h in files.items():
        with z.open(name) as f:need(hashlib.file_digest(f,'sha256').hexdigest()==h,name)
camp=film/'camp'
need('CAMP_OK frames=384 seam=0' in read(camp/'out.log') and 'ERROR' not in read(camp/'err.log'),'Camp runtime')
need(sha(dest/'篝火小憩.png')==sha(camp/'frames/camp-240.png'),'Camp still')
raw=subprocess.check_output([str(ffmpeg),'-v','error','-xerror','-threads','2','-i',str(dest/'篝火小憩.mp4'),'-vf','scale=112:68','-pix_fmt','rgb24','-f','rawvideo','-'])
frames_camp=np.frombuffer(raw,dtype=np.uint8).reshape(384,68,112,3)
need(frames_camp[:,24:41,61:88,0].mean(axis=(1,2)).min()>100,'Camp frame missing')
report=dict(camp=dict(frames=384,rate=60,sha256=sha(dest/'篝火小憩.mp4')),scope='Offline Godot trial only',trial='v0.3.9 R11',checked_files=files,archive_sha256=sha(out),
            changed=sorted(edits),textures_unchanged=296,tests=checks,scenery=scene,interrupt=interrupt,greeting=samples,close=video,wide=wide)
(dest/'验证.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n','utf8')
print('PACKAGE_OK',sha(out))

