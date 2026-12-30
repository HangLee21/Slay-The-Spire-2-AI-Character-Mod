extends Node2D

const Ink := preload("res://ClaudeLady/scenes/filigree.gd")
var brush := Ink.new(self)
var stamp := ""
var deflected := false
var progress := 0.
func _process(delta: float) -> void:
    progress += delta/(.24 if deflected else .305)
    if progress>=1.: queue_free()
    else: queue_redraw()
func _draw() -> void:
    brush.hit(stamp,progress,deflected)
