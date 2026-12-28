'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),{execFileSync,execFile}=require('node:child_process');
const root=path.resolve(__dirname,'../GPT-mod'), tool=path.resolve(__dirname,'../../../../CardReview/build.cjs');
const source=p=>path.join(root,p), json=p=>JSON.parse(fs.readFileSync(source(p),'utf8').replace(/^\uFEFF/,''));
const cards=[], eng=json('prototype/Localization/eng/cards.json'), zh=json('prototype/Localization/zhs/cards.json');
const frames={攻击:'attack',技能:'skill',能力:'power'};
function lines(s){
 let t='',n=0;
 for(const a of s.match(/\d+(?:\.\d+)?|./gu)||[]){
  const w=/^[\x00-\x7f]+$/.test(a)?a.length*.57:1;
  if(n+w>15.7 && !'，。、。！？：）'.includes(a)){t+='\n';n=0}
  t+=a;n+=w;
  if('。！？'.includes(a)&&n>10){t+='\n';n=0}
 }
 return t.trim()
}
function append(c){
 const data=fs.readFileSync(source(c.file)), width=data.readUInt32BE(16),height=data.readUInt32BE(20);
 if((c.frame==='ancient')!==(width<height))throw Error(c.file);
 cards.push({...c,no:String(cards.length+1).padStart(3,'0'),description:lines(c.description),alt:'留白 · '+c.name});
}
for(const c of json('design/data/cards.json')){
 const {id,name,type,cost,rarity,pool}=c, ancient=pool==='先古', key='LIUBAI-'+id+'.title';
 if(zh[key]!==name)throw Error('title mismatch '+id);
 const tags=[pool,...c.roles,...c.tags,...c.keywords, id==='D01'?'联机 晚音 纸龙':'', '留白牌库'];
 append({id,name,en:eng[key],cost,type,rarity,tags:tags.join(' '),description:c.text,
   frame:ancient?'ancient':frames[type],file:'art/'+(ancient?'ancient':'cards')+'/'+id+'.png'});
}
for(const c of json('design/ailments/cards.json')){
 const type=({status:'状态',curse:'诅咒',token:'负面衍生'})[c.pool];
 for(const k of c.class==='Wither'?[1,2,3]:['']){
  const en=c.class+k;
  append({id:'AILMENT-'+c.id+k,name:c.name+(k?' · '+['','一','二','三'][k]:''),en,type,frame:'skill',
    cost:({Slimed:1,Beckon:1,Debris:1,FranticEscape:1,Toxic:1,SporeMind:1,Enthralled:2})[c.class]??'',
    file:'art/ailments/'+en+'.png',description:c.effect,tags:[c.id,c.note,c.source,'专属换画',c.pool==='token'?'状态':''].join(' ')});
 }
}
if(cards.length!==132||new Set(cards.map(c=>c.file)).size!==132)throw Error('Incomplete set');
const manifest={id:'liubai.portrait',title:'留白',round:'双结 · v0.5.0 卡面初审',roundId:'v0.5.0-art-1',view:'card',ratio:[25,19],
 intro:'前 94 张为角色牌与衍生牌，后 38 幅为专属换画。喜欢就勾「保留」，想改的直接写意见。可搜「联机」「先古」「专属换画」或卡名。',
 frameNote:'示意卡框 · 标准插画 250 × 190，先古 299 × 421。状态和诅咒借用技能框。点图查看完整画面。',cards};
const mf=source('留白-卡面审阅卡表.json'),out=path.join(__dirname,'留白-卡面审阅.html');
const [ff,cache]=process.argv.slice(2);if(!ff||!cache)throw Error('Pass ffmpeg and preview directory.');
fs.mkdirSync(cache,{recursive:true});fs.writeFileSync(mf,JSON.stringify(manifest,null,2)+'\n');
const queue=cards.slice(),run=require('node:util').promisify(execFile);
async function worker(){
 while(queue.length){
 const p=source(queue.shift().file),sha=crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex'),dst=path.join(cache,sha+'.webp');
 if(!fs.existsSync(dst))await run(ff,['-v','error','-nostdin','-threads','1','-i',p,'-c:v','libwebp','-quality','94','-compression_level','3','-n',dst],{windowsHide:true});
 }
}
// Tint only CardReview's illustrative frame in this export. Do not filter the illustrations.
function liubaiFrame(file) {
 const original=fs.readFileSync(file,'utf8'), start=original.indexOf('<svg class="defs"'), end=original.indexOf('</svg>',start);
 if(start<0||end<0)throw Error('Check frame template');
 const svg=original.slice(start,end).replace(/#[a-f0-9]{6}\b/ig,hex=>{
  const [r,g,b]=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
  if(g<=r||g<=b||g-r<5)return hex;
  const y=.25*r+.62*g+.13*b, s=Math.min(58,g-Math.min(r,b));
  return '#'+[y+.12*s,y-.17*s,y+.58*s].map(x=>Math.min(255,Math.round(x)).toString(16).padStart(2,'0')).join('');
 });
 fs.writeFileSync(file,original.slice(0,start)+svg+original.slice(end));
}
Promise.all([worker(),worker(),worker()]).then(()=>execFileSync(process.execPath,[tool,mf,out,'--cache',cache],{stdio:'inherit'})).then(()=>liubaiFrame(out)).catch(e=>{console.error(e.message);process.exitCode=1});
