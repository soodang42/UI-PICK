"""Learn a separate phone rating regressor with app and task isolation."""

from training import visual_encoder as v, appearance_transfer as fit, rico_frames as rico
from training.visual_encoder import np, LOCAL, Image
import argparse
import csv
from hashlib import sha256
import json
import re
import unicodedata

from scipy.sparse.csgraph import connected_components
from scipy.spatial.distance import pdist, squareform
from sklearn.model_selection import GroupKFold, GroupShuffleSplit

LOCK = LOCAL / "phone-development.json"
METADATA = "0b80662bf5e06a480dcf382f64510a93107e5018ec56453ccff082ae4e4f4bc6"


def ordered_ids():
    return sorted(rico.ids(), key=str)


def capture(upto):
    ids = ordered_ids()
    catalog = json.loads(rico.MANIFEST.read_bytes())
    if set(catalog) != {str(k) for k in ids}:
        raise ValueError("Unexpected frame ids")
    session = None
    for lo in range(0, upto, 25):
        group = ids[lo : lo + 25]
        dest = LOCAL / f"phone-features-{lo:04}.npz"
        if dest.exists():
            continue
        if session is None:
            session = v.engine()
        imgs = []
        manual = []
        tiny = []
        for key in group:
            path = rico.CACHE / f"{key}.jpg"
            if not path.exists():
                print("measured", lo, "of", len(ids))
                return
            if sha256(path.read_bytes()).hexdigest() != catalog[str(key)]["hash"]:
                raise ValueError("Bad pixel source")
            with Image.open(path) as im:
                im = im.convert("RGB")
                imgs.append(im)
                manual.append(
                    fit.web.features(np.asarray(im.resize((112, 196), Image.Resampling.LANCZOS)))
                )
                tiny.append(np.asarray(im.resize((12, 20), Image.Resampling.BILINEAR)).reshape(-1))
        deep = np.concatenate(
            [v.encode_batch(session, imgs[j : j + 5], (196, 336)) for j in range(0, len(imgs), 5)]
        )
        if not np.isfinite(deep).all():
            raise ValueError("Invalid features")
        np.savez_compressed(dest, ids=group, manual=manual, deep=deep, tiny=tiny, encoder=v.DIGEST)
    print("measured", upto)


def regions(keys, tiny):
    path = LOCAL / "ui_details.csv"
    if sha256(path.read_bytes()).hexdigest() != METADATA:
        raise ValueError("Expected pinned RICO UI metadata")
    with path.open(encoding="utf8", newline="") as f:
        apps = {int(r["UI Number"]): r["App Package Name"] for r in csv.DictReader(f)}
    # Group each full package and normalized nonempty task before fitting.
    with rico.LABELS.open(encoding="utf8", newline="") as f:
        tasks = {}
        for row in csv.DictReader(f):
            t = re.sub(r"[^\w]", "", unicodedata.normalize("NFKC", row["task"]).casefold())
            if t:
                tasks.setdefault(int(row["rico_id"]), set()).add(t)
    app = np.array([apps[q] for q in keys])
    if len(set(app)) != 885:
        raise ValueError("App count drifted")
    duplicates = (
        squareform(pdist(tiny.astype(float) / 255, metric="euclidean")) / (tiny.shape[1] ** 0.5) < 0.04
    )
    related = (app[:, None] == app) | duplicates
    links = {}
    for j, key in enumerate(keys):
        for label in tasks.get(key, ()):
            links.setdefault(label, []).append(j)
    for g in links.values():
        related[np.ix_(g, g)] = True
    count, group = connected_components(related, directed=False)
    if count < 500:
        raise ValueError("Too few independent groups")
    return group, app


def input_features():
    ids = ordered_ids()
    chunks = []
    for lo in range(0, 1000, 25):
        with np.load(LOCAL / f"phone-features-{lo:04}.npz", allow_pickle=False) as f:
            if f["encoder"].item() != v.DIGEST or f["ids"].tolist() != ids[lo : lo + 25]:
                raise ValueError("Unexpected block")
            chunks.append((f["manual"], f["deep"], f["tiny"]))
    hand, features, tiny = [np.concatenate(col).astype(float) for col in zip(*chunks)]
    groups, apps = regions(ids, tiny)
    tr, te = next(GroupShuffleSplit(1, test_size=0.2, random_state=41167).split(hand, groups=groups))
    assert not set(apps[tr]) & set(apps[te]) and not set(groups[tr]) & set(groups[te])
    return hand, features, groups, apps, tr, te


