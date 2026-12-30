extends "res://ClaudeLady/scenes/dancer.gd"

# All positions come from the same AnimationPlayer as the host. Pending signals
# are per actor, single use, and cannot turn a later unrelated cast into a duet.
static var book: Dictionary = {}
var pending := ""
var expected := ""
var fresh := 0.0
var armed := false
var signature := ""
var step := ""
var appointment := false
var gilded := false
var next_date := false
var next_gold := false
var guarded := false
var raised := 0.
var blend_time := 82.
var encore := false
var linger := ""
var after_start := 0.
var destination := Vector2.ZERO
var next_destination := Vector2.ZERO

func _ready() -> void:
    if book.is_empty():
        book = JSON.parse_string(FileAccess.get_file_as_string("res://ClaudeLady/scenes/fan.json"))
    super._ready()
    _cache_hair()
    _dress()
    _rig()
    player.animation_started.connect(_start)

func set_guarded(value: bool) -> void:
    guarded = value

func cue_card(code: String, clip: String, due: bool, plus: bool, held: bool, local_end:=Vector2.ZERO) -> void:
    next_destination = local_end if local_end.is_finite() and local_end.length() < 2400. else Vector2.ZERO
    set_guarded(held)
    pending = book.cards.get(code, "")
    expected = clip
    next_date = due
    next_gold = plus
    fresh = .75

func _start(label: StringName) -> void:
    if label not in [&"Idle", &"Relaxed"]:
        armed = true

func _sample(data: Dictionary, ms: float) -> Array:
    var cells: Array = data.frames
    var pos := clampf(ms / float(data.ms), 0., 1.) * (cells.size() - 1)
    var left := mini(floori(pos), cells.size() - 2)
    return _blend(cells[left], cells[left+1], pos-left)

func _take(label: String) -> void:
    armed = false
    var match_card := label == expected and fresh > 0. and not pending.is_empty()
    signature = pending if match_card else ""
    appointment = match_card and next_date
    gilded = match_card and next_gold
    destination = next_destination if match_card else Vector2.ZERO
    step = book.steps.get(signature,"")
    if step == "Fold" and guarded:
        step = "Refold"
    if label not in ["Idle","Relaxed"]:
        pending = ""
        fresh = 0.
    previous = frame
    blend_time = 105. if label in ["Attack","Guard","Cast","Idle","Relaxed"] else BLEND_MS
    if not previous.is_empty() and absf(previous[0][9][1]) > 34.:
        blend_time = 144.
    encore = label == "Nightingale" and night
    if label == "Nightingale" and not night:
        if not previous.is_empty():
            previous = previous.duplicate(true)
            for n in [0,1,2,14]:
                previous[0][n][6] = 0.
        night = true
    action = label
    if label not in ["Idle","Relaxed"]:
        linger = signature if book.follow.has(signature) else ""
        after_start = float(score.clips[label].ms)
    if match_card and book.powers.has(signature):$"../Reverie".enter(signature)

# A continuation is part of this character's idle, with no animation queued.
# A hit, another action, a guard, or loss of this power cancels the gesture.
func _after_cast() -> void:
    var decor=$"../Reverie"
    if guarded or raised>.001 or not decor.entries.has(linger):
        linger=""
        return
    var data:Dictionary=book.clips[book.follow[linger]]
    var stamp:float=float(decor.entries[linger])*1000.-after_start
    if stamp>=float(data.ms) or decor.wait_for.get(linger,1.)<=0.:
        linger=""
        return
    if stamp<=0.:return
    var weight:=smoothstep(0.,127.,stamp)*(1.-smoothstep(data.ms-184.,data.ms,stamp))
    frame=_blend(frame,_sample(data,stamp),weight)

func show_pose(label: String, ms: float) -> void:
    if fallback.visible or not score.clips.has(label):
        return
    var loop := label in ["Idle","Relaxed"]
    var restart := action != label or armed or (not loop and ms < at - .01)
    if restart:
        _take(label)
    var data: Dictionary = score.clips[label] if step == "" else book.clips[step]
    at = clampf(ms,0.,data.ms)
    frame = _sample(data,at)
    if encore and at<535.:
        # The wing layers are already visible during a repeated transformation.
        for n in [0,1,2,14]:
            frame[0][n][6]=maxf(frame[0][n][6],1.-smoothstep(436.,532.,at))
    if loop and not linger.is_empty():_after_cast()
    # Hold the fan only while there is real Block, then open the stance again.
    if loop and raised > .001:
        frame = _blend(frame,_sample(book.clips.Shelter,at * 5350. / float(data.ms)),smoothstep(0.,1.,raised))
    if step in ["Fold","Refold"] and not guarded and at > 290.:
        frame = _blend(frame,_sample(score.clips.Idle,0.),smoothstep(290.,456.,at))
    if not previous.is_empty() and at < blend_time:
        var target := frame
        frame = _blend(previous,target,smoothstep(0.,blend_time,at))
        # Restore foot contact before the upper body finishes settling.
        if loop and blend_time > BLEND_MS:
            for i in [4,5]:
                frame[0][i] = target[0][i].duplicate()
                for j in range(1,7):
                    frame[0][i][j] = lerpf(previous[0][i][j],target[0][i][j],smoothstep(0.,BLEND_MS,at))
    else:
        previous = []
    tip = Vector2(frame[1],frame[2])
    shadow.position = Vector2(frame[3]-8.,-2.)
    self_modulate = fallback.modulate
    if motion != null:
        motion.pose(frame[0],label,at,float(data.ms),loop,restart,night)
    queue_redraw()

