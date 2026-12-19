"""Offline conditional-logit study of designer preferences in the HCB corpus."""
import json

from designer import OBS, LOCAL, ROOT, collect, designs, measured, np, service


def observations():
    items = designs()
    votes, _, ratings, meta = collect(items)
    elements = json.loads((LOCAL / "elements.json").read_text(encoding="utf8"))
    boxes = json.loads((LOCAL / "measures.json").read_text(encoding="utf8"))
    pixels = measured(items)
    extra = sorted(next(iter(elements.values())))
    detail = ["colorSteps", "depth", "nodes"]
    names = list(OBS) + extra + detail
    vectors = {key: np.r_[v, [elements[key][k] or 0 for k in extra], [boxes[key][k] for k in detail]]
               for key, v in pixels.items()}
    fingerprints = {}
    for key, vector in vectors.items():
        group = service(items[key])
        if fingerprints.setdefault(tuple(vector), group) != group:
            raise ValueError("Same static signature in two product groups")
    pairs = set()
    comparisons = []
    for (user, a, b), answers in sorted(votes.items()):
        if min(answers) != max(answers) or a not in vectors or b not in vectors:
            continue
        # Not an input feature. Check the direction of the association against
        # visual appeal scored by people other than the current voter.
        def appeal(key):
            return np.mean([v for u,v in ratings[key].items() if u != user])
        comparisons.append((vectors[a] - vectors[b], answers[0] * 2 - 1, service(items[a]), appeal(a) - appeal(b)))
        pairs.add((a,b))
    sizes = dict(pairs=len(pairs), reviewers=meta["reviewers"], screens=len(pixels))
    x, y, g, r = map(np.array, zip(*comparisons))
    return names, sizes, x, y, g, r


def rms(x):
    return np.sqrt((x*x).mean(axis=0)).clip(.00001)


def scale(x, s):
    return (x/s).clip(-2.5, 2.5)


def fit(x, y, g, l2):
    # Unit weight per product, no intercept. Swapping both sides negates the log odds.
    s = rms(x)
    X = scale(x, s) * y[:, None]
    w = np.zeros(X.shape[1])
    eye = np.eye(len(w)) * l2
    _, ix, n = np.unique(g, return_inverse=True, return_counts=True)
    a = 1/n[ix]
    for _ in range(12):
        p = 1/(1+np.exp(X @ w))
        hessian = X.T @ ((a*p*(1-p))[:, None]*X) + eye
        step = np.linalg.solve(hessian, X.T @ (a*p) - w*l2)
        w += step
        if step @ step < 1e-16:
            break
    else:
        raise RuntimeError("Pairwise model failed to converge")
    return s, w


def estimate(x, y, g, l2):
    margin = np.empty(len(y))
    for key in sorted(set(g)):
        sel = g == key
        s, w = fit(x[~sel], y[~sel], g[~sel], l2)
        margin[sel] = scale(x[sel], s) @ w
    return margin


def evaluate(margin, y, g):
    result=np.sign(margin*y)*.5+.5
    loss=np.logaddexp(0,-margin*y)
    rate=np.array([result[g==k].mean() for k in sorted(set(g))])
    error=np.array([loss[g==k].mean() for k in sorted(set(g))])
    return dict(n=len(y), products=len(rate),
                accuracy=round(float(result.mean()),6), service_mean=round(float(rate.mean()),6),
                log_loss=round(float(loss.mean()),6), group_loss=round(float(error.mean()),6),
                services_above_chance=int(sum(rate>.5)), services_better_loss=int(sum(error<np.log(2))),
                accepted=bool(rate.mean() > .55 and result.mean() > .55 and error.mean() < np.log(2)
                              and loss.mean() < np.log(2) and sum(rate>.5) > len(rate)/2
                              and sum(error<np.log(2)) > len(error)/2))


def choose(x,y,g):
    # Selection uses only in-fold products, equal influence per validation product.
    candidates=(.5,2.,8.,32.,128.)
    return min(candidates, key=lambda l2:evaluate(estimate(x,y,g,l2),y,g)["group_loss"])


def nested(x,y,g):
    margin=np.empty(len(y))
    folds=[]
    for key in sorted(set(g)):
        sel=g==key
        xx,yy,gg=x[~sel],y[~sel],g[~sel]
        l2=choose(xx,yy,gg)
        s,w=fit(xx,yy,gg,l2)
        margin[sel]=scale(x[sel],s)@w
        folds.append((l2,w))
    return margin, np.stack([w for l2,w in folds]),[l2 for l2,w in folds]


def signs(x,y,r,g,names,w,folds):
    """Descriptive screen only. These checks are not a second validation set."""
    result={}
    for i,name in enumerate(names):
        direction=np.sign(w[i])
        if not (direction*folds[:,i] > 0).all():
            continue
        def balance(v):
            return np.array([np.sign(x[g==k,i]*v[g==k]*direction).mean() for k in sorted(set(g))])
        votes, other=balance(y),balance(r)
        wins=int(sum(votes>0))
        if min(votes.mean(),other.mean())>.1 and wins>=.75*len(votes):
            result[name]=dict(direction=int(direction), wins=wins,
                              vote=round(float(votes.mean()),5), other=round(float(other.mean()),5))
    return result


def main():
    names, sizes, x,y,g,r=observations()
    margin, folds, strengths=nested(x,y,g)
    penalty=choose(x,y,g)
    scale_values,w=fit(x,y,g,penalty)
    pooled=evaluate(margin,y,g)
    report=dict(source="Contra Labs HCB (CC BY 4.0)", sizes=sizes, pooled=pooled,
                nested_penalties=strengths, penalty=penalty, features=names, clip=2.5,
                weights=w.round(8).tolist(), rms=scale_values.round(8).tolist(), domains={})
    for domain in ("Desktop App","Landing Pages"):
        mask=np.char.startswith(g,domain)
        summary=evaluate(margin[mask],y[mask],g[mask])
        if pooled["accepted"] and summary["accepted"]:
            summary["signals"]=signs(x[mask],y[mask],r[mask],g[mask],names,w,folds)
        report["domains"][domain]=summary
    print(sizes,pooled,report["domains"])
    (ROOT/"server/studio_jury.json").write_text(
        json.dumps(report, ensure_ascii=False, indent=2, allow_nan=False)+"\n",encoding="utf8")


if __name__=="__main__":
    main()
