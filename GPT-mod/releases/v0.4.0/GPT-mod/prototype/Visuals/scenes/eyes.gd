extends Node2D
## Sibling of the portrait's head. Both layers use the original painting's
## pixel coordinates and the same transform. Left and right are screen sides.
const PORTRAIT: Texture2D = preload("res://Liubai/art/world/select.png")
const LIDS: Shader = preload("res://Liubai/scenes/eyes.gdshader")
const PATCHES := [Rect2(1076, 159, 45, 39), Rect2(1128, 136, 56, 42)]

var _paint := ShaderMaterial.new()

func _init() -> void:
    _paint.shader = LIDS
    material = _paint
    texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR
    visible = false

func pose(left: float, right: float, look: Vector2) -> void:
    var lids := Vector2(left, right).clampf(0.0, 1.0)
    var gaze := look.clampf(-1.0, 1.0)
    visible = lids != Vector2.ZERO or not gaze.is_zero_approx()
    if visible:
        _paint.set_shader_parameter("lids", lids)
        _paint.set_shader_parameter("gaze", gaze)

func _draw() -> void:
    for area in PATCHES:
        draw_texture_rect_region(PORTRAIT, area, area)
