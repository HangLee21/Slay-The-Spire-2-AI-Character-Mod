extends Node2D
## Recorder captions only. No text, card or HUD is added to the gameplay scene.
var face:=SystemFont.new()
var title:=SystemFont.new()
var revision:=""
var f:=0
const CAPTIONS := [
    [0,"R26","白龙形态","水月之间，纸船接住龙息。"],
    [162,"R02","白虹贯日","三次命中，金线依次穿过日轮。"],
    [312,"R03","倾盆","三点能量，泼出三重水花。"],
    [456,"R04","溃堤","本回合已获三次格挡，浪头再重一分。"],
    [611,"R20","长夜将尽","推开夜色，第一缕光落在桥下。"]
]
const NOTES:=["白龙垂眼，点亮水面上的纸船。","三次命中，金线依次穿过日轮。","木桶倾斜，三重水花相继落下。","断堤让开，浪尖在第三次命中时翻卷。","门环迎光，晨色铺过水面。"]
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
    draw_line(Vector2(0,604),Vector2(1280.*f/779.,604),gold,2.)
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
