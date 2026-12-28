const assert = require("node:assert/strict");
const W = require("../web/well");
function check(s) {
  const all = [...s.hand, ...s.draw, ...s.discard, ...s.exhaust].sort((a,b) => a-b);
  assert.deepEqual(all,Array.from(s.types, (_, i) => i));
  assert.equal(s.hand.length <= 5 && s.draw.length <= 5, true);
  assert.ok(s.energy >= 0 && s.energy <= (s.room === "echo" ? 4 : 3));
  assert.ok(s.hp >= 0 && s.hp <= 72);
  assert.ok(s.foe >= 0 && s.foe <= W.rooms[s.room].hp);
  if (s.outcome) {
    assert.equal(s.outcome, s.foe === 0 ? "won" : "lost");
    assert.equal(W.act(s,"end"),s);
    assert.equal(W.canLift(s),false);
  }
}
function route(room, actions) {
  let s = W.create(room);
  for (const a of actions) {
    const next = a === "end" ? W.act(s,"end") :
      a.startsWith("L") ? W.act(s,"lift",Number(a.slice(1))) : W.act(s,"play",Number(a));
    assert.notEqual(next,s);
    s = next;
    check(s);
  }
  return s;
}

const clean = route("first",["L0","9","2","end","6","8","0"]);
assert.deepEqual([clean.outcome,clean.turn,clean.hp],["won",2,72]);
const heavy = route("first",["L2","0","9","4","end","2","6"]);
assert.deepEqual([heavy.outcome,heavy.turn,heavy.hp],["won",2,72]);
const short = route("first",["L1","9","2","end","6","8"]);
assert.deepEqual([short.foe,short.energy,short.hp],[6,1,72]);
const fast = route("rush",["L0","9","1"]);
assert.deepEqual([fast.outcome,fast.turn,fast.hp],["won",1,72]);
const call = route("echo",["2"]);
assert.deepEqual([call.types,call.block,call.energy,W.bottom(call)],["spqdssdshr",6,2,9]);
assert.deepEqual(call.exhaust,[2]);
assert.equal(W.describe(call,9,true).energyGain,1);
assert.equal(W.describe(call,9).energyGain,0);
const answer = route("echo",["2","L3","9"]);
assert.deepEqual([answer.energy,answer.block,answer.draw.at(-1)],[3,13,3]);
assert.deepEqual(answer.exhaust,[2,9]);
const together = route("echo",["2","L3","9","1","0","end","5","7"]);
assert.deepEqual([together.outcome,together.turn,together.hp],["won",2,72]);
const wait = route("echo",["L3","8","2","end","9"]);
assert.equal(wait.energy,3);
assert.equal(wait.block,7);
assert.deepEqual(wait.exhaust,[2,9]);
let waited = wait;
for (let i = 0; i < 4; i++) {
  waited = W.act(waited,"end");
  check(waited);
  assert.deepEqual(waited.exhaust,[2,9]);
}
const keep = route("echo",["2","L3","end","end"]);
assert.deepEqual(keep.exhaust,[2]);
assert.equal(keep.lifted,null);
assert.equal(W.describe(keep,9).energyGain,0);
const exhausted = route("first",["2","1"]);
assert.equal(W.act(exhausted,"play",0),exhausted);
assert.equal(W.canLift(exhausted),true);
assert.equal(W.act(exhausted,"lift",4).energy,0);
const dry = route("first",["end"]);
assert.equal(W.canLift(dry),false);
assert.equal(W.act(dry,"lift",6), dry);
assert.equal(W.describe(dry,9).amount,6);
const full = route("first",["L1","9"]);
assert.equal(full.block,10);
assert.equal(W.act(full,"lift",0),full);
assert.equal(W.act(full,"play",9),full);
assert.equal(W.act(full,"play",-1),full);
assert.equal(W.act(full,"unknown",0),full);
const reset = W.act(full,"end");
assert.equal(reset.lifted,null);
assert.equal(reset.block,0);
assert.equal(reset.energy,3);
assert.equal(reset.hand.at(-1),1);
assert.equal(reset.hp,72);
assert.deepEqual(W.act(reset,"end"), W.act(reset,"end"));
assert.ok(W.canLift(W.act(reset,"end")));
for (let seed = 1; seed <= 100; seed++) {
  const initial = W.create("free",seed);
  let s = initial;
  while (!s.outcome) {
    check(s);
    if (W.canLift(s)) s = W.act(s,"lift",s.hand[0]);
    check(s);
    s = W.act(s,"end");
    assert.ok(s.turn < 12);
  }
  check(s);
  assert.equal(s.outcome,"lost");
  assert.deepEqual(initial,W.create("free",seed));
}

