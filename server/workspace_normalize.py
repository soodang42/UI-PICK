"""Lossless syntax repairs before the ordinary workspace and artwork validators.

Never interpret markup, add new bindings, drop a row or crop a path. Unsupported
input remains available to the strict parser for rejection.
"""
import re
from decimal import Decimal, localcontext

from .contracts import CODE, PRIVATE


_MAX_LINE = 600
_COMMAND = re.compile(r"([MmLlHhVvCcSsQqTtZz])([^MmLlHhVvCcSsQqTtZz]*)")
_ARITY = {"M": 2, "L": 2, "H": 1, "V": 1, "C": 6, "S": 4, "Q": 4, "T": 2}
_NUMBER = re.compile(r"[+-]?(?:[0-9]{1,3}(?:\.[0-9]*)?|\.[0-9]+)")
_ATTR = re.compile(r"(?<!\S)([a-z]+)=(.*?)(?=\s+[a-z]+=|$)")
_PAINT = {"bg", "end", "fg", "border", "fill", "stroke", "active"}


def _color(value):
    if re.fullmatch(r"#[a-fA-F0-9]{3}", value):
        return "#" + "".join(c * 2 for c in value[1:])
    return value


def _numbers(raw):
    """Read entire SVG numeric arguments, including sign-separated coordinates."""
    values = []
    pos = 0
    for m in _NUMBER.finditer(raw):
        gap = raw[pos:m.start()]
        if gap.strip(" ") and (not values or not re.fullmatch(" *, *", gap)):
            return None
        if values and not gap and m[0][0] not in "+-.":
            return None
        values.append(Decimal(m[0]))
        pos = m.end()
    return None if raw[pos:].strip(" ") else values


def _decimal(value):
    plain = format(value, "f")
    return plain.rstrip("0").rstrip(".") if "." in plain else plain


def _path(path):
    if not path.startswith(("M", "m")):
        return path
    # Already-supported absolute paths should survive byte-for-byte.
    if not re.search(r"[mlhvcsqtzHVST+]|(?:^|[^0-9])\.|\.(?![0-9])|[0-9]-", path):
        return path
    current = start = (Decimal(0), Decimal(0))
    previous_curve = previous_control = None
    result = []
    with localcontext() as ctx:
        # No rounding of decimal offsets or reflected control points.
        ctx.prec = _MAX_LINE + 8
        for cmd, raw in _COMMAND.findall(path):
            op = cmd.upper()
            if op == "Z":
                if raw.strip(" "):
                    return path
                result.append("Z")
                current = start
                previous_curve = previous_control = None
                continue
            numbers = _numbers(raw)
            count = _ARITY[op]
            if not numbers or len(numbers) % count:
                return path
            for i in range(0, len(numbers), count):
                points = numbers[i:i + count]
                if cmd.islower():
                    points = [n + current[1 if op == "V" else j % 2] for j, n in enumerate(points)]
                draw = op
                if op == "M":
                    if i:
                        draw = "L"
                    else:
                        start = tuple(points)
                elif op == "H":
                    draw, points = "L", [points[0], current[1]]
                elif op == "V":
                    draw, points = "L", [current[0], points[0]]
                elif op in {"S", "T"}:
                    # Smooth Béziers only reflect controls of the same degree.
                    draw = "C" if op == "S" else "Q"
                    control = previous_control if previous_curve == draw else current
                    points = [2 * x - y for x, y in zip(current, control)] + points
                if any(abs(number) >= 1000 for number in points):
                    return path
                result.append(draw + " ".join(map(_decimal, points)))
                previous_curve = draw if draw in {"C", "Q"} else None
                previous_control = points[-4:-2] if previous_curve else None
                current = tuple(points[-2:])
    return "".join(result)


def _eligible(line):
    return len(line) <= _MAX_LINE and "\n" not in line and not CODE.search(line) and not PRIVATE.search(line)


def normalize_artwork(items: list[str]) -> list[str]:
    """Normalize pure drawing layers without changing animation or layer order."""
    result = []
    for line in items:
        parts = line.split("|")
        if _eligible(line) and len(parts) == 4 and re.fullmatch("[0-8]", parts[2]):
            layer = "|".join([_color(parts[0]), _color(parts[1]), parts[2], _path(parts[3])])
            if len(layer) <= _MAX_LINE:
                line = layer
        result.append(line)
    return result


def _columns(line):
    parts = line.split("|")
    # Only redundant empty *trailing* columns may be dropped.
    while len(parts) > 4 and not parts[-1].strip():
        parts.pop()
    if (len(parts) > 4 and parts[1] == "pick" and "choices=" not in parts[3]
            and re.search(r"(?<!\S)value=#[0-9a-fA-F]{6}(?=\s|$)", parts[3])
            and all(re.fullmatch(r"[\w가-힣 -]{0,20}#[0-9a-fA-F]{6}", v) for v in parts[4:])):
        parts[3] += " choices=" + ",".join(parts[4:])
        parts = parts[:4]
    if len(parts) == 3:
        if parts[1] in {"mark", "stage", "row", "col", "grid", "derive"} and _ATTR.match(parts[2]):
            parts.insert(2, "")
        elif not _ATTR.match(parts[2]):
            parts.append("")
    return parts


