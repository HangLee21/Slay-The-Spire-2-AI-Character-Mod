extends SceneTree
## Optional standalone stage. It mounts the SAME release PCK, with an
## AnimationPlayer built from the actual C# recorder. No game data required.
const DT := 1.0/60.0
const VIEW := Vector2(1600,900)
const INK := Color("271d3c")
const PAPER := Color("fff6ec")
const GOLD := Color("ffdc9c")
const LILAC := Color("e5d3ff")
const ACTIONS := ["Attack","Guard","Tail","Combo","Cast","PowerUp","Hit","Dead","Revive","Win"]
const NAMES := ["探爪","拢翼","扫尾","连击","施法","强化","受击","跌坐","起身","欢呼"]
const COMPARE := 450
const CLOSE := 810
const RANGE := 1590
const END := 2610
const STUDIES := ["B01","C02","U13","C05","C06","U06","U10","R03","A01","R16","A02","C04","R02"]
const PRACTICE := preload("res://practice.gd")
const CUES := {
    557:0, 632:1, 714:2, 888:0, 975:1, 1047:3,
    1166:4, 1223:5, 1275:6, 1321:7, 1410:8, 1492:9
}
var shots := [97,177,238,280,353,490,568,638,727,854,911,990,1102,1210,1384,1506,1625,1703,1786,1854,1931,2006,2082,2169,2230,2313,2381,2461,2553]
var port: Viewport
var booth := Node2D.new()
var sunrise := Control.new()
var deck := Node2D.new()
var hands: Node2D
var dancer: Node2D
var original: Node2D
var current: AnimationPlayer
var former: AnimationPlayer
var live := false
var _main := SystemFont.new()
var _book := SystemFont.new()
var _label: Label
var _sub: Label
var _slug: Label
var _hint: Label
var _now: Label
var _rate: Label
var _rule: ColorRect
var _slower := false
var _side := true
var _shade: ColorRect
var _twins := Node2D.new()
var _bar := Node2D.new()
var _dot: Node2D
var _keys := {}
var _rec: Dictionary
var _action := -1
var _pack := ""
var _range: Node2D
var _entry: Button
var _mode := 0

func _init() -> void:
    call_deferred("playback")

func caption(parent: Node, words: String, area: Rect2, height: int, tint: Color, centered: bool=false, serif: bool=false) -> Label:
    var node := Label.new()
    node.position = area.position
    node.size = area.size
    node.text = words
    node.add_theme_font_override("font",_book if serif else _main)
    node.add_theme_font_size_override("font_size",height)
    node.add_theme_color_override("font_color",tint)
    node.add_theme_color_override("font_shadow_color",Color(INK,.66))
    node.add_theme_constant_override("shadow_offset_y",2)
    node.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER if centered else HORIZONTAL_ALIGNMENT_LEFT
    node.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
    node.mouse_filter = Control.MOUSE_FILTER_IGNORE
    parent.add_child(node)
    return node

func block(parent: Node, area: Rect2, color: Color) -> ColorRect:
    var area_fill := ColorRect.new()
    area_fill.position = area.position
    area_fill.size = area.size
    area_fill.color = color
    area_fill.mouse_filter = Control.MOUSE_FILTER_IGNORE
    parent.add_child(area_fill)
    return area_fill

func button(parent: Node, words: String, area: Rect2, callback: Callable) -> Button:
    var b := Button.new()
    b.position = area.position
    b.size = area.size
    b.text = words
    b.focus_mode = Control.FOCUS_NONE
    b.add_theme_font_override("font",_main)
    b.add_theme_font_size_override("font_size",20)
    for state in ["normal","hover","pressed"]:
        var fill := StyleBoxFlat.new()
        fill.bg_color = Color("322a48e8") if state == "normal" else Color("69547d")
        fill.border_color = Color("a997b6") if state == "normal" else GOLD
        fill.set_border_width_all(1)
        fill.set_corner_radius_all(9)
        b.add_theme_stylebox_override(state,fill)
    b.add_theme_color_override("font_color",PAPER)
    b.add_theme_color_override("font_hover_color",GOLD)
    b.mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND
    b.pressed.connect(callback)
    parent.add_child(b)
    return b

