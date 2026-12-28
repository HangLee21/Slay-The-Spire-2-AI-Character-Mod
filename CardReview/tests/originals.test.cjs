'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { template } = require('../build.cjs');
const kit = require('../src/core.js');
const originals = require('../src/originals.js');

const a = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64');
const b = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNgYAAAAAMAASsJTYQAAAAASUVORK5CYII=', 'base64');
const input = { title:'试图', view:'card', cards:[
  { no:'01', name:'云', file:'新/云.png', old:'旧/云.png', id:'cloud', cost:0, rarity:'罕见', frame:'skill', description:'获得5点格挡。' },
  { no:'02', name:'雾', file:'新/雾.png', id:'mist', cost:'X', frame:'power', retained:true },
]};
const build = options => kit.build(input,template(),file=>file.startsWith('旧')?b:a,options);

test('实卡元数据在轻量版和原图版保持一致，选回上版读取上版文件', async () => {
  const {project} = await build();
  const {project:lite} = await build({preview:()=>b});
  const [card,other] = project.cards;
  assert.equal(project.view,'card');
  assert.deepEqual([card.cost,other.cost,card.description,card.rarity,card.frame],['0','X','获得5点格挡。','罕见','skill']);
  const old=originals.chosen(card,true), recent=originals.chosen(card,false);
  assert.equal(old.file,'旧/云.png');
  assert.equal(old.hash,await originals.digest(b));
  assert.equal(recent.hash,await originals.digest(a));
  assert.equal(recent.embedded,true);
  assert.ok(old.embedded);
  assert.equal(old.size,b.length);
  assert.equal(originals.chosen(lite.cards[0],false).embedded,false);
  assert.equal(originals.chosen(lite.cards[0],true).embedded,true);
  assert.throws(()=>originals.chosen(other,true),/上版/);
  assert.deepEqual(lite.cards.map(c=>c.version),project.cards.map(c=>c.version));
  await assert.rejects(originals.check(recent,b),/不一致/);
  await assert.rejects(originals.check({...old,size:a.length},a),/不一致/);
});

test('分块和单文件构建结果字节一致，原图无需编码转换', async () => {
  const one=await build(), multiple=await build({asParts:true});
  assert.equal(await new Blob(multiple.parts).text(),one.html);
  const matches=Array.from(one.html.matchAll(/type="application\/octet-stream">([^<]+)</g));
  assert.equal(matches.length,2);
  assert.deepEqual(Buffer.from(originals.decode(matches[0][1])),a);
  assert.deepEqual(Buffer.from(originals.decode(matches[1][1])),b);
});

test('源文件名、中文卡名和稳定 ID 都不会写入路径或覆盖同名图',()=>{
  const items=[{id:'a',no:'01',file:'甲/芦苇.png',name:'苇/1'},{id:'b',no:'02',file:'乙/芦苇.PNG',name:'云'}];
  const names=mode=>originals.names(items,mode).map(i=>i.output);
  assert.deepEqual(names('file'),['芦苇.png','芦苇-2.PNG']);
  assert.deepEqual(names('name'),['01-苇_1.png','02-云.PNG']);
  assert.deepEqual(names('id'),['a.png','b.PNG']);
  assert.equal(originals.clean('C:\\a/b.<q>*?'),'C__a_b._q___');
  assert.equal(originals.clean('NUL'),'_NUL');
  assert.equal(originals.clean(' .. '),'art');
});

test('UTF-8 ZIP 不重压，中央目录和原图 CRC 与数据一致',async()=>{
  assert.equal(originals.crc32(Buffer.from('123456789')),0xcbf43926);
  const {project:{cards}}=await build();
  const items=originals.names([originals.chosen(cards[0],true),originals.chosen(cards[1],false)],'name');
  const events=[], zip=await originals.archive(items,i=>i.previous?b:a,n=>events.push(n));
  assert.deepEqual(events,[1,2]);
  assert.equal(zip.type,'application/zip');
  const z=Buffer.from(await zip.arrayBuffer()),e=z.length-22;
  assert.equal(z.readUInt32LE(e),0x06054b50);
  assert.equal(z.readUInt16LE(e+10),2);
  let cursor=z.readUInt32LE(e+16);
  for(const [index,i] of items.entries()){
    const expected=index===0?b:a;
    assert.equal(z.readUInt32LE(cursor),0x02014b50);
    const len=z.readUInt16LE(cursor+28);
    assert.equal(z.toString('utf8',cursor+46,cursor+46+len),i.output);
    const local=z.readUInt32LE(cursor+42);
    assert.equal(z.readUInt32LE(local),0x04034b50);
    assert.equal(z.readUInt16LE(local+6),2048);
    assert.equal(z.readUInt16LE(local+8),0);
    assert.equal(z.readUInt32LE(local+14),originals.crc32(expected));
    assert.equal(z.readUInt32LE(local+18),expected.length);
    assert.deepEqual(z.subarray(local+30+len,local+30+len+i.size),expected);
    cursor+=46+len;
  }
  assert.equal(cursor,e);
  await assert.rejects(originals.archive([],()=>a),/选择/);
  await assert.rejects(originals.archive(items,()=>b),/不一致/);
  await assert.rejects(originals.archive([{size:2**32}],()=>a),/4 GB/);
  await assert.rejects(originals.archive(items,i=>i.previous?b:a,()=>{throw Error('停止')}),/停止/);
});