def _mark_declaration(kind, attrs):
    attrs = re.sub(r"(?<!\S)shape=path=(?=\s+d=)", "shape=path", attrs)
    attrs = re.sub(r"^shape=text\s+([^=:|\n]{1,60}?)\s+(?=[a-z]+=)", r"shape=text text=\1 ", attrs)
    # Some responses use the primitive as the row's kind instead of a shape
    # attribute. Inside a stage the meaning is unambiguous.
    # In a repeated mark, a second mapped offset may omit its axis name.
    # Only infer the perpendicular offset if the first is explicitly zero.
    if re.search(r"(?<!\S)repeat=\d+(?:\s|$)", attrs):
        for axis, other in (("dx", "dy"), ("dy", "dx")):
            if not re.search(r"(?<!\S)" + other + "=", attrs):
                attrs = re.sub(r"(?<!\S)" + axis + r"=0\s+([a-zA-Z]\w*:-?[\d.]+:-?[\d.]+)(?=\s|$)",
                               axis + r"=0 " + other + r"=\1", attrs)
    # An axis can be printed as "x: variable:from:to". Do not reinterpret
    # the colon inside a value or accept any nonnumeric transform bounds.
    attrs = re.sub(r"(?<!\S)([xy]):\s+(?=[a-zA-Z]\w*:-?[.\d]+:-?[.\d]+(?:\s|$))", r"\1=", attrs)
    match = re.fullmatch(r"shape=(circle|ellipse|rect|line|path)\(([^()]+)\)(.*)", attrs)
    if match:
        primitive, args, tail = match.groups()
        if primitive == "path":
            attrs = f"shape=path d={args}{tail}"
        else:
            point = re.fullmatch(r"(-?[0-9.]+),\s*(-?[0-9.]+)(\s+.*)?", args)
            if not point:
                return None
            x, y, size = point.groups()
            attrs = f"shape={primitive} x={x} y={y}{size or ''}{tail}"
    if kind not in {"shape", "mark"} and not re.search(r"(?:^|\s)shape=", attrs):
        attrs = f"shape={kind} {attrs}"
    return attrs if len(attrs) <= _MAX_LINE else None


def _controls(items):
    """Expand unambiguous compound controls before the regular grammar checks."""
    for line in items:
        parts = line.split("|", 3)
        if len(parts) != 4 or not _eligible(line) or not re.fullmatch("[0-6]", parts[0]):
            yield line
            continue
        depth, kind, title, props = parts
        if kind == "when" and int(depth) < 6:
            match = re.fullmatch(r"key=([a-zA-Z]\w*) value=([^:=| ]{1,50})", props)
            if match:
                key, value = match.groups()
                yield f"{depth}|col|{title}|when={key}:{value}"
                continue
        if kind == "list" and props.startswith("items="):
            rows = [s.strip() for s in props[6:].split(",")]
            if 1 <= len(rows) <= 8 and all(re.fullmatch(r"[^|=]{1,80}(?:\|[^|=]{1,80})?", s) for s in rows):
                if title:
                    yield f"{depth}|text|{title}|weight=700"
                for row in rows:
                    yield f"{depth}|text|{row.replace('|', '  ·  ')}|edge=top pad=8"
                continue
        if kind in ("choice", "pick", "check") and int(depth) < 6:
            options = re.fullmatch(r"key=([a-zA-Z]\w*) items=([^|=]+)", props)
            if options:
                key, choices = options.groups()
                labels = [s.strip() for s in choices.split(",")]
                if 2 <= len(labels) <= 8 and all(0 < len(s) <= 36 for s in labels):
                    if title:
                        yield f"{depth}|text|{title}|weight=700"
                    yield f"{depth}|row||gap=6"
                    for option in labels:
                        yield f"{int(depth)+1}|pick|{option}|key={key} value={option}"
                    continue
        yield line


def normalize_layout(items: list[str]) -> list[str]:
    """A stage can own only marks. Keep nested captions as adjacent siblings."""
    result = []
    stage = None
    captions = []
    promoted = None
    for line in _controls(items):
        parts = _columns(line) if _eligible(line) else []
        if len(parts) != 4 or not re.fullmatch("[0-6]", parts[0]):
            stage = promoted = None
            result.extend(captions)
            captions.clear()
            result.append(line)
            continue
        depth, kind, title, attrs = parts
        if promoted is not None:
            if int(depth) <= promoted:
                promoted = None
            else:
                depth = str(int(depth) - 1)
        # A row following a completed mark group belongs beside the canvas,
        # never inside it. Lift its whole subtree together, preserving order.
        if (stage is not None and int(depth) == stage + 1 and kind in {"row", "grid", "col"}
                and result and result[-1].startswith(f"{stage + 1}|mark|")):
            promoted = stage
            depth = str(stage)
        if stage is not None and kind in {"shape","mark","path","ellipse","rect","circle","line"}:
            declaration = _mark_declaration(kind, attrs)
            if declaration and len(declaration) + len(title) + 8 <= _MAX_LINE:
                attrs, kind = declaration, "mark"
        caption = kind == "text" and stage is not None and int(depth) == stage + 1
        if kind == "mark":
            if stage is not None:
                depth = str(stage + 1)
        elif caption:
            depth = str(stage)
        else:
            result.extend(captions)
            captions.clear()
            stage = int(depth) if kind == "stage" and int(depth) < 6 else None

        def normalize_attr(match):
            key, value = match.groups()
            if key in _PAINT:
                return key + "=" + _color(value)
            if key == "d" and kind == "mark":
                return "d=" + _path(value)
            return match[0]

        fixed = "|".join((depth, kind, title, _ATTR.sub(normalize_attr, attrs)))
        target = captions if caption else result
        target.append(fixed if len(fixed) <= _MAX_LINE else line)
    result.extend(captions)
    return result
