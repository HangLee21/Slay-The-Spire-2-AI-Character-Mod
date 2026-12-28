'use strict';
const assert = require('node:assert/strict');
const {execFileSync} = require('node:child_process');
const decks = require('../../design/data/decks.json');
require('../../design/training/voyage.js');
const v = globalThis.LiuVoyage;
const raw = execFileSync('dotnet', ['run','--project','LetterChecks.csproj','--configuration','Release','--','--snapshots'], {
  cwd: __dirname, encoding:'utf8', maxBuffer: 4*1024*1024,
  env: {...process.env, DOTNET_CLI_TELEMETRY_OPTOUT:'1', DOTNET_NOLOGO:'1'}
});
const rows = raw.split(/\r?\n/).filter(line => line.startsWith('{')).map(line => JSON.parse(line));
const samples = new Set();
const counts = { S01:0, S02:0, S03:0, locked:0 };
const state = t => ({deck:t.deck,hp:t.hp,maxHp:t.maxHp,ticket:t.ticket,active:t.relics.includes('L10')});
for (const {name,deck,hp,maxHp,id,locked,offered,results} of rows) {
  const label = [name,hp,maxHp,id].join(' ');
  assert.ok(!samples.has(label), label);
  samples.add(label);
  const standard = decks.find(d => d.id === name);
  if (standard) assert.deepEqual(deck,standard.cards,label);
  const t = {...v.create(decks),phase:'letter',deck,hp,maxHp};
  const targets = v.targets(t,id).map(c => c.n);
  assert.deepEqual(offered,targets,label);
  const answer = () => v.step(t,{type:'answer',id});
  assert.equal(locked,id !== 'S03' && !targets.length,label);
  if (locked) {
    assert.throws(answer);
    assert.deepEqual(results,[],label);
    counts.locked++;
    continue;
  }
  const selected = answer();
  if (id === 'S03') {
    // 只把阶段移到营火前，实际翻面由桌面端的奖励结算执行。
    const camp = v.step({...selected,phase:'third'},{type:'get',id:'skip'});
    assert.equal(camp.phase,'camp',label);
    assert.equal(camp.ticketHeal,camp.hp-hp,label);
    assert.deepEqual(results,[{front:state(selected),camp:state(camp)}],label);
    counts.S03++;
  } else {
    assert.equal(results.length,targets.length,label);
    targets.forEach((n,i) => {
      const end = v.step(selected,{type:'pick',n});
      assert.equal(end.phase,'letterEnd',label);
      assert.deepEqual(results[i],state(end),label+' #'+n);
      counts[id]++;
    });
  }
}
assert.equal(rows.length,(decks.length+2)*5*3);
console.log('两端一致，共 '+rows.length+' 个选项，其中 '+counts.locked+' 个锁定。移除 '+counts.S01+' 例，变化 '+counts.S02+' 例，领票及营火翻面 '+counts.S03+' 例。');
