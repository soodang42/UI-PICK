import {briefName} from '../intake/model'
import {predictActions} from '../learned/actions'
import {lookupCatalog} from '../learned/catalog'
import type {Surface} from '../types'
import type {Block,Design,Kind,Page,Variant} from './schema'

// Offline composition uses the brief, explicit exclusions and the on-device
// action model. It emits the same data as the network path, never JSX or code.
const normalize=(s:string)=>s.normalize('NFKC').replace(/[ \t]+/g,' ').trim()
const unique=<T,>(list:T[])=>[...new Set(list)]
const study=/열\s*품\s*타|열정\s*품은\s*타이머|공부|스터디|학습|자습|독서실|시험\s*준비|[Ss]tudy|yeolpumta|\bypt\b/i
const peer=/친구|짝꿍|동료|멤버|그룹|팀원|다같이|다\s*같이|모여|함께|같이|서로|여럿|다른\s*사람|공동|소모임|나란히|study\s*(?:with|group)|friends?|together|co-?work/i
const alone=/혼자|개인\s*전용|나\s*혼자|나만\s*쓰|1인\s*(?:용|방)|\b(?:solo|alone)\b/i
const device=/웹\s*캠|공부\s*캠|카메라|캠(?!핑|퍼스|페인|코더|프|버스)|페이스\s*타임|\b(?:web\s*cam|cam|camera|face\s*time)\b/i
const conference=/(?:화상|영상|비디오)\s*(?:수업|채팅|미팅|회의|통화|스터디|모임|강의|면접|상담|연결|대화|공부|방)|화상(?:으로|을\s*켜)|영상(?:을|으로)?\s*(?:켜고|키고|켜서|켜는|공부|대화)|얼굴(?:을|이)?\s*(?:보면서|보며|보이는|비추|보이게)|\bvideo\s*(?:calls?|chat|conference|meeting)\b/i
const stillImage=/사진|스캔|촬영|찍[어고는기]|QR|바코드|문서\s*인식|필름|사진첩|\b(?:photo|scan)\b/i
const streaming=/(?:캠|카메라).{0,7}(?:키[고는기자]|켜|켠|틀고|스터디|방송|공부|미리\s*보기|온오프)|실시간|라이브|영상\s*통화|화상|webcam|stream|live/i
const afterNegation=/^(?:\s*(?:을|를|은|는|이|가|도|의|기능|옵션|모드|화면|자체|전혀|굳이|사용|연결|공유|권한|입력|하지|켜지|키지|쓰지|켜는\s*건|켜는\s*기능|같은\s*건|켜고\s*싶지)){0,6}\s*(?:없|빼|제외|하지\s*말|하지\s*않|말고|대신|불필요|필요\s*없|금지|않|원치\s*않|끄고|꺼\s*두|off\b|안\s*(?:쓰|켜|키|넣|하|해|쓸|사용|보[이여]))/i
const beforeNegation=/(?:없이\s*할\s*|불필요한\s*|(?:쓰지\s*않는|켜지\s*않는|안\s*(?:쓰는|켜는|키는))\s*|(?:제외|금지)\s*[:：]\s*|\b(?:not using|no|without|exclude|disable|without using)(?:\s+a)?\s+)$/i

