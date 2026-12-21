"""UICrit 개발 분할에서 두 평점이 모두 낮은 평가가 반복되는지 사전 점검한다.

학습이나 모델 선별을 하지 않는다. python -B -m training.rough_signal 은
panel_data가 고정한 823장만 받아 집계 JSON만 표준 출력에 쓴다. 자료 출처와
처리 범위는 panel_study.md 및 region_study.md 참조. 별도 평가 177장은 제외한다.
이 개발 자료는 여러 연구에서 이미 썼다. 결과는 탐색용이며 기준을 사후 조정하거나
UI PICK 새 시안의 미감, 실사용률, 후보끼리의 다양성으로 해석하면 안 된다.

1~5점 중 아래 두 범주에 대응하도록 원척도 1~10점 중 1~4점을 낮음으로 고정했다.
한 평가 행에서 미감과 사용성이 동시에 낮아야 1이다. 종합점수, 비평 수,
평점 평균, 극단값 조합은 쓰지 않는다. 같은 화면의 서로 다른 두 행을 무작위로
뽑는 경우를 전수 평균한다. 평가자 신원이 보장되지 않아 독립된 두 사람 간
일치나 평가자별 편향을 추정할 수 없다. 평가자 중복이 화면 간에도 있을 수 있다.

일치도는 화면 단위 등가중이다. 검증 폴드와 평가 수가 같은 층 안에서 독립인
두 평가의 기대 일치율을 빼고, 가능한 잔여 일치율로 나눈다. 순열은 두 평점의
짝을 유지한 채 층 안에서 평가 행을 재배치한다. 이는 행의 교환 가능성을 가정한
보조 점검이다. 앱·과업·유사성으로 연결된 그룹 단위 재표집과 함께 해석한다.
판정은 아래 GATE로 고정하며 통과해도 다음 개발 실험만 허용한다.
"""

import json
import re
import unicodedata

import numpy as np


LOW = 4
SEED = 20261221
SHUFFLES, BOOTS, SPLITS = 3999, 3000, 512
GATE = {
    "minPositiveScreens": 50, "minPositiveGroups": 30, "minRepeatedPositiveGroups": 10,
    "minGroupsEachClassPerFold": 5, "minPositiveKappaFolds": 4,
    "minStratifiedKappa": .10, "clusterLowerBoundMustExceed": 0., "maxPermutationP": .05,
}


def load_development():
    """No score, predicted feature, model or comment from an earlier fit is needed."""
    from training import panel_data as panel

    ids, folds = panel._keys_and_folds()
    index = {key: i for i, key in enumerate(ids)}
    rows = [[] for _ in ids]
    tasks = [set() for _ in ids]
    for i, record in panel._rows(panel.critique.DATA, index, panel.REVIEWS):
        rows[i].append((float(record["aesthetics_rating"]), float(record["usability_rating"])))
        # Exactly panel_data._labels normalization, rechecked by _groups' pinned digest.
        task = re.sub(r"[^\w]", "", unicodedata.normalize("NFKC", record["task"]).casefold())
        if task:
            tasks[i].add(task)
    if sum(map(len, rows)) != 2455 or not all(rows):
        raise ValueError("Unexpected development coverage")
    groups, _ = panel._groups(ids, index, tasks, folds)
    return rows, groups, folds


def counts(rows):
    """Per screen columns are total, low aesthetics, low usability, and joint low."""
    out = np.empty((len(rows), 4), dtype=np.int64)
    for i, screen in enumerate(rows):
        x = np.asarray(screen)
        if (x.ndim != 2 or x.shape[1] != 2 or not len(x) or x.dtype.kind not in "iuf"
                or not ((x >= 1) & (x <= 10)).all()):
            raise ValueError("Expected paired ratings on the original 1–10 scale")
        a, u = (x <= LOW).T
        out[i] = len(x), a.sum(), u.sum(), (a & u).sum()
    return out


