import {normalize} from './features'
import {aliases,names} from './multi-names'
import {skipSuggestion} from './guard'

// Only the small boundary classifier uses these features. No phrase or component
// identities are fitted, so training never needs the evaluator's examples.
const signals=[
 /달력|캘린더|날짜|예약일|방문일|일자|요일|시간표|생년월일|연월일|년월일|시간대|이번주|다음주|한달|달전체|월별|7일|시각|한주치|며칠|일주일|몇시|원하는날|방문할날|가는날/,
 /진행|대기|순번|차례|웨이팅|내앞|앞에몇|몇팀|몇명|몇번째|스켈레톤|윤곽|회색|뼈대|로딩|스피너|불러|빙글|게이지|진척|처리중|처리상태|단계|어디까지|가로줄|얼마나|퍼센트|몇프로|차오르|막대|%/,
 /토스트|스낵바|알림|알려|안내|메시지|메세지|경고|배너|공지|소식|되돌|복구|재시도|잠깐|잠시|사라지|완료|결과|성공|끝나면|저장됐|오류|실패|접수됐|인라인/,
 /버튼|단추|플러스|더하기|부채꼴|도구가|글쓰기|새글|연타|중복|확정|한번만|두번|화살표|바로실행|핵심동작|제일중요|취소하는|눈에띄|덜튀|키보드처럼/,
 /메뉴|레일|탭바|탭으로|탭을|하단탭|사이드|드로어|내비|네비|이동|전환|오가|오갈|넘나|목차|세줄|바로가기|아이콘만/,
 /시트|아래에서|밑에서|아래창|패널|공유|손잡이|높이조절|선택창|선택지|여러개|한꺼번에|검색|필터|옵션|키워드|체크|올라오|영수증|합계|총액|금액|내역|조건|적용|보낼상대|받는사람/,
 /목록|리스트|격자|그리드|바둑판|비율|썸네일|사진|앨범|갤러리|가격|상품|잡지|사진첩|지도|한줄에|한줄씩|좌우로|벽돌|두줄|두열|두칸|[23]열|나란히|한눈에|비교|훑어/,
 /카드|상세|자세히|세부|프로필|소개|팔로|구독|뒤집|뒷면|앞뒤|문답|접히|펼치|펼쳐|아코디언|faq|질문|답변|정답|제목|열리|설명|티켓|입장권|승차권|약도|길안내|길찾기/
]
const control=/버튼|단추|토스트|스낵바|시트|드로어|사이드바|메뉴|하단탭|탭바|배너|알림|달력|캘린더|시간표|대기번호|대기순번|진행률|진행바|로딩|스켈레톤|아코디언|카드|격자|목록|리스트|프로필|필터|바로가기/
const positive=/고르|고를|골라|선택|보여|보고|보이|붙여|넣어|넣고|주고|달아|두고|배치|표시|띄우|띄워|만들|원해|추가|열리|눌러|놓고|실행|하고|찾고|비교|확인|알려|싶|필요|추천|부탁/
const reject=/말고|대신|빼고|제외|필요없|없애|삭제(?:하|해|하고|해줘|$)|지우고|끄고|지워|제거|빼줘|빼주|빼자|없이고|쓰지마|넣지마|보이지않|안넣|하지마|원하지않|없었으면|싫어/
const style=/글씨|크기|폰트|서체|색상|색깔|여백|간격|테두리|너비|굵기|배경색|모서리|글자|투명도|색만|컬러|색으로/
const requestEnd=/(?:줘요?|주세요|줄래요?|좋겠어(?:요)?|바랍니다|해요|해줘|필요해요?|싶어요?|주세요|부탁해요?|야해|해주고|주고|놓고|달고|만들고|추가하고|필요하고|뿐아니라)$/
function inspect(q:string){
 let mask=0
 signals.forEach((regex,i)=>{if(regex.test(q))mask|=1<<i})
 const name=q&&names.find(n=>q.includes(n.key))?.entry.name
 const hint=name||q&&aliases.find(([pattern])=>pattern.test(q))?.[1]
 const ui=!!name||!!mask
 const edit=reject.test(q)||style.test(q)||!!q&&skipSuggestion(q)
 return {name,hint,mask,ui,edit,control:control.test(q),verb:positive.test(q),end:requestEnd.test(q)}
}

