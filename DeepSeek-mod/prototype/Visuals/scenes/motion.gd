extends AnimationPlayer

# Animation names are part of the host's character contract. Attach when the
# scene is instantiated, before NCreatureVisuals handles its first trigger.
const BASE := "res://DeepSeekFish/art/motion/"
# (horizontal pivot, sole, design height / texture height).
const ANCHORS := {
    "ready": Vector3(.5, .99, .98),
    "attack": Vector3(.5, .99, .98),
    "guard": Vector3(.5, .99, .98),
    "cast": Vector3(.5, .99, .98),
}
var _library := AnimationLibrary.new()
var _pictures := {}
var _returns: Array[String] = []

func _init() -> void:
    for pose: String in ANCHORS:
        _pictures[pose] = load(BASE + "ready.png")
    var warm := Color(1.06, .98, .93)
    var shine := Color(1.08, 1.32, 1.55)
    var rose := Color(1.62, .47, .31)
    var dim := Color(.63, .41, .33, .82)
    var ashes := Color(.36, .24, .22, .21)
    var white := Color.WHITE
    _clip("Idle", 5350, [[0, "ready", 0, 0, white], [2600, "ready", 0, 0, warm],
        [5350, "ready", 0, 0, white]], true)
    _clip("Relaxed", 3450, [[0, "ready", 0, 0, warm], [1710, "ready", 0, 0, white],
        [3450, "ready", 0, 0, warm]], true)
    _clip("Attack", 535, [[0, "ready", 0, 0, white], [83, "ready", -10, 0, warm],
        [117, "attack", 13, 6, warm], [153, "attack", 69, 14, white],
        [190, "attack", 100, 0, shine], [248, "attack", 105, 0, white],
        [325, "attack", 94, 0, white], [389, "attack", 42, 10, warm],
        [447, "ready", 9, 6, warm], [511, "ready", 0, 0, white]])
    _clip("Guard", 456, [[0, "ready", 0, 0, white], [68, "guard", 2, 0, white],
        [102, "guard", 0, 0, shine], [150, "guard", -7, 0, white],
        [281, "guard", -4, 0, white], [405, "ready", 0, 0, white]])
    for label in ["Cast", "PowerUp"]:
        _clip(label, 600 if label == "PowerUp" else 540, [[0, "ready", 0, 0, white], [85, "cast", 0, 0, warm],
            [180, "cast", 0, 0, shine], [272, "cast", 0, 0, warm],
            [399, "cast", 0, 0, white], [478, "ready", 0, 0, white]])
    _clip("Hit", 320, [[0, "guard", 0, 0, rose], [71, "guard", -23, 9, rose],
        [133, "guard", -25, 0, warm], [206, "guard", -14, 0, white],
        [283, "ready", 0, 0, white]])
    _clip("Dead", 600, [[0, "guard", 0, 0, rose], [82, "guard", -15, 0, dim],
        [369, "guard", -15, 0, dim], [589, "guard", -15, 0, ashes]])
    _clip("Revive", 600, [[0, "guard", -15, 0, ashes], [194, "guard", -15, 0, dim],
        [366, "cast", -2, 0, shine], [475, "cast", 0, 0, warm],
        [557, "ready", 0, 0, white]])
    _clip("Win", 1110, [[0, "ready", 0, 0, white], [196, "cast", 0, 0, warm],
        [314, "cast", 0, 0, shine], [660, "cast", 0, 0, warm],
        [978, "ready", 0, 0, white]])
    _clip("Clang", 592, [[0, "ready", 0, 0, white], [72, "cast", -7, 0, warm],
        [180, "cast", 17, 0, rose], [310, "cast", 15, 0, warm], [519, "ready", 0, 0, white]])
    _clip("BlueWhale", 934, [[0, "ready", 0, 0, white], [75, "cast", -4, 0, warm],
        [180, "cast", 0, 11, shine], [280, "cast", 0, 14, white], [510, "cast", 0, 8, warm],
        [811, "ready", 0, 0, white]])
    add_animation_library("", _library)
    for label in _returns:
        animation_set_next(label, "Idle")
    autoplay = "Idle"

func _track(clip: Animation, path: String, discrete := false) -> int:
    var i := clip.add_track(Animation.TYPE_VALUE)
    clip.track_set_path(i, NodePath("Visuals/" + path))
    if discrete:
        clip.value_track_set_update_mode(i, Animation.UPDATE_DISCRETE)
    return i

func _clip(label: String, duration: int, frames: Array, cycle := false) -> void:
    var clip := Animation.new()
    clip.length = duration * .001
    if cycle:
        clip.loop_mode = Animation.LOOP_LINEAR
    elif label != "Dead":
        _returns.append(label)
    var picture := _track(clip, "Silhouette:texture", true)
    var size := _track(clip, "Silhouette:scale", true)
    var pivot := _track(clip, "Silhouette:offset", true)
    var step := _track(clip, "Silhouette:position")
    var shadow := _track(clip, "Shadow:position")
    var light := _track(clip, "Silhouette:modulate")
    var previous := ""
    for key: Array in frames:
        var time := float(key[0]) * .001
        var pose: String = key[1]
        if pose != previous:
            var image: Texture2D = _pictures[pose]
            var anchor: Vector3 = ANCHORS[pose]
            var ratio := 276. / (anchor.z * image.get_height())
            var sole := Vector2(anchor.x, anchor.y) * image.get_size()
            clip.track_insert_key(picture, time, image)
            clip.track_insert_key(size, time, Vector2.ONE * ratio)
            clip.track_insert_key(pivot, time, -sole)
            previous = pose
        clip.track_insert_key(step, time, Vector2(key[2], -key[3]))
        clip.track_insert_key(shadow, time, Vector2(key[2] - 8, -2))
        clip.track_insert_key(light, time, key[4])
    _library.add_animation(label, clip)
