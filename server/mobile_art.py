"""Translate stable mobile critique patterns into optional, task-specific art checks."""
import json
from pathlib import Path
import re

from .brand_light import NO_ART


MODEL = json.loads(Path(__file__).with_suffix(".json").read_text(encoding="utf8"))
SUBJECTS = {
    "icon": r"아이콘|픽토그램|심벌|심볼|\bicons?\b",
    "navigation": r"내비|네비|하단.{0,5}탭|탭바|메뉴|\b(?:navigation|tabs?|menu)\b",
    "picture": r"그림|사진|캐릭터|일러스트|이미지|로고|포스터|앨범|썸네일|포토|\b(?:illustrations?|images?|photos?|logos?|avatars?)\b",
    "type": r"텍스트|글자|제목|활자|타이포|본문|서체|폰트|일기|문장|독서|기사|뉴스|메모|\b(?:typography|font|text|reading|titles?)\b",
}
# Each phrase describes a correction, never reproduces a training comment.
CHECKS = {
    ("picture","sharpen"): "그림은 작은 크기에서도 윤곽이 살아나도록 비율을 보존하고, 중심 소재의 실루엣과 배경을 분리한다.",
    ("icon","recognition"): "아이콘은 동작을 알아볼 핵심 실루엣을 남기고, 획 끝과 음각의 모양에 서비스만의 특징을 담는다.",
    ("navigation","recognition"): "탭 기호는 윤곽만으로 목적지가 구별되게 그리고, 선택 상태도 같은 모티프의 면과 선으로 구분한다.",
    ("type","lift"): "한눈에 읽힐 핵심 단어에 활자 크기나 획의 무게를 집중하고 보조 문구와 위계를 나눈다.",
    ("type","contrast"): "글자가 그림과 만나는 곳은 그림의 조용한 면을 찾아 활자 윤곽이 또렷하게 드러나도록 한다.",
    ("type","tint"): "활자색은 제목과 본문의 의미 차이를 드러내고 강조색은 읽어야 할 단어에 모은다.",
    ("type","consistent"): "제목과 본문은 각각 일관된 활자 성격을 유지하고 강조할 낱말에만 굵기의 변화를 준다.",
}


def guidance(req):
    if (getattr(req,"surface",None) not in ("app","both") or not MODEL.get("enabled")
            or any(m["brier"] >= m["baseline"] for m in MODEL["evaluation"].values())):
        return ""
    text = getattr(req,"text","")
    outline = getattr(req,"outline",None)
    if getattr(req,"phase","plan") == "render" and outline:
        if not getattr(req,"showcase",False):
            return ""
        offset = getattr(req,"offset",0)
        for page in outline.screens[offset:offset+1]:
            text = page.name + " " + page.goal + " " + text
    subjects = sorted((m.start(), key) for key,rx in SUBJECTS.items() if (m := re.search(rx,text,re.I)))
    if getattr(outline,"tabs",None):
        subjects.append((len(text),"navigation"))
    candidates = []
    for _, role in subjects:
        if role=="picture" and (NO_ART.search(text) or "words" in getattr(req,"tasteHints",[])):
            continue
        ranked = []
        for (subject,action),phrase in CHECKS.items():
            if subject != role or MODEL["n"][role]<80 or MODEL["stability"][role].get(action,0) < 5:
                continue
            gain = MODEL["profiles"][role][action] - MODEL["prior"][action]
            if gain >= .05:
                ranked.append((gain,phrase))
        for _,phrase in sorted(ranked,reverse=True):
            if phrase not in candidates:
                candidates.append(phrase)
    if not candidates:
        return ""
    return "모바일 검토 · " + candidates[(getattr(req,"direction",0) or 0) % len(candidates)]