func _assemble(parent: Node) -> void:
    sunrise.size = VIEW
    sunrise.mouse_filter = Control.MOUSE_FILTER_IGNORE
    parent.add_child(sunrise)
    var sky := load("res://Liubai/scenes/select.tscn").instantiate() as Control
    sunrise.add_child(sky)
    hands = sky.get_node("Harbor/PaperWind")
    hands._fit()
    if not live:
        hands.set_process(false)
        hands.set_process_input(false)
        var sunrise_anim := sky.get_node("AnimationPlayer") as AnimationPlayer
        sunrise_anim.stop()
        sky.get_node("Harbor").modulate = Color.WHITE
    _slug = caption(sunrise,"港口晨光    /    选角",Rect2(144,232,522,40),23,GOLD)
    _label = caption(sunrise,"留白",Rect2(132,274,600,148),109,PAPER,false,true)
    _rule = block(sunrise,Rect2(143,456,286,2),Color(GOLD,.8))
    _sub = caption(sunrise,"一条收集半句话的白龙。",Rect2(143,478,617,58),33,PAPER,false,true)
    _hint = caption(sunrise,"试着点她的脸、纸船或翅膀",Rect2(143,546,606,48),23,LILAC)
    parent.add_child(deck)
    var courtyard := Sprite2D.new()
    courtyard.texture = load("res://Liubai/art/world/courtyard.png")
    courtyard.position = VIEW*.5
    courtyard.scale = Vector2.ONE*1.066
    var dawn := ShaderMaterial.new()
    dawn.shader = load("res://Liubai/scenes/pearl.gdshader")
    dawn.set_shader_parameter("strength",.53)
    dawn.set_shader_parameter("garment",true)
    courtyard.material = dawn
    courtyard.modulate = Color(.395,.495,.54)
    deck.add_child(courtyard)
    block(deck,Rect2(0,0,1600,900),Color(.027,.072,.111,.19))
    deck.add_child(_twins)
    block(_twins,Rect2(799,154,2,565),Color(LILAC,.3))
    caption(_twins,"初版    ·    整幅切换",Rect2(0,60,800,65),31,PAPER,true,true)
    caption(_twins,"银白版    ·    分层骨骼",Rect2(800,60,800,65),31,GOLD,true,true)
    original = _body(true)
    dancer = _body(false)
    current = dancer.get_node("AnimationPlayer")
    former = original.get_node("AnimationPlayer")
    _range = PRACTICE.new()
    deck.add_child(_range)
    dancer.position = Vector2(691,685)
    dancer.scale = Vector2.ONE * 1.9
    _range.build(self,dancer,live)
    _now = caption(deck,"待机",Rect2(0,749,1600,70),44,PAPER,true,true)
    _rate = caption(deck,"同步演示   /   原速",Rect2(0,822,1600,42),20,GOLD,true)
    deck.add_child(_bar)
    if live:
        button(sunrise,"战斗动作",Rect2(142,635,174,57),go.bind(2))
        button(sunrise,"木桩试牌   →",Rect2(335,635,191,57),go.bind(3))
        _entry = button(deck,"木桩试牌",Rect2(206,28,178,50),visit)
        button(deck,"←  回港口",Rect2(40,28,150,50),go.bind(0))
        button(deck,"新旧对照",Rect2(1220,28,154,50),compare)
        button(deck,"半速 / 原速",Rect2(1390,28,169,50),slower)
        for i in 10:
            button(_bar,str((i+1)%10)+"  "+NAMES[i],Rect2(76+i*146,811,134,58),trigger.bind(i))
        _rate.position = Vector2(0,691)
        _now.position.y = 729
        _rate.text = "按数字键出招     ·     空格重播     ·     Tab 换场"
    else:
        _dot = Node2D.new()
        parent.add_child(_dot)
        _dot.draw.connect(_paint_dot)
        _shade = block(parent,Rect2(0,0,1600,900),Color("20152f00"))
    go(0)

