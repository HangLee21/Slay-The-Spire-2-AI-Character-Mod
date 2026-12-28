extends SceneTree
func _init():
    var cfg = JSON.parse_string(FileAccess.get_file_as_string(OS.get_cmdline_user_args()[0]))
    if not ProjectSettings.load_resource_pack(cfg.pack):
        quit(1)
        return
    for tex in cfg.textures:
        if not ResourceLoader.exists(tex.uri) or FileAccess.get_sha256(tex.remap) != tex.checksum or FileAccess.get_file_as_string(tex.uri+".import").find(tex.digest)<0:
            printerr("Digest mismatch ", tex.uri)
            quit(1)
            return
        var img = ResourceLoader.load(tex.uri,"Texture2D",ResourceLoader.CACHE_MODE_IGNORE)
        if img==null or max(img.get_width(),img.get_height())!=int(tex.limit) or (img.get_height()>img.get_width())!=tex.tall:
            printerr("Texture mismatch ",tex.uri, " ", img.get_size() if img else "missing")
            quit(1)
            return
        var raw = img.get_image()
        if not raw or raw.is_empty() or raw.get_pixel(raw.get_width()/2,raw.get_height()/2).a<0.99:
            printerr("Unreadable ",tex.uri)
            quit(1)
            return
    print("VERIFY_OK ",cfg.textures.size())
    quit()

