'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const kit = require('../src/core.js');
const { launcher, template } = require('../build.cjs');
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64');
const another = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNgYAAAAAMAASsJTYQAAAAASUVORK5CYII=', 'base64');
const draft = { id:'sandbox', title:'山海', round:'新一轮', cards:[
  { id:'a', file:'a.png', old:'b.png' },
  { id:'b', file:'b.png', retained:true },
  { id:'c', file:'b.png', old:'b.png' }
]};
const read = file => file==='a.png' ? png : another;
const build = (input = draft, options = {}) => kit.build(input,template(),read,options);
test('按文件名自然排序，支持扩展名变化和嵌套目录', () => {
  const cards = kit.scan(['10-月.jpg','2-云.png','山/石.WEBP','忽略.json'],['2-云.jpg','山/石.png']);
  assert.deepEqual(cards.map(c=>c.name), ['云','月','石']);
  assert.equal(cards[0].old, '上版/2-云.jpg');
  assert.equal(cards[2].old, '上版/山/石.png');
  assert.throws(()=>kit.scan([],['月.png','月.jpg']), /重名/);
});
test('拒绝缺卡、路径越界、重复编号、错误状态和损坏文件头', async () => {
  const check = cards => kit.normalize({title:'图', cards});
  assert.throws(()=>check([]), /没有卡面/);
  for (const file of ['../a.png','C:/file.png','/x.png','http://server/f.png','./a.png','a.svg','x\\..\\y.jpg']) {
    assert.throws(()=>check([{file}]), /相对路径/);
  }
  assert.throws(()=>check([{file:'a.png',id:'Cat'},{file:'b.png',id:'cat'}]), /重复/);
  assert.throws(()=>check([{file:'a.png',no:1},{file:'b.png',no:'01'}]), /编号/);
  assert.throws(()=>check([{file:'a.png',retained:'false'}]), /retained/);
  assert.throws(()=>kit.imageInfo(png.subarray(0,16),'a.png'), /无法识别/);
  await assert.rejects(kit.build(draft,template(),()=>null), /找不到/);
});
test('按画稿内容去重，保留原图标识，显示有差异的上版', async () => {
  const { project, images, html } = await build();
  assert.equal(images,2);
  assert.deepEqual(project.cards.map(c=>[c.active,c.changed]),[[true,true],[false,false],[true,false]]);
  assert.equal(project.cards[0].oldSrc,project.cards[1].src);
  assert.ok(!project.cards[2].old);
  assert.equal((html.match(/data-mime="image\/png"/g)||[]).length,2);
  const r=await build(draft,{preview:()=>another});
  assert.deepEqual(project.cards.map(c=>c.version),r.project.cards.map(c=>c.version));
});
test('上轮选中的画稿按原图哈希沿用，明确设置优先，改稿带上原意见', async () => {
  const {project}=await build();
  const old={schema:'card-review/v1',projectId:'sandbox',roundId:'prev',cards:project.cards.map(c=>({
    id:c.id,keep:c.id!=='c',previous:c.id==='a',artHash:c.hash,oldHash:c.oldHash,note:c.id==='c'?'颜色淡一点':''
  }))};
  const input={...draft,cards:[{id:'a',file:'b.png'},{id:'b',file:'a.png'},{id:'c',file:'a.png',old:'b.png'}]};
  const r=await build(input,{previous:old});
  assert.deepEqual(r.project.cards.map(c=>c.active),[false,true,true]);
  assert.equal(r.project.cards[2].feedback,'颜色淡一点');
  input.cards[0].retained=false;
  assert.equal((await build(input,{previous:old})).project.cards[0].active,true);
  await assert.rejects(build(draft,{previous:{...old,projectId:'other'}}),/项目标识/);
  await assert.rejects(build(draft,{previous:{...old,roundId:draft.round}}),/轮次/);
  await assert.rejects(build(draft,{previous:{...old,cards:[...old.cards,old.cards[0]]}}),/重复/);
});
test('卡名和意见只能作为文本，单文件入口和审阅页可解析', async () => {
  const tricky='</script><script>1<2</script> /*CARDS*/ <!--ARTWORK--> $& 中文';
  const {html}=await build({title:tricky,cards:[{file:'a.png',name:tricky,feedback:tricky}]});
  const manifest=JSON.parse(html.match(/<script id="manifest" type="application\/json">(.+?)<\/script>/)[1]);
  assert.equal(manifest.title,tricky);
  assert.equal(manifest.cards[0].feedback,tricky);
  assert.equal(html.includes('<script>1<2</script>'),false);
  for (const [source,n] of [[html,1],[launcher(),3]]) {
    const blocks=[...source.matchAll(/<script>([\s\S]*?)<\/script>/g)];
    assert.equal(blocks.length,n);
    for(const match of blocks)new vm.Script(match[1]);
    assert.doesNotMatch(source,/<(?:link|script|img)[^>]+(?:href|src)="https?:/);
  }
});

test('本批筛选只指定初始显示，不修改卡片顺序、保留决定和版本', async () => {
  const {project}=await build({...draft,focus:['a','c']});
  assert.deepEqual(project.focus,['a','c']);
  assert.deepEqual(project.cards,(await build()).project.cards);
  for(const focus of ['a',['a','a'],['missing']])assert.throws(()=>kit.normalize({...draft,focus}),/focus/);
});
