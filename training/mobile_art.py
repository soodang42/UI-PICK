"""Estimate visual relationships conditional on functional controls in rated mobile UIs."""
import argparse
import ast
from collections import Counter, defaultdict
import csv
from hashlib import sha256
import json
from pathlib import Path
import re
from statistics import mean

ROOT = Path(__file__).resolve().parents[1]
CSV = ROOT / ".local/aesthetics/uicrit_public.csv"
# Use the same coordinate conventions as learning/layout/train.py. Never save text.
BOX = re.compile(r"(?:^|, |\()([A-Z_]{3,}) (?:[^,()]{0,240}? )?(\d{1,3}) (\d{1,3}) (\d{1,3}) (\d{1,3})(?=[, )]|$)")
ROLES = ("form", "choice", "rows", "action")
KEYS = ("hero", "series", "lead", "trail", "duet", "scale", "axis", "caption", "rail", "ensemble")
SHRINKAGE = 10


def role(tags):
    if tags["TEXT_INPUT"]:
        return "form"
    if tags["CHECKBOX"] + tags["RADIO_BUTTON"] + tags["SWITCH"]:
        return "choice"
    if tags["LIST_ITEM"] >= 2:
        return "rows"
    if tags["BUTTON"]:
        return "action"
    return None


def arrange(annotation):
    boxes = {(tag, *map(int, xy)) for tag, *xy in BOX.findall(annotation)}
    task = role(Counter(b[0] for b in boxes))
    rect = [(tag, left, right, top, bottom, right-left, bottom-top, (left+right)/2, (top+bottom)/2)
            for tag, left, right, top, bottom in boxes
            if right-left >= 20 and bottom-top >= 10 and top >= 28 and bottom <= 972]
    # A pictogram can have a nested IMAGE annotation for the same visible object.
    icons = [r for r in rect if r[0] == "PICTOGRAM" and r[5] <= 220 and r[6] <= 130]
    media = [r for r in rect if r[0] in ("IMAGE", "VIDEO", "MAP")
             and r[5] * r[6] >= 4500 and not any(
                 abs(r[7]-i[7]) <= 20 and abs(r[8]-i[8]) <= 16 and r[5] < i[5]*1.25 for i in icons)]
    lines = [r for r in rect if r[0] in ("TEXT", "LABEL") and r[6] <= 70 and r[5] >= 55]

    def pairs(items):
        return ((a,b) for a in items for b in items if a != b)

    def repeated(items, axis, tolerance, other, distance):
        return any(abs(a[axis]-b[axis]) <= tolerance and abs(a[other]-b[other]) >= distance
                   for a,b in pairs(items))

    left = [i for i in icons if i[7] < 400 and any(
        abs(t[8]-i[8]) <= 26 and -10 <= t[1]-i[2] <= 110 for t in lines)]
    right = [i for i in icons if i[7] > 600 and any(
        abs(t[8]-i[8]) <= 26 and -10 <= i[1]-t[2] <= 260 for t in lines)]
    captions = [i for i in icons if any(
        abs(t[7]-i[7]) <= 48 and -5 <= t[3]-i[4] <= 32 for t in lines)]
    return task, {
        "hero": any(r[5]*r[6] >= 100000 for r in media),
        "series": any(abs(a[5]-b[5]) <= 32 and abs(a[6]-b[6]) <= 25
                      and (abs(a[7]-b[7]) >= a[5]*.9 or abs(a[8]-b[8]) >= a[6]*.9)
                      for a,b in pairs(media)),
        "lead": repeated(left, 7, 36, 8, 48),
        "trail": repeated(right, 7, 36, 8, 48),
        "duet": any(abs(a[1]-b[1]) <= 24 and 0 <= b[3]-a[4] <= 16 and a[5]>=115
                    and a[6] >= b[6] * 1.2 for a,b in pairs(lines)),
        "scale": any(a[6] >= b[6]*1.55 and a[5] >= 150 and a[6] >= 32
                     and (a[3]>=b[4] or a[4]<=b[3]) for a,b in pairs(lines)),
        "axis": any(abs(a[7]-500) <= 44 and abs(b[7]-500) <= 44 and a[5] >= 180 and
                    0 <= b[3]-a[4] <= 150 for a,b in pairs(lines)),
        "caption": repeated(captions, 8, 23, 7, 80),
        "rail": repeated(icons, 8, 23, 7, 90),
        "ensemble": repeated(icons, 7, 32, 8, 60),
    }


