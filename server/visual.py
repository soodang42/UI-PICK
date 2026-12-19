"""Visual references are aggregate tendencies, not templates or copied artwork."""
import json
import re
from pathlib import Path

MODEL=json.loads(Path(__file__).with_suffix('.json').read_text(encoding='utf8'))


DISTANCE = json.loads(Path(__file__).with_name('visual_distance.json').read_text(encoding='utf8'))


def apart(a, b):
    # Assign relevance before diversity. This only changes the distance used
    # to separate the second and third proposals from already chosen profiles.
    return sum(w*abs(x-y) for x,y,w in zip(a,b,DISTANCE['weights'],strict=True))


def profiles(text):
    centers=MODEL['centers']
    weights=[(sum(token in text for token in tags.split()),scores)
             for tags,scores in MODEL['weights'].items()]
    scores=[sum((.05+n)*row[i] for n,row in weights) for i in range(len(centers))]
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
    cues=composition_cues(text, [centers[i] for i in chosen])
    return [cue+' · '+describe(centers[i])+' · 강조색 후보 '+ '/'.join(colors[h] for h in MODEL['hues'][i]) for cue,i in zip(cues,chosen)]


def describe(c):
    tone='밝은 바탕' if c[0]>.7 else '깊고 어두운 바탕' if c[0]<.35 else '중간 명도와 빛의 대비'
    tint='풍부한 면 색상' if c[2]>.16 else '절제된 색과 선명한 강조점'
    field=['상단','중심','하단'][max(range(3),key=lambda i:c[13+i]+c[7+i])]
    rhythm='밀도 높은 세부 정보' if sum(c[7:10])>.85 else '큰 면과 적은 정보'
    framing='좌우로 비대칭인 무대' if c[6]>.13 else '중앙에 집중된 구도'
    depth='밝은 전경과 어두운 배경의 대비' if c[1]>.3 else '톤을 맞춘 평면'
    return ' · '.join([tone,tint,field+'에 시선 집중',rhythm,framing,depth])


def composition_cues(text, vectors):
    # Match interaction priorities to the request and to the selected visual clusters.
    # Each family may lead at most one proposal. No required theme or preset pages.
    options = [
        ('overview','상태 추이 진행 목표 통계 관리 기록 운동 가계부 분석','전체 현황에서 한 항목으로 좁혀 가는 다중 열 구성'),
        ('overview','계획 일정 루틴 시간 예약 달력 집중 습관','시간의 축을 따라 항목과 조작을 배치하는 연속 구조'),
        ('direct','입력 작성 등록 설정 계산 예약 신청','입력과 바뀌는 결과를 붙여 놓은 작업대'),
        ('direct','제어 집중 타이머 측정 스캔 촬영 기록','한 가지 큰 조작을 중심에 두고 보조 정보를 가장자리에 배치'),
        ('explore','발견 지도 위치 여행 이동 찾기 관측','공간 위에 대상을 배치하고 선택한 항목의 세부 도구를 아래에 노출'),
        ('explore','탐색 비교 쇼핑 추천 검색 사진 목록','대상을 나란히 비교한 후 하나를 선택하는 분할 구성'),
        ('sequence','루틴 공부 과정 완료 단계 주문 진행 준비','당장 할 일부터 보여주고 다음 조작을 단계별로 펼치는 구조'),
        ('sequence','공유 친구 팀 소통 채팅 모임','사람과 최근 활동을 따라 필요한 행동으로 진입하는 흐름'),
        ('content','콘텐츠 일기 책 독서 음악 영상 사진 글','콘텐츠 자체를 크게 보여주고 하단에 도구를 모으는 구성'),
        ('content','기록 글 메모 노트 정보 정리','큰 제목과 인라인 조작, 세로로 읽히는 편집형 구성')
    ]
    options=[r for r in options if any(w in text for w in r[1].split())]+[
        ('direct','','하나의 주 조작과 그 결과를 가까이 배치한 구성'),
        ('overview','','핵심 정보를 묶어 한눈에 비교하고 필요한 곳을 여는 구성'),
        ('content','','사용자가 다루는 대상을 크게 보여주고 주변에 조작을 배치'),
        ('sequence','','우선순위대로 내용을 읽으며 그 자리에서 조작하는 세로 구조'),
        ('explore','','대상을 고르는 영역과 세부 내용을 구분한 구성')
    ]
    picked=[]
    for c in vectors:
        weights={'overview':sum(c[7:10]),'direct':1-c[6]*3,'explore':c[6]*4,
                 'sequence':c[7]+c[10]*.5,'content':c[2]+c[1]+c[3]*.6}
        def score(row):
            family,words,_=row
            return sum(w in text for w in words.split()) + weights[family]
        family,_,cue=max(options,key=score)
        picked.append(cue)
        options=[r for r in options if r[0]!=family]
    return picked
