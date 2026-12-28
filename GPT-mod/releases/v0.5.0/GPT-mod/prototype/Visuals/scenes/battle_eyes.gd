extends Node2D
## Add above Crown with its identical transform. All paths refer to the
## upper-left head in joints.png, before rotation, mirroring or downscaling.
const FACE: Shader = preload("res://Liubai/scenes/battle_eyes.gdshader")
const PATCHES := [Rect2(308, 325, 106, 72), Rect2(443, 335, 63, 69),
    Rect2(391, 413, 72, 52)]

var _paint := ShaderMaterial.new()

func _init() -> void:
    _paint.shader = FACE
    material = _paint
    visible = false

func pose(shut: float, speak: float, effort: float) -> void:
    var expression := Vector3(shut, speak, effort).clampf(0.0, 1.0)
    visible = expression != Vector3.ZERO
    if visible:
        _paint.set_shader_parameter("expression", expression)

func _draw() -> void:
    for area in PATCHES:
        draw_rect(area, Color.WHITE)
