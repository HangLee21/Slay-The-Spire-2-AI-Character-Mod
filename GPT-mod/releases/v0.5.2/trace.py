from pathlib import Path
import json,math,sys
root=Path(sys.argv[1])
out={}
for hz in (30,60,120):
    both={}
    for version in ['old','trial']:
        rows=json.loads((root/f'{version}{hz}.json').read_text())
        assert len(rows)==int(8.5*hz)
        def travel(lo,hi):
            s=rows[round(lo*hz/60):round(hi*hz/60)]
            def spread(k):
                vals=[r[k] for r in s]
                return round(max(vals)-min(vals),2)
            def peak(k):
                return round(max(math.dist(a[k:k+2],b[k:k+2]) for a,b in zip(s,s[1:])),2)
            return dict(head_x_range=spread(0),head_y_range=spread(1),sole_x_range=spread(4),sole_y_range=spread(5),hand_y_range=spread(3),head_peak_step=peak(0),hand_peak_step=peak(2),fold_range=spread(6))
        both[version]=dict(strike=travel(30,75),guard=travel(95,143),repeat_guard=travel(192,217),chain=travel(367,490))
    out[hz]=both
    print(hz, 'head peak, rapid chain',*[both[v]['chain']['head_peak_step'] for v in both])
    if hz==60:print(both)
    for action in ['strike','guard','chain']:
        assert both["trial"][action]['head_peak_step']<both["old"][action]['head_peak_step']
    assert both['trial']['strike']['sole_x_range']<1
    assert both['trial']['repeat_guard']['fold_range']<.13
(Path(__file__).parent/'checks/traces.json').write_text(json.dumps(out,indent=2),encoding='utf8')