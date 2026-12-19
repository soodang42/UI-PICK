"""Quiet UI surfaces while preserving requested colours, artwork and semantic cues."""
import colorsys
import re


PALETTE_GUIDE = """
색을 다루는 원칙 (대비를 위한 시안 차별화보다 우선)
사용자가 지정한 색과 분위기가 최우선이다. 색상 요청이 없다면 배경은 깨끗한 백색, 미세한 웜/쿨 그레이, 차콜이나 잉크색 등 눈이 편한 중립면으로, 본문은 배경에 선명하게 읽히는 무채색으로 한다. 콘텐츠와 어울리는 포인트 한 계열만 골라 주 행동·선택·초점에 절제해 쓴다. 보조면은 그 색을 은은하게 섞는다. 화면 전체에 탁한 중간색·형광색·원색을 깔거나, 이유 없이 따로 노는 색·다색 그라데이션을 섞지 않는다. 검정과 흰색만으로 충분하면 억지로 색을 넣지 않는다. 일러스트의 고유색, 데이터 구분, 경고와 상태 색은 목적대로 사용한다. 시안의 차이는 색보다 화면 구성과 상호작용으로 만든다. 모든 화면의 nav·폼·버튼·선택 상태가 한 제품처럼 이어져야 한다.
"""
# A specific palette is an instruction. Do not 'correct' an intentional accent.
INTENT = re.compile(
    r"#[a-f\d]{3,8}\b|(?:네온|형광|원색|무지개|파스텔|비비드|알록달록|컬러풀|모노톤|흑백|무채색|세피아)"
    r"|(?:파랑|빨강|노랑|주황|보라|민트|남색|하늘색|핑크|아이보리|베이지|코랄|라벤더|네이비|카키|버건디|올리브|크림색|청록색|자홍색|인디고|스카이블루|회색|라임색|카멜색|블루|레드|그린|옐로우|바이올렛|퍼플|블랙|화이트|그레이)"
    r"|(?:빨간|파란|노란|검은|분홍|자주|회|갈|연두|초록|녹|적|백|하얀|흰|금|은|남|검정|살구|황)(?:색|빛)"
    r"|\b(?:neon|pastel|rainbow|monochrome|vibrant|red|blue|green|pink|black|white|yellow|purple|teal|orange|gray|grey|beige|brown|navy|gold|violet)\b", re.I)
UI_COLOR = re.compile(r"(?<!\S)(bg|fg|end|border)=(#[a-fA-F0-9]{6})(?=\s|$)")
SEMANTIC = re.compile(r"경고|위험|오류|실패|성공|파기|삭제|긴급|주의|상태|품절|취소|장애|안전|허용|차단|진행 중|완료")
PANELS = {"row", "grid", "col", "input", "date", "time", "log", "read"}
CONTROL = {"save", "reset", "button", "set", "badge", "pick", "check", "switch", "icon"}


def rgb(value):
    return tuple(c / 255 for c in bytes.fromhex(value[1:]))


def mix(a, b, amount):
    return "#" + "".join(f"{round(255*(x*(1-amount)+y*amount)):02X}" for x,y in zip(rgb(a),rgb(b)))


def lightness(value):
    return colorsys.rgb_to_hls(*rgb(value))[1]


def tint(value, weight):
    h,l,s = colorsys.rgb_to_hls(*rgb(value))
    return "#" + "".join(f"{round(x*255):02X}" for x in colorsys.hls_to_rgb(h,l,s*weight))


def screen(value):
    channels=rgb(value)
    l=lightness(value)
    if max(channels)-min(channels) <= .14 and (l < .25 or l > .85):
        return value
    # Keep the warmth of the original white or the cast of a dark surface.
    # Don't reverse a medium surface's contrast when it becomes a neutral.
    return mix("#191C23" if l < .45 else "#FCFCFD", value, .115)


def accent_color(value):
    h,l,s=colorsys.rgb_to_hls(*rgb(value))
    if s < .15 or max(rgb(value))-min(rgb(value))<.16:
        return value
    # Retain recognisable hues and reduce glare, including in bright yellows.
    if .14 < h < .49 and s > .76 and l > .41:
        l=.40
    if .17 < h < .32 and s>.6:
        h=.37
    tuned = "#" + "".join(f"{round(x*255):02X}" for x in colorsys.hls_to_rgb(h,l,min(s,.78)))
    return value if tuned.lower() == value.lower() else tuned


def harmonize(variant, brief):
    if INTENT.search(brief):
        return
    source_bg,source_ink,source_accent=variant.bg,variant.ink,variant.accent
    bg=variant.bg=screen(source_bg)
    ink=variant.ink=tint(source_ink,.22) if max(rgb(source_ink))-min(rgb(source_ink))>.18 else source_ink
    accent=variant.accent=accent_color(source_accent)

    def recolor(match):
        role,value=match.groups()
        color=value.lower()
        if role in ("bg","end") and kind in PANELS:
            result=bg if color==source_bg.lower() else screen(value)
            if result==bg and color!=source_bg.lower():
                result=mix(bg,accent,.055)
        elif role=="fg" and color==source_ink.lower():
            result=ink
        elif color==source_accent.lower():
            result=accent
        elif color==source_bg.lower():
            result=bg
        elif max(rgb(value))-min(rgb(value))>.19:
            if role=="border":
                result=mix(bg,accent,.32)
            elif role=="fg" or kind in CONTROL:
                result=mix(bg,accent,.14) if lightness(value)>.77 else accent
            else:
                result=screen(value)
        else:
            result=value
        return role+"="+result

    for page in variant.pages:
        for block in page.blocks:
            if block.kind!="layout":
                continue
            for i,row in enumerate(block.items):
                depth,kind,label,attrs=row.split("|")
                if kind in {"stage","mark","swatch","plot","bar","meter"} or SEMANTIC.search(label):
                    continue
                block.items[i]="|".join((depth,kind,label,UI_COLOR.sub(recolor,attrs)))
