"""기존 9안 기획 응답의 동작 제안 간 차이만 집계한다. python -B -m training.measure_cues"""

import json
from pathlib import Path
from statistics import mean, median
from itertools import combinations
import math
from types import SimpleNamespace

from server import atelier, atelier_release, scene_relation, study_prior
from server.design_learning import CURRENT


def measure(folder, calibrated=False):
    seen, rows, distances = set(), [], []
    for path in sorted(folder.glob("*/plan.json")):
        source = path.with_name("request.txt")
        if not source.is_file():
            continue
        sketches = json.loads(path.read_text(encoding="utf-8-sig")).get("sketches")
        if (
            not isinstance(sketches, list)
            or len(sketches) != 9
            or not all(
                all(s.get(k) for k in ("snapshot", "subject", "art", "focus", "typeBox"))
                for s in sketches
            )
        ):
            continue
        key = json.dumps(sketches, sort_keys=True)
        if key in seen:
            continue
        brief = source.read_text(encoding="utf-8-sig").strip()
        req = SimpleNamespace(text=brief, surface="app", tasteHints=[], continuity="")
        if (
            not brief
            or not study_prior.active(req)
            or scene_relation.FIXED.search(brief)
            or atelier.CTA_FIXED.search(brief)
            or atelier.TYPE_FIXED.search(brief)
        ):
            continue
        profiles = study_prior.profiles(req, planning=False)
        usable = [
            i
            for i, s in enumerate(sketches)
            if s["art"].strip().lower() not in ("", "none", "없음")
            and "동작폭" in profiles[i]
            and "동작" in profiles[i]
        ]
        if len(usable) < 2:
            continue
        # 앞 시안이 뒷 시안의 거리 제약에 쓰이므로 계산 후에만 제외한다.
        method = scene_relation.calibrated if calibrated else scene_relation.propose
        proposals = method(brief, [SimpleNamespace(**s) for s in sketches])
        if len(proposals) != 9:
            continue
        seen.add(key)
        values = []
        for size in (3, 6, 9):
            chosen = [scene_relation._signature(proposals[i]) for i in usable if i < size]
            if len(chosen) < 2:
                values.append(None)
                continue
            ds = [math.dist(a, b) for a, b in combinations(chosen, 2)]
            values.append((min(ds), median(ds), len(set(chosen))))
        distances.append(values)
        for i in usable:
            cue = profiles[i]
            if calibrated:
                x, _, width, height = scene_relation.interaction(
                    proposals[i], sketches[i]["typeBox"][2], cue
                )
            else:
                x, _, width = proposals[i][-3:]
                height = 52
            rows.append(
                (
                    abs(width - cue["동작폭"]),
                    abs(height - cue["동작"][1]),
                    cue["동작"][3],
                    width,
                    x + width / 2 - 180,
                )
            )
    return len(seen), rows, distances


def mismatch(row, tolerance):
    # atelier._sample의 넓은 동작 경계 260. 가운데 허용치는 측정용 가정이다.
    _, _, label, width, offset = row
    measured = (
        "넓게"
        if width >= 260
        else "가운데"
        if abs(offset) <= tolerance
        else "왼쪽"
        if offset < 0
        else "오른쪽"
    )
    return label != measured


def display(decks, rows, distances):
    for size, values in zip((3, 6, 9), zip(*distances)):
        stats = [row for row in values if row]
        if stats:
            print(
                size,
                "시안 차이의 최솟값과 중앙값 및 가짓수 평균",
                *[round(mean(f), 5) for f in zip(*stats)],
            )
    print("기획 묶음", decks, "비교 가능 시안", len(rows))
    if not rows:
        return
    for i, (label, threshold) in enumerate((("폭", 36), ("높이", 4))):
        diff = [row[i] for row in rows]
        print(
            label,
            "불일치",
            sum(d != 0 for d in diff),
            "평균 절대차",
            round(mean(diff), 2),
            "중앙 절대차",
            median(diff),
            threshold,
            "픽셀 이상",
            sum(d >= threshold for d in diff),
        )
    print("넓은 동작 여부 불일치", sum((r[2] == "넓게") != (r[3] >= 260) for r in rows))
    for tolerance in (9, 18, 27):
        print(
            "가운데 허용 반경", tolerance, "픽셀 정렬 불일치", sum(mismatch(r, tolerance) for r in rows)
        )
    print(
        "폭 36픽셀 이상 또는 높이 4픽셀 이상 또는 정렬 불일치(18픽셀 기준)",
        sum(r[0] >= 36 or r[1] >= 4 or mismatch(r, 18) for r in rows),
    )


def main():
    token = CURRENT.set(atelier_release.for_request({}))
    try:
        folder = Path(__file__).resolve().parents[1] / ".local" / "glass"
        for active in (False, True):
            print("적용 후" if active else "적용 전")
            display(*measure(folder, active))
    finally:
        CURRENT.reset(token)


if __name__ == "__main__":
    main()
