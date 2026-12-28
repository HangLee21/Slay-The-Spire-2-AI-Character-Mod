"""Local QA only. Watch the single child job, never an existing user process."""
from pathlib import Path
import sys, time, os, psutil, subprocess
root=Path(__file__).resolve().parents[2]
target=(root/sys.argv[1]).resolve()
assert target.is_relative_to(root) and target.suffix=='.py' and target.is_file()
mib=1024**2
start=time.monotonic()
while psutil.virtual_memory().available/mib<1110:
    if time.monotonic()-start>95:
        raise SystemExit('Free memory remained low. Skipping this job for now.')
    time.sleep(2)
env=dict(os.environ, PYTHONUTF8='1', OPENBLAS_NUM_THREADS='1', MKL_NUM_THREADS='1', OMP_NUM_THREADS='1')
job=psutil.Popen([sys.executable,'-u','-B','-X','utf8',str(target),*sys.argv[2:]],cwd=root,env=env,
    creationflags=getattr(subprocess,'BELOW_NORMAL_PRIORITY_CLASS',0))
begin=last=time.monotonic()
threshold=820
low=0
lowest=1e9
peak=0
while job.poll() is None:
    now=time.monotonic()
    try: members=[job]+job.children(recursive=True)
    except psutil.NoSuchProcess:break
    used=0
    for child in members:
        try:
            info=child.memory_info()
            used+=getattr(info,'private',info.rss)/mib
        except (psutil.NoSuchProcess,psutil.AccessDenied):pass
    ram=psutil.virtual_memory().available/mib
    lowest=min(lowest,ram)
    peak=max(peak,used)
    if now-last>26:
        print('QA_WATCH',round(now-begin),'s  private',round(used),'MiB  free',round(ram),'MiB')
        last=now
    low=low+1 if ram<575 else 0
    if used>threshold or ram<430 or low>=5 or now-begin>int(os.getenv('TEA_SECONDS',600)):
        print('Stopping only the local QA job',target.name,'private MB',round(used),'available MB',round(ram))
        for child in reversed(members):
            try:
                if child.is_running():child.terminate()
            except psutil.NoSuchProcess: pass
        psutil.wait_procs(members,timeout=5)
        raise SystemExit(3)
    time.sleep(.55)
print('QA_DONE',target.name,'peak private MiB',round(peak),'min free MiB',round(lowest),'seconds',round(time.monotonic()-begin,1))
sys.exit(job.wait())
