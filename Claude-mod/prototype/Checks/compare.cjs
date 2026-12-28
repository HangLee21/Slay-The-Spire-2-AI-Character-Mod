// Compare command-level outcomes with the browser rules, including an attack
// which kills the original victim, a full hand, and newly installed powers.
const {strict: assert} = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const {execFileSync} = require("node:child_process");
const Duel = require("../../web/engine.js");
const deck = JSON.parse(fs.readFileSync(path.join(__dirname, "../../design/cards.json"), "utf8"));
const dll = path.join(__dirname, "bin/Release/net8.0/ClaudeLady.Checks.dll");
const native = JSON.parse(execFileSync("dotnet", [dll, "--json"], {encoding: "utf8", maxBuffer: 8e6}));
const powers = ["U10", "U11", "U12", "R06", "R07", "R08"];

const allAuras = deck.filter(c=>c.type==='能力').map(c=>c.id);
function sample({id, plus, scenario}) {
    const card = id + (plus ? "+" : "");
    const hp = scenario === 4 ? [2] : scenario === 5 ? [2, 80] : [130, 90];
    const relics = [2, 5, 7, 8, 10].includes(scenario) ? ["L02", "L04"] : scenario === 3 ? [] : ["L01"];
    const s = Duel.start(deck, {
        deck: [card, ...Array(18).fill("B01")], opening: [card],
        enemies: hp.length === 1 ? ["bird"] : ["black","white"], relics
    });
    s.energy = 5;
    hp.forEach((n,i) => s.enemies[i].hp = n);
    if ([2,10].includes(scenario)) { s.dates=1; s.firstType='技能'; s.plays=1; }
    s.tick = [6,11].includes(scenario)?1:[0,9].includes(scenario)?0:2;
    if (scenario >= 6) {
        s.block=3; s.str=2; s.dex=3; s.waitTurns=6;
        if(scenario!==11) allAuras.forEach(id=>s.powers[id]=id==='R26'?5:1);
        s.enemies[0].weak=2; s.enemies[0].vuln=1;
        const held = scenario===8?['T01+','T01','C14','C17','U15','U25+','B01','B01','R12']:
            scenario===11?['T01+','T01','R12','U25+']:['T01+','T01','U15','C17'];
        s.hand=[card,...held];
        s.discard=['R18','C14+','B01']; s.exhaust=['T01+'];
    } else if (scenario >= 2) {
        s.str = 2;
        s.dex = 3;
        powers.forEach(name => s.powers[name] = 2);
        s.enemies[0].vuln = 1;
        s.enemies.at(-1).block = scenario === 4 ? 0 : 3;
    }
    assert(Duel.play(s, 0, 0), card);
    const {energy, block, tick, dates, nextDraw, nextEnergy, str, dex} = s;
    return {
        id, plus, scenario, energy, hand: s.hand.length, block, tick, dates, nextDraw, nextEnergy, str, dex,
        keys:s.hand, ally:[s.ally.block,s.ally.energy,s.ally.hand.length,s.ally.nextBlock,s.ally.nextDraw],
        dim:s.dim, nextBlock:s.nextBlock, nextTick:s.nextTick,
        powers: allAuras.map(name => s.powers[name] || 0),
        enemies: s.enemies.map(e => [e.hp, e.block, e.weak, e.vuln, +e.suspended])
    };
}
assert.equal(native.length, deck.length * 24);
for (const result of native) assert.deepEqual(result, sample(result),JSON.stringify(result));
console.log("BROWSER_PARITY_OK snapshots=" + native.length);
