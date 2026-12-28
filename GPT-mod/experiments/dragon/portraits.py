"""Read the three review sheets and package original, unaltered files side by side."""
import json,re
from collections import Counter
from build import ROOT,HERE,read,copy,emit,js,require,digest,data

# Centers are viewer coordinates in the displayed 25:19 frame, never source edits.
EDITS={
 'Folly':('Folly-c',48,45,1.75,'耳根','帽檐遮住了眼睛，原先耳根几乎碰到嘴角。双耳一起上移，右耳仍比左耳略高。','看右边的花结。耳根从花结下缘伸出，两粒白珠落在耳下。'),
 'U16':('U16',37,60,3.9,'视线','她躲在尾巴后面，两眼都该盯着嫩芽。把靠近幼苗的那只眼睛稍稍转向画面右侧。','留意靠右的虹膜与鼻梁间那一点眼白。'),
 'R05':('R05',83,39,2.6,'头倾','把头扶正来看，原先的耳朵像是往后垂。让耳根藏在花结的下缘，耳尖顺着歪头的角度向上。','眼线和耳尖一起倾斜，耳坠仍然竖直。'),
 'R07':('R07',71,38,2.25,'耳根','原先耳朵从流苏中段横着伸出来。把耳根向脸侧收，让它接在上面的珠子后。','先看遮阳的手，再看眼线往画面右侧延伸的位置。'),
 'R24':('R24',24,33,2.45,'侧脸','闭眼吐气时，旧稿的耳窝和噘起的嘴几乎齐平。把耳窝抬回眼鼻之间，保留鬓发的遮挡。','看下颌和耳朵之间的空间。'),
 'Soot':('Soot',65,35,2.4,'头倾','顺着微斜的眼线，把右侧耳朵小幅上提，保留沾灰的眉毛和嘴形。','两颗珠子垂在耳前，耳尖顺着脸的斜度朝上。'),
 'FranticEscape':('FranticEscape',62,30,2.35,'仰视','逃离时她仰头向上看。把画面左侧的耳朵略微上提，仍然留在眼线下方。','看耳廓与颊侧发束的衔接。'),
 'U18':('U18-b',41,24,2.75,'回眸','原先远眼与发影挤成一团。备选画让一缕刘海遮住远眼，保留近眼的回望。','这一幅改动相对明显，可以切回原稿判断更喜欢哪种神情。'),
 'R25':('R25',13,39,3.9,'遮挡','靠脸的发束下露出一块肉色，像是还有一只耳朵。把它藏回鬓发下。','只看花结和下颌之间的轮廓。'),
 'C17':('C17',38,39,2.05,'仰视','水下仰头时耳朵会低于眼线。让耳根贴近面颊，耳尖稍抬，保留飘起来的头发。','把图缩回卡框大小，看看耳朵是否还像浮在头发中。'),
 'R03':('R03',70,14,3.35,'俯视','她正俯身向下看。按脸的倾斜调整耳尖，让它从白珠后面露出来。','保留仰拍的透视和张口大笑的表情。')
}

def records():
    reviews=HERE/'review'
    rows={}
    for kind in ['ailments','cr','u']:
        for row in read(reviews/f'faces-{kind}.md').splitlines():
            if not row.startswith('|'):continue
            fields=[x.strip().replace(chr(96),'') for x in row.strip('|').split('|')]
            if len(fields)<4 or fields[2] not in ['确定应修','可斟酌','保留','无脸']:continue
            k,name,flag,detail=fields[:4]
            code=k.replace('（竖）','-tall')
            cat='ailments' if kind=='ailments' else 'ancient' if code.endswith('-tall') else 'cards'
            source=ROOT/'art'/cat/(code.split('-')[0]+'.png')
            require(code not in rows and source.is_file(),code)
            rows[code]=dict(id=code,name=name,flag=flag,detail=detail,cat=cat)
    inventory={f.stem+('-tall' if c=='ancient' else '') for c in ('ailments','cards','ancient')
               for f in (ROOT/'art'/c).glob('*.png')}
    require(set(rows)==inventory and len(rows)==133,('Wrong entries',inventory^rows.keys(),len(rows)))
    counts=Counter(row['flag'] for row in rows.values())
    require(counts=={'确定应修':5,'可斟酌':10,'保留':56,'无脸':62},str(counts))
    require(all(k in EDITS for k,v in rows.items() if v['flag']=='确定应修'),'Missing priority painting')
    return [rows[k] for k in list(EDITS)+sorted(set(rows)-set(EDITS))]

def assemble(out,check=False):
    prompts=[]
    notes=['# 留白 · 五官与耳位复核','',
        '对照三视图复核 93 张横画、2 张先古竖画、38 张状态与诅咒插画。先看眼线与头部转角，再看耳根、鼻底、下颌和发束。左右按画面方向。',
        '','5 幅建议调整，10 幅有可斟酌的地方，56 幅保留，62 幅没有可判断的正侧脸。后者含背影、物件和剪影。建议调整的 5 幅及可斟酌的 6 幅提供新稿。',
        '','所有改稿供比较。图像由内置 image_gen 对原始卡面做局部修订，保留各自的完整原文件。新稿可能有笔触、发丝、局部明暗和构图的小幅变化。正式工程与游戏安装的卡面都未替换。',
        '','## 对照页','',
        '[打开五官对照](五官修画对照.html) · [查看 11 幅完整提示词](修画记录.json)','','## 初审逐幅记录','',
        '| 编号 | 牌名 | 初审 | 观察 | 对照 |','| --- | --- | --- | --- | --- |']
    items=records()
    for row in items:
        k=row['id']
        source=ROOT/'art'/row['cat']/(k.split('-')[0]+'.png')
        image=out/'画稿'/(k+'.png')
        copy(image,source,check)
        link='保留原稿'
        if k in EDITS:
            slug,x,y,z,tag,text,look=EDITS[k]
            row.update(x=x,y=y,z=z,tag=tag,text=text,look=look)
            stem=HERE/'review/candidates'/slug
            rec=data(stem.with_suffix('.json'))
            require(rec['id']==k and rec['refs']==[source.relative_to(ROOT).as_posix()] and rec.get('method')=='image_gen' and len(rec['prompt'])>500,k)
            fixed=out/'修画'/(k+'.png')
            copy(fixed,stem.with_suffix('.png'),check)
            oldhash,newhash=digest(image),digest(fixed)
            require(oldhash!=newhash,k)
            prompts.append(dict(id=k,name=row['name'],method='内置 image_gen',before=f'画稿/{k}.png',after=f'修画/{k}.png',
                                before_sha256=oldhash,after_sha256=newhash,prompt=rec['prompt']))
            link=f'[原位对照](五官修画对照.html#{k})'
        flag='无可判面部' if row['flag']=='无脸' else row['flag']
        notes.append(f"| {k} | {row['name']} | {flag} | {row['detail']} | {link} |")
    require(len({p['after_sha256'] for p in prompts})==len(EDITS),'Duplicate variant')
    copy(out/'画稿/三视图.png',ROOT/'reference/gpt.png',check)
    emit(out/'src/annotations.js','globalThis.PAINTINGS='+js(items)+';\n',check)
    emit(out/'修画记录.json',json.dumps(prompts,indent=2,ensure_ascii=False)+'\n',check)
    emit(out/'逐幅复核.md','\n'.join(notes)+'\n',check)
    print('FACES_OK',len(items),'reviewed,',len(prompts),'pairs')
