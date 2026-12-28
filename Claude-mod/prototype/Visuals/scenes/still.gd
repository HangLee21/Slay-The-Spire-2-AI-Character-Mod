extends Sprite2D

# Merchant and rest site share a sole pivot, independent of the resting pose.
@export var visual_height := 318.
@export var sole := Vector2(.50, .987)
@export var span := .97

func _ready() -> void:
    normal = texture
    process_priority = 1
    centered = false
    offset = -texture.get_size() * sole
    scale = Vector2.ONE * visual_height / (texture.get_height() * span)

# Only a short reaction to a local tap. The original rest/merchant controls
# own focus and all click handling. Never touch the encounter's RNG.
@export var reaction: Texture2D
@export var expression: Texture2D
var thought := 0.
var normal: Texture2D

func _input(event: InputEvent) -> void:
    if event.device == InputEvent.DEVICE_ID_EMULATION or not is_visible_in_tree() or reaction == null or modulate.a < .85:
        return
    var pressed: bool = (event is InputEventMouseButton and event.button_index == MOUSE_BUTTON_LEFT and event.pressed) or (event is InputEventScreenTouch and event.pressed)
    if not pressed:
        return
    var point: Vector2 = get_global_transform_with_canvas().affine_inverse() * event.position
    if not get_rect().has_point(point):
        return
    var player := get_node_or_null("../../AnimationPlayer" if name == "Warmth" else "../AnimationPlayer") as AnimationPlayer
    if player and player.current_animation == "Die":
        return
    thought = 1.45
    texture = reaction
    queue_redraw()

func _process(delta: float) -> void:
    if thought <= 0.:
        return
    var player := get_node_or_null("../../AnimationPlayer" if name == "Warmth" else "../AnimationPlayer") as AnimationPlayer
    if player and player.current_animation == "Die":
        thought = 0.
        texture = normal
        queue_redraw()
        return
    thought = maxf(0., thought - delta)
    if thought > 0.:
        texture = reaction
    elif normal != null:
        texture = normal
    queue_redraw()

func _draw() -> void:
    if thought <= 0. or expression == null:
        return
    var p := 1. - thought / 1.45
    var side := 61. / scale.x
    var spot := Vector2(82., -visual_height + 29. - 12. * p) / scale.x
    draw_texture_rect(expression, Rect2(spot - Vector2.ONE * side * .5, Vector2.ONE * side),
        false, Color(1., 1., 1., minf(1., 4. * sin(PI * p))))