def ratings(index):
    ids = ordered_ids()
    selected = {ids[i] for i in index}
    values = {}
    with rico.LABELS.open(encoding="utf8", newline="") as f:
        for row in csv.DictReader(f):
            key = int(row["rico_id"])
            if key in selected:
                values.setdefault(key, []).append(float(row["aesthetics_rating"]))
    y = np.full(len(ids), np.nan)
    for i in index:
        y[i] = np.mean(values[ids[i]])
    if not np.isfinite(y[index]).all() or y[index].min() < 1 or y[index].max() > 10:
        raise ValueError("Missing or unexpected scores")
    return y


def choose(x, deep, groups, train, y):
    cv = np.zeros((len(train), 20))
    for a, b in GroupKFold(5, shuffle=True, random_state=8472).split(train, groups=groups[train]):
        cv[b] = fit.predict(train[a], train[b], x, deep, y)
    loss = np.mean((cv - y[train, None]) ** 2, axis=0)
    return int(loss[:4].argmin()), int(loss[4:].argmin() + 4)


def within_app(y, p, apps):
    choices = []
    count = 0
    for package in np.unique(apps):
        idx = np.flatnonzero(apps == package)
        if len(idx) < 2:
            continue
        a, b = np.triu_indices(len(idx), 1)
        d = y[idx[a]] - y[idx[b]]
        diff = (p[idx[a]] - p[idx[b]]) * d
        if (d != 0).any():
            choices.append(np.sign(diff[d != 0]).mean() * 0.5 + 0.5)
            count += int((d != 0).sum())
    return dict(
        apps=len(choices), pairs=count, ordered=round(float(np.mean(choices)), 5) if choices else None
    )


def metrics(y, z, apps):
    return dict(**fit.evaluate(y, z), sameApp=within_app(y, z, apps))


def improvement(a, b):
    return a["rmse"] < b["rmse"] and a["spearman"] > b["spearman"]


def run(test=False):
    x, deep, groups, apps, tr, te = input_features()
    fingerprint = sha256(
        np.asarray(groups, dtype="<i4").tobytes() + tr.astype("<i4").tobytes()
    ).hexdigest()
    if not test:
        # Nested grouped CV reports the whole model selection procedure.
        y = ratings(tr)
        oof = np.full((len(tr), 3), np.nan)
        for a, b in GroupKFold(5, shuffle=True, random_state=128).split(tr, groups=groups[tr]):
            t, vx = tr[a], tr[b]
            assert not set(groups[t]) & set(groups[vx])
            i, j = choose(x, deep, groups, t, y)
            out = fit.predict(t, vx, x, deep, y)
            oof[b] = np.column_stack((np.full(len(b), y[t].mean()), out[:, i], out[:, j]))
        i, j = choose(x, deep, groups, tr, y)
        held = tr
        dest = LOCK
    else:
        config = json.loads(LOCK.read_bytes())
        if not config["eligible"] or config["partition"] != fingerprint:
            raise ValueError("Candidate not locked for this partition")
        i, j = config["columns"]
        out = fit.predict(tr, te, x, deep, ratings(tr))
        y = ratings(np.r_[tr, te])
        oof = np.column_stack((np.full(len(te), y[tr].mean()), out[:, i], out[:, j]))
        held = te
        dest = LOCAL / "phone-held.json"
    result = {
        name: metrics(y[held], z, apps[held]) for name, z in zip(("mean", "simple", "neural"), oof.T)
    }
    result.update(
        partition=fingerprint,
        columns=[i, j],
        n=len(held),
        groups=len(set(groups[held])),
        apps=len(set(apps[held])),
        eligible=all(improvement(result["neural"], result[k]) for k in ("mean", "simple")),
    )
    if test:
        from training.appearance_check import bootstrap

        result["delta95"] = bootstrap(y[held], oof[:, 1], oof[:, 2], groups[held])
    if dest.exists() and json.loads(dest.read_bytes()) != result:
        raise ValueError("Changed results")
    dest.write_text(json.dumps(result, sort_keys=True, allow_nan=False), encoding="utf8")
    print(json.dumps(result))


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("action", choices=("capture", "development", "test"))
    mode = parser.parse_args().action
    if mode == "capture":
        capture(1000)
    else:
        run(mode == "test")