func _process(delta: float) -> void:
    if not is_visible_in_tree() or fallback.visible:
        if motion != null: motion.stop()
        return
    raised = move_toward(raised,1. if guarded else 0.,delta*6.8)
    super._process(delta)
    fresh = maxf(0.,fresh-delta)

const Layers = preload("res://ClaudeLady/scenes/motion/layers.gd")
const ATLAS := "res://ClaudeLady/scenes/motion/atlas.json"
static var atlas: Dictionary = {}
var motion

func _rig() -> void:
    if fallback.visible or pieces.is_empty() or costume.is_empty():
        return
    if atlas.is_empty():
        var config = JSON.parse_string(FileAccess.get_file_as_string(ATLAS))
        if not (config is Dictionary and config.has("links") and config.has("meshes")):
            return
        atlas = config
    var measured := pieces.duplicate()
    measured["sleeve"] = costume["sleeve"]
    motion = Layers.new(atlas,measured)
    if not frame.is_empty():
        motion.pose(frame[0],action,at,float(score.clips[action].ms),true,false,night)

# The crown and face keep their original slot. Only the long hair in slot 3
# crosses the near wing. Negative slots select two pieces of that same cel.
const HAIR_EDGES := {"locks":[[0,252],[130,250],[160,228],[185,219],[215,219],[227,237],[232,241],[247,243],[261,242],[276,239],[290,236],[305,229],[321,221],[333,211],[343,198],[350,181],[354,170],[367,157],[382,145],[406,123],[423,93],[439,112],[425,129],[410,138],[393,149],[379,160],[369,171],[363,184],[360,193],[353,206],[346,215],[343,224],[347,233],[354,239],[368,245],[380,249],[393,257],[403,269],[416,278],[434,278],[454,269],[485,253],[577,218]],"wind":[[0,225],[95,227],[151,230],[176,221],[213,209],[238,197],[257,190],[284,188],[314,193],[333,199],[359,209],[388,220],[412,222],[436,218],[452,211],[474,201],[488,188],[507,165],[523,146],[544,126],[564,117],[573,145],[567,159],[560,175],[549,193],[544,210],[545,218],[552,229],[568,237],[586,238],[600,233],[622,229],[669,219]]}
const WING_ORDER := [0,1,-1,2,-2,4,5,6,7,8,9,10,11,12,13,14]
static var hair_meshes: Dictionary = {}

func _hair_arrays(key: String, front: bool) -> Array:
    var piece: Array = pieces[key]
    var rect: Rect2 = piece[1]
    var source: Rect2 = piece[2]
    var line := PackedVector2Array()
    for pt in HAIR_EDGES[key]:
        line.append(Vector2(pt[0],pt[1]))
    # Both patches share every junction. They cover the original rectangle once.
    var end_y := rect.size.y if front else 0.
    line.append(Vector2(rect.size.x,end_y))
    line.append(Vector2(0.,end_y))
    var faces := Geometry2D.triangulate_polygon(line)
    var vertices := PackedVector2Array()
    var coords := PackedVector2Array()
    var size: Vector2 = piece[0].get_size()
    for offset in line:
        vertices.append(rect.position+offset)
        coords.append((source.position+offset)/size)
    var arrays := []
    arrays.resize(Mesh.ARRAY_MAX)
    arrays[Mesh.ARRAY_VERTEX]=vertices
    arrays[Mesh.ARRAY_TEX_UV]=coords
    arrays[Mesh.ARRAY_INDEX]=faces
    return arrays

func _cache_hair() -> void:
    if not hair_meshes.is_empty() or pieces.is_empty():
        return
    for key: String in HAIR_EDGES:
        var pair := []
        for front in [false,true]:
            var arrays := _hair_arrays(key,front)
            if arrays[Mesh.ARRAY_INDEX].is_empty():
                return
            var patch := ArrayMesh.new()
            patch.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES,arrays)
            pair.append(patch)
        hair_meshes[key]=pair

func _layers_hair(cells: Array) -> bool:
    return night and cells.size()==15 and cells[2][6]>.001 and hair_meshes.has(cells[3][0])

