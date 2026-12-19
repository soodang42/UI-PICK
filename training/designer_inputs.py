"""Prepare the UI subset of Contra Labs HCB without running any supplied code."""
import csv
import hashlib
import html
from html.parser import HTMLParser
import json
from pathlib import Path
import re
import sys

ROOT = Path(__file__).resolve().parents[1]
LOCAL = ROOT / ".local/designer"
HASHES = {
    "model_outputs": "ba84a421c31c390bf1874668b129cbd966dd12d9131571c071500855bb1ce15a",
    "pairwise_comparisons": "f13dd7e292c110ce3d0c6042ecf3f4cef97e3457ce0e496a09e07fbee1155259",
    "qualitative_feedback": "1e96f6894ade0a9f13396f936c5922c6576d1474c5d6a610ec6bbcf5f8fb71c7",
    "scalar_feedback": "47172f6c2bcf23720a9acd5ecd6c147b0ecfbae5148720c61e2379397fc221af",
}
ROLES = {"Brand Designer", "Product Designer", "Framer Designer", "Art Director"}
DOMAINS = {"Desktop App", "Landing Pages"}


def rows(name):
    csv.field_size_limit(5000000)
    path = LOCAL / (name + ".csv")
    if hashlib.sha256(path.read_bytes()).hexdigest() != HASHES[name]:
        raise ValueError(f"Different corpus for {name}, check the release first")
    with path.open(encoding="utf-8-sig", newline="") as f:
        return list(csv.DictReader(f))


def designs():
    return {r["content_id"]:r for r in rows("model_outputs") if r["domain"] in DOMAINS}


TAGS = set(("main aside div section header footer a nav span h1 h2 h3 h4 h5 h6 p strong small em b i sup sub "
            "label figure figcaption time ol ul li button input textarea select option hr br img article table "
            "thead tr td th tbody form dl dt dd code pre blockquote address mark picture details summary fieldset "
            "svg g path circle rect ellipse polygon polyline line text style").split())
ATTRS = set(("class id role style width height viewbox transform d x y cx cy rx ry x1 y1 x2 y2 r points "
             "fill stroke stroke-width stroke-linecap stroke-linejoin placeholder type disabled checked").split())
LOCK = ('<!DOCTYPE html><html><head><meta charset="utf-8">'
        '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; '
        'base-uri \'none\'; form-action \'none\'"></head>')


class StaticMarkup(HTMLParser):
    """Whitelist inert boxes, SVG geometry, typography and CSS. No JS, links or resource URLs."""
    def __init__(self):
        super().__init__()
        self.parts = [LOCK]
        self.mode = ""

    @staticmethod
    def css(code):
        code = re.sub(r"@import[^;]*;|url\s*\([^)]*\)", "", code, flags=re.I)
        return code.replace("<", "")

    def handle_starttag(self, tag, attrs):
        if tag in ("style","script","title"):
            self.mode = tag
        if tag in TAGS or tag=="body":
            clean=[]
            for k,v in attrs:
                if k in ATTRS and v is not None:
                    val = self.css(v) if k=="style" else v
                    clean.append(f'{k}="{html.escape(val, quote=True)}"')
            self.parts.append(f'<{tag} {" ".join(clean)}>')

    def handle_endtag(self, tag):
        if self.mode==tag:
            self.mode=""
        if tag in TAGS and tag not in ("img","br","hr","input"):
            self.parts.append(f"</{tag}>")

    def handle_data(self, data):
        if self.mode=="style":
            self.parts.append(self.css(data))
        elif not self.mode:
            self.parts.append(html.escape(data))

    def render(self, source):
        self.feed(source)
        self.close()
        return "".join(self.parts)+'<style>*{animation:none!important;transition:none!important}</style></body></html>'


if __name__ == "__main__":
    if "--fetch" in sys.argv:
        from urllib.request import urlopen
        LOCAL.mkdir(exist_ok=True, parents=True)
        for name,digest in HASHES.items():
            url=f"https://huggingface.co/datasets/contralabs/HumanCreativityBenchmark/resolve/main/{name}.csv"
            with urlopen(url,timeout=60) as response:
                data=response.read(10_000_000)
            if hashlib.sha256(data).hexdigest()!=digest:
                raise ValueError(name)
            (LOCAL/(name+".csv")).write_bytes(data)
    out = {key:StaticMarkup().render(v["model_output"]) for key,v in designs().items()}
    (LOCAL/"static.json").write_text(json.dumps(out), encoding="utf8")
    print("Static UI designs",len(out))
