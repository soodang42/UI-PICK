"""Data-only contracts used at both boundaries of the recommendation service."""
import json
import re
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, ValidationError, model_validator

from .keys import ROOT

CATALOG = {p["id"]: p for p in json.loads((ROOT / "data/ui-catalog.json").read_text("utf-8"))["items"]}
ID = Annotated[str, Field(pattern=r"^[a-zA-Z0-9_:.~-]{1,100}$")]
# The HTTP body and service reservation bound user input by bytes and cost.
# Keep the short AI response fields separate from full user descriptions.
BriefText = Annotated[str, Field(min_length=1)]
Line = Annotated[str, Field(min_length=1, max_length=280)]
# Try each whitespace-delimited email candidate once, even in unspaced briefs.
PRIVATE = re.compile(r"(?:sk-|AIza|ghp_)[\w-]{12,}|bearer\s+\S+|(?<!\S)\S[^\s@]*@\S+\.\w+|01[016789][ -]?\d{3,4}[ -]?\d{4}", re.I)
CODE = re.compile(r"<[/!]?[A-Za-z]|https?://|javascript:|data:|[{}" + chr(96) + r"]|\b(?:eval|exec|fetch|alert)\s*\(|[\x00-\x08\x0b-\x1f]", re.I)
NOTES = {
    "requirements": "목적, 주 이용자, 반드시 필요한 기능과 아직 정하지 않은 조건을 구분한다.",
    "design": "화면 순서와 각 화면의 핵심 기능을 설명한다.",
    "scenario": "주 이용자의 시작, 조작, 완료 조건을 순서대로 설명한다.",
    "exceptions": "오류가 일어날 조건과 사용자가 복구할 방법을 짝지어 설명한다.",
    "diagnosis": "확인 가능한 문제, 영향, 확인이 더 필요한 가정을 구분한다.",
    "spec": "구현할 조건과 완료 여부를 확인할 기준을 짝지어 설명한다.",
}


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True, str_strip_whitespace=True, hide_input_in_errors=True)


class Element(Strict):
    id: ID
    kind: ID
    locked: bool


class Finish(Strict):
    project_id: ID
    completed: bool


class Request(Strict):
    project_id: ID
    task: Literal["recommend", "clarify", "edit", "requirements", "design", "scenario",
                  "exceptions", "diagnosis", "spec"]
    surface: Literal["app", "web", "both"]
    role: Literal["customer", "admin"]
    text: BriefText
    candidate_ids: list[ID] = Field(min_length=3, max_length=5)
    consent: bool
    answered: list[BriefText] = Field(default_factory=list, max_length=8)
    elements: list[Element] = Field(default_factory=list, max_length=20)
    allowed_targets: list[ID] = Field(default_factory=list, max_length=10)
    allowed_properties: list[Literal['size','color','bg','x','y','font','pad','radius','motion','action']] = Field(default_factory=lambda: ['size','color','bg','x','y'], max_length=10)

    @model_validator(mode="after")
    def permissions(self):
        if not self.consent or any(PRIVATE.search(s) or CODE.search(s)
                                   for s in [self.text, *self.answered, *(e.id for e in self.elements)]):
            raise ValueError("전송 동의와 공개 가능한 요청인지 확인해 주세요.")
        if len(set(self.candidate_ids)) != len(self.candidate_ids) or not set(self.candidate_ids) <= CATALOG.keys():
            raise ValueError("후보 번호를 확인해 주세요.")
        if not set.intersection(*(set(CATALOG[i]["actions"]) for i in self.candidate_ids)):
            raise ValueError("같은 동작을 지원하는 후보가 필요합니다.")
        allowed = {e.id for e in self.elements if not e.locked}
        if (len({e.id for e in self.elements}) != len(self.elements)
                or any(e.kind not in CATALOG for e in self.elements)
                or len(set(self.allowed_targets)) != len(self.allowed_targets)
                or not set(self.allowed_targets) <= allowed
                or (self.task == "edit") != bool(self.allowed_targets)):
            raise ValueError("편집 대상과 잠금을 확인해 주세요.")
        return self


class Choice(Strict):
    id: ID
    reason: Line


class Edit(Strict):
    target_id: ID
    property: Literal["size", "color", "bg", "x", "y", "font", "pad", "radius", "motion", "action"]
    value: str = Field(min_length=1, max_length=24)


class Answer(Strict):
    ranking: list[Choice] = Field(min_length=3, max_length=3)
    questions: list[Line] = Field(max_length=1)
    edits: list[Edit] = Field(max_length=10)
    notes: list[Line] = Field(max_length=8)


