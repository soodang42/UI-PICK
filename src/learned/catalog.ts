import bundle from './catalog-weights.json' with {type:'json'}

// Public package names and summaries never need to be sent to the browser.
// A name match and a prediction on the words in a brief have separate APIs.
type Topic={category:string;actions:string[];intent?:string}
const topics=bundle.topics as [string,string[],string?][]
const topicsByHash:Record<string,number>=bundle.references
const vectors:Record<string,number[]>=bundle.terms

function topic(index:number):Topic {
  const [category,actions,intent]=topics[index]
  return {category,actions:[...actions],...(intent?{intent}:{})}
}

function hash(text:string){
  let h=2166136261
  for(let i=0;i<text.length;i++)h=Math.imul(h^text.charCodeAt(i),16777619)
  return (h>>>0).toString(16)
}

function lookupName(name:string){
  const key=name.toLowerCase().replace(/[^가-힣a-z0-9]/g,'')
  if(key.length<3||key.length>64||/[^가-힣 a-zA-Z0-9.:&+_•・/()‘’'’-]/u.test(name))return
  const label=topicsByHash[hash(key)]
  if(label!==undefined)return {name,...topic(label)}
}

export function lookupCatalog(text:string):({name:string}&Topic)|undefined {
  // Do not turn incidental words such as "clock" in a long instruction into a reference.
  const input=text.slice(0,640).normalize('NFKC').trim()
  const cues=/(?:과|와|이랑|랑|하고|을|를)?\s*(?:같은|같이|처럼|같고|같아|비슷|스타일|느낌|모티브|참고)|\s+(?:inspired|style|clone)\b/i
  const cue=input.match(cues)
  let prefix=cue?input.slice(0,cue.index):input
  prefix=prefix.trim().replace(/^(?:(?:나는|저는|난|참고|앱|어플|웹사이트|서비스)\s+|(?:an?\s+)?(?:app\s+)?like\s+|["'‘“「『])+/i,'')
    .replace(/["'’”」』]$/,'').trim()
  if(!cue)prefix=prefix.replace(/\s+(?:앱|어플|웹사이트|웹|서비스|플랫폼|app|website)$/i,'')
  if(!prefix||prefix.length>100)return
  const exact=lookupName(prefix)
  if(exact||!cue)return exact
  // Permit natural Korean introductions, but don't match an arbitrary final noun.
  const brand=prefix.match(/[a-zA-Z0-9][a-zA-Z0-9.:\- ()+&_'・]{2,}$/)?.[0]
  if(brand&&brand!==prefix)return lookupName(brand.trim())
}

// Curated Korean-to-feature bridge, not Korean labels collected from users.
const phrases:[RegExp,string][]=[
  [/일기\s*예보|날씨|기상\s*(?:예측|예보|정보)|강수량|강수\s*확률|바람의?\s*세기|체감\s*온도|우산을?\s*챙/,'weather forecast'],
  [/대중교통|전철|지하철|버스|환승|정류장|막차|열차|기차표/,'public transport bus'],
  [/경로\s*(?:안내|탐색)|내비게이션|네비게이션|길찾기|지도에서|오프라인\s*지도/,'map gps navigation'],
  [/오디오북|듣는\s*책|책을\s*읽어\s*주/,'audiobook player'],
  [/팟캐스트|팟케스트|오디오\s*방송/,'podcast player'],
  [/라디오|주파수\s*채널/,'radio stations'],
  [/사진첩|사진\s*앨범|사진\s*갤러리|사진\s*보관함/,'gallery photos'],
  [/카메라|셔터|촬영\s*모드/,'camera photos'],
  [/녹음|음성메모/,'voice recorder'],
  [/문자\s*인식|글자\s*인식|인쇄물\s*스캔/,'ocr scan'],
  [/번역|통역|국어사전|백과사전|영어사전|단어\s*사전/,'dictionary translate'],
  [/계산기|사칙연산|분수\s*계산/,'math calculator'],
  [/단위\s*(?:환산|변환)|길이\s*변환/,'unit converter'],
  [/환율|환전|통화\s*가치/,'currency exchange'],
  [/주가|주식\s*(?:시세|시장)|시세\s*정보/,'stocks price'],
  [/장바구니\s*목록|장보기|사야\s*할\s*물건/,'shopping list'],
  [/조리법|요리법|레시피/,'recipe ingredients'],
  [/복약|투약|복용|약\s*먹을/,'medication reminder'],
  [/명상|마음챙김/,'meditation'],
  [/전자책|이북\s*리더/,'ebook reader'],
  [/뉴스|기사\s*모음|헤드라인/,'news feed rss'],
  [/브라우저|웹\s*서핑/,'web browser'],
  [/바탕화면|배경\s*화면/,'wallpaper'],
  [/비밀번호\s*(?:보관|관리|생성)|일회용\s*암호/,'password generator'],
  [/전자\s*우편|이메일|메일함/,'email mail'],
  [/달력|캘린더/,'calendar'],
  [/스톱워치|초시계/,'stopwatch'],
  [/기상\s*알람|알람\s*시계|자명종/,'alarm clock'],
  [/타이머|시간\s*측정/,'timer'],
  [/키보드|자판\s*배열/,'keyboard'],
  [/파일\s*(?:전송|보내기|공유)/,'transfer files'],
  [/파일\s*(?:탐색|관리)|폴더\s*정리/,'file explorer'],
  [/클립보드/,'clipboard'],
  [/손전등/,'flashlight'],
  [/배터리|충전량/,'battery'],
  [/체스|장기판|바둑판/,'chess board game'],
  [/퍼즐|스도쿠/,'puzzle sudoku'],
  [/주사위/,'dice'],
  [/명함|연락처|전화번호부/,'contacts'],
  [/메트로놈|박자기|조율기/,'metronome tuner'],
  [/운동\s*(?:기록|세트)|헬스장\s*루틴|홈트/,'fitness workout exercises'],
  [/습관\s*(?:관리|추적)|루틴\s*기록/,'habits tracker'],
  [/네트워크\s*(?:진단|분석|감시)|통신망\s*점검/,'monitor network'],
  [/가계부|지출\s*(?:내역|관리)|예산\s*관리/,'expense budget'],
  [/음악\s*(?:재생|플레이어)|노래\s*듣/,'music player'],
  [/노래\s*가사|가사\s*찾/,'songs lyrics'],
  [/성경|기도문/,'prayer'],
  [/그림판|스케치북|드로잉|그림\s*그리/,'paint draw'],
  [/문서\s*암호화|비밀\s*금고/,'encryption encrypt text'],
  [/암기\s*카드|단어\s*카드/,'learn flashcards'],
  [/메모장|노트\s*필기/,'notebook notes'],
  [/할\s*일\s*(?:목록|관리)|투두리스트/,'tasks todo'],
  [/작업\s*시간|근무\s*시간\s*(?:관리|측정)/,'time tracker'],
  [/원격\s*(?:제어|조종)|리모컨/,'remote control'],
  [/채팅방|메신저/,'chat messaging'],
  [/소셜\s*네트워크|소셜\s*미디어/,'social network'],
  [/토론\s*게시판|온라인\s*포럼/,'discussion forum'],
  [/재고\s*관리|입출고/,'inventory'],
  [/전자지갑|암호화폐\s*지갑/,'cryptocurrency wallet'],
  [/문자\s*메시지/,'sms phone'],
  [/런처|홈\s*화면\s*꾸미/,'launcher home'],
  [/에뮬레이터/,'emulator'],
  [/파일\s*동기화/,'synchronization files'],
  [/음량\s*(?:조절|제어)/,'volume control'],
  [/백색소음|수면\s*사운드/,'ambient sound'],
  [/소스\s*코드|코드\s*저장소/,'source code github'],
  [/영상\s*다운로드/,'download videos'],
]

export function inferCatalog(text:string):(Topic&{confidence:number})|undefined {
  const brief=text.slice(0,8192).normalize('NFKC').toLowerCase()
  const tokens=new Set(brief.match(/[a-z]{3,}/g)??[])
  for(const [regex,terms] of phrases)if(regex.test(brief))for(const w of terms.split(' '))tokens.add(w)
  const sums=new Float64Array(topics.length)
  let total=0
  for(const w of tokens){
    if(w.length>30)continue
    const v=vectors[hash(w)]
    if(!v)continue
    total+=v[0]*v[0]
    for(let i=1;i<v.length;i+=2)sums[v[i]]+=v[0]*v[i+1]
  }
  if(!total)return
  let best=-Infinity,next=-Infinity,id=-1
  const norm=Math.sqrt(total)
  for(let i=0;i<sums.length;i++){
    const score=sums[i]/norm+bundle.bias[i]
    if(score>best){next=best;best=score;id=i}else if(score>next)next=score
  }
  if(best< -350||best-next<bundle.margin)return
  // A bounded margin score, not a probability of correctness.
  return {...topic(id),confidence:(best-next)/(best-next+1000)}
}
