"""Dev-only paired replay of the component handoff, with synthetic inputs.

Use python -B -m training.reading_transfer --limit 12. No project, plan,
API, image generation or saved outputs. The planner is simulated by passing
through its numerical suggestions, with an optional repeated-menu stress case.
The actual app's geometry functions and local font probe perform the rest.
These distances describe components and text pressure, not aesthetic quality.
"""

import argparse
from copy import deepcopy
import json
import random
import subprocess
from types import SimpleNamespace
from unittest.mock import patch

import numpy as np

from server import atelier_release, canvas, menu_study, scene_relation, visible_components
from server.design_learning import CURRENT
from training import reading_distance as data

WIDTH = 360  # development width only
ARMS = ("previous", "current")
STAGES = ("suggestion", "handoff")
LOSS = ("span", "height", "radius", "menu_side", "menu_format", "menu_inset")
PRESSURE = ("heading_wrap", "body_wrap", "cta_wrap", "cta_compact_too_wide", "tab_touch")

# The regular menu probe accepts only the atelier alphabet. The refined
# sketch can include inline icons and a different height, so pass the actual
# aligned numeric recipe to the same solver. No input enters JS source.
SOLVER = """
import {readFileSync} from 'node:fs'
import {ribbonLayout} from './src/composed/RibbonModel.ts'
const jobs = JSON.parse(readFileSync(0, 'utf8'))
function measure(r, labels, width, allowSymbols) {
  const m = ribbonLayout(r, labels, width, allowSymbols, false)
  const minWidth = Math.min(...m.slots.map(s=>s.width))
  return {top:Number(r.top),format:['text','symbol','stack','inline'].indexOf(m.format),
          size:m.size,icon:m.icon,inset:m.inset,height:m.height,minWidth,
          touchDeficit:Math.max(0,44-Math.min(minWidth,m.height))}
}
process.stdout.write(JSON.stringify(jobs.map(([r,labels,width])=>[
  measure(r,labels,width,true),measure(r,labels,width,false)])))
"""


def ribbons(jobs):
    data.check()
    call = subprocess.run(
        ["node", "--import", "tsx", "--input-type=module", "-e", SOLVER],
        input=json.dumps(jobs, ensure_ascii=False), cwd=data.ROOT, encoding="utf8",
        capture_output=True, timeout=120, check=False,
    )
    if call.returncode:
        raise RuntimeError("Offline RibbonModel probe failed")
    result = json.loads(call.stdout)
    if len(result) != len(jobs) or any(x["format"] < 0 for pair in result for x in pair):
        raise ValueError("Incomplete menu measurements")
    return result


def profiles(req, current):
    """Read the exact production choices before and after calibration."""
    sampled = []
    original = visible_components.calibrated

    def tap(rows, base, *args):
        result = original(rows, base, *args) if current else base
        sampled.append([data.surface(r, p) for r, p in zip(rows, result, strict=True)])
        return result

    with patch.object(visible_components, "calibrated", side_effect=tap):
        plan = data.study_prior.profiles(req, planning=True)
        draw = data.study_prior.profiles(req)
    if not sampled:
        return None
    if len(sampled) != 2 or sampled[0] != sampled[1] or len(plan) != 9:
        raise ValueError("Different planning and drawing profiles")
    for hint, p in zip(plan, sampled[0], strict=True):
        assert hint["탐색"] == [
            "상단" if p["nav"] == "top" else "하단",
            {"icons": "아이콘", "both": "아이콘과 글자", "text": "글자"}[p["display"]],
            p["inset"],
        ]
    return sampled[0], draw


