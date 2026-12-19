"""Return a brief-specific order of nine geometry profiles. No screen templates."""
import json
from hashlib import sha256
from math import dist
from pathlib import Path

from .affordance import signals


_MODEL = json.loads(Path(__file__).with_suffix(".json").read_text(encoding="utf8"))
# Editorial interpretations of the measured centers. Verify after any refit.
_HINTS = (
    "왼쪽 위에 세로 색인을 짧게 두고 고른 항목의 내용을 오른쪽 여백으로 펼친다.",
    "조작 단위를 촘촘한 격자로 맞추고 이름과 현재 상태를 각 칸의 같은 자리에 둔다.",
    "첫 화면에서 핵심 조작부를 가장 크게 잡고 바로 옆에서 조작 결과가 바뀌게 한다.",
    "대표 장면을 넓게 열고 작은 장면들을 아래에 엇갈려 이어 붙여 한눈에 비교하게 한다.",
    "중앙에 이 서비스 고유의 기호를 두고 짧은 이름이 붙은 선택지를 주변에 드문드문 둔다.",
    "이름과 요약을 좌우로 맞춘 활자 목록을 길게 이어 가고 고른 행 안에서만 상세를 펼친다.",
    "위쪽을 가로지르는 힘 있는 문장과 보조 한 줄로 연다. 넉넉히 띄워 다음 동작 하나를 강조한다.",
    "윗면은 현재 결과에 내주고 아래쪽에 손이 닿는 조작대를 넓게 잡아 관련 도구를 모은다.",
    "한 대상을 양 끝까지 펼쳐 화면 절반을 채우고 문구와 도구는 장면 한 귀퉁이에 살짝 겹친다.",
)
_CENTERS = [[x/s for x, s in zip(row, _MODEL["scale"])] for row in _MODEL["centers"]]
_DIST = [[dist(a, b) for a in _CENTERS] for b in _CENTERS]
_DIAMETER = max(map(max, _DIST))


def profiles(brief: str) -> list[dict]:
    """Order using predicted log odds, then balance relevance and visual distance."""
    if not _MODEL["enabled"]:
        return []
    # Stream the vocabulary matching for unusually long briefs. Keep word context
    # at chunk boundaries, and never retain user text in a process-level cache.
    active = set()
    seed = sha256()
    for start in range(0, len(brief), 4096):
        seed.update(brief[start:start+4096].encode("utf8", errors="replace"))
        if len(active) < len(_MODEL["actions"]):
            active.update(signals(brief[max(0, start-64):start+4096]))
    idx = [i for i, action in enumerate(_MODEL["actions"]) if action in active]
    logits = [b + sum(row[i] for i in idx) for row, b in zip(_MODEL["weights"], _MODEL["bias"])]
    low, high = min(logits), max(logits)
    affinity = [(v-low)/max(high-low, .01) if idx else 0 for v in logits]
    tie = [sha256(seed.digest()+bytes([i])).digest() for i in range(len(_HINTS))]
    order = []
    remaining = set(range(len(_HINTS)))

    def priority(i):
        novelty = min((_DIST[i][j] for j in order), default=0)/_DIAMETER
        return (.48*affinity[i]+.52*novelty, tie[i])

    result = []
    while remaining:
        i = max(remaining, key=priority)
        order.append(i)
        remaining.remove(i)
        center = dict(zip(_MODEL["fields"], _MODEL["centers"][i]))
        result.append({"id": i, "hint": _HINTS[i], **{
            key: center[key] for key in ("focusX", "focusY", "area", "toolsY", "density")
        }})
    return result


def profile(i: int, brief: str) -> dict:
    choices = profiles(brief)
    return choices[i % len(choices)] if choices else {}
