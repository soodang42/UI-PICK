"""Read and check hand-authored mobile studies without altering any source values."""
from itertools import combinations
from pathlib import Path
import re
from unicodedata import name

STUDIES = Path(__file__).resolve().parent / "studies"
CODES = {
    1: ("task", {"capture","explore","monitor","create","organize","connect"}),
    2: ("medium", {"photo","print","craft","3d","drawing","data"}),
    15: ("menu side", {"top","bottom"}),
    16: ("menu style", {"icons","text","both"}),
}


def _luminance(color):
    rgb = [n/255 for n in bytes.fromhex(color[1:])]
    linear = [v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4 for v in rgb]
    return sum(c*w for c,w in zip(linear,(.2126,.7152,.0722)))


def _width(text, px):
    # Hundredths of a pixel keep values exactly on a boundary valid.
    def units(c):
        if c.isspace():
            return 32
        if c.isascii() or c.isnumeric() or "LATIN" in name(c,""):
            return 65
        return 100
    return sum(map(units,text))*px


def _errors(row):
    if len(row)!=19:
        yield f"expected 19 fields, got {len(row)}"
        return
    for i,value in enumerate(row,1):
        if not value.strip():
            yield f"empty column {i}"
    for i,(label,allowed) in CODES.items():
        if row[i] not in allowed:
            yield f"invalid {label} {row[i]!r}"
    for i,label in ((4,"background"),(5,"ink"),(6,"accent")):
        if not re.fullmatch(r"#[0-9a-fA-F]{6}",row[i]):
            yield f"invalid {label} (expected #RRGGBB)"
    if all(re.fullmatch(r"#[0-9a-fA-F]{6}",c) for c in row[4:6]):
        a,b = sorted(map(_luminance,row[4:6]))
        ratio = (b+.05)/(a+.05)
        if ratio<4.5:
            yield f"ink contrast {ratio:.3f} below 4.5"
    numbers = {}
    for i,label,low,high in ((10,"headline size",1,450),(17,"menu inset",0,28),(18,"CTA radius",0,32)):
        if not re.fullmatch(r"[0-9]{1,3}",row[i]) or not low<=int(row[i])<=high:
            yield f"invalid {label} (expected integer {low}..{high})"
        else:
            numbers[i] = int(row[i])
    boxes = {}
    for i,label in ((7,"focus"),(9,"headline"),(12,"status"),(14,"CTA")):
        if not re.fullmatch(r"[0-9]{1,3}(?:,[0-9]{1,3}){3}",row[i]):
            yield f"invalid {label} geometry (expected x,y,w,h)"
            continue
        x,y,w,h = map(int,row[i].split(","))
        if not w or not h or x+w>360 or y+h>540:
            yield f"{label} box {row[i]} empty or outside 360x540"
        if i==7:
            continue  # Media can be a backdrop for text or a control.
        boxes[label] = x,y,x+w,y+h
        if i==9 and i+1 not in numbers:
            continue
        font = {9:numbers.get(10),12:14,14:16}[i]
        height = {9:(font*6+4)//5,12:20,14:48}[i]
        width = _width(row[i-1],font)+(2200 if i==14 else 0)
        if width>w*100:
            yield f"{label} width {w} needs at least {width/100:.2f}px"
        if h<height:
            yield f"{label} height {h} needs at least {height}px"
    for (label,a),(other,b) in combinations(boxes.items(),2):
        if max(a[0],b[0])<min(a[2],b[2]) and max(a[1],b[1])<min(a[3],b[3]):
            yield f"{label} overlaps {other}"


def read_rows() -> list[list[str]]:
    """Keep sorted filenames, physical row order, original strings and case."""
    files = sorted(STUDIES.glob("*.tsv"))
    if not files:
        raise ValueError(f"No study TSV files in {STUDIES}")
    rows,errors = [],[]
    for path in files:
        lines = path.read_text(encoding="utf-8-sig").splitlines()
        if not lines:
            errors.append(f"{path.name}:1: empty study file")
        for line_number,line in enumerate(lines,1):
            row = line.split("\t")
            errors.extend(f"{path.name}:{line_number}: {issue}" for issue in _errors(row))
            rows.append(row)
    if errors:
        raise ValueError("\n".join(errors))
    return rows


if __name__=="__main__":
    try:
        print(f"{len(read_rows())} valid studies")
    except ValueError as exc:
        raise SystemExit(str(exc)) from exc