def read():
    rates = defaultdict(list)
    with CSV.open(encoding="utf-8-sig", newline="") as f:
        for row in csv.DictReader(f):
            rates[row["rico_id"]].append(float(row["aesthetics_rating"]))
    return {i for i, values in rates.items() if len(values) >= 2 and mean(values) >= 6}


def sample(split, ids, used, hashes):
    path = ROOT / ".local/screenai" / f"{split}.csv"
    hashes[split] = sha256(path.read_bytes()).hexdigest()
    selected = []
    with path.open(encoding="utf-8-sig", newline="") as f:
        for row in csv.DictReader(f):
            i = row["screen_id"]
            if i not in ids:
                continue
            if i in used:
                raise ValueError("duplicate screen ID")
            used.add(i)
            task, v = arrange(row["screen_annotation"])
            if task:
                selected.append((i, task, v))
    return selected


def fit(data):
    prior = {k:mean(int(v[k]) for _,_,v in data) for k in KEYS}
    profiles = {}
    for role_name in ROLES:
        rows = [v for _,r,v in data if r == role_name]
        profiles[role_name] = {k:(sum(v[k] for v in rows)+SHRINKAGE*prior[k])/(len(rows)+SHRINKAGE) for k in KEYS}
    return prior, profiles


def losses(rows, model, keys=KEYS):
    prior, profiles = model
    return [(mean((v[k]-prior[k])**2 for k in keys), mean((v[k]-profiles[r][k])**2 for k in keys))
            for _,r,v in rows]


def metrics(pairs):
    return {"screens": len(pairs), "baseline":round(mean(x for x,_ in pairs),7),
            "brier":round(mean(y for _,y in pairs),7)}


def geometry(dev=False):
    ids, used = read(), set()
    hashes = {"ratings":sha256(CSV.read_bytes()).hexdigest()}
    rows = sample("train",ids,used,hashes)
    prior, profiles = fit(rows)
    def fold(i):
        return int(sha256(i.encode()).hexdigest(),16) % 5
    cv, all_metrics, individual = [], [], {k:[] for k in KEYS}
    for n in range(5):
        a = fit([z for z in rows if fold(z[0]) != n])
        fold_rows = [z for z in rows if fold(z[0]) == n]
        cv.append((fold_rows, a))
        all_metrics.extend(losses(fold_rows, a))
        for k in KEYS:
            individual[k].append(metrics(losses(fold_rows, a, [k])))
    validation = sample("valid", ids, used, hashes)
    val = {k:metrics(losses(validation, (prior,profiles), [k])) for k in KEYS}
    passed = [k for k in KEYS if all(m["brier"] < m["baseline"] for m in individual[k]+[val[k]])]
    print("Development metrics", metrics(all_metrics), metrics(losses(validation,(prior,profiles))))
    print("Selected features",passed)
    # Only this trait satisfied all six comparisons during development.
    if passed != ["rail"]:
        raise ValueError("Unexpected validation result. Do not use a different trait automatically")
    results = {"cv":metrics([v for x,a in cv for v in losses(x,a,passed)]), "valid":val["rail"]}
    if not dev:
        test = sample("test",ids,used,hashes)
        results["test"] = metrics(losses(test,(prior,profiles),passed))
    enabled = not dev and all(m["brier"] < m["baseline"] for m in results.values())
    print(results, "enabled", enabled)
    return dict(schema=1, enabled=enabled, hashes=hashes, evaluation=results,
                n=Counter(r for _,r,_ in rows), prior=prior["rail"],
                profiles={r:round(v["rail"],7) for r,v in profiles.items()},
                folds=individual["rail"], trait="rail", shrinkage=SHRINKAGE)


# Components come from the observed issue. The target comes exclusively
# from the proposed correction that follows it in each human critique.
SUBJECTS = {
    "icon":r"\b(?:icons?|symbols?|pictograms?|glyphs?)\b",
    "type":r"\b(?:typeface|font|texts?|labels?|titles?|headings?)\b",
    "button":r"\b(?:buttons?|cta)\b",
    "navigation":r"\b(?:navigation|tabs?|navbar|toolbar|menu)\b",
    "picture":r"\b(?:images?|pictures?|logos?|photos?|illustrations?|thumbnails?|graphics?)\b",
    "entry":r"\b(?:input|fields?|placeholder|search bar|text box)\b",
    "rows":r"\b(?:rows?|lists?|cards?|thumbnails?|list items?)\b",
}
ACTIONS = {
    "lift": r"enlarg|bigger|larger|bolder|bold\b|thicker|more prominent|increas\w* (?:the )?(?:size|weight|font|text)",
    "quiet":r"smaller|thinner|lighter|shrink|reduc\w* (?:the )?(?:size|weight|font|text)|decreas\w* (?:the )?(?:size|weight|font|text)",
    "contrast":r"contrast|darker|foreground|against the background|legib|readab",
    "consistent":r"consisten|cohesi|uniform|same (?:size|style|font|weight|color)|match (?:the|other)",
    "recognition":r"familiar|meaningful|recogniz|recognis|well.known|intuitive|universally|conventional|understandable",
    "sharpen":r"resolution|pixelat|crisp|sharp|higher.quality|high.quality|\bvector\b|distort|aspect ratio",
    "caption":r"add\w* (?:a |the )?(?:text|caption|label|description|placeholder|hint)|descriptive|clearer (?:text|name|label)",
    "tint":r"colou?r|palette|hue|saturation",
}