def _summary(values, groups):
    n, a, u, k = values.T
    return {
        "screens": len(n), "groups": len(np.unique(groups)), "rows": int(n.sum()),
        "rowCountsByScreen": {str(m): int((n == m).sum()) for m in np.unique(n)},
        "lowAesthetics": int(a.sum()), "lowUsability": int(u.sum()), "jointLow": int(k.sum()),
        "jointRate": float(k.sum() / n.sum()), "meanScreenRate": float(np.mean(k / n)),
        "independentAxesRowRate": float((a.sum()/n.sum()) * (u.sum()/n.sum())),
        "positiveScreens": int((k > 0).sum()), "repeatedPositiveScreens": int((k > 1).sum()),
        "positiveGroups": len(np.unique(groups[k > 0])),
        "negativeGroups": len(np.unique(groups[k < n])),
        "repeatedPositiveGroups": len(np.unique(groups[k > 1])),
    }


def _ratio(a, b):
    return float(a/b) if b > 1e-12 else None


def _range(x):
    v = x[np.isfinite(x)]
    q = np.percentile(v, [2.5, 50, 97.5]).tolist() if len(v) else [None]*3
    return dict(valid=len(v), lo=q[0], median=q[1], hi=q[2])


def _strata(n, f):
    for fold in np.unique(f):
        for m in np.unique(n[f == fold]):
            yield np.flatnonzero((f == fold) & (n == m))


def _moments(n, k):
    # P(first positive), P(first and second positive), sampled without replacement.
    return k/n, k*(k-1)/(n*(n-1))


def _agreement(n, k, f):
    p, q = _moments(n, k)
    prev, both = p.mean(), q.mean()
    independent = sum(len(ix) * p[ix].mean()**2 for ix in _strata(n, f))/len(n)
    return {
        "firstLow": float(prev), "bothLow": float(both),
        "repeatGivenLow": _ratio(both, prev), "independentRepeatGivenLow": _ratio(independent, prev),
        "agreement": float(1 - 2*(prev-both)),
        "independentAgreement": float(1 - 2*(prev-independent)),
        "stratifiedKappa": _ratio(both-independent, prev-independent),
    }


def _shuffle(n, k, f, rng):
    """Monte Carlo one-sided test. Pairs are preserved within each rating row."""
    exact = 0.
    draws = np.zeros(SHUFFLES)
    for ix in _strata(n, f):
        m = int(n[ix[0]])
        total, low = len(ix)*m, int(k[ix].sum())
        exact += len(ix) * low*(low-1)/(total*(total-1))
        flags = np.arange(total) < low
        for start in range(0, SHUFFLES, 128):
            block = draws[start:start+128]
            rows = rng.permuted(np.broadcast_to(flags, (len(block), total)), axis=1)
            joint = rows.reshape(len(block), len(ix), m).sum(2)
            block += (joint*(joint-1)).sum(1)/(m*(m-1))
    paired = _moments(n, k)[1].mean()
    draws /= len(n)
    return {
        "expectedBothLow": float(exact/len(n)), "bothLow": _range(draws),
        "p": float((1 + np.count_nonzero(draws >= paired-1e-12))/(1+SHUFFLES)),
    }


def _bootstrap(n, k, g, f, rng):
    """Within each fold resample entire groups. Re-estimate the null in every draw."""
    p, q = _moments(n, k)
    first, idx = np.unique(g, return_index=True, return_inverse=True)[1:]
    by_fold = [np.flatnonzero(f[first] == fold) for fold in np.unique(f)]
    strata = list(_strata(n, f))
    result = np.full(BOOTS, np.nan)
    for start in range(0, BOOTS, 128):
        out = result[start:start+128]
        weights = np.empty((len(out), len(first)))
        for ix in by_fold:
            weights[:, ix] = rng.multinomial(len(ix), np.full(len(ix), 1/len(ix)), size=len(out))
        w = weights[:, idx]
        expected = np.zeros(len(w))
        for ix in strata:
            mass = w[:, ix].sum(1)
            pos = (w[:, ix]*p[ix]).sum(1)
            expected += pos**2 / np.maximum(mass, 1)
        denom = (w*p).sum(1) - expected
        np.divide((w*q).sum(1) - expected, denom, where=denom > 1e-10, out=out)
    return _range(result)