func _body(old: bool) -> Node2D:
    var body := load("res://Liubai/scenes/battle.tscn").instantiate() as Node2D
    var pl := AnimationPlayer.new()
    pl.name = _rec.name
    var lib := AnimationLibrary.new()
    for act: String in _rec.libraries[""].clips:
        var record: Dictionary = _rec.libraries[""].clips[act]
        var anim := Animation.new()
        anim.length = record.length
        anim.loop_mode = record.loopMode
        for track: Dictionary in record.tracks:
            var idx := anim.add_track(Animation.TYPE_VALUE)
            anim.track_set_path(idx,NodePath(track.path))
            if track.discrete:
                anim.value_track_set_update_mode(idx,Animation.UPDATE_DISCRETE)
            for key: Dictionary in track["keys"]:
                var v: Variant = key.data
                if v is String:
                    v = load("res://Liubai/art/"+v+".png")
                else:
                    v = Vector2(v[0],v[1])
                anim.track_insert_key(idx,key.time,v)
        lib.add_animation(act,anim)
    pl.add_animation_library("",lib)
    for clip: String in _rec.next:
        pl.animation_set_next(clip,_rec.next[clip])
    pl.autoplay = _rec.autoplay
    if not live:
        pl.callback_mode_process = AnimationMixer.ANIMATION_CALLBACK_MODE_PROCESS_MANUAL
    body.add_child(pl)
    deck.add_child(body)
    var puppet := body.get_node("Visuals/Puppet")
    if old or not live:
        puppet.set_process(false)
    if old:
        puppet.visible = false
        body.get_node("Visuals/Ink").visible = true
    return body

func visit() -> void:
    go(2 if _mode == 3 else 3)

func compare() -> void:
    go(2 if _side else 1)

func slower() -> void:
    _slower = not _slower
    current.speed_scale = .5 if _slower else 1.0
    former.speed_scale = current.speed_scale
    _help()

func _help() -> void:
    if not live: return
    var speed := "半速" if _slower else "原速"
    if _mode == 3:
        _rate.text = speed+"    ·    ← → 翻牌    ·    数字键试招    ·    空格重播    ·    B 格挡    ·    Q 换结"
    else:
        _rate.text = speed+"    ·    数字键出招    ·    空格重播    ·    Tab 换场"

func go(which: int) -> void:
    if _mode == 3:
        _range.stop()
        for pl in [former,current]:
            pl.play("Idle")
    _mode = which
    _range.visible = which == 3
    _bar.visible = which != 3
    _side = which == 1
    if live:
        _entry.text = "战斗动作" if which == 3 else "木桩试牌"
        _help()
    deck.visible = which > 0
    sunrise.visible = which == 0
    original.visible = _side
    _twins.visible = _side
    original.position = Vector2(330,672)
    original.scale = Vector2.ONE*1.57
    dancer.position = Vector2(1130,672) if _side else Vector2(670,700)
    dancer.scale = Vector2.ONE*(1.57 if _side else 2.29)
    if which == 3:
        dancer.position = Vector2(691,685)
        dancer.scale = Vector2.ONE*1.9
        if live:
            _range.move(0)
        else:
            _rate.text = "木桩试招    /    模拟命中    /    原速"
        _now.text = "木桩试招"
        return
    if not live:
        _rate.text = "同步演示   /   原速" if _side else "新版动作   /   原速"

func trigger(i: int) -> void:
    if _mode == 3:
        _range.play_code(_range.PRESETS[i])
        return
    _action = i
    _now.text = NAMES[i]
    for pl in [current,former]:
        if pl.current_animation == ACTIONS[i]:
            pl.stop()
        pl.play(ACTIONS[i])

func _first(key: Key) -> bool:
    var pressed := Input.is_key_pressed(key)
    var edge: bool = pressed and not _keys.get(key,false)
    _keys[key] = pressed
    return edge

func _process(_dt: float) -> bool:
    if not live or not is_instance_valid(current):
        return false
    if _first(KEY_ESCAPE):
        return true
    if _first(KEY_TAB):
        go((_mode+1)%4)
    if deck.visible:
        for n in 10:
            if _first((KEY_0+(n+1)%10) as Key):
                trigger(n)
        if _mode == 3:
            if _first(KEY_D): _range.play_code("R26")
            if _first(KEY_B): _range.change_shield()
            if _first(KEY_Q): _range.change_mode()
            if _first(KEY_LEFT): _range.move(-1)
            if _first(KEY_RIGHT): _range.move(1)
            if _first(KEY_SPACE): _range.move(0)
            _now.text = _range.catalog[_range.selected].name
            return false
        if _first(KEY_SPACE):
            trigger(maxi(0,_action))
        if current.current_animation == "Idle":
            _now.text = "待机"
    return false

