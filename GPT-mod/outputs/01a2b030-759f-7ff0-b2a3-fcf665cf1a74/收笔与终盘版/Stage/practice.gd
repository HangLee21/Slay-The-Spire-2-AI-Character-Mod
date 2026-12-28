extends Node2D
## Standalone practice range only. The mod uses game events instead of
## this simulated target and schedule. No save, game DLL or profile needed.
const PRESETS := ["B01","C02","U13","C05","C06","U06","U10","R03","A01","R02"]
const SWEEPS := ["C02","C07","C09","U12","U13","M03","R04"]
# One dummy. No Vulnerable, X=3, a single prior Block gain, empty Exhaust.
# These are examples for the timing sheet, never damage calculations.
const REPEATS := {"U13":3,"C05":2,"R02":3,"R03":3,"R04":2,"R08":1}
const SCENARIO := {"R02":"无易伤","R03":"X=3","R04":"得挡 1 次","R08":"消耗堆空"}
const BASE := Vector2(1231,684)
const CARD := Vector2(196,383)
const INK := Color("0d1b29")
const ICE := Color("b9d9e2")
var catalog: Array
var ids: Array[String] = []
var selected := 0
var full_guard := false
var mode := 0
var covered := false
var playing := false
var impacts := 0
var _hero: Node2D
var _pl: AnimationPlayer
var _rig: Node2D
var _board := Node2D.new()
var _straw := Sprite2D.new()
var _image := Sprite2D.new()
var _name_tag: Label
var _note: Label
var _counter: Label
var _choice: Button
var _shield: Button
var _bar := Node2D.new()
var _acc := .0
var _hit := .0
var _total := 0
var _pending := 0
var _tail := .0
var _pulse := 1.
var _last := ""
var _cast := ""
var _stamps: Array[Node2D] = []
var _tiny := {}

func build(stage: SceneTree, actor: Node2D, interactive: bool) -> void:
    catalog = JSON.parse_string(FileAccess.get_file_as_string("res://cards.json"))
    for info: Dictionary in catalog:
        ids.append(info.id)
    _hero = actor
    _pl = actor.get_node("AnimationPlayer")
    _rig = actor.get_node("Visuals/Puppet")
    process_priority = 80
    set_process(interactive)
    var shadow := _hero.get_node("Visuals/Shadow").duplicate() as Sprite2D
    shadow.position = BASE + Vector2(-12,-3)
    shadow.scale *= 1.58
    add_child(shadow)
    _straw.texture = load("res://Liubai/art/world/dummy.png")
    _straw.position = BASE
    _straw.offset = Vector2(0,-.485*_straw.texture.get_height())
    _straw.scale = Vector2.ONE*(424./_straw.texture.get_height())
    _straw.modulate = Color(.94,.92,.91)
    add_child(_straw)
    _board.position = _hero.position
    _board.scale = _hero.scale
    add_child(_board)
    stage.block(self,Rect2(45,179,302,454),Color(INK,.79))
    stage.block(self,Rect2(45,179,302,2),Color(stage.GOLD,.73))
    _counter = stage.caption(self,"",Rect2(64,195,264,36),18,ICE,true)
    _name_tag = stage.caption(self,"",Rect2(53,225,286,56),36,stage.PAPER,true,true)
    _image.position = CARD
    add_child(_image)
    _note = stage.caption(self,"",Rect2(55,493,282,48),21,stage.GOLD,true)
    add_child(_bar)
    if interactive:
        stage.button(self,"‹   上一张",Rect2(66,555,125,49),move.bind(-1))
        stage.button(self,"下一张   ›",Rect2(200,555,125,49),move.bind(1))
        _choice = stage.button(self,"无结",Rect2(408,28,160,50),change_mode)
        _shield = stage.button(self,"正常命中",Rect2(581,28,170,50),change_shield)
        stage.button(self,"D  白龙形态",Rect2(764,28,174,50),play_code.bind("R26"))
        for i in 10:
            var title: String = catalog[ids.find(PRESETS[i])].name
            if title.contains("·"):
                title = title.get_slice("·",1)
            stage.button(_bar,str((i+1)%10)+"  "+title,Rect2(76+i*146,811,134,58),play_code.bind(PRESETS[i]))
    else:
        stage.caption(self,"练习庭     /     木桩试招",Rect2(49,546,294,52),20,ICE,true)
    _show_data()

