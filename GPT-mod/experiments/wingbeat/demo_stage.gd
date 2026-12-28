extends Node2D
## Captions, trial target and practice bolts are confined to the recorder.
## They are not loaded by the mod and do not represent new damage commands.
var face := SystemFont.new()
var f := 0
var revision := ""
var balance := 0
var actor := Vector2.ZERO
const INCOMING := [94,126,212,321,423]
const CAPTIONS := [
    [0,"防御","获得 5 点格挡"],
    [83,"连续挡击","两次来击，各挡住 1 点"],
    [148,"打击","还剩 3 点格挡，主动打出攻击牌"],
    [200,"刚好挡完","挡下最后 3 点，没有失去生命"],
    [261,"再度防御","获得 5 点格挡"],
    [308,"破防","挡下 5 点，受到 2 点伤害"],
    [389,"防御","获得 5 点，再挡下 1 点"],
    [440,"换气","主动花掉 4 点格挡"],
    [510,"换鳞","起手扬袖，选牌前的动作"]
]
func _ready() -> void:
    face.font_names=PackedStringArray(["Microsoft YaHei","Microsoft YaHei UI","SimHei","Noto Sans CJK SC"])
    face.font_weight=500
    z_index=14
func animate(index: int, aim: Vector2) -> void:
    f = index
    actor = aim
    match f:
        0,212,321,458: balance = 0
        39,274,402: balance = 5
        94,423: balance = 4
        126: balance = 3
    queue_redraw()
func letters(p: Vector2, s: String, size: int, color: Color) -> void:
    draw_string(face,p,s,HORIZONTAL_ALIGNMENT_LEFT,-1,size,color)
func _draw() -> void:
    for t: int in INCOMING:
        if f<t-12 or f>=t:
            continue
        var u := (f-t+12.)/12.
        var start := Vector2(835.,310.)
        var end := actor
        var lead := start.lerp(end,u)
        var side := (end-start).normalized()
        var wing := side.orthogonal()
        var tail := lead-side*minf(100.,start.distance_to(lead))
        var k := smoothstep(.0,.24,u)
        draw_colored_polygon(PackedVector2Array([lead,lead-side*21+wing*6,tail,lead-side*21-wing*6]),
                             Color(1.,.58,.24,.77*k))
        draw_line(tail,lead,Color(1.,.86,.58,.92*k),2.4,true)
        draw_line(lead-wing*3.-side*8.,lead+wing*3.-side*8.,Color(1.,.96,.82,k),2.,true)
    var part := 0
    for i in CAPTIONS.size():
        if CAPTIONS[i][0]<=f:
            part=i
    var row: Array = CAPTIONS[part]
    draw_rect(Rect2(0,639,1280,81),Color(.049,.073,.116,.96))
    draw_line(Vector2(0,640),Vector2(1280,640),Color(.76,.83,1.,.26),1.)
    var gold := Color("f5d7a4")
    var snow := Color("edf4f8")
    letters(Vector2(34,689),"%02d"%(part+1),22,gold)
    letters(Vector2(92,690),row[1],29,snow)
    draw_line(Vector2(239,666),Vector2(239,696),Color(.56,.6,.7,.56))
    letters(Vector2(265,689),row[2],23,Color("c9d5e4"))
    letters(Vector2(848,689),"格挡",19,Color("b9dce2"))
    letters(Vector2(907,690),str(balance),26,snow)
    for i in 5:
        var p := Vector2(961+19*i,681)
        var diamond := PackedVector2Array([p+Vector2(0,-9),p+Vector2(6,0),p+Vector2(0,9),p+Vector2(-6,0)])
        draw_colored_polygon(diamond,Color("bde4eb") if i<balance else Color("344153"))
    letters(Vector2(1104,688),revision,20,gold)
    draw_line(Vector2(.0,718),Vector2(1280.*f/599.,718),gold,3.,false)
