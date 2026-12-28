from pathlib import Path
import sys, json, shutil, hashlib, struct
base=Path(__file__).resolve().parent
source=base.parents[1]
target=Path(sys.argv[1]).resolve()
assert target.name=='GPT-mod' and source!=target and (target/'prototype/InkCard.cs').is_file()
read=lambda f:json.loads(f.read_text(encoding='utf-8-sig'))
def write(f,data):
 f.parent.mkdir(parents=True,exist_ok=True)
 f.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n',encoding='utf-8',newline='\n')
art=target/'art'
archive=art/'review/v033'
archive.mkdir(exist_ok=True,parents=True)
for code in ['B01','B02']:
 old=read(source/'art/prompts'/f'{code}.json')
 old['saved']=f'art/review/v033/{code}.png'
 old['refs']=[x.replace('art/cards/B01.png','art/review/v033/B01.png') for x in old['refs']]
 write(archive/f'{code}.json',old)
 shutil.copy2(source/'art/cards'/f'{code}.png',archive/f'{code}.png')
for record in read(base/'art/绘画记录.json'):
 dest=target/record['saved']
 png=base/'art'/dest.name
 w,h=struct.unpack('>II',png.read_bytes()[16:24])
 assert w>=1000 and h>=760 and png.read_bytes()[:8]==b'\x89PNG\r\n\x1a\n'
 if record['stage']=='初稿':
  # Reference paintings are archived for provenance, never imported as cards.
  assert dest.parent==archive and 1.31<=w/h<=1.41, dest.name
 else:
  assert record['stage']=='定稿' and dest.parent==art/'cards'
  assert abs(w/h-25/19)<.003 and dest.name in ('B01.png','B02.png'),dest.name
 shutil.copy2(png,dest)
 prompt=dest.with_suffix('.json') if record['stage']=='初稿' else art/'prompts'/dest.with_suffix('.json').name
 write(prompt,record)
 print(dest.name,w,h,hashlib.sha256(dest.read_bytes()).hexdigest()[:14])
plans=read(source/'design/art/compositions.json')
for row in plans:
 code=row['id']
 if code=='B01':
  row.update(group='拳击',figure='局部',focus='指节碰到岩面的一点暖光',camera='掌侧斜近景',anchor=[82,40],
   silhouette='左下宽袖收拢到银结，拇指压住弯曲的手指，拳峰朝向右上',scene='留白攥拳，食指和中指的拳峰抵上练习场右侧的岩石，拇指斜向下压在拳外，暖色触点与袖口银结分开。',environment='练习场石壁前的一点斜光',confusedWith=['C06','C01'],avoid='前臂与手腕要连贯，四指收紧，拇指与触点保持距离，不露出掌心的指尖，画面省略表情')
 if code=='B02':
  row.update(figure='局部',focus='一支箭抵上半圆的翼幕',camera='箭尖平视近景',anchor=[66,38],
   silhouette='从左下角伸入一整面银蓝色圆翼，右上是唯一的一支箭',scene='用龙翼挡下一箭。冷色翼骨拱成盾面，接触处只留一点薄荷色，箭羽与翼膜之间留出暗色。',environment='暗港临水的石阶和一道倒影',confusedWith=['B04','U16'],avoid='箭杆在手牌小图上要清楚，不露出爪尖，与翼下藏锋区分')
 if code in ['B01','B02']:row['space']=row['silhouette']+'。'+row['environment']+'。'
write(target/'design/art/compositions.json',plans);write(base/'overlay/design/art/compositions.json',plans)
support='prototype/Support.cs'
s=(source/support).read_text(encoding='utf-8-sig');assert 'AssemblyVersion("0.3.3.0")' in s
s=s.replace('AssemblyVersion("0.3.3.0")','AssemblyVersion("0.3.4.0")')
m=read(source/'prototype/Liubai.json')
m.update(version='v0.3.4',description='留白的回能试用版。换气花格挡，换鳞消耗另一张手牌。更新打击与防御的插画。白龙形态沿用 v0.3.3。')
for root in [target,base/'overlay']:
 (root/support).write_text(s,encoding='utf-8',newline='\n')
 write(root/'prototype/Liubai.json',m)

