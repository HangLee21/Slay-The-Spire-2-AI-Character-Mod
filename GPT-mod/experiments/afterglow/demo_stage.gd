extends Node2D
## Recorder captions only. No text, card or HUD is added to the gameplay scene.
var face:=SystemFont.new()
var title:=SystemFont.new()
var revision:=""
var f:=0
const CAPTIONS := [[0,"R02","白虹贯日","三击。挑云，折返，最后一笔穿过日轮。"],[135,"R02","白虹贯日","七击。余下四道光从裂口折向目标。"],[294,"R26","白龙形态","纸船接住龙息，守龙随月色落在肩后。"],[516,"R26","续写与转意","续写送出金线，转意收回青线。"],[684,"R20","长夜将尽","天光退去后，晨门与一盏灯留在身后。"],[888,"R18","龙骨长城","鳞墙从脚边升起，两座小塔依次点灯。"],[1056,"A02","未完之书","空白的书页翻过，停在手边。"],[1158,"R19","一字千钧","有书在侧，悬笔就在书页间落墨。"],[1296,"R02","再贯长虹","白虹掠过，五张能力牌留下的景物再度显现。"]]
const NOTES:=["三次命中，金线掠过日轮。","同一只木桩，七次命中。","一艘纸船接住龙息。","依次示范一次续写与一次转意。","双门迎光，朝阳照在湖上。","使用龙骨长城。","使用未完之书。","使用一字千钧。","合开五张能力后，再次打出白虹贯日。"]
var cards:Array[Texture2D]=[]
func _ready() -> void:
    face.font_names=PackedStringArray(["Microsoft YaHei","Microsoft YaHei UI","SimHei","Noto Sans CJK SC"])
    title.font_names=PackedStringArray(["SimSun","STSong","Microsoft YaHei"])
    title.font_weight=700
    face.font_weight=500
    z_index=14
    for row in CAPTIONS:
        cards.append(load("res://Liubai/art/cards/"+row[1]+".png"))
func animate(i:int) -> void:
    f=i
    queue_redraw()
func _draw() -> void:
    var page:=0
    for i in CAPTIONS.size():
        if f>=CAPTIONS[i][0]:page=i
    var row:Array=CAPTIONS[page]
    var gold:=Color("ffda9f")
    var white:=Color("fff6e6")
    var ink:=Color("0f182c",.968)
    draw_rect(Rect2(0,604,1280,116),ink)
    draw_line(Vector2(0,604),Vector2(1280,604),Color("514e60"),1.)
    draw_line(Vector2(0,604),Vector2(1280.*f/1499.,604),gold,2.)
    var photo:=cards[page]
    var shape:=photo.get_size()*84./photo.get_height()
    var frame:=Rect2(Vector2(35,620),shape)
    draw_texture_rect(photo,frame,false)
    draw_rect(frame,Color("eac6a3",.76),false,1.)
    var x:=frame.end.x+27.
    draw_string(face,Vector2(x,645),"留 白     /     %02d"%(page+1),HORIZONTAL_ALIGNMENT_LEFT,-1,17,gold)
    draw_string(title,Vector2(x-1.,687),row[2],HORIZONTAL_ALIGNMENT_LEFT,-1,34,white)
    draw_line(Vector2(376,635),Vector2(376,687),Color("46495d"),1.)
    draw_string(face,Vector2(406,671),(NOTES[page] if revision.begins_with("月落") else row[3]),HORIZONTAL_ALIGNMENT_LEFT,-1,22,Color("e6e9f5"))
    draw_string(face,Vector2(1081,657),revision,HORIZONTAL_ALIGNMENT_RIGHT,155,19,gold)
    draw_string(face,Vector2(1081,686),"离线试演  ·  60 帧",HORIZONTAL_ALIGNMENT_RIGHT,155,16,Color("aebfd3"))
