import {exchangeDesign} from './exchange'
import {productBrief,readProductBrief} from './productBrief'
import {matches} from './guide'
import {applyLook,colorWord,lookFor,readLook} from './looks'
import type {StudioPlan,Tool} from './guide'
import {readings} from './reading'
import {harmonize,type Palette,type Style} from '../../training/mobile_palette'
import {crowding} from './homeContrast'
import {arrangeAction,supportingBlock,leadWithContent,fold} from './measureLayout'
import {topicCopy} from './topicCopy'
import {anyLog,logFor,type Log} from './logs'
import {lifeFor,ownLife} from './studyMoney'
import {blend,contrast,fromHsl,grounded,luminance,readable,toHsl} from './colors'
import {addedTo,askedOf,ideaOf} from './brief'
import {isSocial} from './social'
import {isShow} from './shows'
import {isPlace} from './places'
import {entryOf,planFor,type Agenda} from './plans'
import {nouns,subjectOf} from './briefNouns'
import {localTools,rankCompanions} from './actionFit'
import {directions,ornaments,type Direction} from './directions'
import {briefName} from '../intake/model'
import {predictActions} from '../learned/actions'
import {lookupCatalog} from '../learned/catalog'
import type {Surface} from '../types'
import {normalizeRequest,readClauses,wanted} from './exclusions'
import {readRows,detailRows,type Rows} from './records'
import {prioritize,tool,collections,headline} from './priority'
import {neutral,neutralPlaces,sampleFor} from './samples'
import {goodsFor,sells,shopHome,usedGoods} from './goods'
import {renewPages,blendHome,openHome,toolHome,fullSize} from './blend'
import {serviceFor} from './services'
import type {Block,Design,Kind,Page,Variant,Look,Dock} from './schema'

// Offline composition uses the brief, explicit exclusions and the on-device
// action model. It emits the same data as the network path, never JSX or code.
const normalize=(s:string)=>normalizeRequest(s).replace(/[ \t]+/g,' ').trim()
const unique=<T,>(list:T[])=>[...new Set(list)]
const study=/열\s*품\s*타|열정\s*품은\s*타이머|공부|스터디(?!\s*룸)|학습|자습|독서실(?!.{0,8}(?:좌석|자리))|시험\s*준비|[Ss]tudy|yeolpumta|\bypt\b/i
const peer=/친구|짝꿍|동료|멤버|그룹|팀원|다같이|다\s*같이|모여|함께|같이|서로|여럿|다른\s*사람|공동|소모임|나란히\s*(?:공부|자습|스터디)|study\s*(?:with|group)|friends?|together|co-?work/i
// Setting a time and working through it, whatever the work is.
const timed=/(?:집중|몰입|뽀모도로|pomodoro)[가-힣]*\s*(?:타이머|시간|앱|어플|$)/i
const alone=/혼자|개인\s*전용|나\s*혼자|나만\s*쓰|1인\s*(?:용|방)|\b(?:solo|alone)\b/i
const device=/웹\s*캠|공부\s*캠|카메라|캠(?!핑|퍼스|페인|코더|프|버스)|페이스\s*타임|\b(?:web\s*cam|cam|camera|face\s*time)\b/i
const conference=/(?:화상|영상|비디오)\s*(?:수업|채팅|미팅|회의|통화|스터디|모임|강의|면접|상담|연결|대화|공부|방)|화상(?:으로|을\s*켜)|영상(?:을|으로)?\s*(?:켜고|키고|켜서|켜는|공부|대화)|얼굴(?:을|이)?\s*(?:보면서|보며|보이는|비추|보이게)|\bvideo\s*(?:calls?|chat|conference|meeting)\b/i
const stillImage=/사진|스캔|촬영|찍[어고는기]|QR|바코드|문서\s*인식|필름|사진첩|\b(?:photo|scan)\b/i
const streaming=/(?:캠|카메라).{0,7}(?:키[고는기자]|켜|켠|틀고|스터디|방송|공부|미리\s*보기|온오프)|실시간|라이브|영상\s*통화|화상|webcam|stream|live/i
// Match a correction immediately after the feature or coordinated list.
// Do not exclude earlier clauses or additive phrases such as "채팅뿐만 아니라".
const afterNegation=/^(?:\s*(?:을|를|은|는|이|가|도|의|만|기능|옵션|모드|화면|자체|전혀|굳이|추가|사용|연결|공유|권한|입력|하지|켜지|키지|쓰지|켜는\s*건|켜는\s*기능|같은\s*건|켜고\s*싶지)){0,6}\s*(?:아니(?:라|고)(?=\s|[,，]|$)|없|빼|제외|(?:넣|표시하|기록하|노출하|보이|보여주|사용하|하|켜|쓰|저장하|수집하|제공하)지\s*(?:마|말|않)|말고|대신|불필요|(?:찍을\s*)?필요(?:가|는|도)?\s*(?:없|하지\s*않)|금지|않|원치\s*않|끄고|꺼\s*두|off\b|안\s*(?:쓰|켜|키|넣|하|해|쓸|사용|보이|보여|볼))/i
const beforeNegation=/(?:없이\s*할\s*|불필요한\s*|(?:쓰지\s*않는|켜지\s*않는|안\s*(?:쓰는|켜는|키는))\s*|(?:제외|금지)\s*[:：]\s*|\b(?:not using|no|without|exclude|disable|without using)(?:\s+a)?\s+)$/i

// Check the immediate object of each exclusion. “카메라 없이 채팅”
// and “카메라 켜고 채팅 없이” should suppress different controls.
function mention(text:string,pattern:RegExp){
 let at=-1,blocked=false,only=false
 for(const m of text.matchAll(new RegExp(pattern.source,'gi'))){
  const index=m.index!
  const tail=text.slice(index+m[0].length,index+m[0].length+58)
  // A verb may describe what should not be done with a specific
  // object ("위치를 기록하지 않기"). Do not erase a separate journal request.
  if(m[0]==='기록'&&/^(?:하|되)지\s*(?:않|마|말)/.test(tail)&&
     /(?:위치|좌표|사진|시간|이름|주소|번호|장소|기기|횟수|개수|목소리|얼굴|영상)(?:을|를|은|는|도)\s*$/.test(text.slice(0,index)))continue
  // A single negation may apply to a coordinated list of controls.
  const list=pattern!==peer&&tail.match(/^(?:\s*(?:와|과|이랑|랑|이나|나|및|또는|도(?=\s)|,)\s*(?:캠|카메라|웹캠|마이크|채팅|통화|초대|참여자|타이머|통계|기록|체크리스트|알림|검색|사진|투표|메모|일정|예약|달력|캘린더|지도|차트|그래프|공유|목록|보관함|개수|수량|횟수|순위|진행률|즐겨찾기|시간표|입력|저장|필터|카운터|녹음)){1,6}/)
  if(beforeNegation.test(text.slice(Math.max(0,index-18),index))||
     afterNegation.test(tail)||list&&afterNegation.test(tail.slice(list[0].length)))blocked=true
  else{
   if(at<0)at=index
   if(/^만(?:을)?\s*(?:보여|표시|넣어|만들어)/.test(tail))only=true
  }
 }
 return {at,blocked,only,yes:at!==-1&&!blocked}
}
export function cameraRequested(input:string){
 const text=normalize(input)
 const direct=mention(text,device),call=mention(text,conference)
 // A camera for sale is goods, not a live view.
 if(!call.yes&&/중고|필름|필카|카메라\s*(?:쇼핑|판매|구매|파는|매장|상점|가게)/.test(text)&&sells(text)&&!/웹\s*캠|화상/.test(text))return false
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
 seats:/(?:빈|비어\s*있는|남은|잔여|이용\s*가능한?)\s*(?:좌석|자리)|좌석\s*(?:수|배치|현황|목록|상태|조회|확인)|(?:^|도서관|독서실|열람실|카페|사무실|오피스)\s*(?:좌석|자리)\s*(?:선택\s*)?(?:예약|앱|찾기|고르기)|available seats?/i,
 timer:/시간(?:을|은|도)?\s*재[고는기면며지]|타이머|스톱워치|카운트다운|뽀모도로|포모도로|시간(?:을)?\s*(?:측정|재기|재고|잴)|분\s*(?:단위|집중|동안|씩)|시간\s*\d{1,3}\s*(?:초|분)(?:를|을)?\s*(?:재|잴)|timer|pomodoro|countdown/i,
 invite:/초대|공유|링크\s*보내|invite|share/i,
 people:/(?:부원|회원|팀원|직원)\s*(?:명단|목록)|참여자|참가자|참여\s*현황|출석|멤버|참석자|접속\s*상태|participants/i,
 chat:/채팅|대화|메시지|문의|댓글|메신저|쪽지|토론|chat|message/i,
 checklist:/할\s*일|체크(?:리스트)?|점검|과목|숙제|준비물|완료|미션|퀘스트|목표|투두|checklist|to-?do|tasks?/i,
 field:/기록|일지|남기|글쓰기|일기|메모|노트(?!북)|등록|입력|작성|적어|저널|등록|체험기|관찰일지|적고|적는|남겨|journal|write|notes?|log\b/i,
 chart:/추이|그래프|차트|분석|변화|추세|추적|히스토리|statistics|trends?|chart/i,
 stats:/출석률|참석률|통계|순위|랭킹|리더보드|요약|누적|합계|현황|정산|총액|순공|누가\s*(?:제일|가장|더|얼마나)[^.!?\n]{0,16}(?:열심히|많이|오래|잘|꾸준히)|ranking|leaderboard/i,
 counter:/수량|세기(?!로|와|를|가|에|의|별)|(?:수|개수|횟수|잔|번)(?:를|을)?\s*(?:세[고며는어]|셀)|개수|몇\s*개|카운터|재고|횟수|카운트(?!다운)|counter/i,
 calendar:/캘린더|달력|플래너|일정(?!한|하(?:게|다|며|면|지)|해(?:요|서))|예약|날짜|시간표|스케줄|\b(?:calendar|dates?|schedule|booking)\b/i,
 map:/지도(?!록)|근처|주변|위치|핀\s*찍|위도|경도|경로|길찾기|동선|좌표|\b(?:map|nearby|gps|route)\b/i,
 search:/검색|탐색|조회|(?<!즐겨)찾(?:아|고|는|기|을)|찾아보|필터|search|find|filter/i,
 cards:/추천|갤러리|비교|카드|나란히|장바구니|주문|구매|상품|products?|compare/i,
 list:/목록|저장|찜|즐겨찾기|이력|내역|최근|피드|보관|(?<!체크)(?<!체크 )리스트|수집|채집|모아|list|favorites?/i,
 audio:/음악|소리|음원|재생(?!\s*(?:종이|지(?:를|로|의|\s)|섬유|용지|에너지|플라스틱|원료))|오디오(?!\s*(?:장비|기기|부품|케이블|단자|수리|렌탈|대여|구매|판매))|백색\s*소음|듣(?:기|고|는)|music|audio|sounds?/i,
 photo:/사진|이미지|찍어|촬영|첨부|스캔|업로드|photo|upload/i,
 vote:/투표|설문|다수결|의견\s*모으|vote|poll/i,
 choice:/선택|분류|필터|설정|옵션|평가|별점|고르|골라|고를|고른|review|select|choose/i,
 progress:/진척률?|진행률?|달성률?|경험치|레벨|성장|진도|얼마나\s*(?:채웠|달성|모았)|progress|level/i
}
// Feature words shared with the coverage check, which reads exclusions separately.
export const featureCues:Partial<Record<Kind,RegExp>>={...cues,camera:device}
const learned:Record<string,Kind>={
 record:'field',track:'chart',search:'search',map:'map',schedule:'calendar',compare:'cards',
 capture:'photo',share:'invite',discuss:'chat',checklist:'checklist',vote:'vote',timer:'timer',
 save:'list',order:'cards',review:'choice',play:'audio'
}

