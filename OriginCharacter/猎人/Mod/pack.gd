extends SceneTree
func _init():
    var cfg = JSON.parse_string(FileAccess.get_file_as_string(OS.get_cmdline_user_args()[0]))
    var writer := PCKPacker.new()
    if writer.pck_start(cfg.pack) != OK:
        quit(1)
        return
    var paths = cfg.entries.keys()
    paths.sort()
    for uri in paths:
        if not (uri.begins_with("res://SilentBrush/") or uri.begins_with("res://.godot/imported/")) or writer.add_file(uri,cfg.entries[uri]) != OK:
            printerr("Unexpected or unreadable file ",uri)
            quit(1)
            return
    if writer.flush() != OK:
        quit(1)
        return
    print("PACK_OK ",paths.size())
    quit()
