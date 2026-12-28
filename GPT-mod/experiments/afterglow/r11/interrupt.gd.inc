# Inserted into a private copy of preview.gd, never shipped in the mod.
func check_greetings() -> void:
    build_stage()
    var scene=rig.get_node("InkLandscape")
    var cuts:=0
    var touches:=0
    var stale:=0
    var worst:=0.
    for rate:int in [30,60,120,144]:
        var delta:=1./rate
        scene.clear_landscape()
        trigger("Idle")
        run_for(.2,delta)
        rig.cue_scenery(65536)
        var last:=false
        var visits:=0
        for f in int(rate*9.5):
            tick(delta)
            if scene.touch>.999:
                if not last:visits+=1
                last=true
                scene.compose()
                var gap:float=scene.fingers.distance_to(scene.offering)
                worst=maxf(worst,gap)
                touches+=1
                check(gap<6.,"Palm missed on repeated idle at "+str(rate))
            else:last=false
        check(visits==2,"Unexpected greeting count at "+str(rate))
        for clip in ["Attack","Guard","Tail","Combo","Cast","Hit","PowerUp"]:
            for onset:float in [.79,1.35,1.93]:
                scene.clear_landscape()
                trigger("Idle")
                run_for(.2,delta)
                rig.cue_scenery(198400)
                run_for(onset,delta)
                check(scene.touch>.02,"No greeting to interrupt")
                trigger(clip)
                tick(delta)
                check(rig._name==clip and scene.touch==0.,"Late interrupt "+clip)
                run_for(.25,delta)
                scene.compose()
                scene.fore._begin()
                scene.fore._watcher(true)
                check(scene.front_join.distance_to(scene.fore.front_join)<.001,"Joint lost "+clip)
                rig.cue_scenery(0)
                run_for(.8,delta)
                if scene.fore.visible or scene.moving or scene.touch>.001:stale+=1
                cuts+=1
    check(stale==0,"Stale greeting or tail")
    print("CONTACT_OK ",JSON.stringify({"interrupts":cuts,"touch_samples":touches,"max_gap":worst,"stale":stale}))
