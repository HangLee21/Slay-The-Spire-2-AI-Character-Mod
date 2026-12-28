const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const root=process.argv[2],n=+process.argv[3]||256;
const actual=JSON.parse(fs.readFileSync(path.join(root,'校验','同局试打.json'),'utf8'));
const previous=fs.readFileSync(path.join(root,'校验','bench.cjs'),'utf8');
const engine=fs.readFileSync(path.join(root,'src','rules.js'),'utf8');
const kernels=['cards','trial','session'].map(name=>fs.readFileSync(path.join(root,'src',name+'.js'),'utf8'));
function setup(){
 new Function(engine)();for(const text of kernels)new Function(text)();
}
setup();
const lists=actual.decks;
for(const [k,v] of Object.entries(lists))for(let i of [2,3])lists[k+i]=Array(i).fill(v).join(' ');
const probe=previous.slice(previous.indexOf('function battle'), previous.indexOf('const out={size'));
const {measure}=new Function('decks','size','T',probe+'\nreturn {measure};')(lists,n,Trial);
const mean=(fields,f)=>Object.fromEntries(fields.map(k=>[k,f(k)]));
const fields=['damage','blocks','draws','opened','plays','lost'];
const result={};
for(const k of ['light','light2','light3','mixed','mixed2','basic','basic3']){
 const compute=()=>{const b=measure(k,'base',true,false,false),s=measure(k,'silk',true,false,false);
 if (actual.paid[k]&&n===256&&k.indexOf('cost')<0&&!CARDS.find(c=>c.id==='C03').cost){assert.deepEqual(b,actual.paid[k].base);assert.deepEqual(s,actual.paid[k].silk)}
 const delta=mean(fields,f=>+(((s[3][f]-s[0][f])-(b[3][f]-b[0][f]))/3).toFixed(2));
 return {b,s,delta}};
 result[k]=compute();console.log(k,lists[k].split(' ').length,JSON.stringify(result[k].delta));
}
for(const c of CARDS)if(c.id==='C03'||c.id==='C16')c.cost=c.costPlus=1;
for(const k of ['light','light3']){
 const b=measure(k,'base',true,false,false),s=measure(k,'silk',true,false,false);
 const delta=mean(fields,f=>+(((s[3][f]-s[0][f])-(b[3][f]-b[0][f]))/3).toFixed(2));
 result[k+'-cost']={b,s,delta};console.log(k+'-cost +1',lists[k].split(' ').length,JSON.stringify(delta));
}
fs.writeFileSync(path.join(__dirname,'audit.json'),JSON.stringify(result,null,2));
