import {tradeScenes} from './trade'
import {businessScenes} from './business'
import {moreScenes} from './more'
import type {Project,Screen} from '../types'
import {Sunrise,Layers,LogIn,House,Search,Heart,MessageCircle,MessagesSquare,Bell,UserRound,Settings2,Star} from 'lucide-react'

export const scenes=[
 {key:'splash',label:'스플래시',group:'앱 시작',icon:Sunrise,desc:'앱을 처음 열었을 때 잠깐 보이는 첫인상을 정해요.',variants:['브랜드 스폿','타이포 포스터','그래픽 심볼']},
 {key:'onboard',label:'온보딩',group:'앱 시작',icon:Layers,desc:'처음 온 사람에게 중요한 기능을 짧게 소개해요.',variants:['그림으로 안내','스토리북','기능 카드']},
 {key:'login',label:'로그인',group:'앱 시작',icon:LogIn,desc:'데모 계정으로 로그인 흐름을 체험해요. 실제 정보 입력이 필요 없어요.',variants:['웰컴 로그인','브랜드 패널','계정 선택']},
 {key:'feed',label:'홈',group:'탐색',icon:House,desc:'대표 콘텐츠를 보여 주고 사용자가 가장 많이 할 행동을 앞에 두세요.',variants:['추천 피드','매거진','빠른 메뉴']},
 {key:'search',label:'검색',group:'탐색',icon:Search,desc:'검색어와 분류를 조합해 필요한 항목을 찾고 마음에 드는 항목을 저장해요.',variants:['목록으로 찾기','이미지 탐색','번호순 랭킹']},
 {key:'saved',label:'저장한 항목',group:'탐색',icon:Heart,desc:'보관 중인 항목을 다시 열거나 저장을 취소할 수 있어요.',variants:['컬렉션','찜 목록','조각 모음']},
 {key:'inbox',label:'채팅 목록',group:'소통',icon:MessagesSquare,desc:'대화 상대와 최근 메시지를 훑어보고 원하는 대화방에 들어가요.',variants:['최근 대화','인물 중심','대화 카드']},
 {key:'chat',label:'채팅방',group:'소통',icon:MessageCircle,desc:'직접 메시지를 보내고 대화 흐름을 확인해요. 외부로 전송되지 않아요.',variants:['말풍선','대화 기록','메신저 카드']},
 {key:'alerts',label:'알림',group:'소통',icon:Bell,desc:'새 소식을 읽고 관련 화면으로 바로 이동해요.',variants:['받은 알림','타임라인','알림 카드']},
 {key:'review',label:'후기 작성',group:'소통',icon:Star,desc:'별점이나 키워드, 짧은 글로 경험을 기록해요.',variants:['별점과 한 줄','키워드 선택','감정 선택']},
 {key:'my',label:'MY',group:'내 공간',icon:UserRound,desc:'프로필을 바꾸고 내 기록과 자주 쓰는 메뉴를 한곳에 모아요.',variants:['마이 페이지','프로필 커버','대시보드']},
 {key:'settings',label:'설정',group:'내 공간',icon:Settings2,desc:'알림과 개인 설정을 변경하고 결과를 확인할 수 있어요.',variants:['설정 목록','그룹별 설정','컨트롤 패널']},
 ...tradeScenes,...businessScenes,...moreScenes
]
export const getScene=(id:string)=>scenes.find(x=>'app-'+x.key===id)
export function variantOf(s?:Screen){
 const v=s?.elements.find(el=>el.type.startsWith(s?.id+'-'))?.variant
 return ['0','1','2'].includes(v||'')?Number(v):0
}
export const tabs=['feed','search','saved','inbox','my'].map(key=>scenes.find(s=>s.key===key)!)
export function startPage(p:Project){
 return p.journey?.find(id=>p.screens.some(s=>s.id===id))||['app-splash','app-onboard','app-login','app-feed'].find(id=>p.screens.some(s=>s.id===id))||p.screens.find(s=>getScene(s.id))?.id||'home'
}
export function suggestScene(p:Project,key:string){
 const t=p.idea+' '+(p.notes||'')
 if(/포토\s*카드|포카|photocard/i.test(t))return /격자|그리드/.test(t)?2:/겹치|스택/.test(t)?1:0
 if(/고급|에디토리얼|매거진|럭셔리|감성|포트폴리오|사진/.test(t)||['Editorial','Natural','Monochrome','Luxury'].includes(p.design.shape))return 1
 if(/대시보드|빠른|정보가 많|카드|게임/.test(t)||['Bento Grid','Retro Pixel','Neo Brutalism'].includes(p.design.shape))return 2
 if(p.kind==='book')return ['saved','feed','search','onboard'].includes(key)?1:2
 if(p.kind==='study')return ['my','feed','onboard','login','inbox','splash','chat'].includes(key)?2:0
 return 0
}
export function sceneRecommendations(id:string){
 const map:Record<string,string>={
  splash:'fade scale pro-aurora progress-bar',onboard:'carousel pro-steps pro-go',login:'text-field password-reveal consent-group primary-button',feed:'pro-studio carousel pro-thumbnails pro-chips',chat:'chat-bubbles quoted-reply retry-message message-reaction',inbox:'list search-bar pro-profile',alerts:'pro-bell inline-notice toast',my:'pro-profile pro-ticket pro-steps',settings:'toggle-switch list alert-dialog',review:'pro-rating text-field pro-chips',saved:'pro-gallery pro-love pro-thumbnails',search:'pro-suggest search-bar pro-filter-sheet pro-recent'
 }
 return map[id.slice(4)]||''
}
