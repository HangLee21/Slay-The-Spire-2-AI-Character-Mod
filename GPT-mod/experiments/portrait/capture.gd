extends SceneTree
## Render the actual selection scene. No game DLL, simulated menu or injected art.
var rig: Node
var v: SubViewport
var out: String
var pane: Control
var camera: Transform2D
var normal: Transform2D
var fps := 60
var tags := []
var full_size := Vector2i(1920,1080)

func _init() -> void:
    call_deferred("run")

func expect(value: bool, msg: String) -> void:
    if not value:
        push_error(msg)
        quit(1)

func run() -> void:
    var args := OS.get_cmdline_user_args()
    if args.size() != 3:
        printerr("Use mode, output directory, pack path or '-' for local scene.")
        quit(2)
        return
    out = args[1]
    DirAccess.make_dir_recursive_absolute(out)
    if args[2] != "-" and not ProjectSettings.load_resource_pack(args[2],true):
        printerr("Cannot mount pack")
        quit(1)
        return
    var scene := load("res://Liubai/scenes/select.tscn") as PackedScene
    if scene == null:
        quit(1)
        return
    v = SubViewport.new()
    v.size = full_size
    v.render_target_update_mode = SubViewport.UPDATE_ALWAYS
    v.disable_3d = true
    root.add_child(v)
    pane = scene.instantiate()
    v.add_child(pane)
    pane.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
    await process_frame
    pane.get_node("AnimationPlayer").stop()
    pane.get_node("Harbor").modulate = Color.WHITE
    rig = pane.get_node("Harbor/PaperWind")
    rig.set_process(false)
    rig.set_process_input(false)
    rig._t = 0.0
    rig._cursor = rig.INVALID
    rig._look = Vector2.ZERO
    rig._flight = -10.0
    rig._wink = -10.0
    rig._gust = -10.0
    rig._focus = Vector3.ZERO
    rig._flip = false
    rig._fire.clear_wake()
    rig._fit()
    normal = rig.transform
    for f in 109:
        rig.tick(1.0/fps)
    var center: Vector2 = rig._figure.transform * rig._head.transform * Vector2(1146.,162.)
    camera = Transform2D(0.0,Vector2(4.6,4.6),0.0,Vector2(v.size)/2.0-center*4.6)
    if args[0] == "proof":
        await snap("full")
        v.size = Vector2i(884,582)
        camera = Transform2D(0.0,Vector2(3.1,3.1),0.0,Vector2(v.size)/2.0-center*3.1)
        rig.transform = camera
        await snap("head")
        for setting in [[0.48,0.48,"half"],[1.,1.,"closed"],[1.,0.,"wink1"],[0.,1.,"wink2"]]:
            rig._eyes.pose(setting[0],setting[1],Vector2.ZERO)
            await snap(setting[2])
        for look in [Vector2(-.9,.35),Vector2(.9,-.35)]:
            rig._eyes.pose(0.0,0.0,look)
            await snap("west" if look.x<0 else "east")
    elif args[0] == "layers":
        v.size = Vector2i(872,458)
        var anchor := Vector2(1138.,219.)
        for layer in [rig._head,rig._back]:
            var plate := Sprite2D.new()
            plate.centered = false
            plate.texture = layer.texture
            plate.texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR
            plate.transform = Transform2D(0.,Vector2(4.3,4.3),0.,Vector2(v.size)/2.0-anchor*4.3)
            v.add_child(plate)
            await snap(layer.name)
            plate.hide()
    elif args[0] == "joins":
        # Simulate full-size input first. Zoom with a viewport canvas transform,
        # so the paper boat, pointer tracking and cloth still share coordinates.
        var anchor := Vector2(1151.,206.)
        for f in 310:
            if f == 10:
                tap(rig._head.transform * Vector2(1138.,181.),2)
            if f == 80:
                tap(rig._skiff.position,1)
            if f == 240:
                tap(rig._wing.transform*Vector2(1374,350),3)
            rig.tick(1.0/fps)
            if f in [0,24,28,107,179,268]:
                v.size = Vector2i(850,594)
                var neck: Vector2 = rig._figure.transform * rig._back.transform * anchor
                camera = Transform2D(0.,Vector2(3.45,3.45),0.,Vector2(v.size)/2.0-neck*3.45)
                rig.transform = camera
                await snap("neck-%03d"%f)
                v.size = full_size
                rig.transform = normal
    elif args[0] == "sample" or args[0] == "film":
        rig.transform = normal
        await animate(args[0] == "film")
    else:
        printerr("Unknown mode")
        quit(2)
        return
    print("PORTRAIT_OK ",args[0]," ",tags)
    quit()

func snap(title: String) -> void:
    await RenderingServer.frame_post_draw
    var frame := v.get_texture().get_image()
    expect(frame!=null and frame.get_size()==v.size,"Render dimensions")
    expect(frame.save_png(out.path_join(title+".png"))==OK,"Could not save "+title)
    tags.append(title)

func tap(point: Vector2, expected: int) -> void:
    var pixel: Vector2 = rig._figure.get_global_transform_with_canvas()*point
    rig._cursor = pixel
    expect(rig.react(pixel)==expected,"Unexpected response at "+str(point))

func animate(record: bool) -> void:
    var movie := StreamPeerTCP.new()
    if record:
        # The local encoder accepts only this render on a temporary loopback port.
        # Keep no multi-gigabyte raw frame files and never contact a remote host.
        var port := int(OS.get_environment("LIUBAI_RECORD_PORT"))
        if port < 1024 or movie.connect_to_host("127.0.0.1",port)!=OK:
            printerr("Missing local encoder")
            quit(1)
            return
        var deadline := Time.get_ticks_msec()+5000
        while movie.get_status()==StreamPeerTCP.STATUS_CONNECTING and Time.get_ticks_msec()<deadline:
            OS.delay_msec(3)
            movie.poll()
        if movie.get_status()!=StreamPeerTCP.STATUS_CONNECTED:
            printerr("Encoder did not accept connection")
            quit(1)
            return
    for f in 420:
        if f == 34 or f == 353:
            tap(rig._head.transform*Vector2(1138,181),2)
        if f == 99:
            tap(rig._skiff.position,1)
        if f == 257:
            tap(rig._wing.transform*Vector2(1374,350),3)
        if f == 65 or f == 304 or f == 388:
            rig._cursor = rig.INVALID
        rig.tick(1.0/fps)
        if record:
            await RenderingServer.frame_post_draw
            var shot := v.get_texture().get_image()
            shot.convert(Image.FORMAT_RGB8)
            if movie.put_data(shot.get_data())!=OK:
                printerr("Dropped frame ",f)
                quit(1)
                return
        elif f in [0,45,74,111,179,232,280,364,415]:
            await snap("harbor-%03d"%f)
    if record:
        movie.disconnect_from_host()
        tags.append("420 frames")

