"""Independent prefix checks, without images, providers or API credentials."""
from itertools import combinations
from statistics import mean
from server.study_prior import legacy, sample


def measure(rows):
    def signature(r):
        return tuple(sorted((2,3,10,13),key=lambda k:r[k]))
    # The measured first-screen order and closest displacement are independent
    # of the learned comparison weights. Palette, copy and medium are ignored.
    closest=min(sum(abs(a[i]-b[i]) for i in (1,2,3,9,10,13))/6
                for a,b in combinations(rows,2))
    return dict(closest=closest,orders=len({signature(r) for r in rows}),
                menu=len({(r[15],r[16]) for r in rows}),media=len({r[14] for r in rows}))


def evaluate(n=240):
    results={}
    for name,method in (("before",legacy),("after",sample)):
        sets=[method("structural-benchmark/"+str(i)) for i in range(n)]
        for count in (2,3,6,9):
            samples=[measure(rows[:count]) for rows in sets]
            results[name,count]={k:round(mean(s[k] for s in samples),3) for k in samples[0]}
    return results


if __name__=="__main__":
    for k,v in evaluate().items():
        print(k,v)