// Descriptive nouns, examples and relevant affordances, not stored screens.
// A request can combine any of these actions across topics.
type Topic={said?:string;name:string;subject:string;examples:string[];support:Kind[];accent:string;open?:boolean;places?:string[];plain?:boolean;rows?:Rows;tasks?:string[];shop?:{used:boolean};noun?:string;log?:Log;plan?:Agenda}
const recruitment=/(?:스터디|공부\s*모임)\s*(?:원|멤버|참여자|팀원)?\s*(?:을|를)?\s*(?:모집|구하|구해|찾아|찾는)/
function vocabulary(text:string,focus:boolean,video:boolean,shared:boolean,reference?:string):Topic{
 if(!focus&&recruitment.test(text))return {name:'모여스터디',subject:'스터디 모집',examples:['아침 영어 스터디','주말 코딩 모임','평일 한국사 스터디'],support:['list','people','calendar'],accent:'#285cd6'}
 if(/(?:반려동물|반려견|강아지|애견|고양이)\s*(?:미용|그루밍)/.test(text))return {name:'몽글살롱',subject:'미용',examples:['전체 미용','발톱 다듬기','목욕과 털 말리기'],support:['list','calendar','choice'],accent:'#97502c'}
 if(/(?:전공\s*(?:책|서적|서|교재)|교재|교과서)/.test(text)&&/중고|거래|판매|구매|나눔|교환|사고팔/.test(text))return {name:'북마켓',subject:'전공책',examples:['디자인의 이해','자료구조 입문','경제학 원론'],support:['cards','search','list'],accent:'#81442c'}
 if(/^(?:간단한\s*)?(?:투표|설문(?:\s*조사)?)\s*(?:앱|어플)?$/.test(text.trim()))return {name:'한 표',subject:'점심 메뉴',examples:['김치찌개','비빔밥','돈가스'],support:[],accent:'#4262ae'}
 if(focus&&!study.test(text)&&!video&&!shared)return {name:'한칸집중',subject:'집중',examples:['보고서 초안 쓰기','메일 정리하기','책 20쪽 읽기'],support:['timer','checklist','chart'],accent:'#5365d9'}
 if(focus)return {name:video?'옆자리':shared?'같은시간':'한칸집중',subject:'공부',examples:['경제학 3장 복습','영어 단어 30개','기출문제 한 세트'],support:['timer','checklist','chart'],accent:'#5365d9'}
 if(!/(?:신문|우유|도시락|물품)\s*배달/.test(text)&&/배달|배민|요기요|음식\s*주문|delivery/i.test(text))return {name:'한끼도착',subject:'배달',examples:['매콤한 비빔 막국수','숯불 치킨 덮밥','아보카도 샐러드'],support:['search','cards','choice','map','list'],accent:'#008576'}
 if(/미션|퀘스트|레벨업|게이미피|게임처럼|quest/i.test(text))return {name:'레벨로그',subject:'미션',examples:['아침 산책 +20 XP','책 한 장 읽기 +10 XP','한 줄 회고 +15 XP'],support:['checklist','progress','field','stats'],accent:'#7945d2'}
 if(/바다\s*유리|씨글라스|시글라스|해변.*조각|sea\s*glass/i.test(text))return {name:'물빛',subject:'바다 유리',examples:['파도에 닳은 비취','코발트 블루','햇살을 담은 호박색'],support:['photo','list','field','choice'],accent:'#11675b'}
 if(/공방|공예|도예|도자기/.test(text)&&/예약|체험|수업|클래스/.test(text))return {name:'손끝',subject:'공방',examples:['연남 도예실','다정한 도자기 공방','서촌 유약 연구소'],support:['cards','search','calendar','list'],accent:'#a13f2b'}
 if(/도자|유약|소성|가마/.test(text))return {name:'가마 일지',subject:'소성',examples:['청자유 시편','청록 사발','초벌 그릇'],support:['photo','field','list','chart'],accent:'#765539'}
 if(/허브(?!티|차|솔트)|바질|로즈마리|애플민트/.test(text)&&/키우|기르|키운|재배|성장|관찰|화분/.test(text))return {name:'향기 정원',subject:'허브',examples:['창가의 바질','베란다 로즈마리','애플민트 새잎'],support:['photo','field','list'],accent:'#307554'}
 if(/식물|화분|반려목|가드닝|물\s*주기|plant/i.test(text))return {name:'잎사이',subject:'식물',examples:['몬스테라','페페로미아','아레카야자'],support:['photo','field','calendar','list'],accent:'#307554'}
 if(/포토\s*카드|포카/.test(text))return {name:'포켓폴더',subject:'포토카드',examples:['봄날 콘서트 한정판','첫 앨범 A 버전','미공개 셀카'],support:['cards','search','photo','chat'],accent:'#be4473'}
 if(/요가|필라테스|아사나|yoga|pilates/i.test(text))return {name:'고른 숨',subject:/필라테스|pilates/i.test(text)?'필라테스':'요가',examples:['복식 호흡','한 다리 균형','앉아 앞으로 굽히기'],support:['timer','checklist','list'],accent:'#644774'}
 if(/운동|홈트|스트레칭|요가|피트니스|헬스|workout|yoga/i.test(text))return {name:'모션랩',subject:'운동',examples:['전신 스트레칭','스쿼트 15회','호흡 정리'],support:['timer','checklist','counter','chart'],accent:'#ce4e27'}
 if(/악기|피아노|기타\s*연습|합주|보컬|음악|연주|music/i.test(text))return {name:'온음',subject:'음악',examples:['느린 왈츠','비 오는 밤','오후의 재즈'],support:['audio','list','field'],accent:'#8548b5'}
 if(/(?:도서|책)\s*(?:교환|나눔)/.test(text)){
  const exchange=topicCopy(text,'도서교환')
  if(exchange)return exchange
 }
 if(/독서|책\s*읽|도서(?!관)|서평|북클럽/.test(text))return {name:'갈피',subject:'독서',examples:['단편소설 모임','이번 달 에세이','과학 분야 신간'],support:['field','progress','list'],accent:'#98512e'}
 if(/면접|인터뷰|interview/i.test(text))return {name:'첫마디',subject:'면접',examples:['1분 자기소개','지원한 이유','기억에 남는 협업'],support:['cards','timer','field'],accent:'#264c84'}
 if(/회의|화상\s*미팅|면접|상담|회의실|meeting/i.test(text))return {name:'모인',subject:'회의',examples:['안건 정리','진행 상황 공유','다음 일정 결정'],support:['people','field','checklist','calendar'],accent:'#285cd6'}
 const names=nouns(text,reference).filter(noun=>!Object.values(cues).some(re=>re.test(noun)))
 const sample=sampleFor(text)
 const subject=sample?.subject||subjectOf(names)||(video?'라이브':/일기/.test(text)?'일기':'오늘')
 const found=topicCopy(text,subjectOf(names)||subject)
 // A group chat is a tool, so it only names the idea when nothing else does.
 const copy=found?.subject==='대화방'&&sample?undefined:found
 if(copy?.subject==='생육'){
  const crop=/벌통|양봉|과수원|과실나무|농작물|농장|시비|파종/.exec(text)?.[0]
  if(crop)copy.subject=crop
 }
 if(copy?.subject==='전시')copy.subject=/미술관|박물관|전시실|전시장|전시회/.exec(text)?.[0]||copy.subject
 if(copy?.subject==='글감')copy.subject=/구절|필사|시집|낱말|문장/.exec(text)?.[0]||copy.subject
 if(copy)return copy
 const measure=readings(subject,text)
 return {name:subject==='라이브'?'온에어':subject==='오늘'?'오늘의 조각':subject+(!/(?:기록|일지|일기|메모|노트|수첩)$/.test(subject)&&mention(text,/노트|메모|일지|기록/).yes?' 노트':''),subject,
  examples:sample?.examples||neutral('list',subject),places:sample?.places,plain:!sample,support:measure?['field','chart','stats','list']:['field','list'],open:true,accent:'#4262ae'}
}