def _split(n, k, rng):
    """Repeat random half-panels. Spread describes partition sensitivity, not a CI."""
    m = n//2
    first = rng.hypergeometric(k, n-k, m, size=(SPLITS, len(n)))
    a, b = first/m, (k-first)/(n-m)
    ac, bc = a-a.mean(1, keepdims=True), b-b.mean(1, keepdims=True)
    norm = np.sqrt((ac**2).sum(1) * (bc**2).sum(1))
    rho = np.divide((ac*bc).sum(1), norm, where=norm > 0, out=np.full(SPLITS, np.nan))
    return {"pearson": _range(rho), "meanAbsoluteDifference": _range(abs(a-b).mean(1)),
            "crossHalfAgreement": _range((a*b + (1-a)*(1-b)).mean(1))}


def report(rows, groups, folds):
    """Numerical entry point for screen-indexed evaluation rows. Never emit identifiers."""
    data = counts(rows)
    g, f = np.asarray(groups), np.asarray(folds)
    if not len(data) or any(v.shape != (len(data),) or v.dtype.kind not in "iu" for v in (g, f)):
        raise ValueError("Require one integer group and fold per screen")
    first, idx = np.unique(g, return_index=True, return_inverse=True)[1:]
    if not np.array_equal(f[first][idx], f):
        raise ValueError("A connected group crosses development folds")
    out = {
        "cutoffInclusive": LOW, "seed": SEED, "shuffles": SHUFFLES, "bootstraps": BOOTS,
        "splitRepeats": SPLITS, "gate": GATE.copy(), "all": _summary(data, g),
        "folds": [], "advanceToDevelopmentFit": False,
    }
    keep = data[:, 0] >= 2
    for fold in np.unique(f):
        member = f == fold
        ix = keep & member
        one = {"fold": int(fold), "all": _summary(data[member], g[member]), "paired": None}
        if ix.any():
            one["paired"] = _summary(data[ix], g[ix]) | _agreement(data[ix, 0], data[ix, 3], f[ix])
        out["folds"].append(one)
    if not keep.any():
        out["reason"] = "No screens with two distinct rating rows"
        return out
    n, k, g, f = data[keep, 0], data[keep, 3], g[keep], f[keep]
    split, shuffle, boot = map(np.random.default_rng, np.random.SeedSequence(SEED).spawn(3))
    paired = _summary(data[keep], g) | _agreement(n, k, f)
    ci = _bootstrap(n, k, g, f, boot)
    null = _shuffle(n, k, f, shuffle)
    out.update(paired=paired, randomHalves=_split(n, k, split),
               clusterKappa95=ci, permutation=null)
    by_fold = [v["paired"] or {} for v in out["folds"]]
    tests = {
        "support": (paired["positiveScreens"] >= GATE["minPositiveScreens"]
                    and paired["positiveGroups"] >= GATE["minPositiveGroups"]
                    and paired["repeatedPositiveGroups"] >= GATE["minRepeatedPositiveGroups"]),
        "foldSupport": len(by_fold) == 5 and all(
            min(v.get("positiveGroups", 0), v.get("negativeGroups", 0))
            >= GATE["minGroupsEachClassPerFold"] for v in by_fold),
        "foldStability": sum((v.get("stratifiedKappa") or 0) > 0 for v in by_fold)
                         >= GATE["minPositiveKappaFolds"],
        "agreement": (paired["stratifiedKappa"] or 0) >= GATE["minStratifiedKappa"],
        "groupRobust": ci["valid"] == BOOTS and ci["lo"] > GATE["clusterLowerBoundMustExceed"],
        "permutation": null["p"] <= GATE["maxPermutationP"],
    }
    out.update(criteria=tests, advanceToDevelopmentFit=all(tests.values()))
    return out


if __name__ == "__main__":
    print(json.dumps(report(*load_development()), ensure_ascii=False, indent=2, allow_nan=False))
