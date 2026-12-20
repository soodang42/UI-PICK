"""Offline editorial photo plates. The planner sees content, never URLs or pixels."""
import re

# These are subjects, not scenes or domain / layout rules. The model may use
# them as small supporting content or full-bleed artwork, or omit them entirely.
PLATES = {
    "sea": ("비취색 바다 유리", "물속 유리 조각", "노을 스테인드글라스", "해변 항공뷰", "코발트 유리", "유리공예 달밤", "일몰에 든 유리", "유리 수집함", "파도 판화"),
    "sport": ("축구 선수", "풋살화와 공", "주황 코트", "승리한 축구팀", "검은 배경 축구공", "야간 풋살장", "붉은 유니폼 질주", "축구 판화", "골망"),
    "daily": ("하늘 위 비행기", "햇살과 책", "잠든 고양이", "달리는 사람", "화분", "연어 덮밥", "보라 헤드폰", "도자 공방", "은하수", "등산", "비오는 도시", "흰 강아지", "저금통", "테니스", "카페와 빵", "튤립"),
}
AVAILABLE = {f"{group}{i}" for group, names in PLATES.items() for i,_ in enumerate(names, 1)}
INDEX = " / ".join(", ".join(f"{group}{i}={name}" for i,name in enumerate(names,1)) for group,names in PLATES.items())
MARK = re.compile(r"@([a-z]{2,12}[0-9]{1,3})(?::([0-9]{1,3}):([0-9]{1,3}))?$")
PLAIN = re.compile(r"사진\s*(?:금지|없이|빼|쓰지|제외)|일러스트만|no photos?", re.I)


def photo_hint(req):
    if PLAIN.search(req.text):
        return ""
    return f"""
사용 가능한 실사 소재가 있다. {INDEX}.
의뢰와 일치하는 피사체가 있다면 그것을 묘사할 때 손그림보다 이 사진을 우선 사용한다. 연관 없는 소재, 단순 장식은 넣지 않는다. 정보나 실제 도구가 핵심이면 도구를 직접 그려라. 정사각형 사진은 중앙 기준 잘림. 한 장은 size=0, icon="", paths=[]인 레이어, label은 '소재명@아이디:상단검정농도:하단검정농도'로 작성한다. 숫자는 0~100. 글을 겹치지 않으면 0:0, 사진 아래쪽에 흰 글씨를 얹으면 0:82, fill에는 글자 뒤의 예상 바탕색을 쓴다. 글과 조작은 별도 레이어. 사진을 반복하지 말고 쓰임에 맞게 크롭과 시점을 달리하라.
"""


def apply_photo(plane, label, req):
    marker=MARK.search(label)
    if not marker:
        return label
    name=label[:marker.start()].strip() or "사진"
    key,top,bottom=marker.groups()
    if (key not in AVAILABLE or PLAIN.search(req.text) or plane["size"] or
            plane["paths"] or plane["icon"] or min(plane["w"],plane["h"])<18):
        return name
    shade=[min(100,int(v or 0)) for v in (top,bottom)]
    plane.update(photo=key, shade=shade)
    if plane["fill"]=="none":
        plane["fill"]="#17222f" if max(shade)>=40 else "#d6dce2"
    return name