// Say what the app is about by the thing being checked, not the wider theme:
// "세탁기가 비었는지" lists washing machines rather than laundry.
const own=new Set(['미션','배달','소성','바다 유리','공방'])
function withRows(topic:Topic,text:string):Topic{
 // An order's progress is the point of "조리 중인지", not the menu.
 const order=topic.subject==='배달'&&/조리\s*중|출발|배달\s*(?:중|상태|현황)|주문\s*(?:상태|현황)/.test(text)
 if(order){
  const rows=readRows(text+' 배달 상태',topic.subject)!
  return {...topic,subject:'주문',rows,examples:['불고기 버거 세트','후라이드 치킨','마르게리타 피자'],tasks:undefined}
 }
 if(own.has(topic.subject))return topic
 const rows=readRows(text,topic.subject,!topic.open?'topic':topic.plain?'none':'sample')
 const told=rows?.details.some(Boolean)||rows?.states.length||topic.examples.some(x=>/\s[\d,]+원$/.test(x))
 if(!rows||!told)return topic
 if(!rows.titles||!rows.subject)return {...topic,rows}
 const renamed=!!topic.open
 return {...topic,rows,examples:rows.titles,tasks:rows.people||/^(?:할 일|프로젝트)$/.test(rows.subject)?rows.titles:topic.plain?undefined:topic.examples,
  subject:rows.subject,plain:false,...(renamed?{name:rows.subject}:{})}
}

