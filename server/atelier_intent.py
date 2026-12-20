"""Bounded, offline action distribution for a Korean product brief.

Only trained parameters are shared across requests. No cache or logging of text.
"""
from array import array
import base64
from collections import defaultdict
import json
import math
from pathlib import Path
import re
import unicodedata
import zlib


TASKS = ("capture", "explore", "monitor", "create", "organize", "connect")
WIDTH = 1 << 15
SCHEMA = "atelier-intent-char-v1"
MODEL = Path(__file__).with_suffix(".json")


def normalized(text):
    if not isinstance(text, str):
        return ""
    return re.sub(r"[\W_]+", " ", unicodedata.normalize("NFKC", text).casefold()).strip()


def vector(text):
    """Signed, length-normalized character n-grams with soft end emphasis."""
    plain = normalized(text).replace(" ", "")
    features = defaultdict(float)
    length = len(plain)
    for i in range(length):
        # Korean often expresses the intended operation towards the end.
        emphasis = 1 + i / length
        for n, weight in ((1, .55), (2, 1.), (3, .9), (4, .55)):
            if i+n > length:
                break
            h = zlib.crc32(plain[i:i+n].encode("utf8"))
            sign = -1 if h & 0x80000000 else 1
            features[h % WIDTH] += sign * emphasis * weight
    norm = math.sqrt(sum(v*v for v in features.values())) or 1.
    return {key: value/norm for key, value in features.items() if value}


def decode(params):
    if params["schema"] != SCHEMA or params["tasks"] != list(TASKS):
        raise ValueError("Unexpected intent model")
    values = array("b", base64.b64decode(params["quantized"], validate=True))
    if len(values) != WIDTH * len(TASKS) or len(params["bias"]) != len(TASKS):
        raise ValueError("Invalid intent model shape")
    return values, params["scale"], params["bias"]


def predict(features, weights):
    if not features or weights is None:
        return dict.fromkeys(TASKS, 1/len(TASKS))
    codes, scale, bias = weights
    logits = [b + scale * sum(v * codes[j*WIDTH+i] for i, v in features.items())
              for j, b in enumerate(bias)]
    peak = max(logits)
    scores = [math.exp(value - peak) for value in logits]
    total = sum(scores)
    return {task: value/total for task, value in zip(TASKS, scores)}


def _load():
    if not MODEL.exists():
        return None
    params = json.loads(MODEL.read_text(encoding="utf8"))
    return decode(params) if params["report"]["accepted"] else None


_WEIGHTS = _load()


def probabilities(text):
    return predict(vector(text), _WEIGHTS)
