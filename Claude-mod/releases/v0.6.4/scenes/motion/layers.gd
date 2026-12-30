extends RefCounted
## Attach to a single actor. Takes blended poses in local space, independently of
## the game clock. All script paths are relative; no singleton or global class.
const Rotor = preload("chain.gd")
const Patch = preload("skin.gd")
var chains: Dictionary = {}
var meshes: Dictionary = {}
var current: Dictionary = {}
var last_time := -1.0
var last_clip := ""
var visible_slots: Dictionary = {}

func _init(config: Dictionary, pieces: Dictionary) -> void:
    for link in config.links:
        var slot := int(link[0])
        chains[slot] = Rotor.new(link[1])
        visible_slots[slot] = bool(link[2])
    for name in config.meshes:
        if not pieces.has(name):
            continue
        var piece: Array = pieces[name]
        var patch = Patch.new(config.meshes[name],piece[1],piece[2],piece[0].get_size())
        if patch.ready:
            meshes[name] = patch

func stop() -> void:
    last_time = -1.0
    current.clear()
    for chain in chains.values():
        chain.active = false

func pose(layers: Array, clip: String, at_ms: float, duration_ms: float, looping: bool,
        restarted: bool, extras: bool) -> void:
    var step := at_ms-last_time
    if last_time < 0.0:
        step = -1.0
    elif restarted or clip != last_clip:
        step = at_ms
    elif looping and step < -0.01 and last_time > duration_ms-150.0:
        step += duration_ms
    last_time = at_ms
    last_clip = clip
    current.clear()
    for slot in chains:
        var driver = chains[slot]
        var layer: Array = layers[slot]
        var key: String = layer[0]
        if (visible_slots[slot] and not extras) or layer[6] <= 0.001 or not meshes.has(key):
            driver.active = false
            current.erase(key)
            continue
        driver.advance(Vector2(layer[1],layer[2]),layer[3],step*0.001)
        current[key] = driver.angles

func draw_layer(item: RID, key: String, texture: RID, tint: Color, side := 0) -> bool:
    if not current.has(key):
        return false
    var patch = meshes[key]
    if side != 0 and patch.front.is_empty():
        return false
    patch.skin(current[key])
    patch.paint(item,texture,tint,side)
    return true

func draw_fold(item: RID, key: String, texture: RID, tint: Color, angles: Vector2) -> bool:
    if not meshes.has(key):
        return false
    var patch = meshes[key]
    patch.skin(angles)
    patch.paint(item,texture,tint)
    return true
