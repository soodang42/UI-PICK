"""Fit menu decisions to measured home geometry, stripping text and artwork."""
import argparse
import json
from pathlib import Path

from training.visual_brief import fit, observe

DATA = Path(__file__).with_suffix(".json")
OUT = DATA.parents[1]/"server"/DATA.name


def sample(variant):
    width,height,_,_,size,*_ = observe(variant)
    nav = variant["canvas"]["nav"]
    return [width,height,size,int(nav["top"]),int(any(nav["icons"])),
            nav["height"],nav["inset"],nav["bottom"],nav["radius"]]


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--extract",nargs="+",type=Path)
    args = parser.parse_args()
    if args.extract:
        rows = sorted(sample(v) for file in args.extract
                      for v in json.loads(file.read_text(encoding="utf8"))["variants"])
        DATA.write_text(json.dumps(rows)+"\n",encoding="utf8")
    result = fit(json.loads(DATA.read_text(encoding="utf8")))
    OUT.write_text(json.dumps(result,indent=1)+"\n",encoding="utf8")
    print(result["n"],result["mean"])