// Compare the identical first two turns with and without a free exchange.
// All five-card hands and all five possible bottom cards, distinguished by physical id.
// Within these four card types play order is immaterial. Enumerate affordable subsets.
function best(s, minimumBlock) {
  let top = -1;
  const hand = s.hand.map(i => W.describe(s,i));
  for (let m = 0; m < 32; m++) {
    let energy = 3, block = 0, dmg = 0;
    for (let i = 0; i < 5; i++) if (m & (1<<i)) {
      const c = hand[i];
      energy -= c.cost;
      if (c.attack) dmg += c.amount;
      else block += c.amount;
    }
    if (energy >= 0 && block >= minimumBlock) top = Math.max(top,dmg);
  }
  return top;
}
let total = 0, branches = 0, natural = 0, withRope = 0, changes = 0, safer = 0, noGuard = 0;
const keys = Array.from({length:10}, (_,i) => i);
for (let mask = 0; mask < 1024; mask++) {
  const hand = keys.filter(i => mask & (1 << i));
  if (hand.length !== 5) continue;
  const left = keys.filter(i => !hand.includes(i));
  for (const bottom of left) {
    total++;
    const s = {...W.create(), hand, draw:[...left.filter(i => i !== bottom),bottom]};
    check(s);
    assert.equal(W.bottom(s),bottom);
    const plans = [s];
    const before = JSON.stringify(s);
    for (const id of hand) {
      branches++;
      const n = W.act(s,"lift",id);
      check(n);
      assert.equal(W.canLift(n),false);
      assert.equal(n.hand[hand.indexOf(id)],bottom);
      assert.equal(W.bottom(n),id);
      assert.deepEqual(n.draw.slice(0,4),s.draw.slice(0,4));
      assert.equal(n.discard.length,0);
      assert.equal(n.energy,3);
      assert.equal(W.describe(s,bottom,true).amount, W.describe(n,bottom).amount);
      assert.equal(W.describe(s,bottom).active,false);
      assert.equal(n.hand.filter(i => W.describe(n,i).active).length,1);
      assert.equal(W.act(n,"lift",n.hand[0]),n);
      assert.equal(JSON.stringify(s),before);
      plans.push(n);
    }
    const results = plans.map(p => {
      const dmg = best(p,10);
      if (dmg < 0) return -1;
      const next = W.act(p,"end");
      assert.deepEqual(next.hand,p.draw);
      assert.equal(W.canLift(next),false);
      return dmg + best(next,0);
    });
    if (results[0] >= 32) natural++;
    if (Math.max(...results) >= 32) withRope++;
    if (results.slice(1).some(n => n >= 32) && results.slice(1).some(n => n < 32)) changes++;
    if (results[0] < 0 && Math.max(...results) >= 0) safer++;
    if (Math.max(...results) < 0) noGuard++;
  }
}
assert.equal(total,1260);
assert.equal(branches,6300);
console.log({total, branches, natural, withRope, changes, safer, noGuard});
assert.deepEqual([natural,withRope,changes,safer,noGuard],[0,121,97,101,29]);
console.log("Passed: two-turn routes, immediate win, empty pile, energy, undo consistency, 100 seeded defeats and all opening exchanges.");
