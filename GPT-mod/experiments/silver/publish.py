"""Assemble immutable source art, separate share page assets and measured results."""
from pathlib import Path
import sys,json,shutil
from flows import site,base,read,emit,copy,M,HERE

def build(out,check=False):
    assert out.resolve().name=='银结双相' and M/'outputs' in out.resolve().parents
    site(out,check)
    for f,where in [('site/film.html','银结试映.html'),('site/film.js','src/film.js'),('site/notes.css','src/notes.css'),('site/note.html','强度笔记.html'),('verify.cjs','校验/verify.cjs'),('bench.cjs','校验/bench.cjs')]:
        emit(out/where,read(HERE/f),check)
    for f,n in [(M/'art/cards/R05.png','原稿.png'),(out.parent/'白龙试打与修画/修画/R05.png','修耳稿.png'),(M/'reference/gpt.png','三视图.png'),(HERE/'art/R05-study.png','背面初稿.png'),(HERE/'art/R05.png','借来的明天.png'),(HERE/'art/process.json','修画记录.json')]:
        copy(out/'画稿'/n,f,check)
    stats=json.loads(read(out/'校验/同局试打.json'))
    assert stats['size']==256
    assert (stats['twin']['mixed']['loop'][0]['cap'],stats['twin']['mixed']['once'][0]['cap'],stats['twin']['mixed']['silk'][0]['cap'])==(1,.965,0)
    ids={r['id']:r['name'] for r in base.data(base.CARDS)}
    emit(out/'src/metrics.js','const research='+base.js(stats)+',cardNames='+base.js(ids)+';\n'+read(HERE/'site/metrics.js'),check)
    print('Published',out.name,'|',len(ids),'cards |',stats['size'],'seeds')
if __name__=='__main__':build(Path(sys.argv[1]),'--check' in sys.argv)

