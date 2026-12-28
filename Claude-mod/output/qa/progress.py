import psutil,datetime
from pathlib import Path
qa=Path(__file__).resolve().parent
print(datetime.datetime.now(), 'Free RAM MiB',psutil.virtual_memory().available//1048576)
for d in qa.glob("takes-*"):
    print(d.name,len(list(d.glob('*.mjpg'))))
print('Shots',[(w,len([p for p in qa.glob('现场-'+w+'-*.png') if datetime.datetime.fromtimestamp(p.stat().st_mtime).hour>=8])) for w in ('320','390','768','844','1366','1920')])
