"""Check the scope against two mounted PCK inventories and zip the tested trio."""
from pathlib import Path
import argparse,hashlib,json,zipfile
from stage import FILES, SOURCE_DIGEST, TARGET, HERE, require, read

NAME='留白-v0.3.5-选角试用.zip'
MOD_FILES=['Liubai.dll','Liubai.json','Liubai.pck']


def sha(f):
    with f.open('rb') as stream:
        return hashlib.file_digest(stream,'sha256').hexdigest()


def inspect(old_root, new_root, old_index, new_index):
    before,after=read(old_index),read(new_index)
    delta={k for k in before.keys()|after.keys() if before.get(k)!=after.get(k)}
    require(delta=={f'scenes/{x}' for x in FILES}|{TARGET},str(delta))
    require(before[TARGET][0]==SOURCE_DIGEST and after[TARGET][0]==sha(HERE/'art/select.png'),'Unexpected painting source')
    require(sum(x.endswith('.png') for x in before)==sum(x.endswith('.png') for x in after)==282,'Texture count')
    for f in FILES:
        require(after['scenes/'+f]==sha(HERE/'scenes'/f),f)
    def catalog(root):
        return {f.relative_to(root).as_posix():sha(f) for f in root.rglob('*') if f.is_file()
            and not {'obj','bin','__pycache__','.godot'}.intersection(f.parts)
            and f.suffix.lower() in ('.cs','.json','.gd','.gdshader','.tscn','.tres','.csproj')}
    a,b=map(catalog,[old_root,new_root])
    changes={k for k in a.keys()|b.keys() if a.get(k)!=b.get(k)}
    require(changes=={'Liubai.json','Support.cs'}|{'Visuals/scenes/'+x for x in FILES},'Unexpected source difference '+str(changes))
    files=[(root/'Support.cs').read_text(encoding='utf-8-sig') for root in [old_root,new_root]]
    require(files[0].replace('AssemblyVersion("0.3.4.0")','AssemblyVersion("0.3.5.0")')==files[1],'Unexpected C# differences')
    ma,mb=[read(root/'Liubai.json') for root in [old_root,new_root]]
    require({k for k in ma.keys()|mb.keys() if ma.get(k)!=mb.get(k)}=={'version','description'},'Manifest delta')
    print('SCOPE_OK',sorted(delta))
    return {k:{'v034':before.get(k),'v035':after[k]} for k in sorted(delta)}


def pack(folder, result):
    require(read(folder/'Liubai.json')['version']=='v0.3.5','Wrong build')
    if not result.exists():
        with zipfile.ZipFile(result,'x',compression=zipfile.ZIP_STORED) as z:
            for f in MOD_FILES:
                z.write(folder/f,'Liubai/'+f)
    with zipfile.ZipFile(result) as z:
        require(z.namelist()==['Liubai/'+f for f in MOD_FILES] and z.testzip() is None,'Invalid archive')
        for f in MOD_FILES:
            with z.open('Liubai/'+f) as stream:
                require(hashlib.file_digest(stream,'sha256').hexdigest()==sha(folder/f),f+' byte mismatch')
    print('ARCHIVE_OK',result.name,result.stat().st_size,sha(result))


def main():
    parser=argparse.ArgumentParser()
    for k in ('base','candidate','output'):
        parser.add_argument(k,type=Path)
    args=parser.parse_args()
    lab=args.candidate.resolve().parent
    diff=inspect(args.base/'prototype',args.candidate/'prototype',lab/'v034.json',lab/'v035.json')
    folder=lab/'publish/Liubai'
    require(sha(folder/'Liubai.pck') in (lab/'motion.log').read_text(encoding='utf-8-sig'),'Missing PCK check')
    args.output.mkdir(parents=True,exist_ok=True)
    pack(folder,args.output/NAME)
    audit={'compared':['v0.3.4','v0.3.5'],'textures':282,'unchanged_textures':281,
           'changed_entries':diff,'files':{f:sha(folder/f) for f in MOD_FILES}}
    proof=args.output/'复核'
    proof.mkdir(exist_ok=True)
    (proof/'选角资源差异.json').write_text(json.dumps(audit,indent=2,ensure_ascii=False)+'\n',encoding='utf-8')


if __name__=='__main__':
    main()