// Keep the original wording for display. Offsets mark the span occupied by
// the conjunction, excluding verb endings that are part of the left clause.
const punctuation=/[.!?。！？\n;；•▪]+/
const addition=/그리고|(?:그)?다음으로|그다음에?|추가로|동시에|또한|더불어|아울러|및|마지막으로|또(?=\s)(?!\s*(?:한번|누르|눌러))/
const noun=/이?랑|[와과]|하고/
const enumeration=/[,，、·ㆍ/+&＋→]|[-–—]+/
const condition=/누르면|눌렀을\s*때|클릭하면|선택하면|터치하면/
const verbs=/(?:고나서|하고서|고요?|면서|며|거나|는데|은데|(?:은|한|른|된)\s*(?:뒤|후|다음)에?|어서|아서|해서|라서|나서)/
const marker=new RegExp([
 punctuation.source,enumeration.source,addition.source,
 '(?:말고|대신에?|빼고|제외하고|없이|않고|싶고|아니라)',
 condition.source,'(?<=[가-힣])(?:'+noun.source+'|'+verbs.source+')(?=\\s|[가-힣])',
 '[ \\t]+'
].join('|'),'gu')
const tail=/(?:고|며|면서|는데|은데|어서|아서|거나|지말|지않|은후에?|은뒤에?|은다음에?|나서|그뒤|면)$/
const attach=/^(?:마지막에|그다음|다시|바로)?(?:적용|반영|고른것|한꺼번에|한번에적용|담게|다시누르|또누르|다시접|같은|접히|접어|닫히|원래대로|다시돌아|오른쪽(?:에|에서|은|의)?화살표)/
const commands=/^(?:추가|넣어|넣고|만들|보여|표시|알려|띄워|해줘|해주|추천|둘다|모두|같이|하나|필요|부탁|두개|확인|그대로|두고|달아|배치)/
const datePair=/(?:날짜|예약일|일자|연월일|요일|달력|시간대|일주일|며칠|방문일|날을|생년월일)/
const timePair=/^(?:그다음|다음단계|나서|다음화면에서|그후|다음으로|원하는|예약|가능한|방문|빈|세로로는|다음에)*(?:시간(?!표)|시각|몇시|오전|오후|분까지|틀렸|잘못)/
export const linked=(a:string,b:string)=>datePair.test(a)&&timePair.test(b)||
 /지도$/.test(a)&&/^(목록|리스트)/.test(b)||/^(지도|위치)/.test(b)&&/(목록|리스트)$/.test(a)||
 /삭제|지우|지웠|지운/.test(a)&&/복구|되돌|취소|살리/.test(b)||
 /선택|고르|골라|체크|고른/.test(a)&&attach.test(b)||
 /왼쪽/.test(a)&&/오른쪽/.test(b)&&/화살표|보내는방법|방식|두칸/.test(a+b)||
 /뒤집|뒷면|앞면|질문|펼쳐|펼치|접어/.test(a)&&/^(?:답은|뒷면|같은|누르면|다시|또누르)/.test(b)

