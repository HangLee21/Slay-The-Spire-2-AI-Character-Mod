extends SceneTree
## Compare two independent PCKs without mounting them in the same resource cache.
var entries := {}
var bad := []
var pictures := 0

func scan(dir: String) -> void:
    for sub in DirAccess.get_directories_at(dir):
        scan(dir.path_join(sub))
    for name in DirAccess.get_files_at(dir):
        var file := dir.path_join(name)
        var key := file.trim_prefix("res://Liubai/")
        if file.ends_with(".png.import"):
            var meta := ConfigFile.new()
            if meta.load(file) != OK:
                bad.append(key)
                continue
            var ctex: String = meta.get_value("remap","path","")
            var encoded: String = meta.get_value("liubai","imported_sha256","")
            var source: String = meta.get_value("liubai","source_sha256","")
            if source.length()!=64 or encoded.length()!=64 or ctex.is_empty() or FileAccess.get_sha256(ctex)!=encoded:
                bad.append(key)
                continue
            entries[key.trim_suffix(".import")] = [source,encoded]
            pictures += 1
        else:
            entries[key] = FileAccess.get_sha256(file)

func _init() -> void:
    var args := OS.get_cmdline_user_args()
    if args.size()!=3 or args[2] not in ["v038","v039"] or not ProjectSettings.load_resource_pack(args[0],true):
        printerr("PCK mount failed")
        quit(1)
        return
    scan("res://Liubai")
    var expected:=289
    var extra:=[]
    for key:String in entries:
        if key.begins_with("art/glow/"):extra.append(key.get_file())
    extra.sort()
    if args[2]=="v039":
        expected+=7
        if extra!=["citadel.png","corona.png","scriptorium.png","station.png","valise.png","vault.png","winter.png"]:
            bad.append("Afterglow atlas")
    elif not extra.is_empty():
        bad.append("Overlay on old control")
    if pictures != expected or not bad.is_empty() or not entries.has("art/world/select.png"):
        printerr("Invalid inventory ",pictures," of ",entries.size()," ",bad.slice(0,2)," ",entries.keys().slice(0,2))
        quit(1)
        return
    var out := FileAccess.open(args[1],FileAccess.WRITE)
    out.store_string(JSON.stringify(entries,"  ")+"\n")
    out.close()
    print("INVENTORY_OK files=",entries.size()," textures=",pictures)
    quit()