// Check the immediate object of each exclusion. “카메라 없이 채팅”
// and “카메라 켜고 채팅 없이” should suppress different controls.
function mention(text:string,pattern:RegExp){
 let at=-1,blocked=false
 for(const m of text.matchAll(new RegExp(pattern.source,'gi'))){
  const index=m.index!
  const tail=text.slice(index+m[0].length,index+m[0].length+58)
  // A single negation may apply to a coordinated list of controls.
  const list=pattern!==peer&&tail.match(/^(?:\s*(?:와|과|이랑|랑|및|,)\s*(?:캠|카메라|웹캠|마이크|채팅|통화|초대|참여자|타이머|통계|기록|체크리스트|알림|검색|사진|투표|메모)){1,4}/)
  if(beforeNegation.test(text.slice(Math.max(0,index-18),index))||
     afterNegation.test(tail)||list&&afterNegation.test(tail.slice(list[0].length)))blocked=true
  else if(at<0)at=index
 }
 return {at,blocked,yes:at!==-1&&!blocked}
}
export function cameraRequested(input:string){
 const text=normalize(input)
 const direct=mention(text,device),call=mention(text,conference)
 if(direct.blocked||call.blocked||/(?:캠|카메라)(?:은|는|을|를)?\s*(?:안\s*켜|안\s*키|켜지\s*말|키지\s*말)|목소리로만|음성\s*(?:만|전용)|오디오\s*(?:만|전용)/i.test(text))return false
 return call.yes||direct.yes&&(!stillImage.test(text)||streaming.test(text)||/웹\s*캠|\bcam\b/i.test(text))
}
export function prefersComposition(input:string){
 const text=normalize(input)
 return cameraRequested(text)||conference.test(text)||
  /열\s*품\s*타|열정\s*품은\s*타이머|\bypt\b|yeolpumta|캠\s*스터디|공부\s*(?:방|타이머)|공부\s*시간.{0,8}(?:측정|재기|재고|기록)/i.test(text)||
  study.test(text)&&(device.test(text)||peer.test(text)&&!/모집|참가\s*신청|선착순|예약|승인/.test(text))
}

const cues:Partial<Record<Kind,RegExp>>={
 timer:/타이머|스톱워치|카운트다운|뽀모도로|포모도로|시간(?:을)?\s*(?:측정|재기|재고|잴)|분\s*(?:단위|집중|동안|씩)|timer|pomodoro|countdown/i,
 invite:/초대|공유|링크\s*보내|invite|share/i,
 people:/참여자|참가자|참여\s*현황|출석|멤버|참석자|접속\s*상태|participants/i,
 chat:/채팅|대화|메시지|문의|댓글|메신저|쪽지|토론|chat|message/i,
 checklist:/할\s*일|체크(?:리스트)?|점검|과목|숙제|준비물|완료|미션|퀘스트|목표|투두|checklist|to-?do|tasks?/i,
 field:/기록|일지|남기|글쓰기|일기|메모|노트|등록|입력|작성|적어|journal|write|notes?|log\b/i,
 chart:/통계|추이|그래프|차트|분석|변화|추세|추적|히스토리|statistics|trends?|chart/i,
 stats:/순위|랭킹|리더보드|요약|누적|합계|현황|정산|총액|순공|ranking|leaderboard/i,
 counter:/수량|세기|개수|얼마나|몇\s*개|카운터|재고|횟수|카운트(?!다운)|counter/i,
 calendar:/캘린더|달력|플래너|일정|예약|날짜|시간표|스케줄|calendar|date|schedule|booking/i,
 map:/지도(?!록)|근처|주변|위치|핀\s*찍|위도|경도|경로|길찾기|동선|좌표|\b(?:map|nearby|gps|route)\b/i,
 search:/검색|탐색|조회|찾(?:아|고|는|기|을)|필터|search|find|filter/i,
 cards:/추천|갤러리|비교|카드|나란히|장바구니|주문|구매|상품|products?|compare/i,
 list:/목록|저장|찜|즐겨찾기|이력|내역|최근|피드|보관|리스트|list|favorites?/i,
 audio:/음악|소리|음원|재생|오디오|백색\s*소음|듣(?:기|고|는)|music|audio|sounds?/i,
 photo:/사진|이미지|찍어|촬영|첨부|스캔|업로드|photo|upload/i,
 vote:/투표|설문|다수결|의견\s*모으|vote|poll/i,
 choice:/선택|필터|설정|옵션|평가|별점|review|select|choose/i,
 progress:/진척|진행|달성|경험치|레벨|성장|진도|진행률|progress|level/i
}
const learned:Record<string,Kind>={
 record:'field',track:'chart',search:'search',map:'map',schedule:'calendar',compare:'cards',
 capture:'photo',share:'invite',discuss:'chat',checklist:'checklist',vote:'vote',timer:'timer',
 save:'list',order:'cards',review:'choice',play:'audio'
}

