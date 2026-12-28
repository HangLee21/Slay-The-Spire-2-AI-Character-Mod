'use strict';
// 默认在内存中构建。可传入最终 HTML 路径，核对发布版的全部 38 幅画。
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const {execFileSync} = require('node:child_process');
const source = require('./cards.json');
const published = process.argv[2];
const html = published ? fs.readFileSync(published, 'utf8') :
  execFileSync('python', ['-B','-c',
    'import sys; from build import build; sys.stdout.buffer.write(build(allow_missing=True)[0].encode())'
  ], {cwd:__dirname, encoding:'utf8'});
const body = html.split('<script id="data"')[0];
const cards = JSON.parse(html.match(/<script id="data"[^>]*>(.*?)<\/script>/s)[1]);
const program = new vm.Script(html.match(/<script>(.*?)<\/script>/s)[1], {filename:'album.js'});
const controls = key => [...body.matchAll(new RegExp('data-' + key + '="([^"]+)"','g'))].map(m => m[1]);
const order = controls('open');
const frames = cards.flatMap(c => c.paintings.map(img => ({...img, card:c})));
const ready = frames.filter(f => f.src);
assert.deepEqual(cards.map(({paintings,...card}) => card), source);
assert.deepEqual(['status','token','curse'].map(pool => cards.filter(c => c.pool === pool).length), [13,5,18]);
assert.equal(new Set(order).size, 38);
assert.deepEqual(order, frames.map(f => f.stem));
assert.deepEqual(order.slice(0,3), ['Wither1','Wither2','Wither3']);
assert.deepEqual(controls('step'), ['1','2','3']);
assert.deepEqual(controls('filter'), ['all','status','curse','token']);
assert.equal(new Set(ready.map(f => f.key)).size, ready.length);
assert.deepEqual([...body.matchAll(/<img src="([^"]+)"/g)].map(m => m[1]), ready.map(f => f.src));
for (const frame of ready) {
  assert.equal(frame.src, 'art/ailments/' + frame.stem + '.png');
  assert.ok(frame.w > frame.h && frame.h > 0);
}
if (published) assert.equal(ready.length, 38);
assert.doesNotMatch(html, /https?:\/\/|data:image|fetch\(|localStorage|XMLHttpRequest/i);
assert.match(body, /object-fit:cover/);
assert.match(body, /object-fit:contain/);

// 只替身按钮、焦点和少量 DOM 接口，执行的是单页内的真实浏览代码。
function boot(hash='', restricted=false, data=cards) {
  const events = {}, ids = {}, location = {hash, href:'file:///album.html' + hash};
  let focus;
  class Element {
    constructor(dataset={}) { Object.assign(this, {dataset, hidden:false, value:'', open:false, classList:{add(){}}}); }
    focus() { focus = this; }
    scrollIntoView() {}
    showModal() { this.open = true; }
    close() { this.open = false; }
    setAttribute(k,v) { this[k] = String(v); }
    removeAttribute(k) { delete this[k]; }
    querySelector(s) { assert.equal(s,'.panel'); return this.panel ??= new Element(); }
    getBoundingClientRect() {
      const i = order.indexOf(this.dataset.open);
      if (i < 3) return {top:10,left:i*200,width:190};
      return {top:200 + Math.floor((i-3)/6)*100, left:((i-3)%6)*100, width:90};
    }
  }
  for (const m of body.matchAll(/\bid="([^"]+)"/g)) ids[m[1]] = new Element();
  ids.data = new Element();
  ids.data.textContent = JSON.stringify(data);
  ids.painting.tagName = 'IMG';
  const sets = {};
  for (const key of ['open','filter','step','group']) {
    sets['[data-'+key+']'] = controls(key).map(value => new Element({[key]:value}));
  }
  const document = {
    body:new Element(), getElementById:id => ids[id],
    querySelectorAll:s => s === '.tile img' ? [] : sets[s],
    addEventListener:(name,fn) => { events[name] = fn; }
  };
  const window = {addEventListener:(name,fn) => { events[name] = fn; }};
  const history = {replaceState(a,b,href) {
    if (restricted) throw Error('file://');
    location.href = href;
    location.hash = href.includes('#') ? '#'+href.split('#')[1] : '';
  }};
  program.runInNewContext({document,window,history,location});
  const button = (key,value) => sets['[data-'+key+']'].find(b => b.dataset[key] === value);
  const click = (key,value) => button(key,value).onclick();
  const key = (key,target=focus || document.body, extra={}) => {
    let stopped = false;
    events.keydown({key,target,preventDefault(){stopped=true;},...extra});
    return stopped;
  };
  const search = text => { ids.query.value=text; ids.query.oninput(); };
  const shown = () => order.filter(stem => !button('open',stem).hidden);
  return {ids,events,location,focus:() => focus,button,click,key,search,shown};
}

const {ids,events,location,focus,button,click,key,search,shown} = boot();
assert.equal(ids.count.textContent, '36 种 · 38 幅');
key('ArrowRight');
assert.equal(focus(), button('open','Wither1'));
key('ArrowRight'); key('ArrowDown');
assert.equal(focus(), button('open','Dazed'));
key('ArrowUp');
assert.equal(focus(), button('open','Wither2'));
click('open','Wither1');
for (const [i,frame] of frames.entries()) {
  assert.equal(ids.title.textContent, frame.card.name);
  assert.equal(ids.identifier.textContent, frame.card.id);
  assert.equal(ids.source.textContent, frame.card.source);
  assert.equal(ids.effect.textContent, frame.card.effect);
  assert.equal(ids.steps.hidden, i >= 3);
  assert.equal(ids.choice.hidden, frame.card.pool !== 'token');
  assert.equal(ids.painting.src, frame.src);
  assert.equal(ids.original.href, frame.src);
  assert.equal(ids.missing.hidden, Boolean(frame.src));
  assert.equal(location.hash, '#'+frame.stem);
  assert.ok(key('ArrowRight'));
}
assert.equal(location.hash,'#Wither1');
click('step','3');
assert.equal(button('step','3')['aria-pressed'],'true');
assert.equal(ids.painting.alt,'凋萎 · 第三阶');
ids.next.onclick(); assert.equal(ids.title.textContent,'伤口');
ids.previous.onclick(); assert.equal(location.hash,'#Wither3');
key('End'); assert.equal(ids.title.textContent,'苦恼');
key('Home'); key('ArrowDown'); key('Escape');
assert.equal(focus(),button('open','Wither2'));
assert.ok(!ids.viewer.open && !location.hash);

click('filter','status');
assert.equal(ids.count.textContent,'18 种 · 20 幅');
assert.equal(shown().length,20);
assert.ok(button('group','curse').hidden);
click('filter','token');
assert.equal(ids.count.textContent,'5 种 · 5 幅');
assert.ok(ids.series.hidden);
assert.deepEqual(shown(),['Amnesia','Disintegration','MindRot','Sloth','WasteAway']);
search('知识恶魔的支配'); assert.deepEqual(shown(),['Amnesia','Sloth']);
assert.ok(!key('Enter',ids.query,{isComposing:true}));
key('Enter',ids.query); assert.equal(ids.title.textContent,'失忆');
key('ArrowLeft'); assert.equal(ids.title.textContent,'懒惰');
ids.viewer.oncancel({preventDefault(){}});
assert.ok(!ids.viewer.open);
key('Escape',ids.query);
click('filter','curse');
assert.equal(ids.count.textContent,'18 种 · 18 幅');
search('curse_of_the_bell'); assert.deepEqual(shown(),['CurseOfTheBell']);
key('Enter',ids.query);
assert.ok(ids.previous.disabled && ids.next.disabled);
ids.viewer.onclick({target:ids.viewer});
search('凋萎'); assert.ok(!ids.empty.hidden);
ids.reset.onclick(); assert.deepEqual(shown(),order);
search('虚无'); assert.deepEqual(shown(),['Dazed','Void','AscendersBane','Clumsy','Folly']);
search('永世沙漏'); assert.deepEqual(shown(),order.slice(0,3));
key('Enter',ids.query); key('ArrowLeft');
assert.equal(ids.painting.alt,'凋萎 · 第三阶');
ids.close.onclick();
location.hash = '#CARD.MIND_ROT'; events.hashchange();
assert.equal(ids.title.textContent,'心灵腐化');
assert.equal(ids.query.value,'');
assert.ok(!key('ArrowRight',ids.viewer,{ctrlKey:true}));
const locked = boot('#WITHER2', true);
assert.equal(locked.ids.painting.alt, '凋萎 · 第二阶');
locked.key('ArrowRight'); locked.key('Escape');
assert.ok(!locked.ids.viewer.open);
assert.ok(!boot('#未知编号').ids.viewer.open);
if (ready.length) {
  const f = ready[0];
  click('open',f.stem);
  events.error({target:ids.painting});
  assert.ok(ids.original.hidden && ids.painting.hidden);
  assert.ok(ids.missing.textContent.includes(f.src));
  key('ArrowRight'); key('ArrowLeft');
  assert.ok(!ids.missing.hidden);
}
console.log('画册交互通过。36 种牌、38 幅逐项翻页，含三阶、5 个战斗选项、筛选、键盘与缺图回退。原画 '+ready.length+'/38。');
