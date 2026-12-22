"""One user-authored brief in, one untrusted standalone document out."""
import json
import re
from typing import ClassVar, Literal

from pydantic import ConfigDict, Field, model_validator
from .mobile_directions import direct_hint, trained

from .budget import TERRA
from .contracts import BriefText, CODE, ID, Invalid, PRIVATE, Strict, _unique

DIRECT_MODELS = (TERRA,)
MAX_OUT = 7600
MAX_HTML_BYTES = 128 * 1024
FORMAT = {
    "type": "json_schema", "name": "standalone_html_file",
    "schema": {
        "type": "object", "properties": {
            "html": {"type": "string", "description": "스마트폰 앱 화면을 담은 독립 실행형 HTML 문서 한 개. 외부 파일이나 네트워크 없이 열리는 파일 형식."}
        },
        "required": ["html"], "additionalProperties": False,
    },
    "strict": True,
}


class Direct(Strict):
    # Even leading/trailing whitespace belongs to the user's prompt.
    model_config = ConfigDict(str_strip_whitespace=False)
    task: ClassVar[str] = "direct"
    project_id: ID
    consent: bool
    text: BriefText
    model: Literal["gpt-6.1-terra"] = TERRA
    design_ref: int | None = Field(None, ge=0, lt=3*len(trained()["groups"]), strict=True)
    effort: Literal["low", "medium"] = "low"

    @model_validator(mode="after")
    def permissions(self):
        check = self.text.replace("\r\n", "\n")
        if not self.consent or not check.strip() or PRIVATE.search(check) or CODE.search(check):
            raise ValueError("invalid_input")
        return self

    def payload(self):
        # The optional index selects local visual properties, never another user's content.
        return {**({"instructions": direct_hint(self.design_ref, self.text)} if self.design_ref is not None else {}),
                "model": self.model, "input": self.text, "text": {"format": FORMAT},
                "reasoning": {"effort": self.effort}, "max_output_tokens": MAX_OUT, "store": False}


def parse(raw):
    """Reject incomplete documents. This is NOT a sanitizer. Preview only in isolation."""
    if len(raw) > 2 * MAX_HTML_BYTES:
        raise Invalid("size")
    value = json.loads(raw, object_pairs_hook=_unique)
    if not isinstance(value, dict) or set(value) != {"html"} or not isinstance(value["html"], str):
        raise Invalid("invalid_html")
    html = value["html"]
    if len(html.encode("utf-8")) > MAX_HTML_BYTES:
        raise Invalid("size")
    if ("\x00" in html
            or not re.match(r"\s*(?:<!doctype\s+html\s*>\s*)?<html(?:\s[^>]*)?>", html, re.I)
            or not re.search(r"<body(?:\s[^>]*)?>\s*(?!</body>)\S", html, re.I)
            or not re.search(r"</body>\s*</html>\s*\Z", html, re.I)):
        raise Invalid("invalid_html")
    return value