class Invalid(Exception):
    """Only stable codes cross this boundary."""


def _object(**properties):
    return {"type": "object", "properties": properties, "required": list(properties),
            "additionalProperties": False}


def schema(req):
    # Common subset for the two providers. Pydantic rechecks the complete contract.
    string = {"type": "string"}
    def many(items, low=0, high=8):
        return {"type": "array", "items": items, "minItems": low, "maxItems": high}
    return _object(
        ranking=many(_object(id={"type": "string", "enum": req.candidate_ids}, reason=string), 3, 3),
        questions=many(string, int(req.task == "clarify"), 1),
        edits=many(_object(target_id=string, property={"type": "string", "enum": req.allowed_properties},
                           value=string), int(req.task == "edit"), 4),
        notes=many(string, int(req.task in NOTES), 5))


def _check_edit(req, edit):
    if any(e.id == edit.target_id and e.locked for e in req.elements):
        raise Invalid("locked")
    if edit.target_id not in req.allowed_targets:
        raise Invalid("target")
    prop, val = edit.property, edit.value
    if prop not in req.allowed_properties:
        raise Invalid('wrong_edit')
    if prop == 'font':
        ok = val in ['Pretendard','Arial','Georgia','monospace','Malgun Gothic','Batang','Gungsuh'] and re.search(r'(?:글꼴|폰트|서체)[^,\n]{0,12}'+re.escape(val)+r'(?![A-Za-z])',req.text,re.I)
    elif prop == 'motion':
        ok = val in ['없음','페이드','슬라이드','확대','바운스'] and re.search(r'(?:애니메이션|모션|움직임)[^,\n]{0,12}'+re.escape(val),req.text)
    elif prop == 'action':
        ok = val in ['none','navigate','notify','request','cancel','approve','reject'] and re.search(r'(?:동작|action)\s*(?:을|를|:)?\s*'+re.escape(val)+r'(?![a-z])',req.text,re.I)
    elif prop in ("color", "bg"):
        label = r"(?:글자|폰트|텍스트|문구)\s*색" if prop == "color" else r"배경\s*색?"
        ok = re.fullmatch(r"#[a-fA-F0-9]{6}", val) and re.search(
            label + r"[^#\n]{0,16}" + re.escape(val) + r"(?![0-9a-f])", req.text, re.I)
    else:
        label = {"size": r"글자|폰트|텍스트", "x": r"가로|x좌표", "y": r"세로|y좌표", "pad":r"여백|간격", "radius":r"모서리|둥글기"}[prop]
        low, high = (8, 120) if prop == "size" else (0,100) if prop in ('pad','radius') else (-130,130)
        ok = (re.fullmatch(r"-?[0-9]{1,4}", val) and low <= int(val) <= high
              and re.search(rf"(?:{label})[^\d\n#-]{{0,14}}{val}\s*(?:px|픽셀)", req.text, re.I))
    if not ok:
        raise Invalid("wrong_edit")


def _unique(pairs):
    result = dict(pairs)
    if len(result) != len(pairs):
        raise Invalid("invalid_json")
    return result


def validate_answer(req, raw):
    try:
        obj = json.loads(raw, object_pairs_hook=_unique)
    except (ValueError, TypeError, RecursionError):
        raise Invalid("invalid_json") from None
    try:
        answer = Answer.model_validate(obj)
    except ValidationError:
        raise Invalid("schema") from None
    ids = [r.id for r in answer.ranking]
    if not set(ids) <= set(req.candidate_ids):
        raise Invalid("unknown_id")
    if len(set(ids)) != 3:
        raise Invalid("duplicate")
    lines = [r.reason for r in answer.ranking] + answer.questions + answer.notes
    if any(CODE.search(s) or PRIVATE.search(s) or not re.search("[가-힣]", s) for s in lines):
        raise Invalid("unsafe")
    if bool(answer.notes) != (req.task in NOTES) or (req.task == "clarify" and not answer.questions):
        raise Invalid("schema")
    if answer.questions:
        q = answer.questions[0]
        if req.task not in ("clarify", "recommend") or q.count("?") != 1:
            raise Invalid("schema")
        normalized = lambda s: re.sub(r"\W+", "", s).casefold()
        if any(normalized(q) == normalized(prev) for prev in [req.text, *req.answered]):
            raise Invalid("repeat")
    if bool(answer.edits) != (req.task == "edit"):
        raise Invalid("wrong_edit")
    if len({(e.target_id, e.property) for e in answer.edits}) != len(answer.edits):
        raise Invalid("duplicate")
    for edit in answer.edits:
        _check_edit(req, edit)
    return answer.model_dump()