function pickTones({surface,muted,line,onAccent}:Palette){
 return {surface,muted,line,onAccent}
}
function style(appearance:string,topic:Topic,slot:number,ref:Direction):Pick<Variant,'accent'|'bg'|'ink'|'font'|'round'|'tones'>{
 const i=slot%3,{text,accent:family,paper,point}=lookFor(appearance,slot)
 const night=/(다크|어두|검은|검정|블랙|밤|야간|네온|dark|black|night)/i.test(text)
 const warm=/따뜻|감성|종이|아날로그|포근|크림|빈티지|책방|vintage|cozy|warm/i.test(text)
 const soft=/아기자기|귀여|파스텔|말랑|둥[글근]|아늑|부드러|cute|pastel|soft/i.test(text)
 const rich=/고급스러운 느낌/.test(text)
 const sharp=/각진|직각|모서리\s*없|네모|사각|sharp/i.test(text)
 const tech=/테크|터미널|미래적인|개발자|기계|사이버|네온|미래|고정폭|mono|tech|cyber/i.test(text)
 const plain=/미니멀|최소한|모노톤|심플|깔끔|간결|minimal|simple/i.test(text)
 const light=/밝|라이트|화이트|하얀|흰색|백자색|light/i.test(text)
 const dark=night||ref.style==='d'&&!warm&&!soft&&!plain&&!light&&!paper
 const choices:[RegExp,string,string][]=[
  [/민트|청록|mint|teal/i,'#087e77','#5aeacb'],[/보라|라벤더|퍼플|바이올렛|purple|lavender/i,'#7e58ce','#c7a6ff'],
  [/분홍|핑크|로즈|pink/i,'#c3427b','#ffa3c5'],[/오렌지|주황|살구|orange/i,'#c64d14','#ffb281'],
  [/빨강|빨간|레드|red\b/i,'#c43542','#ff868c'],[/파랑|파란|블루|푸른|하늘색|blue/i,'#285fca','#8ab5ff'],
  [/초록|녹색|연두|그린|green/i,'#217e45','#77e3a9'],[/노랑|노란|옐로|yellow/i,'#986400','#fada70']
 ]
 const chosen=family||text.match(/#[a-f0-9]{6}(?![a-f0-9])/i)?.[0]||choices.find(([re])=>re.test(text))?.[dark?2:1]
 // A quiet colour is softened, and each draft leans a little to one side.
 const quiet=!!chosen&&!night&&/파스텔|쨍하지|얌전|차분|은은|연한\s|pastel/i.test(text),[h,s,l]=chosen?toHsl(chosen):[0,0,0],lean=h+[0,-14,-7][i]
 const calm=()=>{let to=Math.min(l,.46),c=fromHsl(lean,Math.min(s,.5),to);while(luminance(chosen!)<.183&&luminance(c)>.18&&to>.2)c=fromHsl(lean,Math.min(s,.5),to-=.01);return c}
 const accent=quiet?calm():chosen||(warm?['#a6542c','#84513a','#a73d2e'][i]:soft?['#7553ac','#b44a71','#345ab4'][i]:
  tech?'#148674':plain?(dark?'#acd3ed':'#26415a'):night&&ref.style!=='d'?'#bfd3ff':ref.accent)
 const font:Variant['font']=/고딕|sans/i.test(text)?'sans':tech?'mono':rich||/명조|세리프|serif/i.test(text)?'serif':'sans'
 const mood:Style=soft?'s':warm?'e':plain?'c':tech?'b':ref.style as Style
 const companion=harmonize(accent,dark,mood)
 const guided=!chosen&&!night&&!warm&&!soft&&!plain&&!tech&&!light
 // Leave the art director's original paper and ink together. Harmonize new
 // combinations only. Respect explicit dark-mode and custom type settings.
 const bg=quiet?fromHsl(lean,.62,[.962,.95,.982][i]):guided?ref.bg:companion.bg
 const ink=guided?ref.ink:night?'#f8f9fe':companion.ink
 const tones=guided?undefined:pickTones(companion)
 const rounded=sharp?2:rich?Math.min(6,ref.round):soft?Math.max(18,ref.round):plain?Math.min(10,ref.round):Math.min(30,ref.round)
 // A family dresses the whole screen, its paper a shade deeper than usual so
 // the choice shows. The point colour goes only on what stands out.
 if(family&&family!==point){
  const paperTone=night?bg:blend(bg,family,.07),bright=luminance(point||accent)>.4
  const strong=point?night||bright?readable(point,paperTone,3.2):readable(grounded(point),paperTone,3.2):readable(accent,paperTone,4.5)
  return {accent:strong,bg:paperTone,ink:readable(ink,paperTone,7),font,round:rounded,
   tones:{...pickTones(companion),muted:readable(companion.muted,paperTone),line:night?companion.line:blend(companion.line,family,.07),onAccent:contrast(strong,'#ffffff')}}
 }
 return {accent,bg,ink,tones,round:rounded,font}
}

function parse(input:string,purpose=''){
 const full=normalize(input),text=normalize(askedOf(input))
 const video=cameraRequested(text)
 // Places left in a class or a trip are a number on its row, not a seat map.
 const seating=!/주차|주유소|수업|강습|강좌|레슨|클래스|강의(?!실)|특강|캠프|캠핑|투어|체험|워크숍|정원|모집/.test(text)&&mention(text,cues.seats!).yes&&!readClauses(text,featureCues).excluded.includes('seats')
 const purposeService=purpose&&!seating&&!video?serviceFor(wanted(purpose)):undefined
 const life=seating||video||purposeService?undefined:lifeFor(wanted(ideaOf(text)))
 const focus=!seating&&!life&&!recruitment.test(wanted(text))&&(study.test(text)||timed.test(text)&&!/기록|통계/.test(text))&&!/(?:공부|스터디|학습)(?:는|가|를)?\s*(?:말고|제외|빼|아닌)/.test(text)
 const solo=alone.test(text)
 const shared=!solo&&!life&&(/(?:부원|회원|직원)\s*명단/.test(text)||mention(text.replace(/(?:을|를|도)\s*(?:같이|함께)(?=\s*(?:보|볼|확인|적|표시|기록|관리))/g,' '),peer).yes||conference.test(text)||/캠\s*스터디|온라인\s*독서실/.test(text))
 const known=lookupCatalog(text)
 // Study cafes sell time. Its price sits beside the seat map.
 const tickets=seating&&/스터디\s*카페|독서실|(?:피시|PC)\s*방/i.test(text)&&/요금|가격|이용료|얼마(?!나)|이용권/.test(text)
 const goods=seating||focus||video||life||purposeService?undefined:goodsFor(wanted(text),readRows(wanted(text),'상품'))
 let topic:Topic=goods?{name:goods.name,subject:goods.subject,examples:goods.examples,support:[],accent:'#4262ae',rows:goods.rows,shop:{used:goods.used}}:
  tickets?{name:'자리봄',subject:'좌석',examples:['1시간권','3시간권','종일권'],support:[],accent:'#28746a',
   rows:{subject:'이용권 요금',details:['2,000원','5,000원','12,000원'],states:[],columns:[{name:'가격',values:['2,000원','5,000원','12,000원'],badge:false}]}}:
  seating?{name:'자리봄',subject:'좌석',examples:['02 · 창가','13 · 일반석','25 · 집중석'],support:[],accent:'#28746a'}:
  focus?vocabulary(wanted(text),focus,video,shared,known?.name):
  withRows(vocabulary(wanted(text),focus,video,shared,known?.name),wanted(text))
 // A list of people holds names, not notes.
 const folk=!goods&&!seating&&!focus&&!video&&!life&&!topic.rows&&/(환자|손님|고객|회원|직원|학생|부원)\s*(?:명단|명부|목록|관리)/.exec(wanted(text))?.[1]
 if(folk)topic={...topic,name:folk+' 명단',subject:folk,examples:['김하늘','이준서','박서연'],plain:false,rows:{subject:folk,details:['오늘','3일 전','지난주'],states:[],columns:[{name:'최근 방문',values:['오늘','3일 전','지난주'],badge:false}]}}
 const service=purposeService||(goods||seating||focus||video||life?undefined:serviceFor(wanted(text),topic.rows))
 if(service)topic={...topic,...(purposeService?{subject:service.noun,support:[],open:false}:{}),name:/^(?:오늘의 조각|음료|경기|모인)$/.test(topic.name)?/사진관|풋살장|축구장|농구장|배드민턴/.exec(text)?.[0]||(service.noun==='촬영'?'사진관':service.noun):topic.name,examples:service.examples,rows:service.rows,noun:service.noun,open:topic.open,plain:false,tasks:undefined}
 let log=life||(folk||goods||seating||focus||video||shared||service?undefined:logFor(wanted(text),topic.rows))
 if(!log&&!folk&&!goods&&!seating&&!focus&&!video&&!shared&&!service&&topic.open&&topic.plain&&!planFor(wanted(text),topic.rows,topic.subject)&&!(Object.keys(cues) as Kind[]).some(k=>!/^(?:field|list|cards|search|stats|chart)$/.test(k)&&mention(text,cues[k]!).yes))log=anyLog(wanted(text),topic.subject)
 if(log)topic={...topic,name:topic.name==='오늘의 조각'||(log.mode==='spots'||isShow(log.mode))&&topic.name===topic.subject?log.noun:topic.name,subject:log.noun,examples:log.examples,rows:log.rows,noun:log.noun,plain:false,tasks:undefined,support:[],log}
 const plan=goods||seating||focus||video||service||log?undefined:planFor(wanted(text),topic.rows,topic.subject)
 if(plan)topic={...topic,name:topic.name===topic.subject?plan.noun:topic.name,subject:plan.noun,examples:plan.examples,rows:{...plan.rows,filter:topic.rows?.filter},noun:plan.noun,plain:false,tasks:plan.tasks,support:[],plan}
 const hits=(Object.keys(cues) as Kind[]).map(kind=>({kind,...mention(text,cues[kind]!)}))
 const blocked=new Set(hits.filter(hit=>hit.blocked).map(hit=>hit.kind))
 if(!seating)blocked.add('seats')
 if(seating&&!/통계|요약|순위/.test(text))blocked.add('stats')
 if(solo||life&&!isSocial(life.mode)){blocked.add('people');blocked.add('invite')}
 if(life&&isSocial(life.mode)&&!/초대/.test(text))blocked.add('invite')
 if(life?.mode==='feed')blocked.add('photo')
 // How far along one is already shows on the bars and the ring of these apps.
 if(life?.mode==='save'||life?.mode==='course'){blocked.add('progress');blocked.add('counter');if(!/할\s*일|체크/.test(text))blocked.add('checklist')}
 // "시간을 재고" measures time; it only names a counter when another counter
 // word ("카운터", "횟수", "세고") is there too.
 if(/시간(?:을)?\s*(?:\d{1,3}\s*(?:초|분)(?:를|을)?\s*)?재고/.test(text)&&!/개수|수량|몇\s*개|재고\s*관리/.test(text)&&
    !cues.counter!.test(text.replace(/재고/g,'')))blocked.add('counter')
 // Read exclusions clause by clause as well. A negation the object check
 // above misses ("초대하는 기능은 뺄래", "통계까지 낼 필요는 없어") still
 // removes the feature, including any that learned hints or fillers add later.
 for(const kind of readClauses(text,featureCues).excluded)if(kind!=='camera')blocked.add(kind)
 const twin=life&&twinOf(life,text)
 const direct=hits.filter(hit=>hit.yes&&hit.kind!==twin).sort((a,b)=>a.at-b.at).map(hit=>hit.kind)
 const essentials:Kind[]=[]
 if(seating)essentials.push('seats')
 if(video)essentials.push('camera')
 if(focus)essentials.push('timer')
 const inferred=(known?.actions||predictActions(text)).map(k=>learned[k]).filter(k=>
  k&&!blocked.has(k)&&(k!=='vote'||direct.includes(k))&&(!['chat','invite'].includes(k)||shared||direct.includes(k))&&
  (k!=='calendar'||!!known||direct.includes(k)||topic.support.includes(k)))
 const extras:Kind[]=shared?['people','invite']:[]
 // Learned hints can fill a gap, but never erase an explicit action or
 // reintroduce a forbidden one. Prefer the brief when it is already specific.
 const primary:Kind[]=topic.shop?['cards','search']:topic.subject==='스터디 모집'?['list']:topic.subject==='전공책'?['cards']:topic.subject==='미용'?['list']:topic.subject==='배달'?['search','cards'] as Kind[]:topic.subject==='미션'?['checklist','progress'] as Kind[]:[]
 const onlyDirect=hits.some(hit=>hit.yes&&hit.only&&!blocked.has(hit.kind))
 // Details need rows to live on. Add a list when the brief names no other one.
 const holder:Kind[]=topic.rows&&!log&&!plan&&!onlyDirect&&!blocked.has('list')&&!direct.some(k=>['list','cards','search'].includes(k))?['list']:[]
 const rich=text.length>=40
 const told=!!topic.rows&&(topic.rows.details.some(Boolean)||topic.rows.states.length>0)
 // Choosing a train needs the trains. Sort chips alone offer nothing to pick.
 const pick=!told&&!seating&&!onlyDirect&&!focus&&!video&&direct.includes('choice')&&!tool.choice!.test(text.replace(/선택/g,''))&&
  !direct.some(k=>collections.includes(k)||['photo','map','audio','checklist','vote'].includes(k))&&!blocked.has('list')
 if(pick)direct.unshift('list')
 const kinds=onlyDirect?unique([...essentials,...direct]).filter(k=>!blocked.has(k)):unique([...essentials,...primary,...holder,...direct,...extras,
  ...(!seating&&!focus&&!video&&(rich?direct.length<4:direct.length<2&&!topic.rows)?inferred.slice(0,2):[])])
  .filter(kind=>!blocked.has(kind)&&kind!==twin)
 // State chips narrow the rows, so they belong to the request.
 if(topic.rows?.filter&&!onlyDirect&&!blocked.has('choice')&&!kinds.includes('choice'))kinds.push('choice')
 // Typical tools for the topic only round out a request that names little.
 const enough=onlyDirect||seating?0:focus||video||/^(?:미션|배달)$/.test(topic.subject)?6:rich?4:told?0:2
 for(const kind of topic.support)if(kinds.length<enough&&!blocked.has(kind)&&!kinds.includes(kind))kinds.push(kind)
 // A shop also keeps what was picked; second-hand deals start with a message.
 if(topic.shop&&!onlyDirect)for(const kind of ['list',...(topic.shop.used?['chat']:[])] as Kind[])
  if(!blocked.has(kind)&&!kinds.includes(kind))kinds.push(kind)
 // Written amounts add up; a ledger shows the sum and the week as well.
 if(topic.subject==='가계부'&&!onlyDirect)for(const kind of ['stats','chart'] as Kind[])if(!blocked.has(kind)&&!kinds.includes(kind)&&kinds.length<5)kinds.push(kind)
 // Records are there to be looked back on: a summary, a graph and the entries.
 if(log&&!onlyDirect)for(const kind of [...(log.mode||log.look?[]:['field']),...log.kinds.filter(k=>text.length<16||k!=='timer'&&k!=='checklist')] as Kind[])if(!blocked.has(kind)&&!kinds.includes(kind)&&kinds.length<6)kinds.push(kind)
 // A plan has days, entries and things to do; a longer request that names its tools only gets the entries.
 if(plan&&!onlyDirect)for(const kind of plan.kinds)if(!blocked.has(kind)&&!kinds.includes(kind)&&kinds.length<6&&(text.length<16||kind==='list'||!direct.length))kinds.push(kind)
 // Booking always needs a day, also when the brief only says "예매".
 if(service&&!onlyDirect&&!blocked.has('calendar')&&!kinds.includes('calendar'))kinds.push('calendar')
 // Finding, recommending, booking or keeping something needs the things themselves.
 if(!onlyDirect&&!seating&&!focus&&!video&&text.length<30&&/찾|추천|예약|예매|기록/.test(text)&&!blocked.has('list')&&twin!=='list'&&!kinds.some(k=>['list','cards','vote','chat'].includes(k)))kinds.push('list')
 const relevant=kinds.slice()
 const rank=prioritize({text:wanted(text),rows:plan&&text.length>=16&&direct.some(k=>k==='calendar'||k==='checklist')&&!direct.includes('list')&&!topic.rows?.filter&&!/마감|중요도|순위/.test(text)?undefined:topic.rows,direct:direct.filter(k=>!blocked.has(k)),essentials,primary,
  inferred:inferred.filter(k=>kinds.includes(k)),support:topic.support,kinds:pick?kinds.filter(k=>k!=='choice'):kinds,rich,log:!!log})
 // Leave at least one tool for the page behind the main button.
 const fill:Kind[]=told?['list','search','field']:topic.open?localTools(kinds):['list','field','choice','stats']
 for(const kind of [...fill,'text','hero'] as Kind[]){
  if(onlyDirect||seating||kinds.length>=3||plan&&kinds.length>=2||kinds.length>=2&&kinds.some(k=>!rank.asked.includes(k)))break
  if(!blocked.has(kind)&&!kinds.includes(kind))kinds.push(kind)
 }
 const duration=text.match(/(?:^|[^\d])(\d{1,3})\s*(?:분|min(?:ute)?s?)/i)
 const minutes=duration&&+duration[1]>=1&&+duration[1]<=180?duration[1]:'25'
 const headcount=text.match(/([2-6])\s*(?:명|인용)/)?.[1]
 const guests=shared?['다은','우진','지윤','려원','승재'].slice(0,headcount?+headcount-1:/둘이|단둘|1\s*[:대]\s*1/.test(text)?1:3):['나']
 const name=(briefName(text)||topic.name).slice(0,24).trim()
 return {strict:onlyDirect,painted:undefined as boolean|undefined,name,text:[full,normalize(addedTo(input))].filter(Boolean).join(' '),appearance:full,video,focus,shared,topic,kinds,minutes,guests,direct:unique([...holder,...direct]),relevant,rank,rich,blocked,named:hits.filter(h=>h.yes).map(h=>h.kind)}
}
type Intent=ReturnType<typeof parse>

const comparison=/비교|나란히|compare/i
function selection(s:string,text:string):[string,string[]]{
 if(/점수|평점|별점|평가|review/i.test(text))return ['내 평가',['아쉬워요','보통이에요','좋아요']]
 if(/기간|월별|주별|일별/.test(text))return ['기간 선택',['오늘','이번 주','한 달']]
 if(/분류|모으|수집|채집|모아/.test(text))return [s+' 분류',['전체','즐겨찾기','미분류']]
 return [s+' 정렬',['최신순','오래된 순','이름순']]
}

function content({kinds,topic,focus,shared,guests,text,minutes,video}:Intent){
 const {subject:s,examples}=topic
 // Lists, cards and search show the details the brief asked about.
 // Dishes always carry a price and a waiting time, also in past orders.
 const rows=s==='배달'&&!topic.rows?.details.some(Boolean)&&!topic.rows?.states.length?examples.map((item,i)=>item+'|'+['10,000원 · 25분','9,500원 · 30분','8,500원 · 20분'][i]):detailRows(examples,topic.rows)
 const due=/^(?:할 일|프로젝트)$/.test(s)&&!!topic.rows?.details.some(Boolean)
 const tasks=due?rows:topic.tasks||(topic.rows?.titles?neutral('checklist',s):examples)
 const quest=s==='미션',delivery=s==='배달',shop=topic.shop
 const work=focus&&s==='집중'
 const meeting=focus?'집중':/^(운동|요가|면접|필라테스)$/.test(s)?s:s==='회의'?'회의':'세션'
 const option=s==='바다 유리'?['비취','코발트','호박색']:s==='공방'?['도예','유리','목공']:delivery?['배달','포장']:focus?['국어','영어','수학']:quest?['매일','평일','주말']:['오늘','이번 주','한 달']
 const measured=focus||quest?undefined:topic.log?topic.log.measured:/가계부|용돈|지출|생활비/.test(s)?{label:'이번 주 지출',items:['월|12,000원','화|31,000원','수|8,500원','목|24,800원','금|9,000원','토|38,000원'],
  summary:['이번 달|684,500원','하루 평균|26,300원','남은 예산|115,500원']}:readings(s,text)
 const log=topic.name==='여린 문장'
 const places=/실내|전시실|전시장|전시관|미술관|학교|박물관|강의실|도서관|공연장|매장|건물|회의실/.test(text)
 const locations=topic.places||(s==='서점'?examples:delivery?['가게 · 연남동','도착지 · 연희동']:s==='바다 유리'?['협재 해변','금능 해변','곽지 해변']:
  places?['1층 안내 데스크','중앙 홀','2층 휴게실']:/등산|산책|운동|자전거|코스|달리기/.test(text)?
  ['시작 지점','강변 쉼터','코스 입구']:neutralPlaces)
 const labels:Record<Kind,[string,string[]?]>={
  seats:['빈자리 현황'],
  camera:[focus?shared?'함께 공부하는 방':'내 책상':shared?s+' 라이브':'내 카메라',guests],
  timer:[meeting+' 타이머',unique([minutes,'25','50','5']).slice(0,3)],
  people:[focus?'함께 공부 중':'참여자',guests],
  invite:[focus?'친구 초대':s+' 초대',['지원','윤호','유리']],
  checklist:[work?'오늘 할 일':focus?'오늘의 공부':quest?'도전할 미션':s==='식물'?'오늘 물 줄 화분':s==='소성'?'건조 상태':s==='할 일'||topic.plan?'오늘 할 일':s+' 할 일',
    s==='소성'?['표면 습기 확인','굽과 모서리 확인','시편 번호 붙이기']:tasks],
  chart:measured?[measured.label,measured.items]:[work?'이번 주 집중 시간':focus?'이번 주 공부 시간':s==='바다 유리'?'이번 주 수집량':s+' 변화',
   focus?['월|40분','화|80분','수|65분','목|95분','금|70분','토|60분']:['월|2건','화|5건','수|4건','목|8건','금|7건','토|11건']],
  stats:/출석률|참석률/.test(text)?[/출석률/.test(text)?'출석률':'참석률',['이번 달|80%','참석|8회','전체|10회']]:measured&&!/순위|랭킹|리더보드/.test(text)?[measured.label.replace(/ 변화$/,'')+' 요약',measured.summary]:[/순위|랭킹|리더보드/.test(text)?s+' 순위':s+(/통계/.test(text)?' 통계':' 요약'),
   /순위|랭킹|리더보드/.test(text)?['1위|다은','2위|나','3위|우진']:quest?['레벨|4','경험치|320 XP','연속|5일']:focus?['오늘|92분','이번 주|8시간','연속|5일']:['오늘|3건','이번 주|8건','전체|32건']],
  photo:[s==='바다 유리'?'발견한 조각':s==='식물'?'오늘의 잎':s==='소성'?'시편 사진':s+' 사진',[]],
  field:[work?'집중 메모':focus?'공부 메모':log?'한 줄 쓰기':quest?'새 미션':s==='소성'&&/유약|배합/.test(text)?'유약 배합 메모':s==='할 일'||topic.plan?entryOf(s)+' 추가':s+(/메모/.test(text)?' 메모':' 기록'),[work?'떠오른 생각을 적어 두세요':focus?'오늘 복습할 부분은?':quest?'달성하고 싶은 미션은?':log?'떠오른 문장을 적어 보세요':measured?measured.label.replace(/ 변화$/,'')+' · 관찰한 내용을 적어 보세요':'어떤 내용을 남길까요?']],
  progress:[quest?'다음 레벨까지':s==='식물'?'이달의 돌봄 목표':s+' 달성률',['65%']],
  vote:[s+' 투표',topic.rows?rows.map(row=>row.split('|').slice(0,2).filter(Boolean).join('|')):examples],
  calendar:[focus?'공부 일정':/예약/.test(text)?s+' 예약':s==='식물'?'물 주기':/일정$/.test(s)?s+' 달력':s+' 일정'],
  chat:shop?.used?[s+' 문의',['판매자|아직 판매 중이에요.','나|직접 보고 살 수 있을까요?']]:[focus?'공부방 대화':s+' 대화',focus?['다은|오늘도 같이 힘내자!','우진|이번 시간은 영어 복습할게.']:['다은|오늘 같이 해요!','우진|저도 준비됐어요.']],
  audio:[focus?'집중을 돕는 소리':s+' 듣기',focus?['숲에 내리는 비','조용한 도서관']:examples],
  map:[delivery?'배달 위치':s+(places?' 실내 지도':' 지도'),locations],
  list:[shop?shop.used?'찜한 상품':'장바구니에 담은 상품':delivery?'지난 주문':log?'문장 서랍':(kinds.includes('seats')&&topic.rows?.subject||s+' 모아보기'),rows],
  cards:[delivery?'지금 주문하기':s+(comparison.test(text)?' 비교':' 둘러보기'),rows],
  counter:[/(단|코|걸음|잔|페이지|바퀴|세트)\s*수(?![가-힣]{2})/.test(text)?s+' '+/(단|코|걸음|잔|페이지|바퀴|세트)\s*수/.exec(text)![1]+' 수':/횟수|운동/.test(text)?s+' 횟수':s+' 수량',['1']],
  search:[delivery?'가게와 메뉴 검색':s+' 검색',rows],
  choice:topic.rows?.filter?[topic.rows.filter[0],topic.rows.filter[1]]:s==='미술 재료'?['재료 선택',examples]:topic.open?selection(s,text):[s==='바다 유리'?'색으로 분류':s==='공방'?'수업 종류':delivery?'수령 방법':focus?'공부 과목':quest?'반복 주기':'기간 선택',option],
  hero:[focus?'집중할 시간':video?'함께하는 시간':s+' 시작하기',[examples[0]]],
  text:[s+' 안내',[examples[0]]],
  button:['완료'],scene:[s],layout:[s],illustration:['그림',['#4087ED|none|0|M 40 100 Q 90 0 160 100 Z']]
 }
 return (kind:Kind,span:Block['span']='full'):Block=>{
  const [label,written=[]]=labels[kind]
  // Without written samples, use phrases that suit the control itself.
  const items=topic.plain&&(kind==='checklist'||kind==='vote'||kind==='audio')?neutral(kind,s):written
  return {kind,label,items,span}
 }
}

// Group controls by what can be done together. Each direction changes
// the first action, its neighbours and the split between subsequent pages.
const social:Kind[]=['chat','people','invite','vote']
const history:Kind[]=['chart','list','stats','progress']
const compose:Kind[]=['field','photo','counter','audio','checklist','choice']
function nextStep(target:Page,intent:Intent,preferred?:Kind){
 const {focus,text,topic}=intent
 const has=(kind:Kind)=>target.blocks.some(b=>b.kind===kind)
 const subject=topic.subject
 const lead=topic.open&&subject!=='오늘'&&subject.length<=7?subject+' ':''
 const steps:Partial<Record<Kind,string>>={
  camera:focus?'공부방 입장하기':'카메라 열기',timer:focus?'집중 시작하기':'타이머 열기',
  photo:subject==='바다 유리'?'발견한 조각 남기기':intent.kinds.includes('field')?'사진으로 기록하기':'사진 선택하기',invite:'친구 초대하기',
  field:subject==='미션'?'새 미션 만들기':topic.name==='여린 문장'?'한 줄 남기기':subject==='일기'?'일기 쓰기':subject==='할 일'||topic.plan?entryOf(subject)+' 추가하기':lead+(/메모/.test(text)?'메모 남기기':'기록 남기기'),checklist:'할 일 확인하기',
  calendar:/예약/.test(text)?'예약 날짜 고르기':/날짜/.test(text)?'날짜 선택하기':'일정 확인하기',list:subject==='배달'?'주문 내역 보기':topic.plan?subject+' 모아보기':lead?lead+'모아보기':'보관함 열기',
  map:'지도로 보기',search:lead+'검색하기',cards:subject==='배달'?'메뉴 보기':comparison.test(text)?lead+'비교하기':'더 둘러보기',vote:'투표하기',counter:'수량 조절하기',
  people:'참여자 보기',audio:'소리 듣기',chat:'대화 시작하기',choice:topic.rows?.filter?topic.rows.filter[0]+' 고르기':topic.open?selection(subject,text)[0].replace(/^내 평가$/,'내 평가 남기기'):'옵션 선택하기',chart:'그래프 보기',
  stats:'통계 보기',progress:'진행 상황 보기'
 }
 if(preferred&&has(preferred)&&steps[preferred])return steps[preferred]!
 for(const kind of ['camera',...intent.direct,'timer','calendar','photo','invite',...target.blocks.map(b=>b.kind)] as Kind[]){
  if(has(kind)&&steps[kind])return steps[kind]!
 }
 return target.name
}
const browse:Kind[]=['map','search','cards','calendar']
function groupPages(rest:Kind[],intent:Intent,i:number){
 const groups=[social,history,compose,browse]
 const titles=['함께하기',intent.focus?'공부 기록':'보관함','새 기록','둘러보기']
 const buckets:Kind[][]=groups.map(()=>[])
 for(const kind of rest){
  const target=groups.findIndex(group=>group.includes(kind))
  buckets[target<0?2:target].push(kind)
 }
 const block=content(intent)
 const pages:Page[]=[]
 for(const idx of [[0,2,3,1],[2,3,1,0],[1,3,0,2]][i]){
  const kinds=buckets[idx]
  const label=kinds.includes('camera')?(intent.focus?'공부방':'카메라'):
   kinds.includes('timer')?'타이머':kinds.includes('photo')?'사진 기록':
   kinds.includes('field')?'기록하기':kinds.includes('chat')?'대화':
   kinds.includes('calendar')&&/예약/.test(intent.text)?'예약':titles[idx]
  if(kinds.length)pages.push({name:kinds.length===1?block(kinds[0]).label:label,
   blocks:kinds.map((kind,j)=>block(kind,j%2===0&&j===kinds.length-1?'full':'half'))})
 }
 return pages
}
function variant(intent:Intent,surface:Surface,slot:number,ref:Direction,previous:Kind[],usedButtons:Look[],usedDocks:Dock[],prior:Variant[],alternate=0,forced?:Tool):Variant{
 const i=slot%3,round=Math.floor(slot/3)
 const {focus,video,shared,topic}=intent
 // Each draft is described by its own colour and mood when several were picked.
 const text=intent.strict&&intent.appearance?intent.text.replace(intent.appearance,()=>lookFor(intent.appearance,slot).text):intent.text
 const kinds=intent.kinds.slice()
 const desktop=surface!=='app'
 const block=content(intent)
 const strip=/아래\s*메뉴|하단\s*(?:탭|바)|청중|관객|강연|바텀/i.test(text)
 const grid=/격자|그리드|바둑판|한눈에|나란히|모두\s*같은\s*크기|갤러리|grid/i.test(text)
 const rail=/옆\s*메뉴|사이드\s*바|왼쪽\s*메뉴|좌측|한\s*명만\s*크게|발표자|sidebar/i.test(text)
 const firstNav=rail?'rail':strip?'bar':grid?'tabs':desktop?'rail':'tabs'
 const nav=unique<Variant['nav']>([firstNav,desktop?'rail':'tabs','tabs','rail','bar'])[(i+round)%3]
 const details=ornaments(ref,slot)
 const ctx={form:ref.form,brief:text,nav}
 const docks:Dock[]=[details.suggestedDock,'island','classic','focus','underline','split','ribbon','segment','stack']
 details.suggestedDock=docks.find(d=>!usedDocks.slice(-Math.min(6,slot||1)).includes(d))||details.suggestedDock
 usedDocks.push(details.suggestedDock)
 const minimal=/최소한|미니멀|간결|심플|깔끔|몰입|집중\s*모드|minimal|simple/i.test(text)
 const analytical=/데이터|통계\s*(?:중심|위주)|분석\s*(?:중심|위주)|대시보드|dashboard/i.test(text)

 // Each direction gets its own first interaction. Keep all the other requested
 // tools accessible via real pages even when they would crowd the first viewport.
 const affinity:Record<string,Kind[]>={
  spatial:['map','search'],control:['timer','counter','audio','choice','photo'],
  compare:['choice','cards','stats'],schedule:['calendar','checklist','list'],
  index:['search','list','cards','choice'],progress:['people','checklist','progress','chart','stats'],
  collection:['camera','photo','cards','list'],action:['search','field','invite','checklist','calendar'],
  editorial:['cards','list','hero','audio','photo']
 }
 const requested=intent.direct.filter(kind=>kinds.includes(kind))
 const {rank}=intent,{main,asked}=rank
 const priority=analytical&&slot===0?history:affinity[ref.family]
 const options=unique([...priority,...requested,...kinds]).filter(k=>kinds.includes(k))
 const ranked=options.map((k,index)=>({k,score:-(previous.filter(x=>x===k).length*(rank.few&&!main.includes(k)?34:10))
   +(requested.includes(k)?1.5:0)+(priority.includes(k)?2:0)-index*.14
   -(topic.open&&!intent.relevant.includes(k)?k==='choice'?8:4:0)
   // What the brief is about opens the screen. With one or two such parts
   // most homes share the lead and differ in form instead.
   +(main.includes(k)?rank.few?60-main.indexOf(k)*7:14:asked.includes(k)?rank.few?26:0:-90)}))
 let primary:Kind=forced||(kinds[0]==='seats'?'seats':slot===0&&video?'camera':slot===0&&topic.subject==='미션'&&kinds.includes('checklist')?'checklist':
    ranked.sort((a,b)=>b.score-a.score)[alternate]?.k)||kinds[0]
 previous.push(primary)
 // When only the rows answer the brief, some homes show them as cards or under
 // a search box. It is the same content, not another tool.
 if(primary==='list'&&rank.few&&!desktop&&!intent.named.includes('list')&&main.filter(k=>collections.includes(k)).length===1){
  const turn=previous.filter(k=>k==='list').length
  const swap:Kind|undefined=turn%4===3?'cards':turn%4===0?'search':undefined
  if(swap&&!intent.blocked.has(swap)){
   if(kinds.includes(swap))kinds.splice(kinds.indexOf('list'),1)
   else kinds[kinds.indexOf('list')]=swap
   if(kinds.length<2)kinds.push(swap==='search'?'cards':'search')
   primary=swap
  }
 }
 const pairs:Partial<Record<Kind,Kind[]>>={
  camera:['people','timer','invite'],timer:['checklist','stats','people','choice'],people:['invite','chat','timer'],
  search:['cards','list','map','choice'],map:['search','list','photo'],photo:['choice','field','checklist','list'],
  choice:['photo','list','cards','stats'],cards:['calendar','choice','search'],calendar:['choice','list','checklist'],
  checklist:['progress','stats','timer','photo'],stats:['chart','list','progress'],progress:['checklist','stats'],
  chart:['stats','calendar','field','list'],field:['photo','list','chart','map','calendar'],invite:['people','chat'],list:['search','choice','field','photo']
 }
 const collection:Kind[]=['list','cards','search','checklist','vote']
 const companions=prior.flatMap(v=>{
  const content=v.pages[0].blocks.filter(b=>b.kind!=='text'&&b.kind!=='button')
  return content[0]?.kind===primary&&content[1]?[content[1].kind]:[]
 })
 const others=unique([...(pairs[primary]||[]),...kinds]).sort((a,b)=>Number(companions.includes(a))-Number(companions.includes(b))).filter(k=>k!==primary&&kinds.includes(k)&&
  k!=='camera'&&k!=='timer'&&(rank.few&&!main.includes(primary)?main:topic.rows&&!collections.includes(primary)&&main.some(m=>collections.includes(m))?collections:asked).includes(k)&&!(primary==='people'&&k==='invite'&&video)&&!(collection.includes(primary)&&collection.includes(k)))
 const topical=topic.subject
 const room=focus?(shared?'같이 공부':'집중실'):video?'라이브룸':topical==='배달'?'오늘의 메뉴':topical==='미션'?'오늘의 도전':topical+' 홈'
 const sectionTitles:Partial<Record<Kind,string>>={
  camera:focus?'함께 공부하는 시간':'지금 연결하기',map:'내 주변',search:'무엇을 찾으세요?',calendar:/예약/.test(text)?'가능한 날짜':'오늘부터',
  progress:'목표까지 한 걸음',chart:'한눈에 보는 흐름',timer:focus?'나만의 집중 시간':'지금 시작하기',
  stats:'오늘의 요약',checklist:'오늘 할 일',chat:'이어지는 대화',photo:'오늘의 한 장',cards:comparison.test(text)?'나란히 비교하기':'지금 둘러보기',
  list:'나의 보관함',people:'지금 함께하는 사람들',invite:'누구와 함께할까요?',choice:'나에게 맞게',
  field:'오늘 남길 이야기',vote:'어떤 게 좋을까요?',audio:'지금 듣기'
 }
 // Say what this screen answers, or name the app. "오늘 남길 이야기" above a
 // washing machine list says neither.
 const answer=[...collections,'choice'].includes(primary)?headline(topical,topic.rows,comparison.test(text)):undefined
 const stock=primary==='choice'||primary==='list'||primary==='field'&&!/일기|글|문장|이야기/.test(topical)||
  primary==='search'&&!intent.direct.includes('search')||primary==='checklist'&&!/할 일|미션|공부/.test(topical)
 const taskHeading=answer||(stock?intent.name:sectionTitles[primary]||topical)
 const showName=i===0&&round===0||nav==='tabs'&&round===1||taskHeading===block(primary).label
 const heading=showName?intent.name:taskHeading
 const sameLead=prior.filter(v=>v.pages[0].blocks.find(b=>!['button','text'].includes(b.kind))?.kind===primary)
 const omitHeading=sameLead.length?!!sameLead.at(-1)?.pages[0].blocks.some(b=>b.kind==='text'):
  round>0&&ref.form.media>=27&&i!==0
 const head:Block[]=primary==='hero'||minimal&&i===0||omitHeading?[]:
   [{kind:'text',label:heading,span:'full',items:!showName&&nav==='rail'&&heading!==intent.name&&heading.length+intent.name.length<=16?[intent.name]:[]}]
 const shape=ref.form.curve
 const looks:Look[]=[ref.style==='e'?'orbit':shape>=22?'bloom':shape<4?'plain':ref.style==='b'?'horizon':'plain',
  'horizon','bloom','plain','orbit','contour']
 const ctaStyle=looks.find(l=>!usedButtons.slice(-4).includes(l))||looks[0]
 usedButtons.push(ctaStyle)
 const draftButton:Block={kind:'button',label:'다음 화면',items:['다음'],span:'full',look:ctaStyle}
 const calendarMonth=(/월간|한\s*달(?:치)?\s*(?:달력|일정)|달력형|달력\s*(?:전체|모양)/.test(text)||
  (primary==='calendar'&&sameLead.length%2===1))&&!/주간|한\s*주만|월간\s*(?:제외|빼고)/.test(text)
 const original=block(primary)
 if(original.kind==='calendar'&&calendarMonth)original.month=true
 const support=desktop||minimal&&i===0||original.month||primary==='seats'&&round>0?undefined:
  supportingBlock(head,original,others.map(k=>block(k)),draftButton,ctx,prior)
 const layout=[primary,...(desktop?others.slice(0,2):support?[support.kind]:[])]
 const remaining=kinds.filter(kind=>!layout.includes(kind))
 // Both requested parts can fit on the home; the button still needs a page.
 if(!remaining.length&&!intent.strict){
  const next=(['search','list','field','stats'] as Kind[]).find(k=>!layout.includes(k)&&!intent.blocked.has(k))
  if(next)remaining.push(next)
 }
 const blocks=layout.map((kind,j)=>{
  const wide=!desktop||nav==='tabs'&&(kind==='camera'||j===0)||j===layout.length-1&&layout.length%2===1
  const item=block(kind,wide?'full':'half')
  if(kind==='calendar'&&calendarMonth)item.month=true
  if(kind==='seats'){
   item.look=(['plain','orbit','print'] as const)[i]
   item.items=[['구역별','전체','큰 글씨'][round]]
  }
  // Mark new local decks only. Existing saved designs keep their old treatment.
  if(!desktop&&j===0&&kind==='cards')item.look='plain'
  // When most homes open on the same rows, each shows them in another form.
  if(!desktop&&j===0&&collections.includes(kind)&&kind!=='search'&&topic.rows&&rank.few){
   const details=item.items.map(row=>row.split('|')[1]||'')
   const forms:Look[]=details.every(d=>d&&d.length<=14)?['bloom','print','horizon','orbit']:['bloom','horizon','orbit']
   item.look=forms[sameLead.length%forms.length]
  }
  if(!desktop&&j===0&&kind==='counter')item.look='print'
  if(kind==='chart'&&sameLead.length%2===1)item.look='plain'
  if(kind==='chart'&&sameLead.length%2===0&&(i!==0||ref.style==='e'||ref.style==='d'))item.look='contour'
  if(kind==='progress'&&j===0)item.look='orbit'
  if(kind==='timer')item.look=nav==='bar'?'horizon':nav==='rail'?'orbit':'print'
  if(kind==='hero')item.look=nav==='tabs'?'bloom':nav==='rail'?'contour':'print'
  return item
 })
 // Keep the next action in the highest eligible tier. Among equivalent
 // destinations, let the learned fit choose first. A run of two matching
 // buttons can rotate to another explicitly requested tool in the same tier.
 const eligible=unique([...(pairs[primary]||[]),...kinds,...remaining]).filter(k=>remaining.includes(k))
 const explicit=rankCompanions(layout,eligible.filter(k=>requested.includes(k))).sort((a,b)=>Number(asked.includes(b))-Number(asked.includes(a)))
 const recent=prior.slice(-2).map(v=>{
  const route=v.pages[0].blocks.find(b=>b.kind==='button')?.items[0]
  return v.pages.find(p=>p.name===route)?.blocks[0]?.kind
 })
 const rotate=explicit.length>1&&recent.length===2&&recent.every(k=>k===explicit[0])
 const preferred=video&&remaining.includes('camera')?'camera':
  explicit[rotate?1:0]??
  rankCompanions(layout,eligible.filter(k=>intent.relevant.includes(k)))[0]??
  rankCompanions(layout,eligible)[0]
 // Put the linked tool first on its destination page. Grouping may otherwise
 // open on another action and leave the advertised control below the fold.
 const pages=groupPages(preferred?unique([preferred,...remaining]):remaining,intent,i)
 if(calendarMonth)for(const page of pages)for(const b of page.blocks)if(b.kind==='calendar')b.month=true
 const first:Page={name:room,blocks}
 const all=[first,...pages]
 // Avoid collisions caused by user-provided subject names.
 const seen=new Set<string>()
 for(const page of all){
  if(seen.has(page.name))page.name+=' 보기'
  seen.add(page.name)
 }
 const target=pages.find(p=>p.blocks.some(b=>b.kind===preferred))||pages[0]
 if(target){
  const cta=nextStep(target,intent,preferred)
  first.blocks.push({kind:'button',look:ctaStyle,label:cta,items:[target.name],span:'full'})
 }
 const leadLabel=blocks[0].label
 const partner=layout.length>1?blocks[1].label:target?.name||topical
 const focusTitles:Partial<Record<Kind,string>>={camera:'같이 공부하는 방',timer:'몰입 타이머',people:'친구들의 공부방',invite:'스터디 초대장',checklist:'오늘의 공부 계획',chart:'공부 리듬'}
 const directionTitle:Partial<Record<Kind,string>>={
  seats:['좌석 배치도','구역별 잔여석','빈자리 바로 선택','전 구역 배치도','구역별 빈자리 비교','전체 빈자리 목록','큰 글씨 배치도','구역별 큰 글씨','큰 버튼으로 선택'][slot],
  field:'기록부터 남기기',map:'지도에서 발견',choice:'조건별로 둘러보기',list:'한눈에 보는 목록',cards:comparison.test(text)?'나란히 비교하기':'한 장씩 둘러보기',
  photo:'사진으로 남기기',calendar:/예약/.test(text)?'날짜부터 고르기':'달력에서 시작',search:'검색에서 시작',
  stats:'숫자로 보는 오늘',chart:'시간에 따른 변화',people:'함께하는 사람들',checklist:'하나씩 완료하기',
  progress:'목표까지 한눈에',chat:'대화부터 시작',audio:'바로 듣기',vote:'투표로 정하기'
 }
 const title=(focus&&focusTitles[primary])||(['stats','chart','checklist'].includes(primary)?leadLabel:directionTitle[primary])||leadLabel
 const reason=primary==='seats'?['빈자리 수와 좌석 위치를 함께 확인해요.','세 구역의 빈자리 수를 비교하고 원하는 구역을 열어요.','사용 중인 자리를 건너뛰고 빈자리만 골라요.',
    '36개 좌석을 구역 순서대로 펼쳐 보여 줘요.','구역별 잔여석 비율과 좌석 위치를 한 화면에서 비교해요.','남은 자리만 모두 모아 번호로 확인해요.',
    '좌석 번호와 버튼을 크게 표시해요.','구역별 잔여석과 번호를 크게 읽을 수 있어요.','빈자리 버튼을 두 열로 넓게 배치해요.'][slot]:
   primary==='camera'&&shared?'친구들의 접속 화면을 보고 바로 참여해요.':
   primary==='timer'?'시간부터 정하고 집중을 시작해요.':
   primary==='people'?'함께할 친구를 확인한 뒤 방에 들어가요.':
   leadLabel===partner?leadLabel+'부터 확인해요.':[leadLabel,partner].filter(Boolean).join(' · ')+' 순서로 확인해요.'
 if(head.length)first.blocks.unshift(...head)
 if(!desktop){
  // Only an action the brief is about may stand above the main part.
  arrangeAction(first.blocks,ctx,prior,rank.few&&!(preferred&&main.includes(preferred)))
  if(!showName)leadWithContent(first.blocks,ctx,prior)
  // Never open on an out-of-context link. Keep the app identity when the
  // first control is itself a shortcut to a different screen.
  if(first.blocks[0].kind==='button')first.blocks.unshift({kind:'text',label:intent.name,span:'full',items:[]})
 }
 return {title:title.slice(0,28),reason,nav,pages:all,...style(intent.appearance,topic,slot,ref),...details}
}
// The first three drafts of a shop differ in how goods are looked at.
// Before that, two homes the team liked are blended when they suit the brief.
const tinted=/다크|어두|검은|블랙|따뜻|차가운|감성|빈티지|귀여|파스텔|고급|미래|네온|미니멀|심플|깔끔|밝|cute|dark|warm|minimal|simple/i
// Words that set the light of the whole screen, not only a mood.
export const moody=/다크|어두|검은|검정|블랙|밤|야간|네온|따뜻|차가운|감성|빈티지|파스텔|밝|라이트|화이트|하얀|흰|무채|모노톤|dark|black|light|white|warm/i
const colored=(s:string)=>s.search(colorWord)>=0||readLook(s).colors.length>0
const together:Partial<Record<Kind,string[]>>={people:['다은|2시간 40분|공부 중','우진|2시간 5분|공부 중','나|1시간 32분','지윤|1시간 5분|쉬는 중','하린|48분|공부 중'],
 stats:['오늘|1시간 32분','이번 주|7시간 22분','연속|5일'],chart:['월|40분','화|80분','수|65분','목|95분','금|70분','토|92분']}
// A tool named outright leads the home itself.
const named:Partial<Record<Kind,RegExp>>={checklist:/체크\s*리스트/,photo:/사진/,calendar:/달력|일정/,map:/지도/,search:/검색/}
// Looking something up comes first: the search field stands right under the title.
function arrange(view:Variant,slot:number,intent:Intent):Variant{
 const v=laidOut(view,slot,intent),[home,...pages]=v.pages,at=home.blocks.findIndex(b=>b.part?.view==='find'),top=home.blocks.findIndex(b=>b.kind!=='text')
 if(slot>2||at<0||at===top)return v
 const blocks=home.blocks.filter((_,i)=>i!==at)
 blocks.splice(top,0,home.blocks[at])
 return {...v,pages:[{...home,blocks},...pages]}
}
function laidOut(view:Variant,slot:number,intent:Intent):Variant{
 const {topic,name,kinds,rank}=intent
 if(slot>2)return view
 const painted=intent.painted??(colored(intent.appearance)||tinted.test(intent.appearance))
 // Studying together is timed like studying alone, next to the others' time.
 // On camera, the list holds the people in the room and nobody else.
 const inRoom=intent.guests.flatMap(g=>{const known=together.people!.find(s=>s.startsWith(g+'|'));return [known||g+'|56분|공부 중']}).concat('나|1시간 32분')
 const room=intent.focus&&intent.shared&&(!intent.video||kinds.includes('timer'))&&kinds.includes('people'),plain=content(intent),block=room?(k:Kind)=>k in together?{...plain(k),guests:undefined,items:k==='people'&&intent.video?inRoom:together[k]!}:plain(k):plain
 const ask={text:intent.text,said:topic.said,name,subject:topic.subject,noun:topic.noun||(topic.subject==='배달'?'메뉴':undefined),kinds,hue:painted&&colored(intent.appearance)&&!moody.test(intent.appearance)&&!readLook(intent.appearance).colors.length?view.accent:undefined,shop:topic.shop||(topic.subject==='배달'&&kinds.includes('cards')&&!topic.rows?.states.length?{used:false,meals:true}:undefined),log:topic.log||(room||intent.focus&&!intent.shared&&!intent.video?{mode:room?'group' as const:'focus' as const,noun:topic.subject==='집중'?'집중':'공부',types:[27,22,24],scene:'book' as const}:undefined),plan:topic.plan,columns:(topic.rows||topic.log?.rows||topic.plan?.rows)?.columns,asked:intent.text.length<16?undefined:intent.direct,painted,block,step:(page:Page,kind:Kind)=>nextStep(page,intent,kind)},blended=toolHome(view,slot,ask)||blendHome(view,slot,ask)
 // Studying on camera opens on the camera once, and on the time spent twice.
 if(blended&&room&&intent.video&&slot===0&&kinds.includes('camera'))blended.pages[0].blocks.splice(1,0,content(intent)('camera'))
 if(blended)return blended
 // Every draft opens on a liked home, whatever the app is about.
 return !topic.shop&&!topic.rows?.states.length&&!named[rank.main[0]]?.test(intent.text)&&openHome(view,slot,{...ask,asked:rank.asked})||openHome(topic.shop&&collections.includes(kinds[0])?shopHome(view,slot,{name,text:intent.text,subject:topic.subject,used:topic.shop.used,columns:topic.rows?.columns||[],kinds,block:content(intent)}):view,slot,{...ask,asked:rank.asked},true)||renewPages(view)
}
export function deviceIntent(input:string,purpose?:string){
 const {topic,relevant,blocked}=parse(input,purpose)
 return {topic,relevant,blocked}
}
// Places, works and posts are one set of rows; cards of the same rows would
// only repeat them, unless they were asked for.
export const twinOf=(life:Log,text:string):Kind|undefined=>!(isSocial(life.mode)||isPlace(life.mode)||isShow(life.mode))||/카드|비교/.test(text)?undefined:life.kinds.includes('list')?'cards':'list'
// What the request is about, also when an AI wrote the plan.
export const lifeOf=(input:string,purpose:string)=>{const idea=ideaOf(input);return lifeFor(wanted(idea))||ownLife(idea)||lifeFor(wanted(purpose))}
function approved(plan:StudioPlan,brief:string):Intent{
 const input=askedOf(productBrief(brief))
 const text=[plan.style,plan.purpose,plan.audience].join(' ')
 const kinds=plan.required.filter(k=>!plan.excluded.includes(k))
 const subject=plan.subject.trim()
 const name=(briefName(input)||subject).slice(0,24)
 // The plan already says what each row shows, so nothing is read from the text.
 const badge=plan.details.find(d=>d.badge),shown=plan.details.filter(d=>d!==badge)
 const rows:Rows={exact:true,details:[0,1,2].map(i=>shown.map(d=>d.values[i].trim()).join(' · ')),states:badge?.values.map(v=>v.trim())||[],
  filter:badge&&[badge.name.trim(),unique(['전체',...badge.values.map(v=>v.trim())])],columns:plan.details}
 const shop=sells(input)||sells(plan.purpose)||goodsFor(input)?{used:usedGoods(input)}:undefined
 const topic:Topic={name,subject,examples:plan.examples,support:[],accent:'#4262ae',open:true,rows,shop,said:input}
 const shared=kinds.includes('people')||kinds.includes('invite')
 const minutes=input.match(/\b([1-9]\d?|1[0-7]\d|180)\s*분/)?.[1]||'25'
 // Homes open on what the person put first. Requested details open with the
 // rows that carry them.
 const main:Kind[]=plan.details.length&&collections.includes(kinds[0])?kinds.filter(k=>collections.includes(k)):kinds.slice(0,3)
 // Nothing outside the approved list may be added, not even as a filler.
 const blocked=new Set(([...Object.keys(cues),'camera','list','cards','search','stats','hero'] as Kind[]).filter(k=>!kinds.includes(k as Tool)))
 const service=serviceFor([input,plan.purpose].join(' '))
 if(service&&plan.examples.length)topic.noun=service.noun
 const life=lifeOf(input,plan.purpose)
 if(life){topic.log=life;topic.noun=life.noun}
 else if(!service&&!shop&&!shared&&!(kinds.includes('timer')&&study.test(text))){
  const log=logFor(input)||logFor(plan.purpose)
  if(log){topic.log=log;topic.noun=log.noun}
 }
 if(!service&&!shop&&!shared&&!topic.log&&!planFor(input)&&!planFor(plan.purpose)&&kinds.includes('stats')&&kinds.includes('chart')&&kinds.every(k=>/^(?:field|list|cards|search|stats|chart)$/.test(k))&&deviceIntent(input).topic.log){
  const log=anyLog(input,subject)
  if(log){topic.log=log;topic.noun=log.noun}
 }
 if(!service&&!shop&&!topic.log&&!kinds.some(k=>['timer','camera','seats'].includes(k))){
  const agenda=planFor(input)||planFor(plan.purpose)
  if(agenda){topic.plan=agenda;topic.noun=agenda.noun}
 }
 return {strict:true,painted:fullSize(input)?colored(plan.style)||moody.test(plan.style):!!plan.style.trim(),text,appearance:plan.style,topic,name,kinds,direct:kinds,relevant:kinds,minutes,blocked,named:kinds,rich:false,
  rank:{main,asked:kinds,few:main.length<4},
  shared,guests:shared?['다은','우진','지윤']:['나'],focus:(study.test(text)||timed.test(input))&&kinds.includes('timer')&&!kinds.includes('seats'),video:kinds.includes('camera')}
}
export function repairDirection(input:string,plan:StudioPlan,draft:Design,slot:number,lead:Tool){
 const intent=approved(plan,input)
 const prior=draft.variants.slice(0,slot)
 const buttons=prior.map(v=>v.pages[0].blocks.find(b=>b.kind==='button')?.look??'plain')
 const docks=prior.map(v=>v.suggestedDock??'classic')
 const next=variant(intent,'app',slot,directions(intent.text)[slot],[],buttons,docks,prior,0,lead)
 const arranged=arrange(next,slot,intent)
 if(arranged.pages[0].blocks.some(b=>b.part?.big||b.part?.form)){
  // The tool to bring forward joins the liked home instead of replacing it.
  const home=arranged.pages[0],moved=home.blocks.some(b=>b.kind===lead)||home.blocks.some(b=>b.part?.view==='tool')?undefined:arranged.pages.flatMap(p=>p.blocks).find(b=>b.kind===lead),at=home.blocks.findIndex(b=>b.kind==='button')
  if(moved)home.blocks.splice(at<0?home.blocks.length:at,0,{...moved,...(moved.part?{part:{...moved.part,page:undefined}}:{})})
  return arranged
 }
 if(draft.variants.some((v,i)=>i!==slot&&v.title===next.title))next.title=next.title.slice(0,21)+' · '+(slot+1)
 return next
}
export function localComposition(input:string,surface:Surface='app',count:3|6|9=3,plan?:StudioPlan,picked?:string):Design{
 const brief=readProductBrief(input)
 if(surface==='app')input=brief.text
 const read=plan?approved(plan,input):parse(input,brief.purpose)
 const intent=plan||picked===undefined?read:{...read,appearance:applyLook(read.appearance,picked,Infinity)}
 if(brief.structured&&brief.name)intent.name=brief.name.slice(0,24)
 const exchange=surface==='app'?exchangeDesign(input,count):undefined
 if(exchange&&(!plan||exchange.variants.every(v=>matches(v,plan)))){
  if(!picked&&!plan?.style.trim())return exchange
  const refs=directions(intent.text)
  return {...exchange,variants:exchange.variants.map((variant,i)=>({...variant,...style(intent.appearance,intent.topic,i,refs[i])}))}
 }
 const refs=directions(intent.text),previous:Kind[]=[],usedButtons:Look[]=[],usedDocks:Dock[]=[]
 const variants:Variant[]=[]
 for(const [i,ref] of refs.slice(0,count).entries()){
  // The first interpretation sets the direction. For later homes try
  // alternative entry points, with the same brief, styling and destinations.
  // Commit to exactly one so expanding a deck preserves the first choices.
  const propose=(alt:number)=>{
   const seen=previous.slice(),buttons=usedButtons.slice(),docks=usedDocks.slice()
   const view=variant(intent,surface,i,ref,seen,buttons,docks,variants,alt,i===0?plan?.required[0]:undefined)
   return {view,lead:seen[i],button:buttons[i],dock:docks[i]}
  }
  let chosen=propose(0)
  if(surface==='app'&&i>0){
   const describe=(v:Variant)=>fold(v.pages[0].blocks,{brief:intent.text,nav:v.nav,form:v.proportions!})
   const history=variants.map(describe)
   const order=(v:Variant)=>v.pages[0].blocks.map(b=>b.kind).join('/')
   const seenOrders=new Set(variants.map(order))
   const penalty=(v:Variant)=>crowding(describe(v),history)+(seenOrders.has(order(v))?430:0)
   let score=penalty(chosen.view)
   const countOf=(k:Kind)=>previous.filter(x=>x===k).length
   const limit=countOf(chosen.lead)
   const direct=intent.direct.includes(chosen.lead)
   for(let n=1;score>42&&n<Math.min(intent.kinds.length,4);n++){
    const other=propose(n)
    // No unrelated fill-in tools, visible content swapped for an intro,
    // or loss of a newly requested lead just to score higher for variety.
    if(!intent.rank.asked.includes(other.lead)||intent.rank.few&&!intent.rich&&!intent.rank.main.includes(other.lead)||
       !intent.relevant.includes(other.lead)||['text','hero'].includes(other.lead)||
       countOf(other.lead)>limit||direct&&!intent.direct.includes(other.lead)&&limit===0)continue
    const next=penalty(other.view)+n*23+(direct&&!intent.direct.includes(other.lead)?45:0)
    if(next<score){chosen=other;score=next}
   }
  }
  let view=surface==='app'?arrange(chosen.view,i,intent):chosen.view
  // A blended home brings its own menu bar unless an earlier draft has it.
  if(view.suggestedDock&&usedDocks.includes(view.suggestedDock))view={...view,suggestedDock:chosen.dock}
  variants.push(view)
  usedButtons.push(chosen.button)
  usedDocks.push(view.suggestedDock||chosen.dock)
  previous.push(chosen.lead)
 }
 const seen=new Set<string>()
 for(const v of variants){
  const name=v.title
  if(seen.has(name)){
   const feature=v.pages[0].blocks.find(b=>!['text','button'].includes(b.kind)&&b.label!==name)?.label
   v.title=feature&&!seen.has(feature)?feature:(name.slice(0,21)+' · '+(seen.size+1))
  }
  seen.add(v.title)
 }
 return {name:(brief.name||intent.name).slice(0,24),variants}
}
