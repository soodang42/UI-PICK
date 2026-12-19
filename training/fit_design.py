"""Run with python -m training.fit_design. No ratings or older models are inputs."""
import argparse
import json
from threadpoolctl import threadpool_limits

from . import appearance, elements
from .visual_data import ROOT, SCREEN, HASHES


def fit(download=False):
    geometry, layout_report = elements.fit(download)
    layout_report["sha256"] = {s: HASHES[s] for s in ("train", "valid", "test")}
    tones, tone_report = appearance.fit(download)
    model = dict(
        schema="ui-pick-design-v1",
        sources=[
            dict(name="Screen Annotation", revision=SCREEN,
                 url="https://github.com/google-research-datasets/screen_annotation"),
            dict(name="HuggingFaceM4/WebSight v0.1", revision=appearance.REV,
                 url=appearance.SOURCE, file="data/"+appearance.FILE),
        ],
        license="CC BY 4.0 https://creativecommons.org/licenses/by/4.0/",
        attribution="UI PICK trained placement and tone profiles on Screen Annotation and WebSight v0.1. "
                    "See learning/NOTICE.txt for authors and modifications.",
        **geometry, tones=tones,
    )
    return model, dict(elements=layout_report, appearance=tone_report)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--download", action="store_true", help="Fetch missing reviewed files")
    parser.add_argument("--check", action="store_true", help="Verify both outputs without writing")
    args = parser.parse_args()
    with threadpool_limits(limits=1):
        model, report = fit(args.download)
    print(json.dumps(report, indent=2))
    for path, data in ((ROOT/"server/design_reference.json", model),
                       (ROOT/"training/design_metrics.json", report)):
        if args.check:
            if json.loads(path.read_text(encoding="utf8")) != data:
                raise SystemExit(f"Reproduction mismatch: {path}")
        else:
            path.write_text(json.dumps(data, allow_nan=False, indent=2)+"\n", encoding="utf8", newline="\n")


if __name__ == "__main__":
    main()