# Cached costume pages. Registered on the same skeleton as the original rig.
# Signed elbow bend and wrist follow-through are interpolated before positions.
const ARM := {"sizes":{"palm":[1254,1254],"cape":[1254,1254],"fob":[1024,1536]},"cells":{"leftCuff":["palm",43,0,1104,445,258,228],"softHand":["palm",43,450,550,804,393,539],"openHand":["palm",647,450,565,804,868,539],"blouse":["cape",0,0,626,672,362,515],"sleeve":["cape",668,0,586,672,880,130],"mantle":["cape",0,735,656,490,329,895],"watchHand":["fob",144,96,682,1230,543,276]},"blouseScale":0.116,"mantleScale":0.072,"mantleAngle":0.36,"mantleBack":3.7,"elbow":[55,369],"wrist":[731,0],"forearm":33.0,"handScale":{"softHand":0.0308,"openHand":0.032,"watchHand":0.0196},"handAxis":{"softHand":1.8500490071139892,"openHand":1.5795229730548683,"watchHand":1.7243853009703975},"cuffScale":0.04514363885088919,"turnAt":-4.0,"light":{"cloth":[0.856,0.839,0.907],"skin":[0.911,0.878,0.954]}}
const FOREARM := {"shield":-0.17237920939636953,"fan":-0.19142548152534322,"timepiece":-0.1811966823292414,"invite":-0.144033803488995,"point":0.01408357582286019,"stamp":0.008733402408426605}

var costume: Dictionary = {}

func _dress() -> void:
    if fallback.visible:
        return
    var pages:={}
    for name: String in ARM.sizes:
        var expected: Array=ARM.sizes[name]
        var src:=load(SHEETS+name+".png") as Texture2D
        if src==null or src.get_size()!=Vector2(expected[0],expected[1]):
            fallback.visible=true
            frame=[]
            return
        pages[name]=src
    for key: String in ARM.cells:
        var r: Array=ARM.cells[key]
        var box:=Rect2(r[1],r[2],r[3],r[4])
        costume[key]=[pages[r[0]],Rect2(box.position-Vector2(r[5],r[6]),box.size),box]

func _at(cell: Array) -> Vector2:
    return Vector2(cell[1],cell[2])

func _elbow(upper: Array) -> Vector2:
    return _at(upper)+Vector2(ARM.elbow[0]*upper[4],ARM.elbow[1]*upper[5]).rotated(upper[3])

func _wrist(cuff: Array) -> Vector2:
    return _at(cuff)+Vector2(ARM.wrist[0]*cuff[4],ARM.wrist[1]*cuff[5]).rotated(cuff[3])

func _blend(a: Array,b: Array,t: float) -> Array:
    var pose=super._blend(a,b,t)
    var cells: Array=pose[0]
    for socket in [6,12]:
        var pt:=_elbow(cells[socket])
        cells[socket+1][1]=pt.x
        cells[socket+1][2]=pt.y
    # A paper fan and an open palm have different painted cuff directions.
    # Blend the anatomical axis, including across a change of sprite.
    var before: Array=a[0][13]
    var after: Array=b[0][13]
    var active: Array=cells[13]
    active[3]=lerpf(before[3]+FOREARM[before[0]],after[3]+FOREARM[after[0]],t)-FOREARM[active[0]]
    for k in [7,8]:
        cells[7][k]=lerpf(a[0][7][k],b[0][7][k],t)
    # On a cancellation the fan returns before the left wrist reappears.
    # Both bones rotate together, maintaining length and elbow flexion.
    if t>0. and t<1. and a[0][13][0]=="timepiece" and b[0][13][0]!="timepiece":
        var top: Array=cells[6]
        var cuff: Array=cells[7]
        var reach: float=_wrist(cuff).x-cells[9][1]
        var pulse:=smoothstep(0.,.36,t)*smoothstep(0.,.5,1.-t)
        var ease:=clampf((reach-24.)/65.,0.,.31)*pulse
        top[3]+=ease
        cuff[3]+=ease
        cuff[7]-=.8*ease
        var pivot:=_elbow(top)
        cuff[1]=pivot.x
        cuff[2]=pivot.y
    return pose

# The right-hand timepiece is painted into its sprite, including its lid.
# Select one owner from the resolved frame, including interrupted gestures.
func _hand_key(wrist: Vector2,cells: Array) -> String:
    if cells[13][0]!="timepiece":
        return "watchHand"
    return "openHand" if wrist.x-cells[9][1]<ARM.turnAt else "softHand"

# Only the painted grip follows this projection. Keep the arm and ownership
# decision on the unmodified wrist socket, including on an interrupted cast.
const GRIP := {"inset":5.6,"gain":0.62,"free":4.0,"knee":3.5,"behind":21.0,"clear":36.0}

