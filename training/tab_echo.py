"""Offline veto experiment. No UI text, source JSON, keys or weights written.

Run with sklearn installed. The optional paths point to local, manually checked
batches only. Keep entire projects out of training, including all their rows.
"""
import argparse
import json
import random
from dataclasses import dataclass
from pathlib import Path
from statistics import mean, pstdev


@dataclass(frozen=True)
class Slot:
    left: int
    width: int
    height: int
    size: int
    center: float
    index: int
    glyph: bool
    action: bool
    collision: bool = False
    current: bool = False


@dataclass(frozen=True)
class Row:
    slots: tuple
    count: int
    height: int
    duplicate: bool

    @property
    def span(self):
        return self.slots[-1].left + self.slots[-1].width - self.slots[0].left

    @property
    def allowed(self):
        # Same safety envelope as tabEcho.ts. Wrong actions, mismatched
        # labels and non-text artwork are screened before feature extraction.
        cells = [c for c in self.slots if c.width <= 180]
        for c in cells:
            row = [a for a in cells if abs(a.center-c.center)<=12]
            if c.current and c.glyph and not c.action and c.collision:
                return True
            if ([a.index for a in row] == list(range(self.count))
                    and row[-1].left + row[-1].width - row[0].left >= 220):
                return True
        return False

    def features(self):
        slots = self.slots
        y = mean(c.center for c in slots)
        return [len(slots)/self.count,self.span/360,
                min(y,self.height-y)/self.height,
                pstdev(c.center for c in slots),
                pstdev(c.width for c in slots),
                pstdev(c.height for c in slots),
                mean(c.height for c in slots),
                mean(c.size for c in slots),
                mean(c.glyph for c in slots),
                mean(c.action for c in slots),
                float(any(c.collision for c in slots))]


def observed(path, positives):
    """In-memory, pre-reviewed result files. Labels supplied at batch level."""
    source = json.loads(path.read_text(encoding="utf8"))
    tabs = source["plan"]["tabs"]
    clean = lambda s:"".join(s.lower().split())
    for n,v in enumerate(source["variants"],1):
        height = v["canvas"]["height"]
        for page in v["pages"]:
            slots = []
            for block in page["blocks"]:
                p = block.get("plane")
                if not p or p["h"]>84 or p["size"]>19 or p.get("photo") or p["paths"]:
                    continue
                x,y,w,h = (p[k] for k in ("x","y","w","h"))
                if y>72 and y+h<height-88:
                    continue
                for i,t in enumerate(tabs):
                    if clean(t["label"]) != clean(block["label"]) or p["icon"] and p["icon"]!=t["icon"]:
                        continue
                    if any(a!=t["target"] for a in block["items"]):
                        continue
                    clash = any(q["size"]>p["size"]+4 and q["x"]<x+w and q["x"]+q["w"]>x
                                and q["y"]<y+h and q["y"]+q["h"]>y
                                for b in page["blocks"] if (q:=b.get("plane")))
                    slots.append(Slot(x,w,h,p["size"],y+h/2,i,bool(p["icon"]),bool(block["items"]),
                                      clash,page["name"]==t["target"]))
                    break
            # Each inspected page has at most one candidate row.
            if slots:
                if max(c.center for c in slots)-min(c.center for c in slots)>12:
                    raise ValueError("Multiple candidate rows require new review")
                yield Row(tuple(sorted(slots,key=lambda c:c.left)),len(tabs),height,n in positives)


def simulate(counts, seed, groups):
    """Generate copies, coincident independent shortcuts and clipped remnants.

    The holdout changes tab count, spacing and typography. Both classes
    deliberately include noisy near-identical examples to test ambiguity.
    """
    rng = random.Random(seed)
    for _ in range(groups):
        count = rng.choice(counts)
        page = rng.randint(520,780)
        duplicate = rng.random()<.5
        fragment = rng.random()<.2
        cells = 1 if fragment else count
        if not duplicate and not fragment and rng.random()<.35:
            cells -= 1
        inset = rng.randint(8,30)
        step = (360-2*inset)//count
        side = rng.random()<.5
        y = rng.randint(34,60)
        h = rng.randint(38,60)
        size = rng.randint(12,16)
        icons = rng.random()<.8
        slots = []
        same_style = rng.random()<(.85 if duplicate else .25)
        for i in range(cells):
            dy = rng.randint(-3,3) if same_style else rng.randint(-7,7)
            difference = rng.randint(0,6 if same_style else step//2)
            action = (i>0 and rng.random()<.75) if duplicate else rng.random()<.75
            slots.append(Slot(inset+i*step,step-difference,h if same_style else rng.randint(35,65),
                              size if same_style else rng.randint(12,19), (y if side else page-y)+dy,
                              i,icons if same_style else rng.random()<.6,action,fragment,i==0))
        yield Row(tuple(slots),count,page,duplicate)


def experiment(train,test):
    from sklearn.ensemble import RandomForestClassifier
    model = RandomForestClassifier(n_estimators=60,max_depth=5,min_samples_leaf=8,
                                   random_state=41,n_jobs=1)
    model.fit([r.features() for r in train],[r.duplicate for r in train])
    def report(rows):
        scores = model.predict_proba([r.features() for r in rows])[:,1]
        def metrics(veto):
            decisions = [r.allowed and (not veto or p>=.5) for r,p in zip(rows,scores)]
            return dict(correct_removals=sum(int(a and r.duplicate) for a,r in zip(decisions,rows)),
                        missed=sum(int(not a and r.duplicate) for a,r in zip(decisions,rows)),
                        wrong_removals=sum(int(a and not r.duplicate) for a,r in zip(decisions,rows)))
        return dict(groups=len(rows),safety_only=metrics(False),with_veto=metrics(True))
    return {name:report(rows) for name,rows in test.items()}


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--reviewed",type=Path,
                        help="Local directory with the previously manually reviewed batches")
    args = parser.parse_args()
    train = list(simulate([3,4],17,1200))
    test = {"synthetic":list(simulate([2,5],29,600))}
    if args.reviewed:
        def read(group,positive):
            return list(observed(args.reviewed/group/"result.json",positive))
        train.extend(read("plate-recheck",{1,7}))
        test["observed"] = (read("look-match",{1,4,5,6,8})+read("editorial-sea",set())
                            +read("open-match",set())+read("salon-trail",set()))
        if len(train)!=1202 or len(test["observed"])!=8:
            raise ValueError("Review changed batches before scoring")
    print(json.dumps(experiment(train,test),indent=2))