func _paint_dot() -> void:
    _dot.draw_circle(Vector2.ZERO,10,Color(INK,.48))
    _dot.draw_circle(Vector2.ZERO,5.5,PAPER)
    _dot.draw_arc(Vector2.ZERO,12,0,TAU,40,GOLD,2.0,true)
func _movie(frame: int) -> void:
    if frame == COMPARE:
        go(1)
    if frame == CLOSE:
        go(2)
    if frame == RANGE:
        go(3)
    var fade := 0.0
    for splice in [COMPARE,CLOSE,RANGE]:
        fade = maxf(fade,1.0-smoothstep(0,13,absf(float(frame-splice))))
    _shade.color.a = maxf(fade,smoothstep(END-16,END,frame))
    if frame < COMPARE:
        var local: Vector2 = Vector2(517,508)
        var mark := Vector2(1081,129)
        var caption_text := "晨光里的白龙"
        var words := "目光会跟着你走。"
        if frame < 100:
            local = local.lerp(mark,smoothstep(22,76,frame))
            if frame > 56:
                caption_text = "轻触脸颊"
                words = "她会朝你眨眨眼。"
        elif frame < 351:
            local = mark.lerp(hands.HAND+Vector2(-29,13),smoothstep(109,149,frame))
            caption_text = "纸船出港"
            words = "纸船乘风而去，再回到掌心。"
        else:
            local = hands.HAND.lerp(Vector2(1364,341),smoothstep(351,377,frame))
            caption_text = "龙翼舒展"
            words = "轻拂翅尖，风从发间穿过。"
        _sub.text = caption_text
        _hint.text = words
        _dot.visible = (frame > 17 and frame < 90) or (frame > 109 and frame < 165) or (frame > 349 and frame < 411)
        _dot.position = hands._figure.get_global_transform_with_canvas()*local
        hands._cursor = _dot.position
        _dot.scale = Vector2.ONE
        for tap in [83,158,380]:
            if frame == tap:
                if hands.react(_dot.position) == 0:
                    push_error("Missed touch "+str(tap))
            _dot.scale += Vector2.ONE*(.32*(1.0-smoothstep(0,12,absf(frame-tap))))
        hands.tick(DT)
        return
    _dot.hide()
    if frame >= RANGE:
        var offset := frame-RANGE-20
        if offset >= 0 and offset%76 == 0 and int(offset/76) < STUDIES.size():
            var item := int(offset/76)
            _range.full_guard = STUDIES[item]=="C04"
            _range.play_code(STUDIES[item])
            _now.text = _range.catalog[_range.selected].name
        current.advance(DT)
        dancer.get_node("Visuals/Puppet")._process(DT)
        _range.tick(DT)
        return
    if CUES.has(frame):
        trigger(CUES[frame])
    var slow := frame >= 861 and frame < 1162
    var dt := DT*(.5 if slow else 1.0)
    if frame >= CLOSE:
        _rate.text = "新版动作    /    半速" if slow else "新版动作    /    原速"
    former.advance(dt)
    current.advance(dt)
    if current.current_animation == "Idle":
        _now.text = "待机"
    dancer.get_node("Visuals/Puppet")._process(dt)

