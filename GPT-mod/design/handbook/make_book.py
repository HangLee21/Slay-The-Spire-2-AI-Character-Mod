"""Build the illustrated note directly from the shared Markdown. No services or image processing."""
import argparse
import base64
import hashlib
import json
from pathlib import Path
import re
import subprocess
from urllib.parse import urlsplit

import markdown
from bs4 import BeautifulSoup, Comment

HERE = Path(__file__).resolve().parent
MOD = HERE.parents[1]
ROOT = MOD.parent
OUT = MOD / '留白-设计手记.html'
MANUSCRIPT = ROOT / '留白-角色设计手记.md'
TRIALS = MOD / 'outputs' / '01a2b030-759f-7ff0-b2a3-fcf665cf1a74'
CLAUDE = ROOT / 'Claude-mod' / 'web' / 'prints'
ART = {
    'HARBOR': TRIALS/'选角修画/选角实景.png',
    'CHAIR': CLAUDE/'hero.webp',
    'HANDS': TRIALS/'换气试打/打击手部对照.png',
    'TAIL': TRIALS/'银痕初醒版/晨练对照.png',
    'KNOT': TRIALS/'银痕初醒版/银痕八态.png',
    'FIST': TRIALS/'换气试打/打击.png',
    'WING': TRIALS/'换气试打/防御.png',
    'CLOSED': CLAUDE/'B01.webp',
    'OPEN': CLAUDE/'B02.webp',
    'BOAT': TRIALS/'潮生试演/指尖与纸船.png',
    'FILM': TRIALS/'潮生试演/留白-潮生.mp4'
}
LABELS = ['收笔','落鳞','升级','夜莺','形态','先古','画与动作','试牌笔记']
PAT = re.compile(r'%%([_A-Z]+)%%')
TABLES = {
    'LIUBAI_TABLE':'第二回合的目标',
    'NIGHTINGALE_TABLE':'现在做什么',
    'ORDER_TABLE':'排在第三、第一次没唱到的牌',
    'AUDITION_TABLE':'拿哪张赴约'
}

def text(p):
    return p.read_text(encoding='utf-8-sig')

def data_uri(p):
    typ = {'.webp':'image/webp','.png':'image/png','.mp4':'video/mp4'}[p.suffix]
    assert p.resolve().is_relative_to(ROOT)
    return 'data:'+typ+';base64,'+base64.b64encode(p.read_bytes()).decode('ascii')

def call(*params):
    return json.loads(subprocess.check_output(['node',*params],cwd=HERE))

def cases(verify):
    c = json.loads(text(HERE/'cases.json'))
    k = json.loads(text(HERE/'knot.json'))
    assert [len(c[t]) for t in ('rows','permutations','guest','auditions')]==[36,6,2,4]
    if verify:
        assert c == call('forks.cjs'), 'The practice engine or its inputs changed. Review the manuscript and scenarios.'
        results = call('../training/second_turn.cjs','--check','--json')
        assert {key:results[key] for key in k} == k, 'Second turn enumeration changed.'
    for f,digest in c['sources'].items():
        if hashlib.sha256((ROOT/f).read_bytes()).hexdigest()!=digest:
            print('Newer file than snapshot:',f)
    c['knot'] = k
    return c