func _show_data() -> void:
    var card: Dictionary = catalog[selected]
    _counter.text = "%s    ·    %02d / %02d" % [card.type,selected+1,catalog.size()]
    _name_tag.text = card.name
    # Display a small filtered thumbnail, preserving the imported source.
    # Only the standalone trial range keeps this thumbnail cache.
    if not _tiny.has(card.id):
        var texture: Texture2D = load("res://Liubai/art/cards/"+card.id+".png")
        var pic := texture.get_image()
        if pic != null and not pic.is_empty():
            if pic.is_compressed():
                pic.decompress()
            pic.resize(262,199,Image.INTERPOLATE_LANCZOS)
            _tiny[card.id] = ImageTexture.create_from_image(pic)
        else:
            _tiny[card.id] = texture
    _image.texture = _tiny[card.id]
    _image.scale = Vector2.ONE * (262./_image.texture.get_width())
    var attack: bool = card.type == "攻击"
    covered = full_guard and attack
    var kind := "扫尾" if card.id in SWEEPS else "探爪"
    var amount := int(REPEATS.get(card.id,1))
    if (card.id == "C01" and mode == 1) or (card.id == "R01" and mode == 2):
        amount = 2
    if _choice != null:
        _choice.disabled = card.type == "能力"
        _choice.text = "无结" if _choice.disabled else ["无结","续写","转意"][mode]
        _shield.disabled = not attack
        _shield.text = "完全格挡" if covered else ("正常命中" if attack else "无目标")
    if attack:
        _note.text = kind + ("    ·    完全格挡" if covered else "    ·    %d 次命中" % amount)
        if SCENARIO.has(card.id) and not covered:
            _note.text = "%s · %d 段 · %s" % [kind,amount,SCENARIO[card.id]]
    elif card.id == "R26":
        _note.text = "变身    ·    白龙护舟"
    else:
        _note.text = "强化" if card.type == "能力" else ("拢翼" if card.gainsBlock else "施法")
    _cast = ("Tail" if card.id in SWEEPS else "Attack") if attack else ("PowerUp" if card.type == "能力" else ("Guard" if card.gainsBlock else "Cast"))
    _total = amount if attack else 0
    _hit = .213 if _cast == "Tail" else .188

func move(direction: int) -> void:
    selected = posmod(selected + direction,catalog.size())
    play_code(ids[selected])

func change_shield() -> void:
    if _shield != null and _shield.disabled:
        return
    full_guard = not full_guard
    play_code(ids[selected])

func change_mode() -> void:
    if _choice != null and _choice.disabled:
        return
    mode = (mode+1)%3
    play_code(ids[selected])

func stop() -> void:
    _pending = 0
    _tail = 0.
    _acc = 0.
    _pulse = 1.
    _straw.rotation = .0
    _straw.self_modulate = Color.WHITE
    for mark in _stamps:
        if is_instance_valid(mark):
            mark.free()
    _stamps.clear()
    playing = false

func play_code(code: String) -> void:
    stop()
    selected = ids.find(code)
    _show_data()
    _last = code
    _pending = _total
    var type: String = catalog[selected].type
    var answer := 0 if type == "能力" else mode
    var opening := 0
    if answer:
        opening = 1 if (answer==1)==(type=="攻击") else 2
    if opening == 1 and answer == 1:
        _tail = _hit + .13*(_total-1)+.045
    _rig.cue_card(code,opening,answer,false)
    if _pl.current_animation == _cast:
        _pl.stop()
    _pl.play(_cast)
    playing = true

func _process(dt: float) -> void:
    if is_visible_in_tree() and playing:
        tick(dt * _pl.speed_scale)

func tick(dt: float) -> void:
    if not playing:
        return
    # The offline and interactive ranges share the same clock. A long
    # frame can cross more than one hit. Preserve the age of each mark.
    _acc += dt
    _pulse += dt
    for i in range(_stamps.size()-1,-1,-1):
        var item := _stamps[i]
        if item.age+dt >= item.life:
            item.free()
            _stamps.remove_at(i)
        else:
            item.sample(item.age+dt)
    while _pending>0 and _acc >= _hit:
        var site := _straw.to_global(Vector2(-107.,-687.))
        _rig.cue_impact(_last,_board,site,covered,false)
        var mark := _board.get_child(-1) as Node2D
        mark.set_process(false)
        _pulse = _acc - _hit
        mark.sample(_pulse)
        _stamps.append(mark)
        _hit += .13
        _pending -= 1
        impacts += 1
    if _tail > 0. and _acc >= _tail:
        _tail = 0.
        if _pl.current_animation == "Tail": _pl.stop()
        _pl.play("Tail")
    var t := _pulse
    # Damped torsional spring around the planted base of the straw target.
    var power := .37 if covered else 1.
    _straw.rotation = .196*power*exp(-9.1*t)*sin(t*25.)
    _straw.self_modulate = Color.WHITE * (1.+power*.34*(1.-smoothstep(.0,.117,t)))
    _straw.self_modulate.a = 1.
    if _acc>1.36 and _stamps.is_empty():
        playing = false
        _straw.rotation = 0.
