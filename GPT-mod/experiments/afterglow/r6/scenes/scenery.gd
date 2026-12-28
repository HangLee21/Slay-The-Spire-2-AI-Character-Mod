extends "res://Liubai/scenes/place_books.gd"

# Same local coordinates and material, separate canvas so that the parapets
# break the outline of the hem without moving the rest of the landscape.
class Gate extends "res://Liubai/scenes/place_shore.gd":
    func _ready() -> void:
        super()
        name="InkRampart"
        show_behind_parent=false
        visible=false

    func _draw() -> void:
        _displaying=true
        _panels=0
        _begin()
        _citadel()
        _commit()
        _displaying=false

var fore:=Gate.new()

func sync_gate() -> void:
    stride=clampf((get_parent() as Node2D).position.x,-26.,164.)
    var active:=moving and not _stowed and visible and _amt(Sign.RAMPART)>.001 and _fade>.002
    if not active:
        if fore.visible:fore.hide()
        return
    fore.transform=transform
    if fore.material!=_paper:fore.material=_paper
    fore._level=_level
    fore._age=_age
    fore._time=_time
    fore._pulse_cool=_pulse_cool
    fore._breath=_breath
    fore._fade=_fade
    fore._dense=_dense
    if not fore.visible:fore.show()
    fore.queue_redraw()

func compose() -> void:
    _panels=0
    _begin()
    if not moving or _stowed or _fade<=.002:return
    _footprint()
    _high_pass()
    _watcher()
    _sun_door()
    # Offline geometry checks collect both planes together.
    if not _displaying:
        _citadel()
    _cloud_breath()
    _ferry()
    _study()
    _scale_mail()
    _reading()
    _wind_reading()

func _draw() -> void:
    _displaying=true
    if moving and not _stowed:
        _paper.set_shader_parameter("age",_time)
        _paper.set_shader_parameter("answer_gold",_pulse_warm)
        _paper.set_shader_parameter("answer_jade",_pulse_cool)
    compose()
    _commit()
    _displaying=false
