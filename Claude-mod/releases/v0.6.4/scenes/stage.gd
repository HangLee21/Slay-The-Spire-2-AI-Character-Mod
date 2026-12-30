extends "res://ClaudeLady/scenes/petals.gd"

const Ink := preload("res://ClaudeLady/scenes/filigree.gd")
const Contact := preload("res://ClaudeLady/scenes/contact.gd")
var marks: Array[WeakRef] = []
@onready var decor=$"../Reverie"
var brush := Ink.new(self)
var song_ms:=600.
var rebounds: Array[Dictionary] = []
func _ready() -> void:
    super._ready()
    texture_filter=CanvasItem.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS

func recall(point: Vector2,debuff: bool) -> void:
    if not point.is_finite() or point.length()>=2400. or point==Vector2.ZERO or action=="Dead":return
    for item in rebounds:
        if item.debuff==debuff and item.ms<58. and item.point.distance_to(point)<8.:return
    if rebounds.size()>=4:rebounds.pop_front()
    rebounds.append({"point":point,"ms":0.,"debuff":debuff})
    queue_redraw()

func _afterglow() -> void:
    if action=="Dead" or figure.visible:return
    decor.scenery(self,true)
    for item in rebounds:brush.return_to_sender(item.ms,item.point,item.debuff)

func sing() -> void:
    song_ms=0.
    decor.respond("R26")
    queue_redraw()

func _process(delta: float) -> void:
    super._process(delta)
    for i in range(rebounds.size()-1,-1,-1):
        rebounds[i].ms+=delta*1000.
        if rebounds[i].ms>=470. or action=="Dead":rebounds.remove_at(i)
    song_ms=600. if action=="Dead" else minf(600.,song_ms+delta*1000.)

func impact(code: String,host: Node,world: Vector2,blocked: bool) -> void:
    if not is_instance_valid(host) or not host is CanvasItem or not is_inside_tree():return
    if not host.is_inside_tree() or host.is_queued_for_deletion() or not world.is_finite(): return
    var stage: Transform2D = (host as CanvasItem).get_global_transform()
    if not stage.is_finite() or absf(stage.determinant())<.00001:return
    var sig: String = dancer.book.cards.get(code,"")
    if sig.is_empty():return
    for i in range(marks.size()-1,-1,-1):
        if not is_instance_valid(marks[i].get_ref()):marks.remove_at(i)
    if marks.size()>=12:
        var oldest: WeakRef = marks.pop_front()
        var item = oldest.get_ref()
        if is_instance_valid(item):item.queue_free()
    var mark := Contact.new()
    mark.position = stage.affine_inverse()*world
    # Convert facing as well as position. The VFX parent can be mirrored itself.
    mark.scale.x = -1. if (world.x-global_position.x)*stage.x.x<0. else 1.
    mark.deflected = blocked
    mark.stamp = sig
    host.add_child(mark)
    marks.append(weakref(mark))

func _draw() -> void:
    if figure.visible or dancer.frame.is_empty() or dancer.signature=="":
        super._draw()
        _afterglow()
        return
    if action=="Dead": return
    _dial()
    var hip: Array = dancer.frame[0][9]
    brush.foreground(dancer.signature,dancer.at,Vector2(hip[1],hip[2]),
        dancer.tip,dancer.step=="Refold",dancer.gilded,dancer.destination)
    _afterglow()
