extends SceneTree
# Reuse only the imported images and files that were already validated
# for our preceding trial. Check the rebuilt archive in a fresh engine.
func _init() -> void:
    var args:=OS.get_cmdline_user_args()
    var archive:=PCKPacker.new()
    if not ProjectSettings.load_resource_pack(args[0]) or archive.pck_start(args[1])!=OK:
        quit(1)
        return
    var manifest:Dictionary=JSON.parse_string(FileAccess.get_file_as_string(args[2]))
    var entries:Dictionary={}
    for key:String in manifest:
        var uri:="res://Liubai/"+key
        if key.ends_with(".png"):
            var config:=ConfigFile.new()
            if config.load(uri+".import")!=OK:
                quit(2)
                return
            var cached:String=config.get_value("remap","path","")
            entries[cached]=cached
            entries[uri+".import"]=uri+".import"
        else:
            entries[uri]=args[3] if key=="scenes/place_dragon.gd" else uri
    var keys:=entries.keys()
    keys.sort()
    for uri in keys:
        if archive.add_file(uri,entries[uri])!=OK:
            printerr("Cannot add ",uri)
            quit(3)
            return
    if archive.flush()!=OK:
        quit(4)
        return
    print("REBUILT ",keys.size()," ",FileAccess.get_sha256(args[1]))
    quit()

