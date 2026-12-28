extends SceneTree
## Mount only the candidate pack, under an overscanned mock parent. Input
## goes through the viewport, including a real UI button in front of the art.
var failures := PackedStringArray()
var frames := 0
var taps := 0
var presses := 0
var arg := ""

func _init() -> void:
    call_deferred("run")

func require(passed: bool, why: String) -> void:
    if not passed and failures.size() < 12:
        failures.append(why)

func mouse(port: SubViewport, p: Vector2, button: MouseButton = MOUSE_BUTTON_LEFT) -> void:
    var motion := InputEventMouseMotion.new()
    motion.position = p
    motion.relative = Vector2(2,1)
    port.push_input(motion,true)
    for down in [true,false]:
        var tap := InputEventMouseButton.new()
        tap.button_index = button
        tap.position = p
        tap.global_position = p
        tap.pressed = down
        tap.button_mask = MOUSE_BUTTON_MASK_LEFT if down else 0
        port.push_input(tap,true)
    taps += 1

func step(rig: Node, n: int) -> void:
    for frame in n:
        rig.tick(1.0/60.0)
        frames += 1

func test(scene: PackedScene, size: Vector2i) -> void:
    var label := str(size)+" "
    var port := SubViewport.new()
    port.size = size
    port.handle_input_locally = true
    root.add_child(port)
    var host := Control.new()
    port.add_child(host)
    host.size = Vector2(size)+Vector2(640,120)
    host.position = Vector2(-388,-80)
    host.pivot_offset = Vector2(1280,600)
    host.scale = Vector2.ONE*(1.2683 if size.x == 1440 else 1.1)
    var pane := scene.instantiate() as Control
    host.add_child(pane)
    var rig := pane.get_node_or_null("Harbor/PaperWind")
    if rig == null or not rig.has_method("tick"):
        failures.append(label+"No stage loaded")
        port.free()
        return
    var flat := pane.get_node("Harbor") as TextureRect
    require(flat.mouse_filter == Control.MOUSE_FILTER_IGNORE and pane.mouse_filter == Control.MOUSE_FILTER_IGNORE, label+"Blocking background")
    require(flat.texture.resource_path.ends_with("/tide.png"),label+"Static fallback still showing")
    for piece in rig._figure.get_children():
        if piece is Polygon2D:
            require(not Geometry2D.triangulate_polygon(piece.polygon).is_empty(), label+str(piece.name)+" has an invalid outline")
    rig._fit()
    step(rig,87)
    var scale: float = size.y/941.0
    var x: float = (size.x-scale*1672.0)*(1.0 if size.x>1672.0*scale else .6)
    var paper: Vector2 = rig._figure.get_global_transform_with_canvas()*rig._skiff.position
    var wanted := Vector2(x+1000*scale,311*scale)
    require(paper.distance_to(wanted) < 8*scale,label+"Ship outside fitted frame: "+str(paper))
    mouse(port,paper,MOUSE_BUTTON_RIGHT)
    require(rig._flight < 0,label+"Right click launched the ship")
    mouse(port,paper)
    require(rig._flight > 0,label+"Missed ship click")
    var first: float = rig._flight
    step(rig,23)
    mouse(port,paper)
    require(is_equal_approx(rig._flight,first),label+"Double click restarted the flight")
    step(rig,62)
    var mid: Vector2 = rig._figure.get_global_transform_with_canvas()*rig._skiff.position
    require(mid.x < paper.x-240*scale and mid.y < paper.y-95*scale and mid.y > 20,label+"Flight not visible")
    step(rig,122)
    var landing: Vector2 = rig._figure.get_global_transform_with_canvas()*rig._skiff.position
    require(paper.distance_to(landing) < 26*scale,label+"Missed return to palm")
    var mat: Transform2D = rig._figure.get_global_transform_with_canvas()
    var face: Vector2 = mat * (rig._head.transform * Vector2(1133,178))
    mouse(port,face)
    step(rig,16)
    require(rig._wink > first and rig._hot == 2,label+"No wink on face tap")
    var wing: Vector2 = mat * (rig._wing.transform * Vector2(1355,351))
    var before: float = rig._wing.rotation
    mouse(port,wing)
    step(rig,24)
    require(rig._gust > rig._wink and rig._wing.rotation < before-.045,label+"Wing did not rise")
    var stamps := Vector3(rig._wink,rig._gust,rig._flight)
    # A UI control sharing the cursor must be able to take both down and up.
    var button := Button.new()
    port.add_child(button)
    button.position = Vector2(size)*Vector2(.91,.693)
    button.size = Vector2(size)*Vector2(.08,.07)
    button.pressed.connect(func(): presses += 1)
    var initial := presses
    mouse(port,button.position+button.size*.5)
    require(presses == initial+1,label+"Confirmation control intercepted")
    for p in [Vector2(.04,.709),Vector2(.75,.058),Vector2(.57,.91),Vector2(.42,.437),Vector2(.62,.714)]:
        mouse(port,p*Vector2(size))
    require(stamps == Vector3(rig._wink,rig._gust,rig._flight),label+"Interface click hit the art")
    host.hide()
    mouse(port,face)
    require(not rig.is_processing() and not rig.is_processing_input() and rig._wink < 0,label+"Hidden scene active")
    host.show()
    require(rig.is_processing() and rig.is_processing_input(),label+"Did not resume")
    host.position += Vector2(77,-44)
    host.scale *= 1.03
    rig._fit()
    var restored: Vector2 = rig._figure.get_global_transform_with_canvas()*rig._skiff.position
    require(restored.distance_to(wanted)<30*scale,label+"Host moved the point of interaction")
    var copy := scene.instantiate()
    host.add_child(copy)
    require(copy.get_node("Harbor").material != flat.material,label+"Shared clocks")
    copy.free()
    port.free()

func run() -> void:
    var params := OS.get_cmdline_user_args()
    if not params.is_empty() and not ProjectSettings.load_resource_pack(params[0],false):
        printerr("Cannot mount candidate PCK")
        quit(1)
        return
    var scene := load("res://Liubai/scenes/select.tscn") as PackedScene
    var sizes := [Vector2i(1440,1080), Vector2i(1280,720), Vector2i(1920,1080),
        Vector2i(2560,1440),Vector2i(2560,1080),Vector2i(3840,1080)]
    for size in sizes:
        test(scene,size)
    if not failures.is_empty():
        printerr("\n".join(failures))
        quit(1)
        return
    var stats := JSON.stringify({"layouts":sizes.size(),"frames":frames,"taps":taps,"button_presses":presses})
    var report := FileAccess.open("res://harbor.json",FileAccess.WRITE)
    report.store_string(stats+"\n")
    report.close()
    print("HARBOR_OK ",stats)
    quit()
