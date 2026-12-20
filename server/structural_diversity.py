"""Choose different internal home proposals, without scoring colour or copy."""
from itertools import combinations
from pathlib import Path
import json


def features(a,b):
    # Positions are vertical centre lines on the same 360x540 design field.
    # Foreground motion plus order is evidence, repainting is not.
    points=(2,3,10,13)
    delta=[min(1,abs(a[k]-b[k])/220) for k in points]
    shifts=[abs((a[i]-a[j])-(b[i]-b[j]))/320 for i,j in combinations(points,2)]
    return (*delta,*(min(1,v) for v in shifts),abs(a[0]-b[0])/220,
            abs(a[1]-b[1])/280,abs(a[9]-b[9])/280)


def distance(a,b,weights):
    return sum(x*w for x,w in zip(features(a,b),weights,strict=True))


def order(values,weights):
    # Rank an entire sampled family. Never splice the layout of one
    # proposal onto the illustration or menu of another.
    n=len(values)
    if n<2:
        return values,0.
    pairs={(i,j):distance(values[i],values[j],weights) for i,j in combinations(range(n),2)}
    def apart(i,j):
        return pairs[min(i,j),max(i,j)]
    selected=[0]
    left=list(range(1,n))
    quality=0.
    while left:
        def merit(j):
            row=values[j]
            # Appearance only breaks near ties. A different colour alone
            # can never get a duplicate geometry selected as a fresh idea.
            media=all(row[14]!=values[i][14] for i in selected)
            nav=all(row[15:]!=values[i][15:] for i in selected)
            low=min(apart(i,j) for i in selected)
            return low*(1+.22*media+.22*nav)
        pick=max(left,key=merit)
        quality+=merit(pick)
        selected.append(pick)
        left.remove(pick)
    # Protect the closest pair at every useful prefix, not only the last.
    for end in (3,6,9):
        subset=selected[:end]
        quality+=1.5*min(apart(i,j) for i,j in combinations(subset,2))
        menus={tuple(values[i][15:]) for i in subset}
        media={values[i][14] for i in subset}
        quality+=.11*(len(menus)+len(media))
        quality+=.055*len({tuple(sorted((2,3,10,13),key=lambda j:values[i][j])) for i in subset})
    return [values[i] for i in selected],quality


def choose(families):
    deck=max((order(rows,WEIGHTS) for rows in families),key=lambda entry:entry[1])[0]
    # Improve the tail without sacrificing the first three or their stable
    # identities. Swap only whole draws of the same medium. Preserve the
    # marginal coverage of all three navigation labels and both sides.
    pool=[row for rows in families for row in rows]
    def order_code(x):
        return tuple(sorted((2,3,10,13),key=lambda j:x[j]))
    for j in range(3,len(deck)):
        peers=deck[:j]+deck[j+1:]
        current=deck[j]
        required=[k for k in (15,16) if all(p[k]!=current[k] for p in peers)]
        menus={tuple(p[15:]) for p in peers}
        orders={order_code(p) for p in peers}
        prefix={tuple(p[15:]) for p in peers[:5]} if j<6 else menus
        protect=tuple(current[15:]) not in prefix
        def benefit(row):
            gap=min(distance(row,p,WEIGHTS) for p in peers)
            nav=tuple(row[15:])
            return gap*(1+.42*(nav not in menus)+.4*(order_code(row) not in orders)
                        +.16*(nav not in prefix))
        deck[j]=max((r for r in pool if r[14]==current[14]
                     and (not protect or tuple(r[15:]) not in prefix)
                     and all(r[k]==current[k] for k in required)),key=benefit)
    return deck


def load():
    path=Path(__file__).with_suffix(".json")
    return json.loads(path.read_bytes())["weights"] if path.exists() else None


WEIGHTS=load()
