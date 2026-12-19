"""Only vetted aggregate directions from the blind designer comparisons."""
import json
from pathlib import Path
import re


try:
    REPORT = json.loads(Path(__file__).with_suffix(".json").read_text(encoding="utf8"))
except (ValueError, OSError):
    REPORT = {}

LANDING = re.compile(
    r"랜딩|포트폴리오|쇼케이스|프로모션|브랜드\s*(?:사이트|홈|페이지|소개)|"
    r"(?:기업|회사|제품|서비스|행사|전시|축제)\s*(?:홈페이지|소개)|"
    r"\b(?:landing\s*page|portfolio|showcase|brand site|product launch)\b", re.I)
TOOL = re.compile(r"대시보드|어드민|관리자|관리\s*도구|dashboard|admin\s*panel", re.I)
BRIGHT = re.compile(r"밝|화이트|흰|라이트|파스텔|싫|제외|말고|않|금지|light|white|pastel|avoid|\b(?:no|not|without)\b", re.I)
DARK = re.compile(r"다크|어두|블랙|검은|야간|dark|noir|black", re.I)
FIXED_TYPE = re.compile(r"단일\s*(?:글자|폰트)\s*크기|(?:같은|균일한)\s*(?:글자|폰트)\s*크기|uniform type", re.I)
SHADOW = re.compile(r"입체|그림자|뉴모피즘|shadow|neumorph", re.I)


def guidance(req):
    if (getattr(req, "surface", None) != "web" or not getattr(req, "homeFirst", False)
            or not (req.phase == "plan" or req.phase == "render" and req.showcase)):
        return ""
    text = req.text
    if not LANDING.search(text) or TOOL.search(text):
        return ""
    domain = REPORT.get("domains", {}).get("Landing Pages", {})
    if not (REPORT.get("pooled", {}).get("accepted") and domain.get("accepted")):
        return ""

    def learned(field, sign):
        return domain.get("signals", {}).get(field, {}).get("direction") == sign

    hints = []
    if learned("typeRatio", 1) and learned("fontGroups", 1) and not FIXED_TYPE.search(text):
        hints.append("제목의 한 구절을 크게 살리고 설명과 보조 정보는 역할별 크기로 층을 나눈다")
    if learned("depth", -1) and not SHADOW.search(text):
        hints.append("그림자는 떠 있는 요소에만 남기고 주인공의 윤곽을 살린다")
    if (learned("light", -1) and DARK.search(text) and not BRIGHT.search(text)
            and "light" not in (getattr(req, "tasteHints", ()) or ())):
        hints.append("어두운 면을 넓게 쓰고 밝은 부분을 시선이 닿을 곳에 모은다")
    return " · ".join(hints)
