"""Assemble the offline R26 comparison. No writes to the game, production engine or art."""
from __future__ import annotations
import argparse, hashlib, json, shutil
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
TRAIN = ROOT / "design/training/engine.js"
CARDS = ROOT / "design/data/cards.json"
ENGINE_HASH = "73C529BA55798926DC1F71B14535C49EEB92681209EE512388C53E8B7C0ADC86"
DATA_HASH = "1EC0D3B9ED426DAF52701FFA0F578B57FC12FF9476C2A92C42F934D0386C0DB6"
PLAY, EYES = "白龙形态试打.html", "五官修画对照.html"

def read(p): return p.read_text(encoding="utf-8-sig")
def data(p): return json.loads(read(p))
def js(o): return json.dumps(o, ensure_ascii=False, separators=(',',':')).replace('<',r'\u003c')
def digest(p):
    with p.open('rb') as f: return hashlib.file_digest(f,'sha256').hexdigest().upper()
def require(ok, text):
    if not ok: raise RuntimeError(text)
def one(s, before, after):
    require(s.count(before) == 1, 'Source changed, check insertion: '+before)
    return s.replace(before,after)

def build_engine():
    require(digest(TRAIN) == ENGINE_HASH and digest(CARDS) == DATA_HASH,'This lab is pinned to v0.3.3, re-audit input files.')
    original = read(TRAIN)
    s = one(original, "globalThis.LiuEngine =", "globalThis.LabEngine =")
    s = one(s, "version: 1, status:", "version: 1, variant: opts.variant, status:")
    s = one(s,"  function dragonForecast(s) {","  function dragonForecast(s) {\n    return { hit:0, block:0 };\n  }\n  function unusedForecast(s) {")
    s = s[:s.index('  function unusedForecast(')] + s[s.index('  function once('):]
    s = one(s, "if (info(s, uid).id === 'R26') s.cards[uid].dragonStart = s.opened;","")
    s = one(s, "  function cost(s, uid) {", read(HERE/'mechanics.js')+"\n  function cost(s, uid, auto=false) {\n    if (!auto && labFree(s,uid)) return 0;")
    s = one(s, "    const value = cost(s, uid);", "    const value = cost(s, uid, auto);\n    const redeemed = labCharge(s,uid,auto);")
    s = one(s,"      if (s.knot) {\n        frame.dragon = dragonForecast(s);","      labBefore(s,frame);\n      if (s.knot) {")
    start = s.index("    if (active(s) && frame.dragon.hit)")
    s = s[:start] + s[s.index("\n  }\n\n  function playTriggers",start):]
    s = one(s,"        s.response = frame.response;","        labAnswer(s,frame);\n        s.response = frame.response;")
    s = one(s, "      cardBody(ctx, frame);","      frame.redeemed = redeemed && i === 0;\n      cardBody(ctx, frame);")
    s = one(s, "      if (active(s)) playTriggers(s, frame);","      if (active(s)) playTriggers(s, frame);\n      if (active(s)) labAfter(s, frame);")
    # Historical conditions are ORs over this turn. Card-specific conditions
    # continue reading the current play frame. R20's closure is still once.
    require(s.count("s.response === '转意'")==3 and s.count("s.response === '续写'")==1,'Audit answer readers')
    s = s.replace("s.response === '转意'",'s.flags.pivotSeen').replace("s.response === '续写'",'s.flags.continueSeen')
    require('dragonStart' not in s and 'frame.dragon' not in s,'old payout leaked into trial')
    return original+'\n'+s

def emit(dest,content,check):
    if isinstance(content,str): content=content.encode('utf8')
    if check:
        require(dest.exists() and dest.read_bytes()==content,'Stale file '+dest.name)
    else:
        dest.parent.mkdir(parents=True,exist_ok=True)
        dest.write_bytes(content)

def copy(dest,src,check):
    if dest.is_file() and dest.stat().st_size==src.stat().st_size and digest(dest)==digest(src):return
    require(not check,'Missing/corrupt '+str(dest))
    dest.parent.mkdir(parents=True,exist_ok=True)
    shutil.copyfile(src,dest)

def reference_assets():
    sources={row["id"]:ROOT/f"art/cards/{row['id']}.png" for row in data(CARDS)}
    for name in ('claw','wing','portrait','turn'):
        sources[name]=ROOT/f'art/ui/{name}.png'
    sources['dummy']=ROOT/'art/world/dummy.png'
    sources['knot']=ROOT/'art/items/L01.png'
    sources['DAZED']=ROOT/'art/ailments/Dazed.png'
    return sources

def bundle_engine(out,check):
    emit(out/'src/rules.js',build_engine(),check)
    emit(out/'src/cards.js','globalThis.CARDS='+js(data(CARDS))+';\n',check)
    copy(out/'src/trial.js',HERE/'trial.js',check)

def build(out, check=False, mode="full"):
    bundle_engine(out,check)
    if mode=="engine":return
    for name,p in reference_assets().items():copy(out/'画稿'/f'{name}.png',p,check)
    for a in ('style.css','table.js','faces.js','session.js'):
        copy(out/'src'/a,HERE/a,check)
    for a,output in [('table.html',PLAY),('faces.html',EYES)]:
        emit(out/output,read(HERE/a),check)
    emit(out/'先读我.md',read(HERE/'guide.md'),check)
    copy(out/'校验/test.cjs',HERE/'test.cjs',check)
    from portraits import assemble
    assemble(out,check)
    print('LAB_OK', len(reference_assets()),'illustrations and icons, unchanged 0.3.3 + 3 trials')

if __name__=='__main__':
    ap=argparse.ArgumentParser()
    ap.add_argument('--output',required=True,type=Path)
    ap.add_argument('--check',action='store_true')
    ap.add_argument('--engine',action='store_true')
    args=ap.parse_args()
    build(args.output, args.check,"engine" if args.engine else "full")
