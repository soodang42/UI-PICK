"""Paired replay of existing planner responses. No API, renderer or new designs."""
from pathlib import Path
from statistics import mean,median
from itertools import combinations
from types import SimpleNamespace
from unittest.mock import patch
import json
import math
from server import scene_relation as scene,scene_rank


def replay(folder,repeats=1):
    seen=set()
    decks=[]
    for path in sorted(folder.glob('*/plan.json')):
        source=path.with_name('request.txt')
        raw=json.loads(path.read_text(encoding='utf-8-sig')).get('sketches',[])
        key=json.dumps(raw,sort_keys=True)
        if len(raw)!=9 or key in seen or not source.exists() or not all(
                {'snapshot','subject','focus','typeBox','art'} <= set(s) for s in raw):
            continue
        brief=source.read_text(encoding='utf-8-sig').strip()
        if scene.FIXED.search(brief):
            continue
        seen.add(key)
        sketches=[SimpleNamespace(**s) for s in raw]
        used=[i for i,s in enumerate(sketches) if s.art and s.art.strip().lower()!='none']
        if len(used)<2:
            continue
        for seed in range(repeats):
            token=brief if not seed else f'{brief}#{seed}'
            with patch.object(scene_rank,'compatibility',return_value=0):
                before=scene.propose(token,sketches)
            after=scene.propose(token,sketches)
            assert len(before)==len(after)==len(raw)
            def measure(rows):
                sig=[scene._signature(rows[i]) for i in used]
                return (median(math.dist(a,b) for a,b in combinations(sig,2)),
                        mean(min(math.dist(a,b) for b in sig if b is not a) for a in sig),
                        len(set(rows[i] for i in used)),
                        mean(scene_rank.compatibility(rows[i],scene._bound(sketches[i].typeBox[2],24,62))
                             for i in used))
            decks.append((measure(before),measure(after),len(used),sum(before[i]!=after[i] for i in used)))
    assert decks,'Local planner responses are needed for this optional check'
    print('decks, eligible, changed:',len(decks),sum(d[2] for d in decks),sum(d[3] for d in decks))
    for i,k in enumerate(['median distance','nearest distance','distinct rows','model score']):
        print(k,*[round(mean(d[j][i] for d in decks),6) for j in (0,1)],
              'declines',sum(d[0][i]>d[1][i] for d in decks))


if __name__=='__main__':
    folder=Path(__file__).resolve().parents[1]/'.local'/'glass'
    replay(folder)
    replay(folder,50)
