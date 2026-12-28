extends Node2D

# The host still owns AnimationPlayer, action speed and interruptions. Every
# piece is sampled from that clock. This script never advances combat time.
const SCORE_PATH := "res://ClaudeLady/scenes/score.json"
const SHEETS := "res://ClaudeLady/art/rig/"
const BLEND_MS := 72.
static var score: Dictionary = {}
var pieces := {}
var frame: Array = []
var previous: Array = []
var action := ""
var at := 0.
var tip := Vector2.ZERO
var night := false
@onready var player: AnimationPlayer = $"../../AnimationPlayer"
@onready var fallback: Sprite2D = $"../Silhouette"
@onready var shadow: Sprite2D = $"../Shadow"

func _ready() -> void:
    if score.is_empty():
        var parsed = JSON.parse_string(FileAccess.get_file_as_string(SCORE_PATH))
        if not (parsed is Dictionary and parsed.has("regions") and parsed.has("clips")):
            return
        score = parsed
    var textures := {}
    for key: String in score.regions:
        var region: Array = score.regions[key]
        var sheet: String = region[0]
        if not textures.has(sheet):
            var source := load(SHEETS + sheet + ".png") as Texture2D
            if source == null or source.get_size() != Vector2(1254, 1254):
                return
            textures[sheet] = source
        var box := Rect2(region[1], region[2], region[3], region[4])
        var local := Rect2(box.position - Vector2(region[5], region[6]), box.size)
        pieces[key] = [textures[sheet], local, box]
    texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS
    fallback.visible = false
    # Read after the player's animation mixer and before the dial/VFX pass.
    process_priority = 1
    show_pose("Idle", 0.)

func _blend(a: Array, b: Array, t: float) -> Array:
    var layers := []
    for n in a[0].size():
        var x: Array = a[0][n]
        var y: Array = b[0][n]
        var out: Array = (x if t < .5 else y).duplicate()
        # A different hand/prop has a different authored pivot and wrist angle.
        for j in range(1, 7 if x[0] == y[0] else 3):
            out[j] = lerpf(x[j], y[j], t)
        layers.append(out)
    return [layers, lerpf(a[1], b[1], t), lerpf(a[2], b[2], t), lerpf(a[3], b[3], t)]

func show_pose(label: String, ms: float) -> void:
    if fallback.visible or not score.clips.has(label):
        return
    var data: Dictionary = score.clips[label]
    if label != action or (ms < at and label not in ["Idle", "Relaxed"]):
        previous = frame
        action = label
        if label == "Nightingale":
            if not night and not previous.is_empty():
                # Idle contains invisible wing layers. Don't blend their full
                # opacity into the first frame of the transformation.
                previous = previous.duplicate(true)
                for n in [0, 1, 2, 14]:
                    previous[0][n][6] = 0.
            night = true
    at = clampf(ms, 0., data.ms)
    var cells: Array = data.frames
    var pos := at / float(data.ms) * (cells.size() - 1)
    var left := mini(floori(pos), cells.size() - 2)
    frame = _blend(cells[left], cells[left + 1], pos - left)
    if not previous.is_empty() and at < BLEND_MS:
        frame = _blend(previous, frame, smoothstep(0., BLEND_MS, at))
    else:
        previous = []
    tip = Vector2(frame[1], frame[2])
    shadow.position = Vector2(frame[3] - 8., -2.)
    self_modulate = fallback.modulate
    queue_redraw()

func _process(_delta: float) -> void:
    if not is_visible_in_tree() or fallback.visible:
        return
    if player.is_playing():
        show_pose(player.current_animation, player.current_animation_position * 1000.)
    elif action == "Dead" and at < float(score.clips.Dead.ms):
        show_pose("Dead", score.clips.Dead.ms)

func _draw() -> void:
    if frame.is_empty():
        return
    for n in frame[0].size():
        if not night and (n < 3 or n == 14):
            continue
        var l: Array = frame[0][n]
        if l[6] <= .001:
            continue
        var piece: Array = pieces[l[0]]
        draw_set_transform(Vector2(l[1], l[2]), l[3], Vector2(l[4], l[5]))
        draw_texture_rect_region(piece[0], piece[1], piece[2], Color(1., 1., 1., l[6]))
    draw_set_transform(Vector2.ZERO)