// Descriptive nouns, examples and relevant affordances, not stored screens.
// A request can combine any of these actions across topics.
type Topic={name:string;subject:string;examples:string[];support:Kind[];accent:string}
function vocabulary(text:string,focus:boolean,video:boolean,shared:boolean,reference?:string):Topic{
 if(focus)return {name:video?'옆자리':shared?'같은시간':'한칸집중',subject:'공부',examples:['경제학 3장 복습','영어 단어 30개','기출문제 한 세트'],support:['timer','checklist','chart'],accent:'#5365d9'}
 if(/배달|배민|요기요|음식\s*주문|delivery/i.test(text))return {name:'한끼도착',subject:'배달',examples:['들기름 막국수','바삭한 치킨 덮밥','두부 샐러드'],support:['search','cards','choice','map','list'],accent:'#008576'}
 if(/미션|퀘스트|레벨업|게이미피|게임처럼|quest/i.test(text))return {name:'레벨로그',subject:'미션',examples:['아침 산책 +20 XP','책 한 장 읽기 +10 XP','한 줄 회고 +15 XP'],support:['checklist','progress','field','stats'],accent:'#7945d2'}
 if(/식물|화분|반려목|가드닝|물\s*주기|plant/i.test(text))return {name:'잎사이',subject:'식물',examples:['몬스테라','페페로미아','아레카야자'],support:['photo','field','calendar','list'],accent:'#307554'}
 if(/포토\s*카드|포카/.test(text))return {name:'포켓폴더',subject:'포토카드',examples:['봄날 콘서트 한정판','첫 앨범 A 버전','미공개 셀카'],support:['cards','search','photo','chat'],accent:'#be4473'}
 if(/운동|홈트|스트레칭|요가|피트니스|헬스|workout|yoga/i.test(text))return {name:'모션랩',subject:'운동',examples:['전신 스트레칭','스쿼트 15회','호흡 정리'],support:['timer','checklist','counter','chart'],accent:'#ce4e27'}
 if(/악기|피아노|기타\s*연습|합주|보컬|음악|연주|music/i.test(text))return {name:'온음',subject:'음악',examples:['느린 왈츠','비 오는 밤','오후의 재즈'],support:['audio','list','field'],accent:'#8548b5'}
 if(/독서|책\s*읽|도서|서평|북클럽/.test(text))return {name:'갈피',subject:'독서',examples:['단편소설 모임','이번 달 에세이','과학 분야 신간'],support:['field','progress','list'],accent:'#98512e'}
 if(/회의|화상\s*미팅|면접|상담|회의실|meeting/i.test(text))return {name:'모인',subject:'회의',examples:['안건 정리','진행 상황 공유','다음 일정 결정'],support:['people','field','checklist','calendar'],accent:'#285cd6'}
 const subject=extractSubject(text,reference)|| (video?'라이브':'오늘')
 return {name:subject==='라이브'?'온에어':subject==='오늘'?'오늘의 조각':subject+' 노트',subject,
  examples:[subject+' 첫 기록',subject+' 두 번째 기록',subject+' 새 아이디어'],support:['field','list','calendar'],accent:'#4262ae'}
}
function extractSubject(text:string,reference?:string){
 const words=text.replace(reference||'','').replace(/(?:앱|웹사이트|사이트|웹|서비스|프로젝트)\s*(?:이름|명)[^\n.,]*/g,'')
   .replace(/(?:[가-힣]+\s*)?(?:같은|처럼|비슷한)\s+/g,' ').match(/[가-힣A-Za-z0-9]+/g)||[]
 const candidates:string[]=[]
 for(const raw of words){
  const noun=raw.replace(/(?:이랑|하고|에서|으로|마다|의|은|는|을|를|과|와|로|에|도|랑)$/,'')
  if(noun.length<2||noun.length>12||/^\d|^(?:저는|나는|내가|우리|나만|나의|나와|친구|같이|함께|혼자|사람|여러|매일|매주|원하|하고|싶|예쁘|감성|파스텔|차분|따뜻|다크|미니멀|깔끔|귀여|세련|모던|보라|분홍|파란|어두|밝은|디자인|스타일|만들|새로운|어플|사이트|모바일|서비스|안드로이드|아이폰|웹|화면|기능|실시간|카메라|켜고|키고|the$|with$|like$|for$|app$|web|build$|make$)/i.test(raw))continue
  if(Object.values(cues).some(re=>re.test(noun))){if(candidates.length)break;continue}
  candidates.push(noun)
  if(candidates.length===2||/(?:을|를|에서|마다)$/.test(raw))break
 }
 return candidates.join(' ').slice(0,12).trim()
}

