"""Fit recurring visual profiles. Export cluster statistics, never screenshots or captions."""
import json
from pathlib import Path
from collections import Counter,defaultdict
from chart import DIR,FEED
import numpy as np
from sklearn.cluster import KMeans
from sklearn.preprocessing import StandardScaler

ROOT=Path(__file__).resolve().parents[1]
# Intent tags are editorial input for selecting relevant cluster distributions.
GROUPS={
 "공부 집중 시간 습관 성장 미션 타이머 여정": "FocusFlight - Focus Timer|Clock|Apple Fitness|Reminders",
 "이동 위치 주변 지도 길찾기 여행 배달 거리 관측": "Apple Maps|Find My|Compass|Weather|Measure",
 "음악 소리 녹음 재생 영화 공연 라디오": "Apple Music|Apple Music Classical|Shazam|Voice Memos|Apple TV|Apple Podcasts",
 "소셜 친구 소통 채팅 연결 대화 전화 모임": "Messages|FaceTime|Contacts|Phone|Apple Invites|Mail",
 "사진 그림 이미지 촬영 영상 꾸미기 편집": "Photos|Camera|Image Playground|iMovie|Freeform|Preview",
 "일정 업무 계획 메모 문서 예약 협업 관리": "Notes|Calendar|Reminders|Shortcuts|Files|Numbers|Pages",
 "통계 수치 측정 운동 증상 건강 수면 분석 돈 금융": "Apple Fitness|Apple Health|Stocks|Apple Sports|Calculator|Watch",
 "일기 독서 기록 기사 뉴스 스토리 콘텐츠 탐색": "Journal|Apple Books|Apple News|Safari|Apple Podcasts",
 "쇼핑 구매 주문 결제 상품 마켓 거래": "Apple Store|Apple Wallet|iTunes Store",
 "기기 보안 설정 제어 센서 관리 도구 연결": "Home|Passwords|Magnifier|Shortcuts|Translate|Watch",
 "모험 놀이 재미 보상 게임 캐릭터": "Apple Games|Image Playground|GarageBand|FocusFlight - Focus Timer"
}
TAGS={
 "Photo & Video":"촬영 편집 이미지 사진 영상 보정 카메라",
 "Social Networking":"커뮤니티 친구 동네 채팅 피드 게시판 글 모임 소셜",
 "Music":"음악 노래 오디오 창작 사운드",
 "Lifestyle":"생활 라이프스타일 취미 문화 예약",
 "Finance":"경제 자산 거래 금융 은행 가계부 송금 카드 지출 보험",
 "Travel":"여행 항공 공항 숙소 호텔 관광 예약 교통",
 "Medical":"진료 병원 처방 의료 건강검진",
 "Business":"채용 취업 근무 출퇴근 근태 업무 구직",
 "Shopping":"쇼핑 마켓 물건 상품 패션 구매 장보기 의류 중고",
 "Utilities":"인증 증명 도구 신분증 보안 문서",
 "Productivity":"비서 AI 인공지능 계획 생산성 일정 플래너 공부 집중",
 "Navigation":"위치 길찾기 길안내 주변 지도 대중교통 주차",
 "Education":"수업 학습 언어 강의 단어 퀴즈 공부",
 "Entertainment":"영화 콘텐츠 영상 극장 공연 드라마 숏폼 게임",
 "Food & Drink":"음식 식당 맛집 메뉴 카페 주문 배달 베이커리 커피",
 "Health & Fitness":"건강 운동 습관 피트니스 웰니스"
}

def train():
    rows=[json.loads(p.read_text()) for p in sorted((ROOT/'.local/visual-stats').glob('*.json'))]
    feed=json.loads((ROOT/'.local/kr100.json').read_text(encoding='utf8'))['feed']
    meta=json.loads((DIR/'index.json').read_text())
    apps=feed['results']
    assert len(set(app['id'] for app in apps))==len(apps)==100
    base=len(rows)
    samples={}
    for app in apps:
        uid=app['id']
        samples[uid]=json.loads((DIR/(uid+'.json')).read_text())
        assert samples[uid]
        rows.extend((uid,a[:16]) for a in samples[uid])
    names,x=zip(*rows)
    counts=Counter(names)
    w=np.array([1/counts[n] for n in names])
    scale=StandardScaler().fit(x,sample_weight=w)
    z=scale.transform(x)
    model=KMeans(n_clusters=20,n_init=32,random_state=31).fit(z,sample_weight=w)
    centers=scale.inverse_transform(model.cluster_centers_)
    result={'samples':len(rows),'appleAndFocus':base,'updated':feed['updated'],'centers':centers.round(4).tolist(),'weights':{},'apps':[]}
    groups=defaultdict(list)
    hue=defaultdict(list)
    report=['# 한국 App Store 무료 앱 100개 시각 분석','',
            '[Apple 공식 피드]('+FEED+') · '+feed['updated'],'',
            '한국 무료 앱 100개에서 '+str(len(rows)-base)+'장, Apple 및 FocusFlight 공개 미리보기에서 '+str(base)+'장을 분석했다. 앱별 가중치 총합을 동일하게 했다. 밝기와 색 강도는 홍보 문구나 배경까지 포함한 미리보기 전체의 평균이며 사용자 선호도나 품질 점수가 아니다. 유형 번호는 이번 학습에서 가장 자주 배정된 군집이다.','',
            '|순위|앱|분야|분석한 이미지|밝기|색 강도|유형|','|---:|---|---|---:|---:|---:|---:|']
    for rank,app in enumerate(apps,1):
        uid=app['id']
        title=app['name'].replace('|','·')
        data=np.asarray(samples[uid])
        genre=meta[uid][0]
        groups[TAGS[genre]].append(uid)
        labels=model.labels_[np.array(names)==uid]
        votes=np.bincount(labels,minlength=len(centers))/len(labels)
        result['apps'].append([title,votes.round(4).tolist()])
        for c,h in zip(labels,data[:,16]):
            if h>=0:
                hue[int(c)].append((int(h),1/len(data)))
        report.append(f"|{rank}|[{title}](https://apps.apple.com/kr/app/id{uid})|{genre}|{len(data)}|{data[:,0].mean():.0%}|{data[:,2].mean():.0%}|{votes.argmax()+1}|")
    (ROOT/'training/kr-chart.md').write_text('\n'.join(report)+'\n',encoding='utf8')
    result['hues']=[]
    for i in range(len(centers)):
        hist=np.bincount([h for h,_ in hue[i]],weights=[v for _,v in hue[i]],minlength=12)
        result['hues'].append([int(k) for k in hist.argsort()[::-1][:2] if hist[k]>0])
    for tags,group in {**GROUPS,**groups}.items():
        if isinstance(group,str):
            group=group.split('|')
        probs=[]
        for key in group:
            selected=model.labels_[np.array(names)==key]
            if len(selected):
                probs.append(np.bincount(selected,minlength=len(centers))/len(selected))
        result['weights'][tags]=np.mean(probs,axis=0).round(4).tolist()
    (ROOT/'server/visual.json').write_text(json.dumps(result,ensure_ascii=False)+'\n',encoding='utf8')
    print(len(rows),len(apps),np.bincount(model.labels_))

if __name__=='__main__':
    train()