func playback() -> void:
    var args := OS.get_cmdline_user_args()
    if args.size() < 1:
        printerr("Expected --live or --film <PCK> <tracks.json> <output>")
        quit(1)
        return
    live = args[0] in ["--live","--test"]
    var home := ProjectSettings.globalize_path("res://")
    _pack = home.path_join("../原型测试/Liubai/Liubai.pck").simplify_path() if live else args[1]
    var log_file := home.path_join("tracks.json") if live else args[2]
    if not ProjectSettings.load_resource_pack(_pack,false) or not FileAccess.file_exists(log_file):
        printerr("Cannot load the Liubai test pack or animation timing sheet.")
        quit(1)
        return
    _rec = JSON.parse_string(FileAccess.get_file_as_string(log_file)).player
    _main.font_names = PackedStringArray(["Microsoft YaHei UI","Microsoft YaHei","Noto Sans CJK SC"])
    _book.font_names = PackedStringArray(["STZhongsong","STSong","Songti SC","SimSun","Noto Serif CJK SC"])
    if live:
        root.title = "留白  ·  港口与练习庭"
        root.content_scale_size = Vector2i(VIEW)
        root.content_scale_mode = Window.CONTENT_SCALE_MODE_VIEWPORT
        root.content_scale_aspect = Window.CONTENT_SCALE_ASPECT_KEEP
        port = root
    else:
        var window := SubViewport.new()
        window.size = Vector2i(VIEW)
        window.render_target_update_mode = SubViewport.UPDATE_ALWAYS
        root.add_child(window)
        port = window
    port.add_child(booth)
    _assemble(booth)
    if live:
        print("LIUBAI_STAGE_OK")
        if args[0] == "--test":
            await process_frame
            go(1)
            for n in 10:
                trigger(n)
                await process_frame
                if current.current_animation != ACTIONS[n]:
                    push_error("Failed to activate "+ACTIONS[n])
                    quit(1)
                    return
            compare()
            slower()
            go(3)
            if _range.catalog.size()!=93 or _range.ids.count("R26")!=1:
                push_error("Missing cards")
                quit(1)
                return
            var attacks := 0
            var powers := 0
            var defaults := {"C05":2,"U13":3,"R02":3,"R03":3,"R04":2,"R08":1}
            for code: String in _range.ids:
                _range.play_code(code)
                var attack: bool = _range.catalog[_range.selected].type == "攻击"
                if attack: attacks += 1
                if _range.catalog[_range.selected].type == "能力": powers += 1
                var count: int = _range.impacts
                var expected := int(defaults.get(code,1)) if attack else 0
                _range.tick(.5)
                if _range.impacts-count!=expected or _range._pending!=0 or _range._image.texture == null:
                    push_error("Practice failed for "+code)
                    quit(1)
                    return
                _range.tick(1.)
            if attacks!=34 or powers!=19:
                push_error("Wrong attack or power count")
                quit(1)
                return
            for pair in [["C01",1],["R01",2]]:
                _range.mode = pair[1]
                _range.play_code(pair[0])
                var before: int = _range.impacts
                _range.tick(.5)
                if _range.impacts-before!=2:
                    push_error("Conditional second hit missing for "+pair[0])
                    quit(1)
                    return
            _range.play_code("R26")
            _range.change_mode()
            _range.change_shield()
            _range.tick(.2)
            if (current.current_animation!="PowerUp" or not _range._stamps.is_empty()
                    or not _range._choice.disabled or not _range._shield.disabled
                    or _range.mode!=2 or _range.full_guard or _range._tail>0.):
                push_error("White Dragon Form should only empower in the standalone range")
                quit(1)
                return
            _range.mode = 0
            _range.play_code("B01")
            _range.change_mode()
            _range.change_shield()
            _range.tick(.199)
            if _range._stamps.is_empty() or not _range.covered:
                push_error("Block sample missing")
                quit(1)
                return
            _range.tick(.072)
            if current.current_animation != "Tail":
                push_error("No follow-up")
                quit(1)
                return
            for n in 10: trigger(n)
            go(0)
            print("LIUBAI_RANGE_OK ",_range.ids.size()," cards")
            print("LIUBAI_INTERACTIVE_OK")
            quit()
        return
    var dest := args[3]
    var is_movie := args[0] == "--film"
    var file: FileAccess
    if is_movie:
        file = FileAccess.open(dest.path_join("reel.rgb"),FileAccess.WRITE)
        if not file:
            quit(1)
            return
    # The key-frame check advances the identical clock with just selected
    # frames rendered. The movie renders every single frame at a fixed 60 Hz.
    for frame in END:
        _movie(frame)
        if frame not in shots and not is_movie:
            continue
        await RenderingServer.frame_post_draw
        var snapshot := port.get_texture().get_image()
        if snapshot == null or snapshot.get_size() != Vector2i(VIEW):
            push_error("Render size")
            quit(1)
            return
        if frame in shots:
            snapshot.save_png(dest.path_join("phase-%04d.png"%frame))
        if is_movie:
            snapshot.convert(Image.FORMAT_RGB8)
            file.store_buffer(snapshot.get_data())
            if frame%240 == 0:
                print("LIUBAI_FRAME ",frame)
    if is_movie:
        file.close()
    print("LIUBAI_REEL_OK ",END if is_movie else shots.size())
    quit()