function style(text:string,topic:Topic,i:number):Pick<Variant,'accent'|'bg'|'ink'|'font'|'round'>{
 const night=/(다크|어두|검은|검정|블랙|밤|야간|네온|dark|black|night)/i.test(text)
 const warm=/따뜻|감성|종이|아날로그|포근|크림|빈티지|책방|vintage|cozy|warm/i.test(text)
 const soft=/아기자기|귀여|파스텔|말랑|둥[글근]|아늑|부드러|cute|pastel|soft/i.test(text)
 const sharp=/각진|직각|모서리\s*없|네모|사각|sharp/i.test(text)
 const tech=/테크|터미널|개발자|기계|사이버|네온|미래|고정폭|mono|tech|cyber/i.test(text)
 const plain=/미니멀|최소한|모노톤|심플|깔끔|간결|minimal|simple/i.test(text)
 const dark=night||i===2&&!warm&&!soft&&!plain&&!/밝|라이트|화이트|하얀|흰색|light/i.test(text)
 const choices:[RegExp,string,string][]=[
  [/민트|청록|mint|teal/i,'#087e77','#5aeacb'],[/보라|라벤더|퍼플|바이올렛|purple|lavender/i,'#7e58ce','#c7a6ff'],
  [/분홍|핑크|로즈|pink/i,'#c3427b','#ffa3c5'],[/오렌지|주황|살구|orange/i,'#c64d14','#ffb281'],
  [/빨강|빨간|레드|red\b/i,'#c43542','#ff868c'],[/파랑|파란|블루|푸른|하늘색|blue/i,'#285fca','#8ab5ff'],
  [/초록|녹색|연두|그린|green/i,'#217e45','#77e3a9'],[/노랑|노란|옐로|yellow/i,'#986400','#fada70']
 ]
 const accent=text.match(/#[a-f0-9]{6}(?![a-f0-9])/i)?.[0]||choices.find(([re])=>re.test(text))?.[dark?2:1]||
  (warm?'#a6542c':soft?'#9260be':tech?'#14ad96':plain?(dark?'#acd3ed':'#26415a'):topic.accent)
 const bg=dark?['#121627','#15171c','#10151e'][i]:warm?['#fcf8ee','#f7f1e5','#fffaf4'][i]:soft?['#faf6ff','#fff4f8','#f0f7ff'][i]:['#f4f6fb','#fafaf9','#f0f4f5'][i]
 const font:Variant['font']=/고딕|sans/i.test(text)?'sans':tech?'mono':warm||/명조|세리프|serif/i.test(text)?'serif':'sans'
 return {accent,bg,ink:dark?'#f8f9fe':warm?'#37271f':'#19233a',round:sharp?2:soft?[24,32,20][i]:plain?[6,10,4][i]:[18,12,22][i],font}
}

function parse(input:string){
 const text=normalize(input)
 const video=cameraRequested(text)
 const focus=study.test(text)&&!/(?:공부|스터디|학습)(?:는|가|를)?\s*(?:말고|제외|빼|아닌)/.test(text)
 const solo=alone.test(text)
 const shared=!solo&&(mention(text,peer).yes||conference.test(text)||/캠\s*스터디|온라인\s*독서실/.test(text))
 const known=lookupCatalog(text)
 const topic=vocabulary(text,focus,video,shared,known?.name)
 const hits=(Object.keys(cues) as Kind[]).map(kind=>({kind,...mention(text,cues[kind]!)}))
 const blocked=new Set(hits.filter(hit=>hit.blocked).map(hit=>hit.kind))
 if(solo){blocked.add('people');blocked.add('invite')}
 if(/시간(?:을)?\s*재고/.test(text)&&!/개수|수량|몇\s*개|재고\s*관리/.test(text))blocked.add('counter')
 const direct=hits.filter(hit=>hit.yes).sort((a,b)=>a.at-b.at).map(hit=>hit.kind)
 const essentials:Kind[]=[]
 if(video)essentials.push('camera')
 if(focus)essentials.push('timer')
 const inferred=(known?.actions||predictActions(text)).map(k=>learned[k]).filter(Boolean)
 const extras:Kind[]=shared?['people','invite']:[]
 // Learned hints can fill a gap, but never erase an explicit action or
 // reintroduce a forbidden one. Prefer the brief when it is already specific.
 const primary=topic.subject==='배달'?['search','cards'] as Kind[]:topic.subject==='미션'?['checklist','progress'] as Kind[]:[]
 const kinds=unique([...essentials,...primary,...direct,...extras,
  ...(!focus&&!video&&direct.length<2?inferred.slice(0,2):[]),...topic.support])
  .filter(kind=>!blocked.has(kind))
 for(const kind of ['list','field','choice','stats','text','hero'] as Kind[]){
  if(kinds.length>=4)break
  if(!blocked.has(kind)&&!kinds.includes(kind))kinds.push(kind)
 }
 const duration=text.match(/(?:^|[^\d])(\d{1,3})\s*(?:분|min(?:ute)?s?)/i)
 const minutes=duration&&+duration[1]>=1&&+duration[1]<=180?duration[1]:'25'
 const headcount=text.match(/([2-6])\s*(?:명|인용)/)?.[1]
 const guests=shared?['다은','우진','지윤','려원','승재'].slice(0,headcount?+headcount-1:/둘이|단둘|1\s*[:대]\s*1/.test(text)?1:3):['나']
 const name=(briefName(text)||topic.name).slice(0,24).trim()
 return {name,text,video,focus,shared,topic,kinds,minutes,guests}
}
type Intent=ReturnType<typeof parse>

function content({topic,focus,shared,guests,text,minutes,video}:Intent){
 const {subject:s,examples}=topic
 const quest=s==='미션',delivery=s==='배달'
 const meeting=focus?'집중':s==='운동'?'운동':s==='회의'?'회의':'세션'
 const option=delivery?['배달','포장']:focus?['국어','영어','수학']:quest?['매일','평일','주말']:['오늘','이번 주','한 달']
 const labels:Record<Kind,[string,string[]?]>={
  camera:[focus?shared?'함께 공부하는 방':'내 책상':shared?s+' 라이브':'내 카메라',guests],
  timer:[meeting+' 타이머',unique([minutes,'25','50','5']).slice(0,3)],
  people:[focus?'함께 공부 중':'참여자',guests],
  invite:[focus?'친구 초대':s+' 초대',['지원','윤호','유리']],
  checklist:[focus?'오늘의 공부':quest?'도전할 미션':s+' 할 일',examples],
  chart:[focus?'일주일 공부 시간':s+' 변화',focus?['월|40분','화|80분','수|65분','목|95분','금|70분','토|60분']:['월|42%','화|53%','수|61%','목|72%','금|90%','토|82%']],
  stats:[/순위|랭킹|리더보드/.test(text)?s+' 순위':s+' 요약',
   /순위|랭킹|리더보드/.test(text)?['1위|다은','2위|나','3위|우진']:quest?['레벨|4','경험치|320 XP','연속|5일']:focus?['오늘|92분','이번 주|8시간','연속|5일']:['오늘|3건','이번 주|8건','전체|32건']],
  photo:[s+' 사진',[]],
  field:[focus?'공부 메모':quest?'새 미션':s+' 기록',[focus?'오늘 복습할 부분은?':quest?'달성하고 싶은 미션은?':s+' 내용을 적어 주세요']],
  progress:[quest?'다음 레벨까지':s+' 달성률',['65%']],
  vote:[s+' 투표',examples],
  calendar:[focus?'공부 일정':/예약/.test(text)?s+' 예약':s+' 달력'],
  chat:[focus?'공부방 대화':s+' 대화',focus?['다은|오늘도 같이 힘내자!','우진|이번 시간은 영어 복습할게.']:['다은|오늘 같이 해요!','우진|저도 준비됐어요.']],
  audio:[focus?'집중을 돕는 소리':s+' 듣기',focus?['숲에 내리는 비','조용한 도서관']:examples],
  map:[delivery?'배달 위치':s+' 지도',delivery?['가게 · 연남동','도착지 · 연희동']:['북쪽 산책로','중앙 광장','공원 입구']],
  list:[delivery?'지난 주문':s+' 모아보기',examples],
  cards:[delivery?'지금 주문하기':s+' 둘러보기',delivery?examples.map((item,i)=>item+'|'+['10,000원','9,500원','8,500원'][i]):examples],
  counter:[/횟수|운동/.test(text)?s+' 횟수':s+' 수량',['1']],
  search:[delivery?'가게와 메뉴 검색':s+' 검색',examples],
  choice:[delivery?'수령 방법':focus?'공부 과목':quest?'반복 주기':'기간 선택',option],
  hero:[focus?'집중할 시간':video?'함께하는 시간':s+' 시작하기',[examples[0]]],
  text:[s+' 안내',[examples[0]]],
  button:['완료'],scene:[s],layout:[s],illustration:['그림',['#4087ED|none|0|M 40 100 Q 90 0 160 100 Z']]
 }
 return (kind:Kind,span:Block['span']='full'):Block=>{
  const [label,items=[]]=labels[kind]
  return {kind,label,items,span}
 }
}

// Group controls by what can be done together. Each direction changes
// the first action, its neighbours and the split between subsequent pages.
const social:Kind[]=['chat','people','invite','vote']
const history:Kind[]=['chart','list','stats','progress']
const compose:Kind[]=['field','photo','counter','audio','checklist','choice']
const browse:Kind[]=['map','search','cards','calendar']
function groupPages(rest:Kind[],intent:Intent,i:number){
 const groups=[social,history,compose,browse]
 const titles=['함께하기',intent.focus?'공부 기록':intent.topic.subject+' 기록','추가하기','둘러보기']
 const buckets:Kind[][]=groups.map(()=>[])
 for(const kind of rest){
  const target=groups.findIndex(group=>group.includes(kind))
  buckets[target<0?2:target].push(kind)
 }
 const block=content(intent)
 const pages:Page[]=[]
 for(const idx of [[0,2,3,1],[2,3,1,0],[1,3,0,2]][i]){
  const kinds=buckets[idx]
  if(kinds.length)pages.push({name:kinds.length===1?block(kinds[0]).label:titles[idx],
   blocks:kinds.map((kind,j)=>block(kind,j%2===0&&j===kinds.length-1?'full':'half'))})
 }
 return pages
}
function variant(intent:Intent,surface:Surface,i:number):Variant{
 const {text,kinds,focus,video,shared,topic}=intent
 const desktop=surface!=='app'
 const block=content(intent)
 const strip=/아래\s*메뉴|하단\s*(?:탭|바)|청중|관객|강연|바텀/i.test(text)
 const grid=/격자|그리드|바둑판|한눈에|나란히|모두\s*같은\s*크기|갤러리|grid/i.test(text)
 const rail=/옆\s*메뉴|사이드\s*바|왼쪽\s*메뉴|좌측|한\s*명만\s*크게|발표자|sidebar/i.test(text)
 const firstNav=rail?'rail':strip?'bar':grid?'tabs':desktop?'rail':'tabs'
 const nav=unique<Variant['nav']>([firstNav,desktop?'rail':'tabs','tabs','rail','bar'])[i]
 const minimal=/최소한|미니멀|간결|심플|깔끔|몰입|집중\s*모드|minimal|simple/i.test(text)
 const analytical=/데이터|통계\s*(?:중심|위주)|분석\s*(?:중심|위주)|대시보드|dashboard/i.test(text)
 const timer=kinds.includes('timer')
 const pivot:Kind[]=[]
 if(video)pivot.push('camera')
 if(timer&&(focus||video))pivot.push('timer')
 if(!pivot.length)pivot.push(kinds[0])
 const next=kinds.filter(kind=>!pivot.includes(kind))
 const priority=analytical?[[...history,...next],next,[...compose,...social,...browse]][i]:
  [next,[...compose,...browse,...social,...history],[...social,...history,...browse,...compose]][i]
 const other=unique([...priority.filter(kind=>next.includes(kind)),...next])
 const count=minimal&&i===0?pivot.length===2?0:1:desktop?[2,1,2][i]:[1,2,1][i]
 const extras=other.slice(0,Math.min(other.length-1,count))
 if(!extras.length&&pivot.length===1&&next.length)extras.push(next[0])
 const lead=i===1&&pivot.length>1?pivot.slice().reverse():pivot
 const layout=i===2?video?[lead[0],extras[0],...lead.slice(1),...extras.slice(1)]:[extras[0],...lead,...extras.slice(1)]
  :i===1&&!video?[...extras,...lead]:[...lead,...extras]
 const remaining=kinds.filter(kind=>!layout.includes(kind))
 const topical=topic.subject
 const room=focus?(shared?'같이 공부':'집중실'):video?'라이브룸':topical==='배달'?'오늘의 메뉴':topical==='미션'?'오늘의 도전':topical+' 홈'
 const blocks=layout.map((kind,j)=>{
  const wide=!desktop||nav==='tabs'&&(kind==='camera'||j===0)||j===layout.length-1&&layout.length%2===1
  const item=block(kind,wide?'full':'half')
  if(kind==='timer'&&!video)item.look=nav==='bar'?'horizon':nav==='rail'?'orbit':'print'
  if(kind==='hero')item.look=nav==='tabs'?'bloom':nav==='rail'?'contour':'print'
  return item
 })
 const pages=groupPages(remaining,intent,i)
 const first:Page={name:room,blocks}
 const all=[first,...pages]
 // Avoid collisions caused by user-provided subject names.
 const seen=new Set<string>()
 for(const page of all){
  if(seen.has(page.name))page.name+=' 보기'
  seen.add(page.name)
 }
 const target=pages[0]
 if(target)first.blocks.push({kind:'button',label:target.name+' 열기',items:[target.name],span:'full'})
 const leadLabel=blocks[0].label
 const partner=blocks[1]?.label||target?.name||topical
 const title=video&&focus?(shared?
   {rail:'나란히 앉은 공부방',tabs:'한눈에 보는 독서실',bar:'오늘의 공부 메이트'}:
   {rail:'혼자 쓰는 스터디 데스크',tabs:'내 책상 미리보기',bar:'집중 리듬'})[nav]:
   video?[topical+' 스튜디오',topical+' 라이브 노트',topical+' 라운지'][i]:
   [leadLabel+' 중심',partner+' 한눈에',topical+' 보드'][i]
 const reason=video?{
  rail:'내 화면을 크게 보면서 '+(timer?'남은 시간을 확인하고 바로 시작해요.':partner+'도 바로 확인해요.'),
  tabs:(shared?'참여자 화면을 같은 크기로 배치해요.':'카메라 화면을 넓게 배치해요.')+' '+(timer?'집중 시간도 같은 곳에서 조절해요.':partner+'도 같은 곳에 있어요.'),
  bar:(shared?'친구들과 함께하는 활동':'내 카메라')+' 옆에 '+partner+' 기능을 두어 화면 이동을 줄였어요.'
 }[nav]:leadLabel+'부터 시작해 '+partner+'까지 한 화면에서 이용해요.'
 return {title:title.slice(0,28),reason,nav,pages:all,...style(text,topic,i)}
}
export function localComposition(input:string,surface:Surface='app'):Design{
 const intent=parse(input)
 return {name:intent.name,variants:[0,1,2].map(i=>variant(intent,surface,i))}
}
