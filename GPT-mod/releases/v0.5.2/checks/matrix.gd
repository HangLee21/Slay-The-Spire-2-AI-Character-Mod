extends "res://rig.gd"
const A := ["B01","B03","C01","C03","C06"]
const G := ["B02","B04","C11","C20"]
func run() -> void:
    var argv := OS.get_cmdline_user_args()
    if not mount(argv):
        printerr(errors)
        quit(3)
        return
    player.callback_mode_process = AnimationMixer.ANIMATION_CALLBACK_MODE_PROCESS_MANUAL
    rig.set_process(false)
    var count:=0
    var max_jump:=0.
    for hz in [30,60,120]:
        var dt := 1./float(hz)
        for first in A+G:
            for second in A+G:
                rig.call("cue_ward",false)
                trigger("Idle")
                run_for(.56,dt)
                for code in [first,second]:
                    var act := "Attack" if code in A else "Guard"
                    rig.call("cue_card",code,1,2,true)
                    var head:=at("Crown",HEAD)+rig.position
                    trigger(act)
                    tick(dt)
                    var jump:=head.distance_to(at("Crown",HEAD)+rig.position)
                    max_jump=maxf(jump,max_jump)
                    check(jump<12.,"pose discontinuity "+code)
                    check(not rig.get("_short_keys").is_empty(),"short score not selected "+code)
                    run_for(.087,dt)
                    if act=="Guard":rig.call("cue_ward",true)
                    run_for(.125,dt)
                count+=1
        for act in ["Attack","Guard","Tail","Combo","Cast","PowerUp","Dead","Revive","Idle"]:
            rig.call("cue_card","R01",0,0,false)
            trigger(act)
            tick(dt)
            check(rig.get("_short_keys").is_empty(),"leaked score into "+act)
            run_for(.84,dt)
    if not errors.is_empty():
        printerr(errors.slice(0,5))
        quit(1)
        return
    print("MATRIX_OK pairs=",count," max_first_step=",max_jump)
    quit(0)