def critiques():
    out = defaultdict(set)
    count = Counter()
    with CSV.open(encoding="utf-8-sig",newline="") as f:
        for r in csv.DictReader(f):
            notes, people = ast.literal_eval(r["comments"]), ast.literal_eval(r["comments_source"])
            if len(notes) != len(people):
                continue
            for note, source in zip(notes, people):
                if source != "human" or not isinstance(note,str):
                    continue
                count["human"] += 1
                pair = re.split(r"\bto fix\b",note.split("Bounding Box")[0],flags=re.I,maxsplit=1)
                if len(pair)!=2:
                    continue
                problem = re.split(r"\bin the current design\b",pair[0],flags=re.I)
                if len(problem)!=2:
                    continue
                roles = [k for k,rx in SUBJECTS.items() if re.search(rx, problem[1], re.I)]
                if not roles:
                    continue
                count["matched"] += 1
                for role_name in roles:
                    row = out[r["rico_id"],role_name]
                    row.update(k for k,rx in ACTIONS.items() if re.search(rx,pair[1],re.I))
    return [(uid,r,v) for (uid,r),v in sorted(out.items())],dict(count)


def suggest(rows):
    prior = {k:mean(int(k in v) for _,_,v in rows) for k in ACTIONS}
    profiles = {}
    for role_name in SUBJECTS:
        group = [v for _,r,v in rows if r==role_name]
        profiles[role_name] = {k:(sum(k in v for v in group)+24*prior[k])/(len(group)+24) for k in ACTIONS}
    return prior,profiles


def test_fixes(model, examples):
    prior,profiles = model
    per_screen = defaultdict(list)
    for uid,r,v in examples:
        per_screen[uid].append(tuple(mean(((k in v)-p[k])**2 for k in ACTIONS) for p in (prior,profiles[r])))
    return [tuple(mean(col) for col in zip(*pairs)) for pairs in per_screen.values()]


def train(dev=False):
    diag = geometry(dev)
    rows, counts = critiques()
    def group(i):
        return int(sha256(("art-actions:"+i).encode()).hexdigest(),16)
    fit_set = [z for z in rows if group(z[0])%4]
    other = [z for z in rows if not group(z[0])%4]
    results = []
    support = {r: Counter() for r in SUBJECTS}
    for n in range(5):
        fit = suggest([z for z in fit_set if group(z[0])%5!=n])
        results += test_fixes(fit,[z for z in fit_set if group(z[0])%5==n])
        for r in SUBJECTS:
            support[r].update(k for k in ACTIONS if fit[1][r][k]-fit[0][k] > .025)
    prior,profiles = suggest(fit_set)
    evaluation = {"cv":metrics(results)}
    if not dev:
        evaluation["test"] = metrics(test_fixes((prior,profiles),other))
    n = Counter(r for _,r,_ in fit_set)
    print("Action prediction", counts, n, evaluation)
    print("baseline", {k:round(v,3) for k,v in prior.items()})
    for r in SUBJECTS:
        print(r, {k:round(v-prior[k],3) for k,v in profiles[r].items() if support[r][k]==5})
    return dict(schema=1, geometry=diag, n=n, counts=counts, evaluation=evaluation, stability=support,
                train_pairs=len(fit_set),test_pairs=len(other),prior=prior,profiles=profiles,
                enabled=not dev and all(v["brier"] < v["baseline"] for v in evaluation.values()))


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--development",action="store_true")
    args = parser.parse_args()
    model = train(args.development)
    if not args.development:
        (ROOT/"server/mobile_art.json").write_text(json.dumps(model,indent=2,sort_keys=True)+"\n",encoding="utf8")