def transform():
    raw=text(MANUSCRIPT)
    assert '__ID__' not in raw
    doc=BeautifulSoup(markdown.markdown(raw,extensions=['tables','sane_lists']),'html.parser')
    title=doc.h1.extract().get_text()
    head=doc.find_all('p',recursive=False)
    question=head[0].extract().get_text()
    byline=head[1].extract().get_text().replace('　·　','<span>　·　</span><time datetime="2026-12-27">')+'</time>'
    # The intro links are also in the local footer. Leave the source Markdown independent.
    for a in doc.find_all('a'):
        link=urlsplit(a['href'])
        if link.scheme:
            assert link.scheme=='https' and link.hostname=='www.bilibili.com'
            a['target']='_blank'
            a['rel']='noopener noreferrer'
            continue
        target=(ROOT/link.path).resolve()
        assert target.is_relative_to(ROOT)
        if target==OUT:
            a.extract()
            continue
        assert target.is_file(), target
        a['href']='../'+a['href'] if not target.is_relative_to(MOD) else a['href'][len('GPT-mod/'):]
    early=head[2].extract()
    links=''.join(str(a) for a in early.find_all('a'))
    markset=set()
    for marker in list(doc.find_all(string=lambda x:isinstance(x, Comment))):
        word=marker.strip()
        assert word not in markset
        markset.add(word)
        if word in TABLES:
            old=marker.find_previous('table')
            assert old.th.get_text()==TABLES[word]
            old['class']='fallback'
            old.insert_before('%%'+word+'%%')
            marker.extract()
        else:
            marker.replace_with('%%'+word+'%%')
    assert len(markset)==9
    for table in doc.find_all('table'):
        ths=[th.get_text() for th in table.thead.find_all('th')]
        for th in table.thead.find_all('th'):
            th['scope']='col'
        for tr in table.tbody.find_all('tr'):
            tds=tr.find_all('td')
            assert len(tds)==len(ths)
            for label,td in zip(ths,tds):
                td['data-label']=label
        table['aria-label']=ths[0]
        wrapper=doc.new_tag('div')
        wrapper['class']='tablewrap'+ (' printTable' if 'fallback' in table.get('class',[]) else '')
        table.wrap(wrapper)
    toc=[]
    body=[]
    intro=[]
    for el in list(doc.contents):
        if el.name=='h2':
            num,name=el.get_text().split('　',1)
            assert int(num)==len(toc)+1
            if toc: body.append('</section>')
            toc.append(f'<a href="#s{num}" title="{name}"><i>{num}</i>{LABELS[len(toc)]}</a>')
            body.append(f'<section id="s{num}" aria-labelledby="h{num}">')
            if num=='04':body.append('<figure class="salon"><img src="%%CHAIR%%" width="1671" height="941" alt="怀表后面，窗边特意给客人空了一把椅子。" loading="lazy"><figcaption>“您来得正好。”</figcaption></figure>')
            body.append(f'<h2 id="h{num}"><span>{num}</span>{name}</h2>')
        else:
            (body if toc else intro).append(str(el))
    body.append('</section>')
    assert len(toc)==8
    return dict(TITLE=title,QUESTION=question,BYLINE=byline,LINKS=links,INTRO=''.join(intro),STORY=''.join(body),NAV=''.join(toc))


def render(verify=False):
    values=transform()
    widgets=text(HERE/'examples.html')
    values.update(re.findall(r'<template id="([A-Z_]+)">(.*?)</template>',widgets,flags=re.S))
    raw_data=cases(verify)
    values['DATA']=json.dumps(raw_data,ensure_ascii=False,separators=(',',':')).replace('<',r'\u003c')
    values['CSS']=text(HERE/'book.css')
    values['LOGIC']=text(HERE/'book.js')
    html=text(HERE/'book.html')
    for _ in range(4):
        html=PAT.sub(lambda m:values.get(m[1],m[0]),html)
    media=PAT.findall(html)
    assert len(media)==len(set(media)) and set(media)==set(ART), media
    assert not re.search(r'\b(?:href|src)="(?:file:|[A-Z]:|/)',html)
    assert 'LIUBAI_TABLE' not in html and 'NIGHTINGALE_TABLE' not in html
    html=PAT.sub(lambda m:data_uri(ART[m[1]]),html)
    assert '%%' not in html
    payload=html.encode('utf8')
    if verify and OUT.exists():
        assert OUT.read_bytes()==payload, 'The HTML is out of date. Run the builder first.'
    else:
        OUT.write_bytes(payload)
    print('Book',len(payload),'bytes',hashlib.sha256(payload).hexdigest())

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--verify',action='store_true',help='Run both practice engines and verify an existing book.')
    render(parser.parse_args().verify)

