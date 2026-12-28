extends "res://Liubai/scenes/place_books.gd"

func compose() -> void:
    _panels=0
    _begin()
    if not moving or _stowed or _fade<=.002:return
    _footprint()
    _high_pass()
    _sun_door()
    _citadel()
    _watcher()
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
