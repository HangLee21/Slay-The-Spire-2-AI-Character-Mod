extends SceneTree
## Render each candidate in its own process so their identically named
## scenes cannot be confused by Godot's resource cache.
const GOLD := Color("f3d9a5")
const SILVER := Color("c1cbd6")
var skin := SystemFont.new()
var scene: SubViewport

func _init() -> void:
    call_deferred("render")

func rectangle(rect: Rect2, hue: Color) -> void:
    var slab := ColorRect.new()
    slab.position = rect.position
    slab.size = rect.size
    slab.color = hue
    scene.add_child(slab)

func label(title: String, rect: Rect2, size: int, color: Color, centered: bool = true) -> void:
    var text := Label.new()
    text.position = rect.position
    text.size = rect.size
    text.text = title
    text.add_theme_font_override("font",skin)
    text.add_theme_font_size_override("font_size",size)
    text.add_theme_color_override("font_color",color)
    text.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
    if centered:
        text.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
    scene.add_child(text)

func picture(src: String, area: Rect2, at: Vector2, width: float, height: float) -> void:
    var pixels := Image.load_from_file(src)
    pixels.generate_mipmaps()
    var sprite := Sprite2D.new()
    sprite.texture = ImageTexture.create_from_image(pixels)
    sprite.centered = false
    sprite.region_enabled = true
    sprite.region_rect = area
    sprite.texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS
    sprite.position = at
    sprite.scale = Vector2(width/area.size.x,height/area.size.y)
    scene.add_child(sprite)

func render() -> void:
    var a := OS.get_cmdline_user_args()
    var old: bool = a[0] == "before"
    if a[1] != "-" and not ProjectSettings.load_resource_pack(a[1],false):
        quit(1)
        return
    skin.font_names = PackedStringArray(["Microsoft YaHei UI","Microsoft YaHei","Noto Sans CJK SC"])
    scene = SubViewport.new()
    scene.size = Vector2i(1190,1096) if old else Vector2i(1710,913)
    scene.render_target_update_mode = SubViewport.UPDATE_ALWAYS
    scene.transparent_bg = old
    root.add_child(scene)
    var battle := load("res://Liubai/scenes/battle.tscn").instantiate() as Node2D
    var clock := AnimationPlayer.new()
    clock.name = "AnimationPlayer"
    battle.add_child(clock)
    if old:
        battle.position = Vector2(595,1020)
        battle.scale = Vector2.ONE*4.0
    else:
        rectangle(Rect2(0,0,1710,913),Color("161e2c"))
        rectangle(Rect2(64,101,1582,1),Color("6d7280"))
        label("留白    /    战斗立姿",Rect2(62,13,950,80),38,Color("faf7f0"),false)
        label("按身高等比并排   ·   比较头肩和腰腿比例",Rect2(1115,28,610,54),20,SILVER)
        for i in 3:
            var middle: float = [294.,834.,1414.][i]
            var hue := GOLD if i == 2 else SILVER
            label(["三视图正面","上版战斗模型","新版战斗模型"][i],Rect2(middle-220,111,440,70),27,hue)
            label(["银白发   /   高腰长裙","短裙摆   /   宽翼展","垂袖   /   侧衩   /   拖地裙摆"][i],
                Rect2(middle-230,825,460,54),21,hue)
        rectangle(Rect2(61,174,455,635),Color("1e2a3b"))
        rectangle(Rect2(529,174,597,635),Color("1e2a3b"))
        rectangle(Rect2(1139,174,510,635),Color("1e2a3b"))
        rectangle(Rect2(529,784,597,1),Color("64697a"))
        rectangle(Rect2(1139,784,510,1),Color("64697a"))
        picture(a[4],Rect2(0,0,568,1024),Vector2(119,193),334,600)
        var k := 585./(239.*4.)
        picture(a[3],Rect2(0,0,1190,1096),Vector2(857-595*k,784-1020*k),1190*k,1096*k)
        battle.position = Vector2(1450,784)
        battle.scale = Vector2.ONE*(585./266.)
    scene.add_child(battle)
    var rig := battle.get_node("Visuals/Puppet")
    rig.set_process(false)
    rig.put_pose("Idle",200.,.43,Vector2.ZERO)
    await RenderingServer.frame_post_draw
    var img := scene.get_texture().get_image()
    if not img or img.save_png(a[2]) != OK:
        quit(1)
        return
    print("PORTRAIT_OK ", a[0])
    quit()
