"""Compare initial mobile guidance with/without the compatibility signal."""
from itertools import combinations
from statistics import mean
from unittest.mock import patch
from server import atelier, choice_energy, study_prior


def measure(rows):
    def distinct(*keys):
        return len({tuple(r[k] for k in keys) for r in rows})
    return dict(closest=min(atelier._difference(a,b) for a,b in combinations(rows,2)),
                buttons=distinct("button","icon","actionAlign"),
                navigation=distinct("bar","active","display","nav"),
                typography=distinct("align","bodyAlign","weight","headline"),
                score=mean(choice_energy.merit(r,atelier.likelihood) for r in rows))


def evaluate(n=240):
    sets=[]
    for i in range(n):
        seed="component-audit/"+str(i)
        rows=study_prior.sample(seed)
        chosen=atelier.select(rows,seed,{})
        with patch.object(choice_energy,"NET",None):
            base=atelier.select(rows,seed,{})
        sets.append((base,chosen))
    for count in range(2,10):
        for j,method in enumerate(("baseline","plus")):
            stats=[measure(pair[j][:count]) for pair in sets]
            yield count,method,{k:round(mean(s[k] for s in stats),3) for k in stats[0]}


if __name__=="__main__":
    for line in evaluate():
        print(*line)
