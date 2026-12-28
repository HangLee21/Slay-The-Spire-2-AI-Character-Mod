const {create,step}=require("../../web/school.js")(require("../../tools/card-data.cjs").readCards());
const results=require("./bin/Debug/net8.0/pairs.json");
let failures=0;
for(const {a,b,i,damage,block,fish,count} of results) {
  const deck=[a+(i&1?"+":""),b+(i&2?"+":""),"T01",...Array(6).fill("B01")];
  const s=create({packed:false,deck,size:3,energy:3,foes:[{name:"木桩",hp:500,plans:[[10,3]]}]});
  s.boost=i>=4;
  const x=step(s,{ids:s.hand.slice(0,2).map(c=>c.uid)},true).state;
  const actual=[damage,block,fish,count], expected=[500-x.foes[0].hp,x.block,x.fished,x.hand.length];
  if(String(actual)!==String(expected)&& ++failures<8) console.log(a,b,i,actual,expected);
}
console.log({pairs:results.length,failures});
if(failures||results.length!==2040) process.exitCode=1;