func _watch_pose(wrist: Vector2, cells: Array) -> Vector3:
    var sleeve: Array=cells[7]
    var forearm: float=sleeve[3]
    var angle: float=forearm+sleeve[7]
    var excess:=maxf(0.,rad_to_deg(float(sleeve[7]))-GRIP.free)
    # Carry the former palm on the backswing and behind the dress. Blend
    # continuously into the new grip only as the loaded hand clears the skirt.
    var show:=smoothstep(GRIP.behind,GRIP.clear,wrist.x-cells[9][1])
    var amount:=GRIP.gain*(excess-GRIP.knee*tanh(excess/GRIP.knee))*show
    # With the guard raised, retain a little more drape under the fan.
    var ease:=lerpf(.84,1.135,smoothstep(36.,55.,rad_to_deg(forearm)))
    var correction:=deg_to_rad(amount*ease)
    if correction>0.000001:
        # Rotate the hand, watch, cord and fingers as one rigid unit about
        # a point covered by the lace, slightly proximal to the artwork pivot.
        var inside:=Vector2.RIGHT.rotated(forearm)*GRIP.inset
        wrist+=inside.rotated(-correction)-inside
        angle-=correction
    return Vector3(wrist.x,wrist.y,angle)

func _ink(key: String,point: Vector2,rot: float,sx: float,sy: float,tint: Color) -> void:
    var piece: Array=costume[key] if costume.has(key) else pieces[key]
    draw_set_transform(point,rot,Vector2(sx,sy))
    if motion != null and motion.draw_layer(get_canvas_item(),key,piece[0].get_rid(),tint):
        return
    draw_texture_rect_region(piece[0],piece[1],piece[2],tint)

func _draw() -> void:
    if frame.is_empty() or not costume.has("leftCuff"):
        return
    var cells: Array=frame[0]
    var split:=_layers_hair(cells)
    for slot: int in WING_ORDER:
        if not night and slot in [0,1,2,14] or not split and slot==-2:
            continue
        var l: Array=cells[3 if slot<0 else slot]
        if l[6]<=.001:
            continue
        var tint:=Color(1.,1.,1.,l[6])
        if slot==6 or slot==7:
            tint=Color(ARM.light.cloth[0],ARM.light.cloth[1],ARM.light.cloth[2],l[6])
        if slot<0 and split:
            draw_set_transform(_at(l),l[3],Vector2(l[4],l[5]))
            if motion != null and motion.draw_layer(get_canvas_item(),l[0],pieces[l[0]][0].get_rid(),tint,-1 if slot==-1 else 1):
                continue
            draw_mesh(hair_meshes[l[0]][-slot-1],pieces[l[0]][0],Transform2D.IDENTITY,tint)
            continue
        if slot==7:
            var wrist:=_wrist(l)
            var key:=_hand_key(wrist,cells)
            var axis: float=l[3]+l[7]
            if key=="watchHand":
                var hold:=_watch_pose(wrist,cells)
                wrist=Vector2(hold.x,hold.y)
                axis=hold.z
            _ink(key,wrist,axis-ARM.handAxis[key],ARM.handScale[key],ARM.handScale[key],
                Color(ARM.light.skin[0],ARM.light.skin[1],ARM.light.skin[2],l[6]))
        if slot==6 or slot==12:
            # Rotate only the fabric hanging past the elbow. The bone stays pinned.
            var axis: float=l[3]+atan2(ARM.elbow[1]*l[5],ARM.elbow[0]*l[4])
            var cuff_angle: float=cells[slot+1][3]
            if slot==12:
                cuff_angle+=FOREARM[cells[13][0]]
            var bend: float=angle_difference(axis,cuff_angle)
            # A folded forearm can cross the signed-angle boundary in the wind-up.
            if bend > PI*.5:
                bend -= TAU
            var fold:=clampf(bend,-2.54,.25)
            draw_set_transform(_at(l),l[3],Vector2(l[4],l[5]))
            if motion == null or not motion.draw_fold(get_canvas_item(),"sleeve",costume.sleeve[0].get_rid(),tint,Vector2(.022*fold,.104*fold)):
                _ink("sleeve",_at(l),l[3],l[4],l[5],tint)
            if slot==12:
                var tilt: float=cells[9][3]
                var sash:=lerpf(tilt,l[3],ARM.mantleAngle)
                _ink("mantle",_at(l)-Vector2(ARM.mantleBack*cells[7][8],0.),sash,ARM.mantleScale,ARM.mantleScale,tint)
            continue
        if slot==9:
            _ink("blouse",_at(l),l[3],ARM.blouseScale,ARM.blouseScale,tint)
            continue
        _ink(l[0],_at(l),l[3],l[4],l[5],tint)
    draw_set_transform(Vector2.ZERO)
