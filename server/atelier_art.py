"""Offline soft suggestions for targets that beat both validation baselines."""
import json
import math
from pathlib import Path
import re
import unicodedata
import zlib


def _load():
    path = Path(__file__).with_suffix(".json")
    if not path.is_file():
        return {}
    return json.loads(path.read_text(encoding="utf8"))


_MODELS = _load()


def probabilities(text):
    if not isinstance(text,str) or not text.strip():
        return {}
    clean = unicodedata.normalize("NFKC",text).casefold()
    result = {}
    for target,model in _MODELS.items():
        relevant = {}
        weights = model["weights"]
        for match in re.finditer(r"[^\W_]+",clean):
            word = match.group()
            for k,value in enumerate(model["mode"],1):
                if value:
                    for i in range(len(word)-k+1):
                        key = str(zlib.crc32(word[i:i+k].encode("utf8")))
                        if key in weights:
                            relevant[key] = value
        logits = model["bias"].copy()
        norm = math.sqrt(sum(v*v for v in relevant.values()))
        for key,v in relevant.items():
            for j,w in enumerate(weights[key]):
                logits[j] += (v/norm)*(w/10000)
        peak = max(logits)
        scores = [math.exp(v-peak) for v in logits]
        total = sum(scores)
        result[target] = {key:v/total for key,v in zip(model["labels"],scores)}
    return result
