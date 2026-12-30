extends Node2D

# The set belongs to this particular copy of the character. Never parent props to
# a moving wrist. Hit reactions and queued plays do not reset the scenery clock.
const Ink := preload("res://ClaudeLady/scenes/filigree.gd")
const Gallery := preload("res://ClaudeLady/scenes/salon.gd")
var brush := Ink.new(self)
var painted:=false
var powers:=0
var compact:=false
var entries:Dictionary={}
var layers:Dictionary={}
var order:Array[String]=[]
var visibility:Dictionary={}
var wait_for:Dictionary={}
var responses:Dictionary={}
var variants:Dictionary={}
var stage_fade:=1.
var quiet:=1.
var needs_redraw:=true
@onready var solo=$"../Dancer"
@onready var foil=$"../Petals"

func _ready() -> void:
    process_priority=2
    texture_filter=CanvasItem.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS

func clear_stage() -> void:
    powers=0
    order.clear()
    entries.clear()
    wait_for.clear()
    responses.clear()
    visibility.clear()
    variants.clear()
    stage_fade=1.
    quiet=1.
    if solo:solo.night=false
    needs_redraw=true
    queue_redraw()

func has_code(key:String) -> bool:
    var i:int=solo.book.powers.find(key)
    return i>=0 and (powers & (1<<i))!=0

func push(key:String,age:float) -> void:
    order.erase(key)
    order.append(key)
    entries[key]=age
    visibility[key]=0.
    needs_redraw=true

func set_powers(value:int,small:=false) -> void:
    compact=small
    if solo.book.is_empty():return
    if powers==value:return
    powers=value
    for key:String in solo.book.powers:
        if has_code(key):
            wait_for.erase(key)
            if not entries.has(key):push(key,2.4)
        elif entries.has(key) and not wait_for.has(key):
            wait_for[key]=0.
    if has_code("R26") and not wait_for.has("R26") and float(entries.get("R26",2.4))>=2.4:solo.night=true
    needs_redraw=true

func enter(key:String) -> void:
    if not solo.book.powers.has(key):return
    push(key,0.)
    if not has_code(key):wait_for[key]=1.48
    if key=="R26":solo.night=true

func respond(key:String,kind:=0) -> void:
    if not solo.book.powers.has(key):return
    if not entries.has(key):
        if not has_code(key):return
        push(key,2.4)
    if not responses.has(key) or float(responses[key])>.18:
        responses[key]=0.
    variants[key]=kind
    # An older power can fire on the same play that installs a new one. Keep
    # that entrance legible. Later responses are free to reclaim the position.
    needs_redraw=true
    for newer in range(order.size()-1,order.find(key),-1):
        var other:=order[newer]
        if entries[other]<1.62 and solo.book.positions[other]==solo.book.positions[key]:
            return
    order.erase(key)
    order.append(key)

func _process(delta:float) -> void:
    if not solo or solo.book.is_empty():return
    var active:bool=solo.appointment or solo.signature=="tower"
    if not entries.is_empty():
        advance(delta)
        active=true
    if active or painted or needs_redraw:queue_redraw()
    painted=active
    needs_redraw=false

func advance(delta:float) -> void:
    var dt:=maxf(0.,delta)
    var hidden:bool=solo.action=="Dead" or solo.fallback.visible
    var moving:bool=solo.action in ["Attack","Guard","Cast","Seal","Hit"]
    stage_fade=move_toward(stage_fade,0. if hidden else 1.,dt*6.4)
    quiet=move_toward(quiet,.32 if moving else 1.,dt*(10. if moving else 3.8))
    var used:=0
    var newest:=""
    for i in range(order.size()-1,-1,-1):
        var key:=order[i]
        var age:float=entries[key]+dt
        if age>=6.4:age=2.4+fposmod(age-2.4,4.)
        entries[key]=age
        if wait_for.has(key):
            wait_for[key]-=dt
            if wait_for[key]<=-.24:
                wait_for.erase(key)
                entries.erase(key)
                visibility.erase(key)
                responses.erase(key)
                variants.erase(key)
                order.remove_at(i)
                if key=="R26":solo.night=false
                continue
        if responses.has(key):
            responses[key]+=dt
            if responses[key]>=1.4:
                responses.erase(key)
                variants.erase(key)
        if age<2.12 and newest=="":newest=key
        var slot:int=1<<int(solo.book.positions[key])
        var present:bool=not wait_for.has(key) or wait_for[key]>0.
        var show:bool=present and (used & slot)==0
        if show:used|=slot
        var amount:=1. if show else 0.
        if key!=newest and newest!="":amount*=.49 if key=="R26" else .28
        visibility[key]=move_toward(visibility[key],amount,dt*(7.2 if show else 8.2))

func scenery(surface:CanvasItem,top:bool) -> void:
    if entries.is_empty() or solo.frame.is_empty() or stage_fade<=.01:return
    if not layers.has(top):layers[top]=Gallery.new(surface,solo.book.props)
    var canvas=layers[top]
    var scale_down:=.89 if compact else 1.
    # Zoom the scene within this player's lane only. Overlay is not a control.
    canvas.lane=scale_down
    for key in order:
        var val:float=visibility[key]*stage_fade
        if val<.014:continue
        var a:float=val*(.40+.60*quiet if key=="R26" else quiet)
        canvas.play(key,entries[key],false,top,0,a)
    for key in responses:
        if not entries.has(key):continue
        var value:float=visibility[key]*stage_fade
        if value>.014:canvas.play(key,responses[key],true,top,variants[key],value*(.78+.22*quiet))
    canvas.flush()

func _draw() -> void:
    if not painted or solo.frame.is_empty():return
    scenery(self,false)
    if solo.appointment or solo.signature=="tower":
        var hip:Array=solo.frame[0][9]
        brush.behind(solo.signature,solo.at,Vector2(hip[1],hip[2]),solo.appointment)
