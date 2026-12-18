"""Visual references are aggregate tendencies, not templates or copied artwork."""
import json
import math
import re
from pathlib import Path

MODEL=json.loads(Path(__file__).with_suffix('.json').read_text(encoding='utf8'))


def profiles(text):
    centers=MODEL['centers']
    weights=[(sum(token in text for token in tags.split()),scores)
             for tags,scores in MODEL['weights'].items()]
    scores=[sum((.05+n)*row[i] for n,row in weights) for i in range(len(centers))]
    def apart(a,b):
        return math.dist(a,b)
    for name,votes in MODEL['apps']:
        short=re.split(r'[:(, -]',name)[0].strip()
        if len(short)>=3 and short.casefold() in text.casefold():
            scores=[a+4*b for a,b in zip(scores,votes)]
    chosen=[]
    while len(chosen)<3:
        def rank(i):
            distance=min((apart(centers[i],centers[j]) for j in chosen),default=1)
            return (scores[i]+.01)**.55 * distance
        available=[i for i in range(len(centers)) if i not in chosen]
        # Prefer different focal areas and lighting even if one genre dominates.
        def signature(i):
            c=centers[i]
            return (c[0]>.7,c[0]<.35,c[2]>.16,sum(c[7:10])>.85,
                    max(range(3),key=lambda j:c[13+j]+c[7+j]))
        distinct=[i for i in available if all(signature(i)!=signature(k) for k in chosen)]
        chosen.append(max(distinct or available,key=rank))
    colors=['주홍','호박','라임','연두','초록','민트','청록','파랑','남보라','보라','자홍','장미']
    return [describe(centers[i])+' · 강조색 후보 '+ '/'.join(colors[h] for h in MODEL['hues'][i]) for i in chosen]


def describe(c):
    tone='밝은 바탕' if c[0]>.7 else '깊고 어두운 바탕' if c[0]<.35 else '중간 명도와 빛의 대비'
    tint='풍부한 면 색상' if c[2]>.16 else '절제된 색과 선명한 강조점'
    field=['상단','중심','하단'][max(range(3),key=lambda i:c[13+i]+c[7+i])]
    rhythm='밀도 높은 세부 정보' if sum(c[7:10])>.85 else '큰 면과 적은 정보'
    framing='좌우로 비대칭인 무대' if c[6]>.13 else '중앙에 집중된 구도'
    depth='밝은 전경과 어두운 배경의 대비' if c[1]>.3 else '톤을 맞춘 평면'
    return ' · '.join([tone,tint,field+'에 시선 집중',rhythm,framing,depth])
