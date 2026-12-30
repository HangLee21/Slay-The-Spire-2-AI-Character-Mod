extends RefCounted
## Two serial, damped rotors driven by a moving anchor. Own one chain per
## attachment on each actor. Coordinates are in the actor's local space.
var omega: float
var damping: float
var translation_gain: float
var mix: float
var cap: float
var axis: Vector2
var previous := Vector2.ZERO
var previous_angle := 0.0
var proximal := Vector2.ZERO  # angle, radians per second
var distal := Vector2.ZERO
var angles := Vector2.ZERO
var active := false

func _init(settings: Array) -> void:
    omega = settings[0]
    damping = settings[1]
    translation_gain = settings[2]
    mix = settings[3]
    cap = settings[4]
    axis = Vector2(settings[5],settings[6]).normalized()
    assert(omega > 0.0 and damping > 0.0 and damping < 1.0 and cap > 0.0 and not axis.is_zero_approx())

func reset(point: Vector2, angle: float) -> void:
    previous = point
    previous_angle = angle
    proximal = Vector2(angle,0.0)
    distal = proximal
    angles = Vector2.ZERO
    active = true

# Exact damped oscillator step under a constant target. Midpoint targets follow
# the animated root without relying on the number of _draw calls.
func _step(pair: Vector2, goal: float, w: float, dt: float) -> Vector2:
    var drag := damping*w
    var freq := sqrt(w*w-drag*drag)
    var fall := exp(-drag*dt)
    var c := cos(freq*dt)
    var s := sin(freq*dt)/freq
    var err := pair.x-goal
    return Vector2(goal+fall*(err*(c+drag*s)+pair.y*s),fall*(pair.y*(c-drag*s)-err*w*w*s))

func advance(point: Vector2, angle: float, elapsed: float) -> void:
    if not active or not is_finite(elapsed) or elapsed < 0.0 or elapsed > 0.15:
        reset(point,angle)
        return
    if elapsed < 0.000001:
        return
    var arc := angle_difference(previous_angle,angle)
    var tangent := Vector2(axis.y,-axis.x).rotated(previous_angle+arc*0.5)
    var push := clampf((point-previous).dot(tangent)*translation_gain/elapsed,-0.24,0.24)
    var steps := clampi(ceili(elapsed*120.0-0.0001),1,18)
    var h := elapsed/steps
    for i in steps:
        var goal := previous_angle+arc*((float(i)+0.5)/steps)+push
        var before := proximal.x
        proximal = _step(proximal,goal,omega,h)
        distal = _step(distal,(before+proximal.x)*0.5,omega*0.73,h)
    # Rebase both oscillators when the root crosses the -pi/pi branch.
    var wrap := angle-previous_angle-arc
    proximal.x += wrap
    distal.x += wrap
    angles.x = cap*tanh(mix*(proximal.x-angle)/cap)
    angles.y = cap*tanh(1.10*mix*(distal.x-proximal.x)/cap)
    previous = point
    previous_angle = angle