type Mark={start:number,end:number,kind:string}
function* markers(raw:string):Generator<Mark>{
 for(const m of raw.matchAll(marker)){
  const before=m.index!,after=before+m[0].length
  let start=before,end=after
  const word=m[0].trim()
  // Brief windows prevent a long pasted brief from repeatedly scanning its prefix.
  const left=raw.slice(Math.max(0,before-15),before)
  const right=raw.slice(after,after+14)
  let kind:string
  if(/[“‘"']$/.test(left)&&/^[”’"']/.test(right))continue
  if(punctuation.test(m[0]))kind='break'
  else if(enumeration.test(m[0])){
   if(/\d$/.test(left)&&/^\d/.test(right))continue
   if(word==='+'&&/^\s*(?:누르|눌러|를|버튼|단추|아이콘)/.test(right))continue
   if(word==='-'&&/[a-z]$/i.test(left)&&/^[a-z]/i.test(right))continue
   kind='list'
  }else if(addition.test(word))kind='also'
  else if(!word){
   if(/^(?:하고|해주고|주고|줘|주세요|요|해|싶어)(?:\s|[,.!?]|$)/.test(right))continue
   if(requestEnd.test(normalize(left)))kind='end'
   else if(/(?:보게|하도록|있게|하게|필요|원해|되게|보이게|놓기|선택|입력|추가|요청|할래|표시|보여|알려|하게끔|하기)$/.test(left))kind='weak'
   else if(/(?:버튼|달력|토스트|스낵바|드로어|시트|알림|진행바|목록|배너|카드|메뉴|표시|시간표)$/.test(left)&&/^(?:[가-힣]{0,3}(?:버튼|달력|토스트|스낵바|시트|드로어|진행바|알림|메뉴|아코디언|배너))/.test(normalize(right))&&!/^(?:대신|말고|제외|빼고|없이|안|삭제|지우|바꿔|추가|필요)/.test(right))kind='space'
   else continue
  }else if(condition.test(word)){kind='if';start=end}
  else if(/말고|대신|빼고|제외하고|없이|않고|아니라/.test(word)){kind='except';start=end}
  else if(/^[과와]$|랑$/.test(word)){
   if((word==='과'&&/[결효사경학평공문교통]$/.test(left))||(word==='와'&&/[나러져어따]$/.test(left)))continue
   kind='join'
  }else{
   if(/^(?:하고|고)$/.test(word)&&/^\s*(?:싶|있|계신|계시|나면|난뒤|나서)/.test(right))continue
   if(word==='고'&&(/^(?:르|를|른|려|객|정|급|기|싶|고|시)/.test(right)||/(?:신|광|창|참|최|재|로|원|경|예)$/.test(left)))continue
   if(word==='고'&&!/^\s/.test(right)&&!/[하두넣주리우지되르보서뜨고싶놓꾸들이달없남쓰읽찾붙적열찍여있게돌닫켜끄크내추빼애워어해받오줄싶겠]$/.test(left))continue
   kind=word==='하고'?'and':'verb'
   if(kind==='verb'||kind==='and'&&!/(?:버튼|달력|시트|알림|토스트|스낵바|메뉴|단추|옵션|배너|탭|목록|표|카드|창|순번|화면|로딩|공지|프로필|드로어|진행바|필터)$/.test(left))start=end
  }
  yield {start,end,kind}
 }
}

const kinds=['break','list','also','end','space','weak','join','if','and','except','verb']
export function* boundaryFeatures(raw:string){
 const cuts:Mark[]=[]
 for(const m of markers(raw)){
  const last=cuts.at(-1)
  if(last&&!raw.slice(last.end,m.start).trim()){
   if(last.kind!=='break'&&['break','also','list','end'].includes(m.kind))last.kind=m.kind
   last.end=m.end
  }else cuts.push(m)
 }
 const cache=new Map<string,ReturnType<typeof inspect>>()
 function read(q:string){
  let f=cache.get(q)
  if(!f){f=inspect(q);cache.set(q,f)}
  return f
 }
 for(let i=0;i<cuts.length;i++){
  const {start,end,kind}=cuts[i]
  const low=Math.max(start-42,0),high=end+42
  const a=normalize(raw.slice(Math.max(low,cuts[i-1]?.end??0),start))
  const b=normalize(raw.slice(end,Math.min(high,cuts[i+1]?.start??high)))
  if(!a||!b)continue
  const left=read(a),right=read(b)
  // Look beyond a particle or elided verb, but not into another sentence.
  const ll=cuts[i-1]?.kind==='break'?a:normalize(raw.slice(Math.max(low,cuts[i-2]?.end??0),start))
  const rr=cuts[i+1]?.kind==='break'?b:normalize(raw.slice(end,Math.min(high,cuts[i+2]?.start??high)))
  const l=read(ll),r=read(rr)
  const two=!!(left.ui&&right.ui)
  const diff=!!(two&&!(left.mask&right.mask))
  const pair=linked(a,b)
  const x=[
   true,...kinds.map(k=>kind===k),
   /고요?$/.test(a),/고요?$/.test(a)&&kind==='list',
   /(?:아서|어서|해서|면서|거나|는데|은데|며)$/.test(a),
   /(?:하려고|려고|느라고|려고요|다고|라고|고싶고|있고)$/.test(a),
   /(?:고있|고싶|하면|거기|그때|이때|그걸|그뒤|같이|그다음|그리고|해제|다시|옆에|해주|오른쪽|내리|한꺼번)/.test(b.slice(0,4)),
   /^(?:[가-힣]{1,8})(?:은|는|할때|할땐|에는|에도|에서|하면|땐|에는|되면)/.test(b),
   /(?:고|고요|주며|싶고|해줘|좋겠어|주세요)$/.test(a)&&l.ui&&r.ui,
   kind==='join'&&/기$/.test(a),kind==='join'&&left.control,
   kind==='list'&&/부터|까지|처럼|으로|씩|하게|정도/.test(a),
   kind==='list'&&/[를을]$/.test(a),kind==='list'&&/[기]$/.test(a),
   kind==='list'&&(!left.ui||!right.ui)&&a.length<6&&b.length<6,
   kind==='list'&&l.ui&&r.ui&&ll.length>=8&&rr.length>=8,
   l.hint&&r.hint&&l.hint!==r.hint,
   kind==='verb'&&l.ui&&r.ui&&!(l.mask&r.mask),
   kind==='verb'&&/고요?$/.test(a)&&ll.length>=8&&rr.length>=8,
   /(?:때|땐|하면|중에|부터|부터는)/.test(ll)&&/(?:때|땐|하면|중에|부터|부터는)/.test(rr),
   kind==='verb'&&/^(?:고르|확인|다시|열|줄어|기다|계속|눌러|고정|바꿔|찾|설정|옆으로|누르|마지막)/.test(b),
   /^(?:기|누르면|미리|그대로|중|나서|해줘|하고|해요|싶|한꺼번|이렇게|새로|같은|따로)/.test(b),
   /[가-힣]량$|비$|기$/.test(a)&&/중|선택|행동|명령|골라|기능/.test(rr),
   a.length>=4,b.length>=4,a.length>=10,b.length>=10,
   left.ui,right.ui,left.name,right.name,left.control,right.control,left.verb,right.verb,left.edit,right.edit,left.end,
   two,diff,two&&!diff,left.name&&right.name,left.control&&right.control,left.verb&&right.verb,
   left.ui&&right.edit,left.edit&&right.ui,!!(l.ui&&r.ui),!!(l.ui&&r.ui&&!(l.mask&r.mask)),l.name&&r.name,
   left.hint&&right.hint&&left.hint!==right.hint,left.hint&&right.hint&&left.hint===right.hint,
   pair,attach.test(b),commands.test(b),tail.test(a),
   kind==='join'&&two,kind==='list'&&two,kind==='verb'&&two,kind==='weak'&&two,kind==='and'&&two,
   /(?:하고|넣고|두고|만들고|고르고|선택|띄우고|보여주고|주고|골라서|보이고|만들어줘|붙이고)$/.test(a)&&right.ui,
   kind==='if'&&/버튼|단추/.test(a)&&/(?:완료|결과|알림|성공|로딩|달력|메시지|토스트|진행)/.test(b),
   kind==='if'&&left.control,kind==='if'&&/버튼|단추/.test(a),
   /(?:저장|취소|확인|제출|결제|신청|공유|수정|등록)$/.test(a)&&/버튼|단추/.test(b)
  ].map(v=>v?1:0)
  yield {start,end,kind,x,a,b,ll,rr}
 }
}
export function scoreCut(x:number[],weights:number[]){
 return x.reduce((s,v,i)=>s+v*weights[i],0)
}
