extends "res://portrait.gd"
## Contact sheets rendered directly against the mounted build.
const MOVES := [["Attack",188,"探爪"],["Guard",87,"拢翼"],["Tail",213,"扫尾"],
    ["Cast",172,"纸船"],["PowerUp",172,"六瓣结"],["Win",358,"胜利"]]
const MARKS := [["B01","探爪","爪痕"],["U06","压风","翼风"],["C09","回钩","尾弧"],
    ["U13","回雪","冰晶"],["C04","裂帛","双线"],
    ["R02","白虹贯日","日光"],["U10","裂谷","裂隙"],["R03","倾盆","落雨"],
    ["C06","叩门打击","回响"],["C04","完全格挡","短弧"]]
const LIGHT := Color("fff7eb")
const DEPTH := Color("142030")
const PANEL := Color("203043")

func render() -> void:
    var a := OS.get_cmdline_user_args()
    if not ProjectSettings.load_resource_pack(a[0],false):
        quit(1)
        return
    var sheet := a[1] == "marks"
    skin.font_names = PackedStringArray(["Microsoft YaHei UI","Microsoft YaHei","Noto Sans CJK SC"])
    scene = SubViewport.new()
    scene.size = Vector2i(1800,878) if sheet else Vector2i(1758,962)
    scene.render_target_update_mode = SubViewport.UPDATE_ALWAYS
    root.add_child(scene)
    rectangle(Rect2(Vector2.ZERO,Vector2(scene.size)),DEPTH)
    if sheet:
        label("留白     /     命中笔触",Rect2(52,9,870,78),37,LIGHT,false)
        label("九种出手     ·     完全格挡",Rect2(1430,21,328,58),22,GOLD)
        var art := load("res://Liubai/scenes/strike.gd") as Script
        for i in 10:
            var p := Vector2(51+(i%5)*342,99+int(i/5)*379)
            rectangle(Rect2(p,Vector2(330,366)),PANEL)
            var code: String = MARKS[i][0]
            var effect := art.new() as Node2D
            effect.position = p+Vector2(168,159 if i==7 else 135)
            effect.setup(code,Vector2(-95,-31),i==9,false,0,false)
            effect.scale *= [1.76,1.49,1.64,2.0,1.72,1.46,1.31,1.28,1.78,2.05][i]
            scene.add_child(effect)
            effect.set_process(false)
            effect.sample(effect.life*.232)
            label(MARKS[i][1],Rect2(p+Vector2(0,258),Vector2(330,48)),29,LIGHT)
            label(code+"    /    "+MARKS[i][2],Rect2(p+Vector2(0,309),Vector2(330,38)),19,GOLD)
    else:
        var src := load("res://Liubai/scenes/battle.tscn") as PackedScene
        for i in MOVES.size():
            var base := Vector2(i%3*586,int(i/3)*481)
            var mark: Array = MOVES[i]
            rectangle(Rect2(base,Vector2(584,479)),PANEL)
            label(mark[2],Rect2(base+Vector2(23,10),Vector2(250,42)),23,LIGHT,false)
            label(str(mark[1])+" ms",Rect2(base+Vector2(24,49),Vector2(180,27)),16,SILVER,false)
            var actor := src.instantiate() as Node2D
            var clock := AnimationPlayer.new()
            clock.name="AnimationPlayer"
            actor.add_child(clock)
            actor.position=base+Vector2(283,450)
            actor.scale=Vector2.ONE*1.4
            scene.add_child(actor)
            var rig := actor.get_node("Visuals/Puppet")
            rig.set_process(false)
            rig.put_pose(mark[0],mark[1],.33,Vector2.ZERO)
    await RenderingServer.frame_post_draw
    var img := scene.get_texture().get_image()
    if not img or img.save_png(a[2]) != OK:
        quit(1)
        return
    print("ATLAS_OK ",a[1])
    quit()
