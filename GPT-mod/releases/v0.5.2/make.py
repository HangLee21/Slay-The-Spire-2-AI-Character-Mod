from pathlib import Path
here=Path(__file__).resolve().parent
src=here.parent/'v0.5.0/GPT-mod/prototype/Visuals/scenes'
def edit(name,sub):
    code=(src/name).read_text(encoding='utf-8')
    for before,after in sub:
        assert code.count(before)==1,before
        code=code.replace(before,after)
    (here/'scenes'/name).write_text(code,encoding='utf-8',newline='\n')
edit('choreography.gd', [('static func sample(action: String, ms: float) -> Array:', '''# Small actions: the support heel remains on the floor. Keep the same
# palm silhouette across the stroke. The sleeve trails the elbow on return.
const DRAW := [Vector4(-2,1,-2,-4),Vector4(25,41,39,39),Vector4(-2,0,.025,0),Vector4(0,0,.08,.08),Vector4(1.72,0,0,1)]
const TOUCH := [Vector4(10,4,14,-1),Vector4(-69,-4,51,52),Vector4(8,0,.22,0),Vector4(0,0,.16,.88),Vector4(1,0,0,3)]
const FLOAT := [Vector4(9,4,13,-1),Vector4(-71,-2,51,53),Vector4(9,0,.19,0),Vector4(0,0,.14,.52),Vector4(1,0,0,3)]
const LOWER := [Vector4(3,1,4,-3),Vector4(-20,39,48,47),Vector4(4,0,.03,0),Vector4(0,0,.05,0),Vector4(1.52,0,0,1)]
const VEIL := [Vector4(-2,4,3,-2),Vector4(-5,10,34,39),Vector4(8,0,.02,0),Vector4(0,0,.1,.9),Vector4(1.22,0,0,1)]
const STEADY := [Vector4(-3,5,4,-1),Vector4(-9,-3,31,37),Vector4(10,0,.03,0),Vector4(0,0,.13,.32),Vector4(1.08,0,0,1)]

static func short_score(clip: String, start: Array) -> Array:
    if clip == "Guard":
        return [[0,start],[87,VEIL],[151,STEADY],[425,REST]]
    # If the previous arm is still extended, retract only to a bent elbow.
    var draw := DRAW.duplicate()
    var reach := smoothstep(15.,65.,-start[1].x)
    draw[1] = DRAW[1].lerp(Vector4(-12,17,46,48),reach)
    draw[4].x = lerpf(1.72,1.23,reach)
    draw[0] = DRAW[0].lerp(Vector4(2,2,3,-3),reach)
    return [[0,start],[76,draw],[188,TOUCH],[232,FLOAT],[377,LOWER],[540,REST]]

static func sample(action: String, ms: float, override_keys: Array = []) -> Array:'''),('var keys: Array = TRACKS[action]','var keys: Array = override_keys if not override_keys.is_empty() else TRACKS[action]')])
edit('combat.gd', [('var _blend: Array = []','''var _blend: Array = []
var _short_keys: Array = []
const LIGHT_STRIKES := ["B01","B03","C01","C03","C06"]
const LIGHT_GUARDS := ["B02","B04","C11","C20"]'''),
('    var next := Score.sample(clip,ms)','''    var loop := clip == "Idle" or clip == "Relaxed"
    var replay := _started_clip == clip and _pending > .0
    _started_clip = ""
    var changed := clip != _name or (not loop and (replay or ms < _elapsed - .5))
    if changed:
        var light := (clip == "Attack" and _code in LIGHT_STRIKES) or (clip == "Guard" and _code in LIGHT_GUARDS)
        _short_keys = Score.short_score(clip, _pose if not _pose.is_empty() else Score.REST) if light and _pending > 0. else []
        if not _short_keys.is_empty() and clip == "Guard" and _ward.held:
            var cover := smoothstep(.42,.9,_fold)
            for i in [1,2]:
                _short_keys[i][1] = Ward._pose(_short_keys[i][1],Ward.WATCH,cover*.76)
    var small := not _short_keys.is_empty()
    if small:
        # Settle into the held stance once, without dipping to idle on the way.
        var brace := smoothstep(0.,1.,_ward.amount)
        _short_keys[-1][1] = Ward._pose(Score.REST,Ward.WATCH,brace)
        if clip == "Attack":
            _short_keys[-2][1] = Ward._pose(Score.LOWER,Ward.WATCH,.64*brace)
    var next := Score.sample(clip,ms,_short_keys)'''),
('    var loop := clip == "Idle" or clip == "Relaxed"\n    var speed','    var speed'),
('if not loop and _place.touch','if not small and not loop and _place.touch'),
('''    var replay := _started_clip == clip and _pending > .0
    _started_clip = ""
    var changed := clip != _name or (not loop and (replay or ms < _elapsed - .5))
    if changed:
        _ward.start''','''    if changed:
        _ward.start'''),
('        _before_fold = _fold','''        if small:
            _returning = 0.
            _carry_x = 0.
            _recoil = 1.
        _before_fold = _fold'''),
('    if _carry_x > 0.:','''    if small:
        # Bring any interrupted heavy attack home once. Ignore the fallback
        # sprite's jump track; the live skeleton already has its own footwork.
        position = _from * (1.-smoothstep(0.,208.,ms))
    if _carry_x > 0.:'''),
('    _fold = _ward.folding(_fold)','''    if small:
        # Project the wing independently of the spine. Repeated blocks
        # continue from their current coverage without folding it twice.
        if clip == "Guard":
            _fold = lerpf(_before_fold,.94,smoothstep(0.,113.,ms))*(1.-smoothstep(227.,415.,ms))
        else:
            _fold = _before_fold*(1.-smoothstep(0.,151.,ms))
    _fold = _ward.folding(_fold)'''),
('if _cross < 1.0 and not _blend.is_empty():','if not small and _cross < 1.0 and not _blend.is_empty():')])
edit('ward.gd',[('func start(clip: String, card: String, folded: float) -> void:', 'func start(clip: String, card: String, folded: float, quiet := false) -> void:'),('if clip == "Attack" and (folded','if not quiet and clip == "Attack" and (folded')])
p=here/'scenes/combat.gd'
p.write_text(p.read_text(encoding='utf8').replace('else "",_fold)','else "",_fold,small)'),encoding='utf8',newline='\n')
edit('flourish.gd', [('        "Attack": _claw(_ms)\n        "Guard": _mantle(_ms)','''        "Attack":
            if _code == "B01":
                var u := _beat(_ms,126.,188.,290.)
                if u > .001:
                    var p := _near + Vector2(3,-7)
                    var d := smoothstep(128.,199.,_ms)
                    _silk(p+Vector2(-12,13),p+Vector2(9,9),p+Vector2(34,-8),p+Vector2(45,-31),2.6,HONEY,u,d,smoothstep(190.,290.,_ms))
            else:
                _claw(_ms)
        "Guard":
            if _code == "B02":
                var u := _beat(_ms,12.,87.,272.)
                if u > .001:
                    var p := _hip+Vector2(48,-35)
                    _silk(p+Vector2(1,-58),p+Vector2(58,-41),p+Vector2(51,28),p+Vector2(22,58),2.1,ICE,u,smoothstep(10.,113.,_ms))
            else:
                _mantle(_ms)''')])
