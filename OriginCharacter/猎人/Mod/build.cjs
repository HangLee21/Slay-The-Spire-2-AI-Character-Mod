'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const {spawnSync}=require('node:child_process');
const [game,godot,table,build]=process.argv.slice(2).map(p=>path.resolve(p));
if(!build)throw Error('node build.cjs <游戏目录> <Godot 4.5.1 exe> <猎人-实卡复审卡表.json> <新构建目录>');
const id='SilentBrush', root=path.dirname(table), imp=path.join(build,'importer'), clean=path.join(build,'check'), output=path.join(build,'mods',id), pack=path.join(output,id+'.pck');
const sha=f=>crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const mkdir=f=>fs.mkdirSync(f,{recursive:true}),save=(f,s)=>fs.writeFileSync(f,s,{flag:'wx'}),json=(f,v)=>save(f,JSON.stringify(v,null,2)+'\n');
assert(!fs.existsSync(build),'使用一个新的构建目录');mkdir(build);mkdir(output);
const env={...process.env,APPDATA:path.join(build,'profile'),LOCALAPPDATA:path.join(build,'profile-local')};mkdir(env.APPDATA);mkdir(env.LOCALAPPDATA);
function run(file,args,cwd,mark){
 const r=spawnSync(file,args,{cwd,windowsHide:true,encoding:'utf8',env,timeout:300000,maxBuffer:32*1024*1024});
 const log=(r.stdout||'')+(r.stderr||'');
 if(r.error||r.status!==0||log.includes('ERROR:')||!log.includes(mark))throw Error((r.error||'')+'\n'+log.slice(-3000));
 console.log(log.split(/\r?\n/).find(l=>l.includes(mark))||mark);
}
run(godot,['--headless','--version'],build,'4.5.1.stable.official');
for(const dir of [imp,clean]){mkdir(dir);save(path.join(dir,'project.godot'),'config_version=5\n[application]\nconfig/name="SilentBrushPackTest"\nconfig/features=PackedStringArray("4.5", "GL Compatibility")\n[rendering]\nrenderer/rendering_method="gl_compatibility"\n')}
const rows=JSON.parse(fs.readFileSync(table,'utf8').replace(/^\uFEFF/,'')).cards;
assert.equal(rows.length,93);assert.equal(new Set(rows.map(c=>c.id)).size,93);
const art=[],textures=[],entries={};
for(const c of rows){
 assert(/^[a-z0-9_]+$/.test(c.id)&&/^art\/(cards|ancient|token)\/[a-z0-9_]+\.png$/.test(c.file));
 const file=path.join(root,c.file),digest=sha(file),pool=c.id==='shiv'?'token':c.id==='the_gambit'?'colorless':'silent';
 const tall=c.frame==='ancient';assert.equal(tall,['wraith_form','suppress'].includes(c.id));
 art.push({no:c.no,id:c.id,pool,name:c.name,file:c.file,sha256:digest});
 for(const size of ['small','large']){
  const limit=size==='small'?(tall?702:500):(tall?1404:1000);
  const rel=id+'/'+size+'/'+c.id+'.png',target=path.join(imp,rel),uri='res://'+rel;
  mkdir(path.dirname(target));fs.copyFileSync(file,target,fs.constants.COPYFILE_EXCL);assert.equal(sha(target),digest);
  save(target+'.import','[remap]\nimporter="texture"\ntype="CompressedTexture2D"\n\n[params]\ncompress/mode=0\nmipmaps/generate=false\nprocess/size_limit='+limit+'\ndetect_3d/compress_to=0\n');
  textures.push({uri,limit,tall,digest})
 }
}
json(path.join(build,'art.json'),art);
const engine=(dir,step,args,mark)=>run(godot,['--headless','--path',dir,'--log-file',path.join(build,step+'.log'),...args],dir,mark);
engine(imp,'import',['--import'],'Godot Engine');
for(const tex of textures){
 const meta=path.join(imp,tex.uri.slice(6)+'.import');
 let txt=fs.readFileSync(meta,'utf8').replace(/^uid="[^"]*"\r?\n/m,'');
 const remap=txt.match(/^path="(res:\/\/\.godot\/imported\/[\w.-]+\.ctex)"/m)?.[1];
 assert(remap,tex.uri); const imported=path.join(imp,remap.slice(6));
 tex.remap=remap;tex.checksum=sha(imported);
 txt+='\n[silent_brush]\nsource_sha256="'+tex.digest+'"\n';
 fs.writeFileSync(meta,txt);entries[tex.uri+'.import']=meta;entries[remap]=imported;
}
assert.equal(Object.keys(entries).length,372);
const index=path.join(build,'index.json');json(index,{pack,textures,entries});
for(const step of ['pack','verify'])engine(clean,step,['--script',path.join(__dirname,step+'.gd'),'--',index],step.toUpperCase()+'_OK');
const routes=art.map(c=>'        new("'+c.pool+'", "'+c.id+'"),').join('\n');
save(path.join(build,'Routes.cs'),'namespace SilentBrush;\ninternal static partial class Routes {\n    internal static readonly Page[] Cards = {\n'+routes+'\n    };\n}\n');
fs.copyFileSync(path.join(__dirname,id+'.json'),path.join(output,id+'.json'));
run('pwsh',['-NoProfile','-File',path.join(__dirname,'compile.ps1'),game,build],build,'COMPILE_OK');
console.log('PCK',sha(pack),'files',textures.length);
