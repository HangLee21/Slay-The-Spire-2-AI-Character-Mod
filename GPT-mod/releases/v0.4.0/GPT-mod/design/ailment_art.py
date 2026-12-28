"""The gallery and the package must describe the same 36 original-game card models."""
from collections import Counter
import json
from pathlib import Path
import re


def paintings():
    root = Path(__file__).resolve().parent
    cards = json.loads((root/"ailments/cards.json").read_text(encoding="utf-8-sig"))
    rows = [(c["class"], c["pool"], c["id"], 3 if c["class"]=="Wither" else 1) for c in cards]
    if Counter(pool for _,pool,_,_ in rows) != {"status": 13, "token": 5, "curse": 18}:
        raise ValueError("Unexpected status or curse count")
    # Keep compile-time type checks in C# while checking the manifest against the UI patch.
    patch = (root.parent/"prototype/Visuals/AilmentPortraits.cs").read_text(encoding="utf-8-sig")
    calls = re.findall(r'Add<Cards\.(\w+)>\(\s*"(\w+)"\s*,\s*"(\w+)"(?:\s*,\s*(\d+))?\s*\);', patch)
    actual = [(name, pool, key, int(count or 1)) for name,pool,key,count in calls]
    if sorted(actual)!=sorted(rows):
        raise ValueError(f"Card portrait list and code differ: {set(actual)^set(rows)}")
    ids = [name+(str(n+1) if count>1 else "") for name,_,_,count in rows for n in range(count)]
    if len(set(ids))!=38 or not all(re.fullmatch(r"[A-Z][A-Za-z0-9]+",key) for key in ids):
        raise ValueError("Incomplete or duplicate portrait mapping")
    return ids
