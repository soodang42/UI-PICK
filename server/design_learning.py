"""First-use guidance from validated, bounded data. No requests or user data are training inputs."""
import json
from contextvars import ContextVar
from hashlib import sha256
from pathlib import Path

from . import open_layout, open_palette


SOURCES = {"layout": open_layout, "palette": open_palette}
CURRENT = ContextVar("design_references", default=None)


def encode(value):
    return json.dumps(value, sort_keys=True, separators=(",", ":"), allow_nan=False).encode()


def digest(value):
    return sha256(encode(value)).hexdigest()


def valid(models):
    if type(models) is not dict or set(models)-{"atelier"} != set(SOURCES):
        return False
    if "atelier" in models:
        from .atelier_online import valid as valid_atelier
        if not valid_atelier(models["atelier"]):
            return False
    return all(implementation.valid_model(models[name]) for name, implementation in SOURCES.items())


def bundled():
    base = Path(__file__).parent
    models = {name: json.loads((base / f"open_{name}.json").read_text(encoding="utf-8"))
              for name in SOURCES}
    if not valid(models):
        raise ValueError("Invalid bundled design references")
    return models


def changes(previous, models):
    """Return changed names, or reject the whole update even if only one input is invalid."""
    if not valid(models):
        raise ValueError("Model schema or evaluation rejected")
    changed = [name for name in SOURCES if previous[name] != models[name]]
    if "layout" in changed:
        old, new = previous["layout"], models["layout"]
        reference = open_layout.losses(old["counts"], new["counts"])
        candidate = open_layout.losses(new["counts"], new["counts"])
        gains = [earlier[1] - now[1] for earlier, now in zip(reference, candidate, strict=True)]
        if (new["revision"] == old["revision"] or new["sha256"] == old["sha256"]
                or new["samples"] < old["samples"]
                or new["evaluation"]["wins"] < old["evaluation"]["wins"]
                or sum(gains) <= 1e-6 * len(gains)
                or sum(x > 0 for x in gains) <= len(gains)/2):
            raise ValueError("Layout regression")
    if "palette" in changed:
        old, new = previous["palette"], models["palette"]
        def version(obj):
            return tuple(map(int, obj["version"].split(".")))
        if (version(new) <= version(old) or old["sha512"] == new["sha512"]
                or new["metrics"]["themes"] < old["metrics"]["themes"]
                or old["weights"] == new["weights"]
                or new["metrics"]["rmse"] >= old["metrics"]["rmse"]):
            raise ValueError("Palette regression")
    if previous.get("atelier") != models.get("atelier"):
        from .atelier_online import improved
        if not improved(previous.get("atelier"),models.get("atelier")):
            raise ValueError("Unverified component update")
        changed.append("atelier")
    return changed


def enrich(data, req):
    # A selected home sets the palette for all later screens. A request with
    # no preference history is eligible at the very first planning step.
    if not req.homeFirst or req.phase == "single":
        return ""
    models = CURRENT.get() or {}
    references = {}
    structure = open_layout.guidance(req, models.get("layout"))
    if structure:
        references["composition"] = structure
    if req.phase == "plan" or req.showcase:
        tones = open_palette.guidance(req, models.get("palette"))
        if tones:
            references["colorRoles"] = tones
    if not references:
        return ""
    data["designStudy"] = references
    return ("\ndesignStudy는 학습으로 얻은 선택적 단서다. 요청한 기능과 직접 지정한 색상, 이미 선택한 홈을 우선한다. "
            "각 안은 서로 다른 시선 흐름과 조작 구성을 택하고, 화면의 주인공이 되는 정보와 동작에만 강조를 모은다. "
            "예시나 수치를 화면 문구에 넣지 않는다.")
