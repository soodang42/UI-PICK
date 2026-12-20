"""Paired portfolios of websites. Offline CC0 ratings, no accounts or user history.

Partition on two axes so neither a viewer nor the same family of web pages
can appear in the fit and assessment within a fold. These historical ratings
were used in prior studies, so this is an exploratory cross-validation.
"""

from training import sequence_fit as base, web_appeal as web, web_appeal_data as source
from training.focal_data import stop, digest, encoder
from training.sequence_fit import np
from dataclasses import dataclass
from itertools import combinations
import csv

OUT = encoder.LOCAL / "audience-v1"
PEOPLE = 4
GROUPS = 3
SEED = 10039
TASKS = ((4, 2), (9, 3))


@dataclass
class Dataset:
    x: np.ndarray
    scores: np.ndarray
    groups: np.ndarray
    sources: np.ndarray
    users: np.ndarray
    pages: np.ndarray


def balanced(ids, folds, rng):
    order = np.unique(ids)
    rng.shuffle(order)
    mapping = {k: i % folds for i, k in enumerate(order)}
    return np.array([mapping[k] for k in ids])


def divide(x, scores, groups, sources):
    rng = np.random.default_rng(SEED)
    users = balanced(np.arange(scores.shape[1]), PEOPLE, rng)
    pages = balanced(groups, GROUPS, rng)
    return Dataset(x, scores, groups, sources, users, pages)


def read():
    raw = web.DATA / "aesthetics.txt"
    stop()
    if digest(raw) != source.FILES[raw.name][1]:
        raise ValueError("Unknown rating table")
    with raw.open(encoding="utf8") as f:
        r = csv.reader(f, delimiter="\t")
        if len(set(next(r)[1:])) != 128:
            raise ValueError("Wrong panel")
        rows = sorted(r)
    with (web.DATA / "labels.csv").open(encoding="utf8") as f:
        names = sorted(v["id"] + ".png" for v in csv.DictReader(f))
    if [v[0] for v in rows] != names:
        raise ValueError("Order mismatch")
    scores = np.array([[float(v) if v != "NA" else np.nan for v in r[1:]] for r in rows])
    sources = np.unique(["_".join(s.split("_")[:2]) for s in names], return_inverse=True)[1]
    with np.load(web.DATA / "pixels.npz", allow_pickle=False) as z:
        images, groups = z["images"], z["groups"]
        if len(images) != 1506 or not np.allclose(z["y"], np.nanmean(scores, axis=1)):
            raise ValueError("Inconsistent data")
    scores = scores[:, np.isfinite(scores).sum(0) == 100]
    if scores.shape != (1506, 124) or np.nanmax(scores) > 7 or np.nanmin(scores) < 1:
        raise ValueError("Inconsistent score scale")
    x = []
    for i, img in enumerate(images):
        if i % 100 == 0:
            stop()
        x.append(np.r_[web.features(img), web.details(img)])
    return divide(np.stack(x), scores, groups, sources)


def roles(ds, outer_user, outer_screen):
    # Reserve roughly one fifth of training groups and raters for selecting ONLY the
    # legacy blended regression model. Keep every held row out of scaling.
    people = ds.users != outer_user
    pages = ds.pages != outer_screen
    learn = np.isfinite(ds.scores) & people[None] & pages[:, None]
    test = np.isfinite(ds.scores) & ~people[None] & ~pages[:, None]
    rng = np.random.default_rng(SEED + outer_user * GROUPS + outer_screen + 41)
    a = balanced(np.arange(len(people)), 5, rng)
    b = balanced(ds.groups, 5, rng)
    partial = learn & (a[None] != 0) & (b[:, None] != 0)
    valid = learn & (a[None] == 0) & (b[:, None] == 0)
    for train, assess in ((learn, test), (partial, valid)):
        if not train.any() or not assess.any():
            raise ValueError("Empty fold")
        if (train.any(0) & assess.any(0)).any() or set(ds.groups[train.any(1)]) & set(
            ds.groups[assess.any(1)]
        ):
            raise ValueError("Shared user or page group")
    return learn, test, partial, valid


def subsets(ids, n, rng):
    # Sample at most 64 sets per person-source. Unordered uniform subsets
    # without replacement, never cherry-pick a set using its scores.
    if len(ids) < n:
        return []
    if len(ids) <= n + 2 or (n == 4 and len(ids) == 7):
        return [np.array(v) for v in combinations(ids, n)]
    seen = set()
    for _ in range(512):
        selected = tuple(sorted(map(int, rng.choice(ids, size=n, replace=False))))
        seen.add(selected)
        if len(seen) >= 64:
            break
    return [np.asarray(v) for v in sorted(seen)]


def trials(ds, test, outer_user, outer_screen, n):
    rng = np.random.default_rng(SEED + outer_user * 100 + outer_screen * 10 + n)
    groups = []
    for user in np.flatnonzero(test.any(0)):
        for source_id in np.unique(ds.sources):
            ix = np.flatnonzero(test[:, user] & (ds.sources == source_id))
            ids = rng.permutation(ix)
            keep = np.unique(ds.groups[ids], return_index=True)[1]
            rows = subsets(ids[keep], n, rng)
            if rows:
                batch = np.stack(rows)
                for row in batch:
                    rng.shuffle(row)
                groups.append((user, source_id, batch))
    return groups
