"""Local numeric observations of the shipped Korean navigation layout.

Synthetic team topics only. Neither authored project nor screenshot is read.
The browser returns box dimensions. No API or image generation is involved.
"""

from training import reading_distance as source
from training.reading_distance import np, ROOT, sha256, check, json, subprocess
from server import menu_study as prior, visual_brief
from types import SimpleNamespace
from pathlib import Path

OUT = source.night.OUT / "strip-v1"
WIDTHS = {"learn": (320, 390), "dev": (360,), "check": (344, 412)}
BATCH = 1152
BROWSER = ROOT / "training/measure_menu.mjs"
INPUTS = (
    BROWSER,
    ROOT / "src/composed/RibbonModel.ts",
    ROOT / "src/composed/Ribbon.tsx",
    ROOT / "src/composed/ribbon.css",
    ROOT / "src/composed/craft.css",
    ROOT / "src/composed/app-navigation.css",
    ROOT / "package-lock.json",
    ROOT / "src/composed/CraftGlyph.tsx",
    ROOT / "node_modules/pretendard/dist/web/variable/woff2/PretendardVariable.woff2",
)


def sha(path):
    return sha256(Path(path).read_bytes()).hexdigest()


def stamp():
    return {path.relative_to(ROOT).as_posix(): sha(path) for path in INPUTS}


def prior_plan(brief, labels, study, rep):
    # Generate a numeric test of the menu-correction path. Starting with one
    # repeated family is what currently triggers the learned refinement.
    # Use the existing public sampler, with separate random draws per training run.
    sketches = [
        SimpleNamespace(
            focus=[(360 - w) // 2, cy - h // 2, w, h],
            typeBox=[24, ty - size // 2, size],
            display=[2] * len(labels),
            bar=[0, 60, 0, 0, 0, 0, 0],
        )
        for w, h, cy, ty, size, *_ in study
    ]
    plan = SimpleNamespace(sketches=sketches, tabs=[SimpleNamespace(label=label) for label in labels])
    req = SimpleNamespace(
        text=brief if not rep else f"{brief} | {rep}", tasteHints=[], surface="app", continuity=""
    )
    fn = getattr(prior, "baseline", prior.refine)
    fn(req, plan)
    return sketches


def extract(sketches):
    return [(*s.bar[:5], s.display[0]) for s in sketches]


def job(row, labels, paint, width):
    return dict(
        width=width,
        labels=list(labels),
        paint=paint,
        display=int(row[-1]),
        bar=[*map(int, row[:5]), 0, 0],
    )


def observe(items):
    check()
    cache = OUT / "measurements"
    cache.mkdir(exist_ok=True, parents=True)
    finger = json.dumps(stamp(), sort_keys=True).encode()
    packed = [
        json.dumps(item, ensure_ascii=False, sort_keys=True, separators=(",", ":")) for item in items
    ]
    keys = list(dict.fromkeys(packed))
    table = {}
    for start in range(0, len(keys), BATCH):
        check()
        subset = keys[start : start + BATCH]
        payload = ("[" + ",".join(subset) + "]").encode("utf8")
        name = cache / (sha256(finger + payload).hexdigest() + ".json")
        if not name.exists():
            out = subprocess.run(
                ["node", str(BROWSER)],
                input=payload,
                stdout=subprocess.PIPE,
                cwd=ROOT,
                timeout=240,
                check=True,
            )
            decoded = json.loads(out.stdout)
        else:
            decoded = json.loads(name.read_bytes())
        check()
        for key, r in zip(subset, decoded, strict=True):
            k = json.loads(key)
            if r["top"] != k["bar"][0] or r["format"] not in ("stack", "text", "inline"):
                raise ValueError("Invalid menu position or format")
            if not (len(r["hits"]) == len(r["icons"]) == len(r["words"]) == len(k["labels"])):
                raise ValueError("Unmatched navigation item")
            table[key] = r
        if not name.exists():
            tmp = name.with_suffix(".part")
            tmp.write_text(json.dumps(decoded, allow_nan=False), encoding="utf8")
            tmp.replace(name)
        print("measured", len(table), "/", len(keys), flush=True)
    return [table[k] for k in packed]


def examples(which):
    if which not in ("learn", "dev"):
        raise ValueError("Reserved partition")
    rows = []
    for idx, topic in enumerate(source.products(which)):
        check()
        text = topic[0]
        labels = topic[10].split("|")
        if prior.FIXED.search(text) or not 2 <= len(labels) <= 5:
            continue
        req = SimpleNamespace(text=text, tasteHints=[], surface="app", continuity="")
        study = visual_brief.study(req)
        # Include cross-draw pairs of compatible controls; the whole topic,
        # all alternative roles and both neutral surfaces stay in one split.
        all_rows = [r for rep in range(2) for r in extract(prior_plan(text, labels, study, rep))]
        if len(all_rows) != 18:
            raise ValueError("Missing tab candidates")
        rows.append((idx, labels, all_rows))
    return rows


def capture(which):
    cases = examples(which)
    jobs = []
    index = []
    for topic, labels, rows in cases:
        for width in WIDTHS[which]:
            for paint in (0, 1):
                start = len(jobs)
                jobs.extend(job(r, labels, paint, width) for r in rows)
                index.append((topic, labels, rows, start, width, paint))
    metrics = observe(jobs)
    for topic, labels, rows, start, width, paint in index:
        yield topic, labels, rows, metrics[start : start + len(rows)], width, paint


if __name__ == "__main__":
    for k in ("learn", "dev"):
        print(k, "measured groups", sum(1 for _ in capture(k)), flush=True)