def sketch(product, i, studio, p, n):
    # Only a geometric surrogate. Hold scene content, title and action labels
    # constant between arms. All positions have an artwork opportunity.
    w, h, cy, ty, font = studio[:5]
    both = p["display"] == "both"
    height = max(48, p["tabSize"] + 46) if both else 50
    return canvas.Sketch(
        subject=f"{i}/{product[6]}", snapshot=product[8], art=product[6],
        focus=[(360-w)//2, cy-h//2, w, h], typeBox=[24, ty-font//2, font],
        bar=[int(p["nav"] == "top"), height, p["inset"], 0, 0, 0, 0],
        display=[{"text": 0, "icons": 1, "both": 2}[p["display"]]] * n,
    )


def menu(s, p, tabs):
    # Nominal blank paint, equal renderer slots and default icon/gap. The
    # compiler's side, frame and display overrides happen after this step.
    side, height, inset, bottom, radius = s.bar[:5]
    width = (360-2*inset)//len(tabs)
    return canvas.ribbon(dict(
        side="T" if side else "B", frame=[height, inset, bottom, radius],
        fill="none", stroke="none", active="none", ink="#101010", selected="#101010",
        type=[p["tabSize"], 22, 3, 600],
        keys=[[inset+i*width, width, 0, 0, mode] for i, mode in enumerate(s.display)],
    ), tabs, "#ffffff")


def stages(req, product, study, arm, stress):
    rows, draw = arm
    labels = product[10].split("|")
    tabs = [SimpleNamespace(label=t) for t in labels]
    sketches = [sketch(product, i, study[i], p, len(tabs)) for i, p in enumerate(rows)]
    menus = [menu(s, p, tabs) for s, p in zip(sketches, rows, strict=True)]
    if stress:
        for s in sketches:
            s.bar = [0, 60, 0, 0, 0, 0, 0]
            s.display = [2] * len(tabs)
    plan = SimpleNamespace(sketches=sketches, tabs=tabs)
    canvas.visual_brief.rebalance(req, plan)
    menu_study.refine(req, plan)
    # advice() computes this deterministic deck for each index. Reuse it
    # only for this arm and product. Abort if it would need fallback.
    relations = scene_relation.calibrated(req.text, sketches)
    if len(relations) != 9 or scene_relation.FIXED.search(req.text):
        raise ValueError("Incomplete synthetic scene")
    before, after, losses = [], [], []
    for s, r, p, hint, raw in zip(sketches, relations, rows, draw, menus, strict=True):
        before.append((product, p, raw, 312))
        nav = deepcopy(raw)
        canvas.align_ribbon(nav, s)
        _, _, span, height = scene_relation.interaction(r, s.typeBox[2], hint)
        if span != hint["동작폭"] or height != hint["동작"][1]:
            raise ValueError("Inconsistent action geometry")
        q = dict(p, heading=s.typeBox[2], span=span, height=height, radius=hint["동작모서리"])
        after.append((product, q, nav, r[6]))
        losses.append([
            *(p[k] != q[k] for k in LOSS[:3]), raw["top"] != nav["top"],
            any(raw[k] != nav[k] for k in ("inline", "labels", "icons")),
            raw["inset"] != nav["inset"],
        ])
    return before + after, losses


def measure(cases):
    jobs, copies = [], []
    for product, profile, recipe, room in cases:
        jobs.append([recipe, product[10].split("|"), WIDTH])
        heading, body, action = data.labels(product, profile, WIDTH)
        copies.extend((dict(heading, width=room), body, action))
    navs = ribbons(jobs)
    text = data.probes("type", copies)
    data.check()
    vectors, pressure = [], []
    for i, (_, p, _, room) in enumerate(cases):
        nav, fallback = navs[i]
        chars = text[i*3:i*3+3]
        # reading_distance uses fixed 312-unit title regions. Retain its
        # dimensions while accounting for the real recommended title width.
        frame = dict(nav, fallback=fallback, labelDeficit=0)
        x, _ = data.projection(p, WIDTH, frame, chars)
        x[23] = min(room, chars[0]["width"])
        x[22] = (room-x[23]) * {"left": 0, "center": .5, "right": 1}[p["align"]]
        vectors.append(x)
        pressure.append([
            *(c["lines"] > 1 for c in chars),
            chars[2]["compactWidth"] > copies[i*3+2]["width"] + .5,
            max(nav["touchDeficit"], fallback["touchDeficit"]) > .001,
        ])
    # Each topic supplies both arms, each with the same two stages.
    return tuple(np.asarray(a).reshape(-1, 2, 2, 9, len(a[0])) for a in (vectors, pressure))


def mean(x):
    return x.mean(axis=0).round(6).tolist()


def scores(grid):
    i, j = np.triu_indices(grid.shape[-2], 1)
    distances = data.distances(grid[..., i, :], grid[..., j, :])
    avg = distances.mean(-1)
    values = np.concatenate((avg.min(-1, keepdims=True), avg.mean(-1, keepdims=True),
                             distances.mean(-2)), axis=-1)
    delta = values[:, 1] - values[:, 0]
    # Paired bootstrap over whole topics, never over pairs of the same deck.
    rng = np.random.default_rng(29031)
    draws = delta[rng.integers(len(delta), size=(3000, len(delta)))].mean(1)
    return dict(previous=mean(values[:, 0]), current=mean(values[:, 1]), delta=mean(delta),
                band95=np.quantile(draws, [.025, .975], axis=0).round(6).tolist())


def run(limit, stress):
    data.check()
    if not visible_components.read() or not visible_components.energy.NET:
        raise ValueError("Missing approved component ranker")
    products = data.products("dev")
    random.Random(7071).shuffle(products)
    cases, losses = [], []
    token = CURRENT.set(atelier_release.for_request(None))
    try:
        for product in products[:limit]:
            data.check()
            req = SimpleNamespace(text=product[0], tasteHints=[], surface="app", continuity="")
            study = canvas.visual_brief.study(req)
            arms = [profiles(req, current) for current in (False, True)]
            if all(a is None for a in arms):
                continue
            for arm in arms:
                data.check()
                rows, changed = stages(req, product, study, arm, stress)
                cases.extend(rows)
                losses.append(changed)
    finally:
        CURRENT.reset(token)
    if not cases:
        raise ValueError("No eligible development topics")
    grid, pressure = measure(cases)
    changed = np.array(losses).reshape(len(grid), 2, 9, len(LOSS))
    report = dict(
        split="synthetic-dev", requested=min(limit, len(products)), eligible=len(grid),
        width=WIDTH, stress_menu=stress, arms=ARMS, stages=STAGES, overwrite=LOSS,
        pressure=PRESSURE, scores=("nearest", "mean", "type", "button", "menu"),
        note="Ablation zeros unverified paint categories without redistributing their weights. "
             "Pressure is before automatic fitting. No generated designs or aesthetic ratings.",
        prefixes={},
    )
    for n in (3, 6, 9):
        group = dict(overwrite_count=changed[:, :, :n].sum((0, 2)).tolist())
        for k, stage in enumerate(STAGES):
            projected = grid[:, :, k, :n]
            geometry = projected.copy()
            geometry[..., 14:17] = 0
            group[stage] = dict(
                proxy=scores(projected), no_paint=scores(geometry),
                pressure_count=pressure[:, :, k, :n].sum((0, 2)).tolist(),
                changed_without_paint=int(np.any(geometry[:, 0] != geometry[:, 1], axis=-1).sum()),
            )
        report["prefixes"][n] = group
    return report


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--limit", type=int, default=12)
    parser.add_argument("--stress-menu", action="store_true")
    opts = parser.parse_args()
    if opts.limit < 1:
        parser.error("limit must be positive")
    print(json.dumps(run(opts.limit, opts.stress_menu), allow_nan=False))
