"""Optional web-only first-impression advice from grouped development data."""
import json
from pathlib import Path
import re

from .brand_light import NO_ART

try:
    MODEL=json.loads(Path(__file__).with_suffix(".json").read_text(encoding="utf8"))
except (OSError,ValueError):
    MODEL={}

# Wording is editorial. Only stable directions that match the fitted model are eligible.
SIGNS={"shapedEdges":1,"valueAndColor":1,"smoothColor":1,"matchedColor":-1}
CUES={
    "valueAndColor":"대표 소재에서 가장 빛을 받는 면에 주제색의 맑은 톤을 남긴다.",
    "smoothColor":"주제색이 하나의 큰 면을 이루게 하고 작은 색 조각이 시선을 흩뜨리지 않게 한다.",
    "matchedColor":"명암으로 형태가 이미 읽히는 경계에서는 색을 이어 주고 별도의 색 테두리를 줄인다.",
}


def _supported(model):
    try:
        if model["schema"]!=1 or model["trainGroups"]<500 or model["validGroups"]<150:
            return {}
        for split in ("cv","validation"):
            base,fit=model["base"][split],model["model"][split]
            if not (0 < fit["rmse"] < base["rmse"] and -1 <= base["spearman"] < fit["spearman"] <= 1):
                return {}
        weights=dict(zip(model["features"],model["weights"],strict=True))
        return {key:abs(weights[key]) for key,sign in SIGNS.items()
                if key in model["stable"] and model["stable"][key]["sign"]==sign
                and .04<=model["stable"][key]["min"]<=1 and .04<=weights[key]*sign<=1
                and 0<model["stable"][key]["signedRange"][0]<=model["stable"][key]["signedRange"][1]<=1}
    except (KeyError,ValueError,TypeError,AttributeError,IndexError):
        return {}


def guidance(req):
    if getattr(req,"surface",None)!="web" or not getattr(req,"homeFirst",False):
        return ""
    phase=getattr(req,"phase",None)
    if phase!="plan" and not (phase=="render" and getattr(req,"showcase",False)
                              and not getattr(req,"continuity",None)):
        return ""
    supported=_supported(MODEL)
    if not supported:
        return ""
    text=getattr(req,"text","")
    hints=set(getattr(req,"tasteHints",[]) or [])
    index=getattr(req,"direction",None) or 0
    if phase=="render":
        directions=getattr(getattr(req,"outline",None),"directions",[]) or []
        if 0<=index<len(directions):
            text+=" "+directions[index]
    data=re.search(r"통계|대시보드|현황|추이|차트|데이터|dashboard|analytics|chart",text,re.I)
    words=NO_ART.search(text) or "words" in hints or re.search(r"활자|글자 중심|텍스트 중심|타이포|에세이|typograph|text.only",text,re.I)
    art="graphic" in hints or re.search(r"전시|사진|일러스트|화보|포스터|제품|illustrat|photo|gallery",text,re.I)
    out=[]
    if "shapedEdges" in supported:
        if words:
            out.append("축소해도 제목의 행 모양과 굵기만으로 첫 시선이 잡히게 한다.")
        elif data:
            out.append("축소해도 핵심 수치나 추이의 윤곽이 남도록 눈금과 보조선을 가볍게 한다.")
        elif art:
            out.append("작게 봐도 주인공의 윤곽이 먼저 보이게 배경의 잔무늬를 덜어 낸다.")
        else:
            out.append("멀리서도 핵심 정보의 큰 윤곽이 먼저 읽히고 가까이서 세부가 드러나게 한다.")
    if (re.search(r"흑백|무채|단색|모노톤|색.*고정|색.*유지|monochrome|gr[ae]yscale|#[0-9a-f]{6}",text,re.I)
            or "muted" in hints or words or data):
        return " ".join(out)
    ranked=sorted((k for k in CUES if k in supported and (art or k!="valueAndColor")),
                  key=lambda k:-supported[k])
    if ranked and phase=="render":
        out.append(CUES[ranked[index%len(ranked)]])
    return " ".join(out)
