"""Generate shared, explicitly labelled examples for external photo lookups.

No user's photographs are sent to the text model. Choices and the corresponding
example results come from the plan. Expand them into existing safe layout nodes.
"""
import re
from pydantic import Field
from .contracts import Strict


class Subject(Strict):
    name: str = Field(min_length=1, max_length=22, pattern=r"^[^|:=\r\n]+$")
    detail: str = Field(min_length=1, max_length=100, pattern=r"^[^|\r\n]+$")


def visual_lookup(text):
    return bool(re.search(r"사진|촬영|이미지|스캔|앨범", text)
                and re.search(r"후보|인식|식별|분류|품목|판별|분석|감별|진단|무슨|알려", text)
                and not re.search(r"(?:인식|판별|분석)\s*(?:은|을|이)?\s*(?:빼|제외|없이|하지 않)", text))


PLAN_HINT = """
사진으로 대상을 알아보는 체험에는 subjects로 짧고 구체적인 가상 후보 3개와 각각 다른 예시 결과를 쓴다. name은 간결한 대상 명사. detail은 사용자가 원하는 결과가 무엇인지 보여줄 짧은 문구. 확정적 판정이나 실제 검사, 민감정보, 의료 조언은 금지. 기획에서 선택값은 subject 하나, 보관함은 history로 통일한다. 촬영과 결과 확인이 별개 과업이면 화면을 분리한다.
"""
LAYOUT_HINT = """
이 기획에는 AI 판별을 대신하는 '체험용 후보'와 대응하는 예시 결과가 이미 있다. 화면에 직접 배치한다. 촬영 화면 layout에 photo 도구 2개와 후보 선택 행 1|subjects|체험용 후보|cols=2 를 한 번 반드시 쓴다. cols=1~3 중 의도에 맞게 정한다. 기존 pick, 후보 목록, set을 따로 쓰지 않는다. 안내 결과 화면에는 1|outcome|예시 결과| 를 한 번 반드시 쓴다. 이 한 줄이 고른 대상의 이름과 설명까지 동적으로 보여주므로 별도 대상 이름이나 고정된 답변을 쓰지 않는다. 대상 선택과 결과가 한 화면이면 두 행을 모두 둔다. 필요 시 저장은 key=history fields=subject, 목록은 log key=history. 화면 이동은 button과 target으로 각각 연결한다. AI 인식은 외부 연동이 필요함을 명시한다.
"""


def materialize(items, samples):
    """Only two well-defined macros. All expanded nodes still go through validation."""
    if not samples:
        return items
    result = []
    for line in items:
        match = re.fullmatch(r"([0-5])\|(subjects|outcome)\|[^|\n]*\|([^|\n]*)", line)
        if not match:
            result.append(line)
            continue
        depth, kind, attrs = match.groups()
        if kind == "subjects":
            cols = re.search(r"(?:^| )cols=([1-3])\b", attrs)
            count = cols[1] if cols else '2'
            result += [f"{depth}|text|체험용 후보|size=13 weight=700",
                       f"{depth}|grid||cols={count} gap=7"]
            result += [f"{int(depth)+1}|pick|{s.name}|key=subject value={s.name}" for s in samples]
        else:
            result.append(f"{depth}|badge|체험용 예시|")
            for s in samples:
                result.extend([f"{depth}|text|{s.name}|size=26 weight=800 when=subject:{s.name}",
                               f"{depth}|text|{s.detail}|size=16 when=subject:{s.name}"])
    return result
