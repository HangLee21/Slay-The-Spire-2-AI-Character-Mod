extends SceneTree
## Export only the already packed power icons, at their mounted resolution.
func _init()->void:
    var args:=OS.get_cmdline_user_args()
    if args.size()!=2 or not ProjectSettings.load_resource_pack(args[0],true):
        quit(1)
        return
    DirAccess.make_dir_recursive_absolute(args[1])
    var keys:=["U28","U29","U30","U31","U32","U33","U34","U35","R18","R19","R20","R21","R22","R23","R24","R25","R26","A02","M04"]
    for k in keys:
        var tex:=load("res://Liubai/art/powers-small/"+k+".png") as Texture2D
        if tex==null:
            quit(1)
            return
        var icon:=tex.get_image()
        if icon==null or (icon.is_compressed() and icon.decompress()!=OK) or icon.save_png(args[1].path_join(k+".png"))!=OK:
            quit(1)
            return
    print("ICONS_OK ",keys.size())
    quit()
