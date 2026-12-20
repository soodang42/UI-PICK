"""Additional checks of actual enriched hints. No user project or live requests."""

from training import reading_distance as data
from training.reading_distance import study_prior as prior, np, json
from server import visible_components as ranker
from server import atelier_release
from server.design_learning import CURRENT
from types import SimpleNamespace
from unittest.mock import patch
from time import monotonic


def menu_stats(associated, width):
    navs = data.probes("ribbon", [data.menu(r, m, width) for r, m in associated])
    labels = data.probes("type", [v for r, m in associated for v in data.labels(r, m, width)])
    result = []
    for i, z in enumerate(navs):
        fallback = z.get("fallback", z)
        metrics = [
            max(z[k], fallback[k]) for k in ("labelDeficit", "touchDeficit", "overlap", "overflow")
        ]
        result.append(
            [
                *(row["lines"] > 1 for row in labels[i * 3 : i * 3 + 3]),
                *[d > 0.001 for d in metrics],
                float(fallback["size"] < 10.0),
            ]
        )
    return np.array(result, dtype=float)


def run():
    parts = data.products("learn")
    chosen = []
    duration = []
    count = 0
    ctx = CURRENT.set(atelier_release.for_request(None))
    try:
        for row in parts:
            data.check()
            req = SimpleNamespace(text=row[0], continuity="", tasteHints=[], surface="app")
            records = []
            original = ranker.calibrated

            def listen(rows, base, *rest):
                t = monotonic()
                result = original(rows, base, *rest)
                duration.append(monotonic() - t)
                records.append((rows, base, result))
                return result

            with patch.object(ranker, "calibrated", side_effect=listen):
                plans = prior.profiles(req, True)
                if not records:
                    continue
                draft = prior.profiles(req, False)
            if len(records) != 2 or records[0] != records[1]:
                raise ValueError("Different generated profiles")
            rows, base, proposed = records[0]
            with patch.object(ranker, "read", return_value=None):
                normal = prior.profiles(req, True)
            for a, b, c in zip(plans, normal, draft, strict=True):
                for k in ("시점과빛", "시각매체", "강조색상각과채도", "색차_ab", "명도100점_배경_강조"):
                    if a.get(k) != b.get(k):
                        raise ValueError("Art or color changed")
                for k in ("동작", "동작모서리", "활자", "탭", "면명도"):
                    if a.get(k) != c.get(k):
                        raise ValueError("Change after handoff")
                count += a != b
            for option in (base, proposed):
                chosen.extend((row, data.surface(r, p)) for r, p in zip(rows, option, strict=True))
    finally:
        CURRENT.reset(ctx)
    if not chosen:
        raise ValueError("No eligible requests")
    print(
        "eligible",
        len(chosen) // 18,
        "out of",
        len(parts),
        "updated",
        count,
        "added ms p50/p95",
        (np.quantile(duration, [0.5, 0.95]) * 1000).round(3).tolist(),
        flush=True,
    )
    for w in (320, 375, 430):
        measurements = menu_stats(chosen, w).reshape(-1, 2, 9, 8)
        by_size = {
            str(size): measurements[:, :, :size].sum((0, 2)).astype(int).tolist() for size in (3, 6, 9)
        }
        print(w, json.dumps(by_size), flush=True)
        if measurements[:, 1, :, 3:].sum() > measurements[:, 0, :, 3:].sum():
            raise ValueError("Inspect menu degradation")


if __name__ == "__main__":
    with data.night.awake(True):
        run()
