import homes from './blend-homes.json'
import {formNames,shapeOf,type HomeForm} from './homeForms'
import {pictured,shadeOf,wareOf} from './artCues'
import {fromHsl,inColor,toHsl} from './colors'
import {groceries,measure} from './goods'
import {clockOf,dueOf,entryOf} from './plans'
import {shareOf} from './entries'
import {shopPages} from './shopPages'
import {isSocial} from './social'
import {isPlace} from './places'
import {isShow} from './shows'
import {topicsFrom} from './topics'
import type {Mode} from './studyMoney'
import type {Block,Dock,Kind,Page,Variant} from './schema'

// Builds a home from two homes the team liked: one lends the main area, the
// other the area below it. No pair is written down; app type, the features a
// request needs and what its content can fill decide which two meet.
export const partViews={browse:'홈 모양으로 보기',tool:'기능을 크게 보기',hero:'크게 하나',grid:'사진 두 줄',market:'바로 담는 두 줄',swatch:'색 견본',choices:'고르는 칸',ticket:'예약 티켓',list:'가로 목록',cart:'담은 상품',detail:'상품 상세',goods:'사진과 가격 목록',wish:'찜한 상품',bag:'장바구니',placed:'주문 완료',write:'항목별로 적기',all:'날짜별로 모두',planner:'달력과 그날 일정',rooms:'대화방 목록',latest:'새 메시지와 답장',friends:'친구들',shares:'사람별 막대',faces:'동물 얼굴 친구 줄',voices:'순위 칸',orbit:'별 고리 타이머',posts:'게시물 하나씩',gallery:'사진 모아보기',hot:'인기 글 순위',topics:'주제 고르기',threads:'게시판 글',gather:'모임 하나 크게',meets:'모임 목록',meetup:'모임 자세히',joined:'참여한 모임',talk:'대화방',comments:'글과 댓글',post:'올리기',mapview:'지도',places:'장소 목록',spot:'장소 하나 크게',saved:'저장한 곳',spotinfo:'장소 자세히',where:'출발과 도착',ways:'가는 방법',guide:'길 안내',cars:'택시 고르기',called:'택시 오는 중',trips:'이용 내역',soon:'다음 차 크게',arrivals:'도착 정보',stops:'노선과 정류장',playing:'지금 듣는 것',feature:'추천 하나 크게',shelf:'표지로 보기',titles:'작품 목록',kept:'저장한 작품',player:'재생 화면',reader:'읽는 화면',recipe:'재료와 순서',people:'보낼 사람 고르기',send:'사람과 금액',sendcheck:'보내기 확인',sent:'보내기 완료',goals:'목표까지 막대',resume:'이어서 듣기',lessons:'강의 듣기',flip:'뒤집는 단어 카드',clock:'집중 타이머',ledger:'내역',bars:'금액 막대',days:'날짜별 목록',notes:'엽서',today:'오늘 할 일과 응원',todo:'할 일 칸',pack:'그림과 챙길 것',next:'다음 일정',agenda:'요일과 일정',timeline:'시간 순서',dday:'남은 날',
 dates:'날짜와 그림',strip:'날짜 띠',times:'시간 고르기',slots:'한 주 날짜와 시간',month:'월간 달력과 시간',review:'예약 확인',mine:'내 예약',total:'큰 합계',ring:'동그란 진행률',big:'큰 숫자와 그림',streak:'이어 온 날',trio:'숫자 나란히',chart:'꺾은선',week:'요일 막대',find:'검색칸'} as const
export type PartView=keyof typeof partViews
export const scenes=['salon','clinic','table','stay','court','stage','craft','desk','tennis','futsal','indoor','fitness','sleep','weight','heart','water','pill','meal','run','calm','gym','streak','book','diary','baby','suitcase','boxes','basket','broom','clock','gift','cafe','gallery','yoga','spa','pet','studio','wash','camp','train','plane','badminton','weather','car','plant','coins'] as const
export const bookingCalendarViews:readonly PartView[]=['dates','strip','slots','month']
export type Part={view:PartView;visibleRows?:number;
 // Drawn in the shape of another liked home.
 form?:HomeForm;tones?:string[];past?:boolean;tight?:boolean;calendar?:'week'|'month';
 // Drawn at the size of the home it came from.
 big?:boolean;
 // On a page of its own: roomy when little else stands there.
 page?:'roomy'|'full';scene?:typeof scenes[number];
 // What each detail of a row is called, for the form that asks for them.
 fields?:string[]}
const rowViews:PartView[]=['browse','hero','grid','market','swatch','choices','ticket','list','cart','ledger','bars','days','notes','next','agenda','timeline','dday','detail','goods','wish','bag','placed','all','goals','resume','lessons','flip','rooms','latest','posts','gallery','hot','threads','gather','meets','meetup','joined','places','spot','saved','spotinfo','ways','guide','cars','called','trips','soon','arrivals','stops','feature','shelf','titles','kept','player','reader','recipe']
// Views that can show the content of one kind of block.
export function viewsFor(kind:Kind):PartView[]{
 return kind==='list'||kind==='cards'?rowViews:kind==='calendar'?['dates','strip','times','slots','month','review','mine','planner']:kind==='field'?['write','people','send','sendcheck','sent','post','where']:kind==='people'?['friends','shares','faces','voices']:kind==='chat'?['talk','comments']:kind==='choice'?['topics']:kind==='timer'?['clock','orbit','tool']:kind==='seats'||kind==='vote'||kind==='camera'||kind==='photo'?['tool']:kind==='chart'?['chart','week']:kind==='stats'?['total','ring','big','streak','trio']:kind==='checklist'?['today','todo','pack']:kind==='search'?['find','where']:kind==='map'?['mapview']:kind==='audio'?['playing','player']:[]
}
export function validPart(p:any,kind:Kind):p is Part{
 return !!p&&(p.visibleRows===undefined||p.view==='titles'&&[2,3,4,5,6].includes(p.visibleRows))&&(viewsFor(kind).includes(p.view)||p.view==='browse'&&!/^(?:text|button|hero|scene|layout|illustration)$/.test(kind))&&(p.form===undefined?p.view!=='browse'&&p.view!=='tool':formNames.includes(p.form)&&(p.view!=='tool'||!!shapeOf(p.form).tool?.includes(kind)))&&(p.calendar===undefined||bookingCalendarViews.includes(p.view)&&(p.calendar==='week'||p.calendar==='month'))&&(p.past===undefined||typeof p.past==='boolean')&&(p.tight===undefined||typeof p.tight==='boolean')&&(p.big===undefined||typeof p.big==='boolean')&&(p.page===undefined||p.page==='roomy'||p.page==='full')&&(p.scene===undefined||scenes.includes(p.scene))&&(p.fields===undefined||Array.isArray(p.fields)&&p.fields.length<=6&&p.fields.every((f:unknown)=>typeof f==='string'&&f.length>0&&f.length<=20))&&
  (p.tones===undefined||Array.isArray(p.tones)&&p.tones.length>0&&p.tones.length<=6&&p.tones.every((c:unknown)=>typeof c==='string'&&/^#[a-f\d]{6}$/i.test(c)))
}

type Home=typeof homes[number]
const lends:Record<string,{main?:PartView|PartView[];side?:PartView[];dock?:Dock;form?:HomeForm}>={
 'sj-bouquet-01':{main:['hero','places','shelf'],dock:'classic'},'sj-shelf-02':{main:['grid','posts','spot'],dock:'island'},'sj-dye-01':{main:'swatch',dock:'underline'},
 'sj-court-01':{main:'dates',dock:'focus'},'sj-app-02':{main:['strip','rooms','where','titles'],dock:'focus'},'sj-stage-02':{main:'ticket',dock:'segment'},
 'sj-split-02':{main:['total','hot'],side:['shares'],dock:'segment'},'sj-circle-01':{side:['faces']},'sj-choir-02':{side:['voices']},'sj-clay-02':{main:'chart',dock:'classic'},'sj-perks-02':{main:['week','agenda'],dock:'stack'},
 'sj-car-03':{main:['choices','people','topics'],side:['choices','topics'],dock:'focus'},'sj-shelf-01':{side:['list','posts']},'sj-basket-02':{main:'market',dock:'classic',side:['cart','find','where']},
 'sj-court-03':{side:['list','rooms','threads','meets','places','ways','cars','arrivals','titles']},'sj-cinema-01':{main:'feature',side:['times'],dock:'classic'},'sj-split-01':{side:['ledger']},'sj-car-01':{main:['mapview'],side:['bars','goals'],dock:'focus'},'sj-crew-01':{main:['next','friends'],side:['days','timeline'],dock:'underline'},
 'sj-post-02':{main:['ring','dday','latest','playing','orbit'],dock:'underline'},'sj-rally-02':{main:['big','clock','gallery','meets','ways','cars','arrivals'],dock:'focus'},'sj-volunteer-03':{main:['streak','resume','gather','soon'],dock:'stack'},'sj-post-03':{main:['notes','threads'],dock:'segment'},
 'sj-ward-01':{main:'today',dock:'island'},'sj-ward-02':{side:['todo']},'sj-walk-01':{side:['trio','clock','friends','mapview','playing']},'sj-cardcase-01':{main:['pack','flip'],dock:'classic'},'sj-orbit-03':{side:['days']},
 // These lend every part that can take their shape (homeForms.ts).
 'sj-app-01':{form:'film',dock:'focus'},'sj-stage-03':{form:'floor',dock:'split'},'sj-walk-02':{form:'trail',dock:'focus'},'sj-clay-01':{form:'page',dock:'classic'},
 'sj-audio-01':{form:'recorder',dock:'segment'},'sj-audio-02':{form:'pins',dock:'orbit'},'sj-audio-03':{form:'record',dock:'segment'},'sj-book-01':{form:'covers',dock:'underline'},
 'sj-garden-02':{form:'bento',dock:'segment'},'sj-garden-03':{form:'zones',dock:'ribbon'},'sj-route-01':{form:'way',dock:'orbit'},'sj-orbit-01':{form:'planet',dock:'classic'},
 'sj-orbit-02':{form:'stars',dock:'island'},'sj-tide-01':{form:'snap',dock:'classic'},'sj-tide-02':{form:'snap',dock:'underline'},'sj-tide-03':{form:'snap',dock:'focus'},
 'sj-night-01':{form:'scenery',dock:'classic'},'sj-closet-03':{form:'outfit',dock:'stack'},'sj-vinyl-01':{form:'turntable',dock:'segment'},'sj-vinyl-02':{form:'sleeves',dock:'ribbon'},
 'sj-vinyl-03':{form:'wave',dock:'classic'},'sj-choir-01':{form:'score',dock:'underline'},'sj-ferry-01':{form:'docks',dock:'orbit'},'sj-garage-01':{form:'prices',dock:'segment'},
 'sj-kiosk-01':{form:'banner',dock:'split'},'sj-kiosk-02':{form:'menu',dock:'ribbon'},'sj-laundry-01':{form:'bubble',dock:'island'},'sj-laundry-02':{form:'tally',dock:'segment'},
 'sj-locker-01':{form:'arrived',dock:'stack'},'sj-locker-02':{form:'lockers',dock:'classic'},'sj-lost-01':{form:'seek',dock:'classic'},'sj-lost-03':{form:'board',dock:'stack'},
 'sj-paddle-01':{form:'course',dock:'island'},'sj-perks-01':{form:'dish',dock:'stack'},'sj-perks-03':{form:'voucher',dock:'stack'},'sj-podcast-01':{form:'onair',dock:'stack'},
 'sj-pour-01':{form:'brew',dock:'underline'},'sj-pour-03':{form:'index',dock:'stack'},'sj-scanner-02':{form:'folder',dock:'ribbon'},'sj-shelter-03':{form:'pass',dock:'focus'},
 'sj-sortit-02':{form:'tints',dock:'stack'},'sj-stitch-01':{form:'arch',dock:'ribbon'},'sj-studio-01':{form:'tabs',dock:'stack'},'sj-studio-02':{form:'night',dock:'classic'},
 'sj-studio-03':{form:'lesson',dock:'classic'},'sj-volunteer-01':{form:'cause',dock:'stack'}}
// A part is offered only when the request needs the job it does.
const job:Record<PartView,string>={browse:'',tool:'',hero:'가',grid:'가',market:'러',swatch:'가',dates:'라',strip:'라',times:'라',slots:'',month:'',review:'',mine:'',detail:'',goods:'',wish:'',bag:'',placed:'',write:'',all:'',planner:'',rooms:'나',latest:'나',friends:'나',shares:'하',faces:'하',voices:'하',orbit:'타',posts:'나',gallery:'나',hot:'나',topics:'나',threads:'나',gather:'나',meets:'나',playing:'나',feature:'나',shelf:'나',titles:'나',kept:'',player:'',reader:'',recipe:'',mapview:'나',places:'나',spot:'나',saved:'',spotinfo:'',where:'나',ways:'나',guide:'',cars:'나',called:'',trips:'',soon:'나',arrivals:'나',stops:'',meetup:'',joined:'',talk:'',comments:'',post:'',people:'자',send:'',sendcheck:'',sent:'',goals:'나',resume:'나',lessons:'',flip:'나',clock:'타',ticket:'사',total:'아',chart:'아',bars:'아',week:'아',days:'퍼허',ledger:'허',cart:'러',choices:'머',list:'나거',find:'다',ring:'아',big:'아',streak:'아',trio:'아',today:'차',todo:'차',pack:'차',next:'퍼',agenda:'퍼',timeline:'퍼',dday:'퍼',notes:'허자'}
const types:[number,RegExp][]=[
 [4,/최저가|가격\s*비교/],[3,/중고|직거래|경매|나눔|사고\s*팔/],[2,/옷|패션|신발|가방|화장품|립스틱|틴트|스킨\s*케어|메이크업|뷰티|액세서리/],[8,/미용실|헤어|네일|이발|바버|피부\s*관리|마사지|왁싱|속눈썹/],
 [7,/병원|의원|진료|치과|검진|약국/],[6,/(?:식당|맛집|레스토랑|음식점|카페).{0,12}(?:예약|웨이팅|줄)|줄서기/],[5,/배달|픽업|음식\s*주문|카페\s*주문|커피\s*주문/],[9,/숙소|펜션|호텔|민박|여행|캠핑장|한옥/],
 [10,/기차|버스\s*표|항공권|비행기|택시/],[11,/영화|공연|전시|콘서트|뮤지컬|연극/],[12,/테니스|풋살|축구|농구|배드민턴|구장|체육관|운동\s*시설/],[14,/주차|자동차|차량|정비|세차/],[15,/자취방|매물|부동산|월세|전세/],
 [17,/가계부|지출|용돈|생활비|소비|예산|정산/],[16,/은행|계좌|통장|송금|적금|저축/],[18,/구인|구직|알바|일자리|근무/],[20,/청소|수리|세탁|이사/],[24,/수면|체중|혈압|혈당|건강/],[23,/운동|러닝|달리기|걷기|헬스/],
 [22,/일정\s*(?:관리|앱|표)|시간표|근무표|플래너/],[2,/쇼핑몰|쇼핑/],[1,/장보기|마트|식료품|과일|채소/]]
export function typesOf(text:string){return [...new Set(types.filter(([,cue])=>cue.test(text)).map(([n])=>n))]}

export type Ask={text:string;
 // The request itself, where the text above is the AI's reading of it.
 said?:string;name:string;subject:string;noun?:string;kinds:Kind[];shop?:{used:boolean;meals?:boolean};
 // Colours asked for by the person stay; otherwise the main home lends its own.
 painted:boolean;
 // Only a colour was asked for, so each home may wear it in its own way.
 hue?:string;log?:{topics?:string[];lines?:string[];friends?:string[];mode?:Mode;noun:string;look?:string;types:number[];scene:Part['scene']};plan?:{noun:string;types:number[];scene:Part['scene'];pack?:string};
 // What a longer request spelled out; a home should open on that.
 asked?:Kind[];columns?:{name:string;badge?:boolean}[];block:(kind:Kind)=>Block;step:(page:Page,kind:Kind)=>string}
type Slot={home:Home;view:PartView;kind:Kind;form?:HomeForm}
const app=(h:Home)=>h.screen.split('-')[1]
const rowsOf=(b:Block)=>b.items.map(s=>s.split('|'))
// "7시간 20분" and "1,250ml" as one number each, with what they count.
export function quantity(s:string){
 const time=/^(?:(\d+)시간)?\s*(?:(\d+)분)?$/.exec(s.trim())
 if(s.trim()&&time)return {n:+(time[1]||0)*60+ +(time[2]||0),unit:'분'}
 const m=/^([\d,]+(?:\.\d+)?)\s*(\D*)$/.exec(s.trim())
 return m?{n:Number(m[1].replaceAll(',','')),unit:m[2]}:undefined
}
// How much of the goal the first number has reached; a weight to lose has none.
export function goalOf(items:string[]){
 const rows=items.map(s=>s.split('|')),goal=quantity(rows.find(r=>r[0]==='목표')?.[1]||''),now=quantity(rows[0]?.[1]||'')
 return goal&&now&&goal.unit===now.unit&&goal.n>=now.n&&goal.n>0?now.n/goal.n:undefined
}
export const runOf=(items:string[])=>Number(/\|(\d+)일/.exec(items.find(s=>s.startsWith('연속|'))||'')?.[1]||0)
const single=/^(?:hero|grid|market|swatch)$/

// Which liked home a part takes its shape from changes with the request, so the
// same three do not come back every time. A few belong to one kind of app and
// come first there.
const special=/^(?:trail|recorder|zones|stars|lockers|bubble|folder|floor)$/
const telling=(ask:Ask)=>[ask.said||ask.text,ask.subject,ask.noun].join(' ')
const seedOf=(s:string)=>[...s.trim()].reduce((n,c)=>(n*33+c.charCodeAt(0))%100003,11)
function allowed(form:HomeForm,view:PartView,ask:Ask){
 const mode=ask.log?.mode,has=(k:Kind)=>ask.kinds.includes(k),only=shapeOf(form).only
 if(!shapeOf(form).of.includes(view)||only&&!only.test(telling(ask)))return false
 // Nothing is offered that the request did not ask for.
 if(form==='seek')return has('search')
 if(form==='arrived'&&view==='browse')return /택배|배송|배달|수령/.test(telling(ask))
 if(form==='board'||form==='recorder')return has('field')||view==='threads'
 if(view==='mapview')return (mode==='route'||mode==='ride')===(form==='way')
 return true
}
const formHomes=(view:PartView,ask:Ask)=>homes.filter(h=>{const f=lends[h.screen]?.form;return !!f&&allowed(f,view,ask)})
const far=(a:string,b:string)=>{const [h,s]=toHsl(a),[k,t]=toHsl(b),d=Math.abs(h-k)%360;return s<.12||t<.12?Math.abs(toHsl(a)[2]-toHsl(b)[2])>.2:Math.min(d,360-d)>24}
const fitting=(h:Home,ask:Ask)=>{const f=lends[h.screen]?.form;return !f?0:special.test(f)?2:shapeOf(f).best?.test(telling(ask))?1:0}
// The next home in turn whose shape, colours and light the others do not have.
function inTurn(list:Home[],used:Home[],turn:number,not:string|undefined,ask:Ask){
 const n=list.length,best=list.filter(h=>fitting(h,ask)===1),told=best.length>0&&!best.some(h=>/^(?:scenery|turntable|prices)$/.test(lends[h.screen].form!)),of=(h:Home)=>told&&!lends[h.screen].form?1:fitting(h,ask),round=list.map((_,k)=>list[(turn+k)%n]).sort((a,b)=>of(b)-of(a)).filter(h=>app(h)!==not&&!used.some(u=>app(u)===app(h)||!!lends[h.screen].form&&lends[u.screen]?.form===lends[h.screen].form))
 const light=round.filter(h=>!dark(h)||!used.some(dark))
 return light.find(h=>used.every(u=>far(u.theme.accent,h.theme.accent)))||light[0]
}
// What fits an app about money or learning, and what it should open on.
const suited:Record<Mode,Partial<Record<PartView,number>>>={
 bank:{total:5,people:4,week:2,chart:1,ledger:0,days:0,trio:0},save:{ring:5,total:3,chart:2,goals:0,trio:0},
 words:{flip:6,ring:3,streak:3,chart:0,week:0,ledger:0,trio:0,find:0},course:{resume:6,ring:3,streak:2,week:1,goals:0,trio:0},
 focus:{clock:6,today:3,chart:2,week:1,todo:0},
 group:{total:7,orbit:6,streak:5,today:2,week:1,shares:0,faces:0,voices:0},
 talk:{friends:5,latest:4,rooms:3,find:0},feed:{friends:5,posts:4,gallery:3,find:0},board:{hot:5,topics:4,threads:3,find:0},meet:{gather:5,topics:4,meets:3,find:0},
 spots:{mapview:5,spot:4,places:3,find:0,topics:0},route:{where:5,mapview:4,ways:3},ride:{where:5,mapview:4,cars:3},bus:{soon:5,arrivals:4,mapview:3,find:0},
 listen:{playing:6,shelf:4,titles:3,feature:1,find:0,topics:0},watch:{feature:5,shelf:4,titles:3,find:0,topics:0},read:{feature:5,titles:4,shelf:3,find:0,topics:0},cook:{feature:5,shelf:4,titles:3,find:0,topics:0}}
function wants(ask:Ask,types:number[],rows?:Block){
 const has=(k:Kind)=>ask.kinds.includes(k),money=types.includes(17),booking=has('calendar')&&/예약|예매/.test(ask.text)
 const feats=new Set<string>()
 const add=(when:unknown,...names:string[])=>{if(when)names.forEach(n=>feats.add(n))}
 add(rows&&(ask.shop||has('cards')&&pictured(rowsOf(rows).map(r=>r[0]),rows.label)),'가')
 add(rows&&(!money||ask.log?.mode),'나');add(has('search'),'다');add(booking,'라','머','사')
 add(has('stats')||has('chart'),'아');add(ask.shop&&!ask.shop.used&&has('list')&&!/장바구니.{0,6}(?:없|빼|제외)/.test(ask.text),'러')
 add(has('checklist'),'차');add(onClock(ask.log?.mode)&&has('timer'),'타');add(ask.log?.mode==='group'&&has('people'),'하');add(ask.plan,'퍼','허');add(ask.plan&&has('calendar'),'라');add(ask.log&&has('field'),'자');add(has('choice')||ask.shop?.meals,'머');add(ask.shop,'거')
 add(rows&&!booking&&!ask.shop&&(money||ask.log?.look||has('field')||/내역|이력|기록/.test(ask.text)),'허');add(has('calendar')&&!booking,'퍼')
 return feats
}
export function pairs(ask:Ask){
 const types=(ask.log||ask.plan)?.types.slice()||typesOf(ask.text+' '+ask.subject)
 if(!types.length&&/예약|예매/.test(ask.text)&&ask.kinds.includes('calendar'))types.push(9,12)
 // Anything sold is looked through like a shop, whatever it is called.
 if(!types.length&&ask.shop)types.push(...ask.shop.used?[3]:ask.shop.meals?[5]:[1,2])
 // Lists of people belong to whoever runs the place, not to a visitor.
 if(!types.length||/손님|고객|회원|명단/.test(ask.text)&&!ask.plan||ask.kinds.some(k=>k==='seats'||k==='camera'&&ask.log?.mode!=='group'))return []
 // Whoever asks for a timer opens on it; elsewhere it waits behind the button.
 if(ask.kinds.includes('timer')&&!onClock(ask.log?.mode)&&(!ask.log||ask.kinds[0]==='timer'||/타이머|스톱워치/.test(ask.text)))return []
 const rowKinds=(['cards','list'] as Kind[]).filter(k=>ask.kinds.includes(k)),rows=rowKinds[0]&&ask.block(rowKinds[0])
 const feats=wants(ask,types,rows),table=rows?rowsOf(rows):[],titles=table.map(r=>r[0])
 const told=table.length>1&&table.every(r=>r[1]),priced=told&&table.every(r=>/^[\d,]+원/.test(r[1]))
 const sums=ask.kinds.includes('stats')?ask.block('stats').items:[]
 const own:PartView[]=['ring','big','streak','trio','notes','today','todo']
 const planned:PartView[]=['today','todo','pack','next','agenda','timeline','dday','days','dates','strip','ledger','find'],timed=table.length>1&&table.every(r=>clockOf(r[1]||'')),dated=table.length>1&&table.every(r=>dueOf(r[1]||'')!=null)
 const full=wholeHome(ask)||wholeShop(ask),mode=ask.log?.mode,unranked=mode==='group'&&noOrder(ask),newer=/^(?:shares|faces|voices|orbit|people|goals|resume|flip|clock|rooms|latest|friends|posts|gallery|hot|topics|threads|gather|meets|mapview|places|spot|where|ways|cars|soon|arrivals|playing|feature|shelf|titles)$/
 // A longer request that names its tools gets no numbers it did not ask for.
 const uncalled=(view:PartView)=>(mode==='words'||mode==='course')&&!!ask.asked?.length&&(/^(?:ring|streak|trio|big)$/.test(view)&&!ask.asked.includes('stats')||/^(?:chart|week)$/.test(view)&&!ask.asked.includes('chart'))
 const fits=(view:PartView)=>(mode?view in suited[mode]&&!uncalled(view)&&!(unranked&&/^(?:shares|voices)$/.test(view)):newer.test(view)?false:ask.plan?planned.includes(view)&&(view!=='pack'||!!ask.plan.pack)&&(view!=='ledger'||!timed)&&(view!=='days'||timed||dated):['pack','next','agenda','timeline','dday'].includes(view)?false:ask.log?view!=='bars'&&view!=='list'&&(!ask.log.look||view!=='days'&&view!=='notes'):!own.includes(view))&&[...job[view]].some(f=>feats.has(f))&&(
  view==='swatch'?titles.length>1&&/립|틴트|섀도|블러셔|네일|매니큐어|염색|물감|페인트|잉크|원단/.test(titles.join())&&new Set(titles.map(shadeOf)).size===titles.length&&titles.every(shadeOf):
  view==='total'?!ask.log||!!mode:view==='goals'||view==='resume'?table.length>0&&table.every(r=>shareOf(r[1]||'')):view==='flip'?told:view==='people'?ask.kinds.includes('field'):view==='ring'?goalOf(sums)!=null:view==='big'?/^(?:[\d.,/]+\D{0,6}|\d+시간 \d+분)$/.test(sums[0]?.split('|')[1]||''):view==='streak'?runOf(sums)>0:view==='trio'?sums.length===3:
  view==='notes'?table.length>2&&told&&types.some(t=>t===25||t===26):
  view==='dday'?dated:view==='next'?timed||dated:view==='agenda'||view==='timeline'?timed:
  view==='market'?priced&&full&&feats.has('가'):view==='cart'?priced:view==='bars'?told&&!!measure(table.map(r=>r[1].split(' · ')[0])):
  // A shop without pictures has better layouts of its own.
  view==='choices'?told&&(!ask.shop||ask.shop.meals):view==='ledger'||view==='list'||view==='ticket'?told:view==='days'?table.length>1:
  // Rows that already say when leave no other times to pick.
  view!=='times'||!table.some(r=>/\d:\d\d/.test(r[1]||'')))
 const kindOf=(view:PartView,second:boolean):Kind|undefined=>rowViews.includes(view)?rowKinds[second&&rowKinds.length>1?1:0]:(['calendar','chart','stats','search','checklist','field','timer','people','choice','map','audio'] as Kind[]).find(k=>ask.kinds.includes(k)&&viewsFor(k).includes(view))
 const near=(h:Home)=>{const i=h.types.findIndex(t=>types.includes(t));return i<0?0:3-i*.5}
 const has=(h:Home,f:string)=>h.feats.includes(f)
 const slots=(area:'main'|'side'):Slot[]=>homes.flatMap(home=>{
  const lent=lends[home.screen];if(!lent)return []
  const form=lent.form&&special.test(lent.form)?lent.form:undefined,mains=form?shapeOf(form).of.filter(v=>v!=='browse'&&allowed(form,v,ask)):lent.main?[lent.main].flat():[]
  return (area==='main'?mains:lent.side||[]).flatMap(view=>{const kind=fits(view)?kindOf(view,area==='side'):undefined;return kind?[{home,view,kind,...(form&&area==='main'?{form}:{})}]:[]})
 })
 // The same rows are never shown twice: a second row part must do another job.
 const numbers=/^(?:ring|big|streak|trio)$/,tasks=/^(?:today|todo|pack)$/
 const together=(m:PartView,s:PartView)=>m!==s&&!(numbers.test(m)&&numbers.test(s))&&!(m==='total'&&s==='trio')&&!(tasks.test(m)&&tasks.test(s))&&(!rowViews.includes(m)||!rowViews.includes(s)||single.test(m)&&s==='cart'||m==='ticket'&&(s==='list'||s==='choices')||(m==='next'||m==='dday')&&s==='days'||m==='resume'&&s==='goals')&&
  !(single.test(m)&&s==='find'&&(!ask.shop||m==='market'))&&!(m==='strip'&&s==='times'&&!!rows)
 const leads=slots('main'),sides=slots('side')
 // What the numbers are good for: a long run of days, a goal within reach.
 const suits=(v:PartView)=>mode?suited[mode][v]||0:ask.plan?v==='pack'||v==='dday'?3:v==='dates'?-1:v==='strip'||v==='next'&&!timed?0:2:!ask.log?0:v==='streak'?runOf(sums)>=5?3:0:v==='notes'?3:v==='ring'||v==='today'?2:v==='week'?-1:1
 const led:Record<string,number>=full?{'choices+times':12,'dates+choices':12,'strip+list':/^(?:clinic|stay|court|tennis|futsal|indoor|badminton|craft|camp|desk|stage|gallery|train|plane)$/.test(sceneFor(ask.text+' '+ask.subject)!)?10:0,'ticket+list':8,'hero+cart':14,'market+cart':groceries(ask.said||ask.text)?18:12,'swatch+cart':13,'grid+find':10,'grid+cart':8}:{}
 const all=leads.flatMap(main=>sides.filter(side=>(app(side.home)!==app(main.home)||main.view==='market'||main.view==='total'&&side.view==='shares')&&together(main.view,side.view)&&
  // Below a banner and its boxes there is room for figures, not for more rows.
  !(main.view==='today'&&rowViews.includes(side.view)&&wholeLog(ask))&&
  // Rows the person asked for first have to be on the home.
  (!rowKinds.includes(ask.kinds[0])||rowViews.includes(main.view)||rowViews.includes(side.view))).map(side=>{
   const met=[...feats].filter(f=>has(main.home,f)||has(side.home,f)).length,fresh=[...feats].some(f=>has(side.home,f)&&!has(main.home,f))
   return {main,side,score:(main.form?9:0)+(mode==='group'?beside[main.view+'+'+side.view]||0:0)+near(main.home)+near(side.home)+met*2+(fresh?1:-1)+(ask.kinds.indexOf(main.kind)===0?1.5:0)-(main.view==='ticket'?3:0)+(full?led[main.view+'+'+side.view]||0:0)+suits(main.view)+(isSocial(mode)||isPlace(mode)||isShow(mode)?side.view==='find'?-2:side.view==='topics'||side.view==='friends'?0:2:0)+((ask.log||ask.plan)&&(ask.asked?.includes(main.kind)||main.view==='agenda'&&ask.asked?.includes('calendar'))?4:0)}
  })).sort((a,b)=>b.score-a.score)
 const out:typeof all=[]
 while(out.length<3){
  const graph=(v:PartView)=>v==='chart'||v==='week'
  const free=all.filter(p=>!out.some(o=>o.main.view===p.main.view||app(o.main.home)===app(p.main.home))),varied=ask.log&&!ask.asked?.includes('chart')?free.filter(p=>!graph(p.main.view)||!out.some(o=>graph(o.main.view))):free
  const left=varied.length?varied:free
  const next=(!full||wholeLog(ask)||wholePlan(ask)||wholeClub(ask)||wholeRoam(ask))&&left.find(p=>!out.some(o=>o.side.view===p.side.view))||left[0]||(wholeHome(ask)&&!rows?all.find(p=>!out.some(o=>o.main.home===p.main.home)):undefined)
  if(!next)break
  if(next.main.form||mode==='group'){out.push(next);continue}
  const list=[next.main.home,...formHomes(next.main.view,ask)],fit=list.filter((h,i)=>!i||near(h)>0||fitting(h,ask)>0),used=out.map(o=>o.main.home)
  const home=inTurn(fit.length>3?fit:list,used,seedOf(telling(ask))+out.length*3,app(next.side.home),ask)||next.main.home,form=lends[home.screen].form
  out.push({...next,main:{...next.main,home,...(form?{form}:{})}})
 }
 // Booking comes before looking at a booking.
 return out.sort((a,b)=>Number(a.main.view==='ticket')-Number(b.main.view==='ticket'))
}

// Which row of friends leaves room for the part above it.
const beside:Record<string,number>={'total+shares':9,'orbit+faces':9,'streak+voices':9,'today+shares':6,'week+voices':6}
const noOrder=(ask:Ask)=>/(?:순위|랭킹|경쟁|비교)(?:은|는|이|가|을|를)?\s*(?:없|빼|말고|제외|싫|안)/.test(ask.said||ask.text)
const onClock=(mode?:Mode)=>mode==='focus'||mode==='group'
// A second shade next to the first, for the card with the waves.
const lighter=(c:string)=>{const [h,s,l]=toHsl(c);return fromHsl(h+20,Math.min(1,s+.08),Math.min(.6,l+.07))}
const dark=(h:Home)=>[1,3,5].reduce((s,i)=>s+parseInt(h.theme.bg.slice(i,i+2),16),0)<330
const about:Partial<Record<PartView,[title:string,reason:string]>>={
 playing:['지금 듣는 것부터 보기','지금 듣는 것을 크게 보여 주고'],feature:['추천 하나 크게 보기','추천하는 것을 크게 보여 주고'],shelf:['표지로 둘러보기','표지를 나란히 보여 주고'],titles:['목록부터 보기','제목과 정보를 차례로 보여 주고'],
 mapview:['지도부터 보기','지도를 크게 보여 주고'],places:['가까운 곳부터 보기','가까운 곳을 차례로 보여 주고'],spot:['한 곳씩 크게 보기','장소를 하나씩 크게 보여 주고'],where:['어디로 갈지 정하기','출발과 도착을 먼저 정하고'],ways:['가는 방법부터 비교하기','걸리는 시간을 나란히 보여 주고'],cars:['택시부터 고르기','택시마다 요금을 비교하고'],soon:['다음 차 크게 보기','가장 먼저 오는 차를 크게 보여 주고'],arrivals:['도착 순서로 보기','곧 오는 차부터 보여 주고'],
 friends:['친구부터 보기','친구들을 맨 위에 두고'],latest:['새 메시지에 바로 답하기','새 메시지를 크게 보여 주고'],rooms:['대화방부터 보기','최근 대화를 순서대로 보여 주고'],posts:['게시물 하나씩 보기','사진을 크게 보여 주고'],gallery:['사진 모아보기','여러 사진을 한눈에 보여 주고'],hot:['인기 글부터 보기','많이 본 글을 순위로 보여 주고'],topics:['주제부터 고르기','관심 있는 주제를 먼저 고르고'],threads:['새 글부터 읽기','올라온 글을 차례로 보여 주고'],gather:['다가오는 모임 크게 보기','가까운 모임을 크게 보여 주고'],meets:['모임 목록부터 보기','모임을 차례로 비교하고'],
 orbit:['타이머부터 시작하기','남은 시간을 별 고리 안에 크게 보여 주고'],people:['보낼 사람부터 고르기','자주 보내는 사람을 먼저 보여 주고'],resume:['듣던 강의 이어서 듣기','듣던 강의를 바로 이어 듣고'],flip:['카드 뒤집어 외우기','단어 카드를 뒤집으며 외우고'],clock:['타이머부터 시작하기','집중 시간을 크게 보여 주고'],
 hero:['추천 하나 크게 보기','추천 상품을 크게 보여 주고'],market:['보면서 바로 담기','상품마다 수량을 바로 정하고'],grid:['사진으로 둘러보기','사진을 두 줄로 놓아 한눈에 고르고'],swatch:['색으로 고르기','색을 크게 펼쳐 비교하고'],
 dates:['날짜부터 고르기','날짜를 먼저 고르고'],strip:['날짜와 목록 함께 보기','날짜를 위에 두고'],choices:['무엇을 할지 고르기','고를 것을 칸으로 나누어 보여 주고'],ticket:['예약을 티켓으로 보기','예약한 내용을 티켓처럼 크게 보여 주고'],
 total:['합계부터 보기','합계를 가장 크게 보여 주고'],chart:['변화를 선으로 보기','변화를 선으로 보여 주고'],week:['요일별로 보기','요일마다 얼마인지 막대로 비교하고'],
 ring:['목표까지 한눈에 보기','목표까지 얼마나 왔는지 동그라미로 보여 주고'],big:['오늘 숫자 크게 보기','지금 숫자를 가장 크게 보여 주고'],streak:['이어 온 날 보기','며칠째 이어 왔는지 보여 주고'],notes:['엽서처럼 넘겨 보기','지난 기록을 엽서처럼 하나씩 넘겨 보고'],today:['오늘 할 일부터 하기','오늘 할 일을 바로 체크하고'],
 pack:['그림과 함께 챙기기','무엇을 챙길지 그림과 함께 보여 주고'],next:['다음 일정 크게 보기','바로 다음 일정을 크게 보여 주고'],agenda:['요일마다 나누어 보기','요일을 고르면 그날 일정을 보여 주고'],dday:['남은 날부터 보기','며칠 남았는지 가장 크게 보여 주고']}
const then:Partial<Record<PartView,string>>={shares:'아래에서 친구들과 공부 시간을 비교해요.',voices:'아래에서 순위를 확인해요.',faces:'아래에서 지금 함께하는 친구를 봐요.',titles:'아래에서 다른 것도 골라요.',playing:'아래에서 바로 재생해요.',mapview:'아래에서 지도로 확인해요.',places:'아래에서 가까운 곳을 비교해요.',where:'아래에서 출발과 도착을 정해요.',ways:'아래에서 가는 방법을 비교해요.',cars:'아래에서 택시를 골라요.',arrivals:'아래에서 도착 시간을 확인해요.',friends:'아래에서 친구를 찾아요.',rooms:'아래에서 대화를 이어 가요.',posts:'아래에서 새 게시물을 봐요.',topics:'아래에서 주제를 골라요.',threads:'아래에서 글을 읽어요.',meets:'아래에서 모임에 참여해요.',goals:'아래에서 목표까지 얼마나 왔는지 확인해요.',clock:'아래에서 바로 집중을 시작해요.',cart:'바로 아래에서 수량을 정해 담아요.',find:'아래에서 바로 검색해요.',list:'아래에서 목록을 비교해요.',choices:'아래에서 바로 골라요.',times:'이어서 시간을 골라요.',ledger:'아래에서 내역을 확인해요.',bars:'항목마다 비교해요.',days:'날짜별로 확인해요.',trio:'아래에서 숫자 세 개를 확인해요.',todo:'아래에서 할 일을 체크해요.',timeline:'시간 순서로 확인해요.'}
function sceneFor(text:string):Part['scene']{
 return /동물\s*병원/.test(text)?'clinic':/(?:반려|강아지|애견|고양이|펫).*(?:미용|그루밍|목욕|유치원|돌봄|호텔)/.test(text)?'pet':/마사지|스파(?:\s|$)|피부\s*관리|에스테틱/.test(text)?'spa':/미용|헤어|이발|바버|네일/.test(text)?'salon':/세차|광택/.test(text)?'wash':/사진관|스튜디오|(?:프로필|증명|가족)\s*사진/.test(text)?'studio':/캠핑|글램핑|야영|카라반/.test(text)?'camp':/기차|열차|KTX|SRT/i.test(text)?'train':/항공|비행기/.test(text)?'plane':/전시|미술관|박물관/.test(text)?'gallery':/스터디|회의실|세미나실/.test(text)?'desk':/카페|찻집/.test(text)?'cafe':/요가|필라테스|스피닝|운동\s*(?:수업|클래스)/.test(text)?'yoga':/병원|진료|치과|의원|검진/.test(text)?'clinic':/식당|맛집|레스토랑|음식/.test(text)?'table':/숙소|펜션|호텔|민박|한옥|여행/.test(text)?'stay':
  /헬스장|피트니스|(?:^|\s)PT(?:\s|$)/i.test(text)?'fitness':/테니스/.test(text)?'tennis':/풋살|축구/.test(text)?'futsal':/배드민턴/.test(text)?'badminton':/농구|체육관/.test(text)?'indoor':
  /테니스|풋살|축구|농구|배드민턴|구장|코트/.test(text)?'court':/영화|공연|연극|뮤지컬|콘서트/.test(text)?'stage':/공방|도예|공예/.test(text)?'craft':'desk'
}
// After the home: pick, check, done. What was picked is kept across these pages,
// and each part says which screen it stands on through its view.
function bookingPages(ask:Ask,month:boolean,look:Block['look']):Page[]{
 const scene=sceneFor(ask.text+' '+ask.subject),rows=(['cards','list'] as Kind[]).find(k=>ask.kinds.includes(k)),noun=ask.noun||ask.subject
 const day=ask.block('calendar'),part=(view:PartView,label:string):Block=>({kind:'calendar',label,items:[],span:'full',part:{view,scene}})
 const go=(label:string,to:string):Block=>({kind:'button',label,items:[to],span:'full',look:look==='print'||look==='bloom'?'plain':look})
 const picker:Block[]=[]
 if(rows){const {look:_,month:__,...list}=ask.block(rows);if(list.items.every(s=>s.includes('|')))picker.push({...list,span:'full',label:noun+' 고르기',part:{view:'choices',tight:true}})}
 return [{name:'예약',blocks:[...picker,part(month||day.month?'month':'slots',scene==='stay'||scene==='camp'?'언제 묵을까요?':'언제가 좋을까요?'),go('예약 내용 확인하기','예약 확인')]},
  {name:'예약 확인',blocks:[part('review','이대로 예약할까요?'),go('예약 확정하기','내 예약')]},
  {name:'내 예약',blocks:[part('mine','내 예약')]}]
}
// Money and learning have a page of their own for what is done there.
const callers=['민지|최근 3만원','지우|최근 1만원','엄마|최근 10만원']
const receivers=(ask:Ask)=>{const rows=ask.kinds.find(k=>k==='list'||k==='cards');return ask.log?.mode==='save'&&rows?ask.block(rows).items.map(s=>s.split('|')[0]+'|'+(s.split('|')[1]||'').split(' · ')[0]):callers}
function moneyPages(ask:Ask,look:Block['look']):Page[]{
 const save=ask.log?.mode==='save',what=save?'저금':'보내기',part=(view:PartView,label:string,items:string[]=[]):Block=>({kind:'field',label,items,span:'full',part:{view,...(save?{past:true}:{}),...(view==='send'?{tight:true}:{})}})
 const go=(label:string,to:string):Block=>({kind:'button',label,items:[to],span:'full',look})
 return [{name:save?'저금하기':'보내기',blocks:[part('send',save?'어디에 모을까요?':'누구에게 보낼까요?',receivers(ask)),go('다음',what+' 확인')]},
  {name:what+' 확인',blocks:[part('sendcheck',save?'이대로 저금할까요?':'이대로 보낼까요?'),go(save?'저금하기':'보내기',what+' 완료')]},
  {name:what+' 완료',blocks:[part('sent',what+' 완료'),go('홈으로 가기','홈 화면')]}]
}
// People talk on pages of their own: a room, a post with its comments, a group.
function socialPages(ask:Ask,home:PartView[]):Page[]{
 const mode=ask.log!.mode!,has=(k:Kind)=>ask.kinds.includes(k),rows=(['list','cards'] as Kind[]).find(has),noun=ask.log!.noun
 const put=(kind:Kind,view:PartView,label:string,more:Partial<Part>={}):Block|false=>{if(!has(kind))return false;const {look:_,month:__,...b}=ask.block(kind);return {...b,span:'full',label,part:{view,...more},items:socialItems(ask,kind,b.items)}}
 const row=(view:PartView,label:string)=>!!rows&&put(rows,view,label),talk=mode==='talk',feed=mode==='feed',meet=mode==='meet'
 const pages:[string,(Block|false)[]][]=[
  [talk?'채팅':feed?'둘러보기':meet?'찾기':'모든 글',[put('search','find',noun+' 검색',{tight:true}),!talk&&!feed&&put('choice','topics',meet?'어떤 모임을 찾나요?':'어떤 글을 볼까요?'),
   row(talk?'rooms':feed?'gallery':meet?'meets':'threads',talk?'모든 대화':feed?'모든 게시물':meet?'모든 모임':'올라온 글')]],
  [talk||feed?'친구':'함께',[put('people','friends','친구',{tight:true,...(feed?{past:true}:{})})]],
  [feed?'올리기':meet?'만들기':talk?'남기기':'글쓰기',[talk?has('field')&&ask.block('field'):put('field','post',feed?'새 게시물':meet?'새 모임 만들기':'새 글 쓰기',{fields:feed?['사진']:meet?['종류','인원']:['주제']})]],
  ['내 모임',[meet&&row('joined','내 모임')]],
  ['모임 보기',[meet&&row('meetup','모임 보기')]],
  [talk?'대화방':meet?'모임 대화':'글 보기',[put('chat',talk||meet?'talk':'comments',talk||meet?'대화방':'댓글',meet?{past:true}:{})]]]
 // Picking a photo is part of posting one, and inviting belongs to the friends.
 for(const [kind,view] of [['photo','post'],['invite','friends']] as [Kind,PartView][]){const page=has(kind)&&pages.find(([,b])=>b.some(x=>x&&x.part?.view===view));if(page)page[1].push(ask.block(kind))}
 const list=pages.map(([name,blocks])=>({name,blocks:blocks.filter((b):b is Block=>!!b)})).filter(p=>p.blocks.length)
 // Anything else that was asked for gets its own page.
 const covered=new Set([...list.flatMap(p=>p.blocks.map(b=>b.kind)),'text','button'])
 for(const kind of ask.kinds)if(!covered.has(kind)){const b=ask.block(kind);list.push({name:b.label.slice(0,28),blocks:[b]})}
 return list
}
// Works to play, read or cook: look through them, keep some, open one.
const using:Record<string,string>={listen:'듣기',watch:'보기',read:'읽기',cook:'요리'}
const useOf=(ask:Ask)=>ask.log!.noun==='웹툰'?'만화':using[ask.log!.mode!]
function showPages(ask:Ask):Page[]{
 const mode=ask.log!.mode!,has=(k:Kind)=>ask.kinds.includes(k),rows=(['list','cards'] as Kind[]).find(has),noun=ask.log!.noun
 const put=(kind:Kind,view:PartView,label:string,more:Partial<Part>={}):Block|false=>{if(!has(kind))return false;const {look:_,month:__,...b}=ask.block(kind);return {...b,span:'full',label,part:{view,...(/^(?:player|reader|recipe)$/.test(view)?{fields:[useOf(ask)]}:{}),...more},items:showItems(ask,kind,b.items)}}
 const row=(view:PartView,label:string)=>!!rows&&put(rows,view,label)
 const pages:[string,(Block|false)[]][]=[['찾기',[put('search','find',noun+' 검색',{tight:true}),put('choice','topics','무엇을 찾나요?'),row('titles','모든 '+noun)]],
  ...(mode==='listen'?[['재생',[put('audio','player','지금 재생 중')]] as [string,(Block|false)[]]]:[]),['보관함',[row('kept','저장한 '+noun)]],
  ...(mode==='listen'?[]:[[mode==='watch'?'작품 보기':mode==='read'?'읽기':'요리하기',[row(mode==='watch'?'player':mode==='read'?'reader':'recipe',noun+' 보기')]] as [string,(Block|false)[]]])]
 const list=pages.map(([name,blocks])=>({name,blocks:blocks.filter((b):b is Block=>!!b)})).filter(p=>p.blocks.length)
 const covered=new Set([...list.flatMap(p=>p.blocks.map(b=>b.kind)),'text','button'])
 for(const kind of ask.kinds)if(!covered.has(kind)){const b=ask.block(kind);list.push({name:b.label.slice(0,28),blocks:[b]})}
 return list
}
function showItems(ask:Ask,kind:Kind,items:string[]){
 const rows=(['list','cards'] as Kind[]).find(k=>ask.kinds.includes(k))
 return kind==='choice'?topicsFrom(rows?ask.block(rows).items:[],ask.log!.topics):items
}
// Getting somewhere: choose, compare, then follow it on a page of its own.
const ground:Record<string,string>={spots:'곳',route:'길',ride:'택시',bus:'버스'}
function placePages(ask:Ask):Page[]{
 const mode=ask.log!.mode!,has=(k:Kind)=>ask.kinds.includes(k),rows=(['list','cards'] as Kind[]).find(has),noun=ask.log!.noun
 const put=(kind:Kind,view:PartView,label:string,more:Partial<Part>={}):Block|false=>{if(!has(kind))return false;const {look:_,month:__,...b}=ask.block(kind);return {...b,span:'full',label,part:{view,...(view==='mapview'||view==='where'?{fields:[ground[mode]]}:{}),...more},items:placeItems(ask,kind,b.items)}}
 const row=(view:PartView,label:string,more?:Partial<Part>)=>!!rows&&put(rows,view,label,more),asks=has('field')?'field':'search'
 const pages:[string,(Block|false)[]][]=mode==='spots'?[
  ['찾기',[put('search','find',noun+' 검색',{tight:true}),put('choice','topics','어떤 곳을 찾나요?'),row('places','가까운 '+noun)]],['지도',[put('map','mapview',noun+' 지도')]],['저장',[row('saved','저장한 곳')]],['장소 보기',[row('spotinfo','장소 보기')]]]:
 mode==='route'?[['길찾기',[put(asks,'where','어디로 갈까요?'),row('ways','가는 방법')]],['지도',[put('map','mapview','지도로 보기')]],['길 안내',[row('guide','길 안내')]]]:
 mode==='ride'?[['부르기',[put(asks,'where','어디로 갈까요?'),row('cars','어떤 택시를 부를까요?',{past:true})]],['지도',[put('map','mapview','지도로 보기')]],['내역',[row('trips','이용 내역')]],['택시 오는 중',[row('called','택시 오는 중')]]]:
 [['도착',[put('search','find',noun+' 검색',{tight:true}),row('arrivals','곧 도착해요')]],['지도',[put('map','mapview',noun+' 위치')]],['노선',[row('stops','노선 보기')]]]
 const list=pages.map(([name,blocks])=>({name,blocks:blocks.filter((b):b is Block=>!!b)})).filter(p=>p.blocks.length)
 const covered=new Set([...list.flatMap(p=>p.blocks.map(b=>b.kind)),'text','button'])
 for(const kind of ask.kinds)if(!covered.has(kind)){const b=ask.block(kind);list.push({name:b.label.slice(0,28),blocks:[b]})}
 return list
}
function placeItems(ask:Ask,kind:Kind,items:string[]){
 const rows=(['list','cards'] as Kind[]).find(k=>ask.kinds.includes(k)),log=ask.log!
 return kind==='map'?log.lines||(rows?ask.block(rows).items.map(s=>s.split('|')[0]):items):kind==='choice'?topicsFrom(rows?ask.block(rows).items:[],log.topics):kind==='field'||kind==='search'&&log.mode==='route'?log.lines||items:items
}
function socialItems(ask:Ask,kind:Kind,items:string[]){
 const rows=(['list','cards'] as Kind[]).find(k=>ask.kinds.includes(k)),log=ask.log!
 if(kind==='people')return log.mode==='feed'&&rows?[...new Set([...ask.block(rows).items.map(s=>(s.split('|')[1]||'').split(' · ')[0]).filter(s=>s&&s.length<7).map(n=>log.friends?.find(f=>f.startsWith(n+'|'))||n),...log.friends||[]])].slice(0,6):log.friends||items
 return kind==='chat'?log.lines||items:kind==='choice'?topicsFrom(rows?ask.block(rows).items:[],log.topics):kind==='field'?['예: '+(rows?ask.block(rows).items[0].split('|')[0]:log.noun)]:items
}
// The other pages of a record or to-do app, in the same parts as its home and
// never in a view the home already uses.
function innerBlock(ask:Ask,kind:Kind,home:PartView[],noun:string):Block|undefined{
 const {look:_,month:__,...block}=ask.block(kind),plan=ask.plan,scene=(ask.log||plan)?.scene
 const put=(view:PartView,label:string,more:Partial<Part>={},items=block.items):Block=>({...block,items,label:label.slice(0,40),span:'full',part:{view,...more}})
 const free=(...l:(PartView|false|undefined)[])=>l.find((v):v is PartView=>!!v&&!home.includes(v))
 const mode=ask.log?.mode
 if(kind==='timer')return put('clock',onClock(mode)?'집중 타이머':block.label)
 if(kind==='cards'&&mode==='words')return put('flip','단어 외우기')
 if(kind==='people'&&mode==='group')return noOrder(ask)?put('faces','함께 공부하는 친구'):put(home.includes('shares')?'voices':'shares','오늘의 공부 순위')
 if(kind==='search'&&ask.log)return put('find',noun+' 검색')
 if(kind==='list'&&mode==='course')return put('lessons','강의 듣기')
 if(kind==='list'&&mode)return mode==='save'?put('goals','적금마다 얼마나 모았나요?'):put('all',mode==='bank'?'거래 내역':'단어장',mode==='bank'?{past:true}:{tight:true})
 if(kind==='field'&&mode==='words')block.label='단어 추가'
 if(kind==='field'){
  const rows=(['list','cards'] as Kind[]).find(k=>ask.kinds.includes(k)),cols=ask.columns||[],fields=[...cols.filter(c=>!c.badge),...cols.filter(c=>c.badge)].map(c=>c.name.trim().slice(0,20)).filter(Boolean)
  return put('write',block.label,{...(plan?{}:{past:true}),...(scene?{scene}:{}),...(fields.length?{fields:fields.slice(0,6)}:{}),...(plan&&ask.kinds.includes('calendar')?{tight:true}:{})},['예: '+(rows?ask.block(rows).items[0].split('|')[0]:noun)])
 }
 if(kind==='list'||kind==='cards')return put('all',ask.log?.look||(plan?noun+' 모아보기':/내역|가계부/.test(noun)?'모든 내역':'모든 '+noun+(ask.log&&noun!=='일기'&&noun!=='메모'?' 기록':'')),ask.log?.look?{tight:true}:plan?{}:{past:true})
 if(kind==='checklist')return put(free('today','todo')||'todo',home.includes('today')?'할 일':'오늘도 하나씩 해요',home.includes('today')?{}:{scene:scene||'streak'})
 if(kind==='calendar'&&plan)return put('planner',/일정$/.test(noun)?noun+' 달력':noun+' 일정',{},[])
 if(kind==='chart')return put(free('week','chart')!,block.label)
 if(kind==='stats'){
  const items=block.items,view=free((mode==='bank'||mode==='save')&&'total',goalOf(items)!=null&&'ring',/^(?:[\d.,/]+\D{0,6}|\d+시간 \d+분)$/.test(items[0]?.split('|')[1]||'')&&items[0].split('|')[1].length<9&&!!scene&&'big',items.length===3&&'trio','total')
  return view&&put(view,view==='trio'?noun+' 한눈에 보기':mode?({bank:'쓸 수 있는 돈',save:'지금까지 모은 돈',words:'오늘 외운 단어',course:'이번 주 강의',focus:block.label,group:'내가 공부한 시간'} as Record<Mode,string>)[mode]:block.label,view==='big'?{scene}:{})
 }
}
const warmer=(c:string)=>{const [h,s,l]=toHsl(c);return [c,fromHsl(h+34,Math.min(1,s+.12),Math.min(.86,l+.1))]}
// Turns one of the first three drafts into a blended home. Every tool the
// draft had stays reachable and nothing outside its list is added.
// Booking homes are shown at the size of the homes they come from.
export const fullSize=(text:string)=>/예약|예매/.test(text)&&!/손님|고객|회원|명단|매출|관리자/.test(text)
const wholeHome=(ask:Ask)=>fullSize(ask.text)&&!ask.shop&&!ask.log&&!ask.plan&&ask.kinds.includes('calendar')
// So are shops whose goods have pictures.
// The two shop homes with rows of pictures are both green; when they meet, the
// second wears the colours of another liked home that shows goods.
const blue=homes.find(h=>h.screen==='sj-app-02')!
// And so are records of one's own days.
const wholeLog=(ask:Ask)=>!ask.shop&&!ask.plan&&(!!ask.log&&(!ask.log.mode||/^(?:bank|save|words|course|focus|group)$/.test(ask.log.mode))||!ask.log&&/가계부|지출|용돈|생활비/.test(ask.text))&&!/예약|예매/.test(ask.text)
const wholePlan=(ask:Ask)=>!!ask.plan&&!ask.shop&&!ask.log&&!/예약|예매/.test(ask.text)
const wholeClub=(ask:Ask)=>isSocial(ask.log?.mode)&&!ask.shop&&!ask.plan
// Places, music, films, news and cooking.
const wholeRoam=(ask:Ask)=>(isPlace(ask.log?.mode)||isShow(ask.log?.mode))&&!ask.shop&&!ask.plan
const wholeShop=(ask:Ask)=>!!ask.shop&&!ask.log&&!ask.plan
// Pages after the home are drawn as large as the home itself.
const tallViews=/^(?:ring|big|slots|month|choices|planner|write|post|send|detail|player|reader|recipe|guide|clock)$/
export const paged=(page:Page):Page=>{
 const parts=page.blocks.filter(b=>b.part),full=page.blocks.filter(b=>b.kind!=='button').length>3||parts.length>1&&parts.some(b=>tallViews.test(b.part!.view))||parts.length<page.blocks.filter(b=>b.kind!=='button').length
 return parts.length?{...page,blocks:page.blocks.map(b=>b.part?{...b,part:{...b.part,page:full?'full' as const:'roomy' as const}}:b)}:page
}
// Drafts that are not blended still get the newer forms: a timer, tasks, rows,
// a graph. The kinds and their content stay as they were.
export function renewPages(v:Variant):Variant{
 const focus=v.pages.some(p=>p.blocks.some(b=>/공부|집중/.test(b.label)))
 const named=v.pages.flatMap(p=>p.blocks).find(b=>(b.kind==='list'||b.kind==='cards')&&b.items.length>1)
 const fresh=(b:Block,page:Page,home:boolean):Block=>{
  if(b.part||b.shop||b.panel||b.month&&!home)return b
  const put=(part:Partial<Part>&{view:PartView},items=b.items):Block=>{const {look:_,...rest}=b;return {...rest,items,span:'full',part}}
  if(b.kind==='timer'&&b.items.length&&b.items.every(s=>/^\d{1,3}\s*분?$/.test(s))&&!page.blocks.some(x=>x.kind==='choice'&&x.items.every(s=>/^\d{1,3}\s*분$/.test(s))))return put({view:'clock'})
  if(b.kind==='checklist'&&b.items.length>1)return put({view:'today',scene:focus?'book':'streak'})
  if(b.kind==='chart'&&b.items.length>2&&b.items.length<8&&b.items.every(s=>/^[^|]{1,3}\|[\d,.]+\D{0,4}$/.test(s)))return put({view:'week'})
  if(b.kind==='field'&&/(?:집중|공부) 기록$/.test(b.label))return put({view:'write',past:true,scene:'book'},['예: 보고서 쓰기'])
  if(b.kind==='field'&&!/수량|배합|금액|코드|검색|횟수|번역|계산/.test(b.label))return put({view:'write',past:true,...(home?{tight:true}:{})},['예: '+(named?.items[0].split('|')[0]||b.label)])
  if(b.kind==='stats'&&b.items.length===3&&b.items.every(s=>/^[^|]{1,7}\|[^|]{1,9}$/.test(s)))return put({view:'trio'})
  if((b.kind==='list'||b.kind==='cards')&&b.items.length>1&&b.items.length<8)return put({view:'all',tight:true})
  if(b.kind==='search'&&page.blocks.some(x=>x.kind==='list'||x.kind==='cards'))return put({view:'find',tight:true})
  return b
 }
 return {...v,pages:v.pages.map((p,i)=>{const page={...p,blocks:p.blocks.map(b=>fresh(b,p,!i))};return i||page.blocks.filter(b=>!['button','text'].includes(b.kind)).every(b=>b.part?.view==='all')?paged(page):page})}
}
// Apps that look through one set of rows and are neither a shop, a diary nor a
// booking open on a liked home as well. Every tool the draft had stays.
const openers=/^(?:list|cards|search|field|photo|calendar|map|choice|checklist|audio)$/
// With `any`, every other app does too: what it is about fills the picture, also
// when no list was asked for. An app made for one tool opens on that tool.
const handy=/^(?:camera|seats|counter|timer|progress|stats|chart|calendar|checklist|people|invite|chat|vote|audio|map)$/
const dressed=(b?:Block):Block|undefined=>{
 if(!b||b.part)return b
 const view=({calendar:'strip',chart:'chart',people:'faces'} as Partial<Record<Kind,PartView>>)[b.kind],{look:_,month:__,...rest}=b
 return view?{...rest,...(b.kind==='calendar'?{items:[]}:{}),span:'full',part:{view}}:b.kind==='counter'?{...b,look:'print'}:b
}
export function openHome(view:Variant,slot:number,ask:Ask,any=false):Variant|undefined{
 // Both row tools asked for: the home takes the one the other pages lack.
 const rowKinds=(['cards','list'] as Kind[]).filter(k=>ask.kinds.includes(k)),kind=any&&ask.kinds[0]==='photo'?'photo' as Kind:rowKinds.find(k=>!view.pages.slice(1).some(p=>p.blocks.some(b=>b.kind===k)))||rowKinds[0]||(any?(ask.kinds[0]==='audio'?'audio':ask.kinds.find(k=>k==='search'||k==='photo'||k==='field'))||ask.kinds[0]:undefined),held=kind==='list'||kind==='cards',source=kind&&ask.block(held?kind:'list'),block=source&&{...source,kind:kind!}
 if(!kind||!block||block.items.length<2)return
 if(!any&&(!ask.log&&!openers.test(ask.kinds[0])||ask.kinds.some(k=>['seats','camera','vote','chat','timer','counter'].includes(k))||/손님|고객|회원|명단|직원|학생|환자|관리자/.test(ask.said||ask.text)))return
 const all=formHomes('browse',ask),first=all.filter(h=>fitting(h,ask)>0),told=all.filter(h=>!first.includes(h)&&shapeOf(lends[h.screen].form!).only),others=all.filter(h=>!first.includes(h)&&!told.includes(h)),seed=seedOf(telling(ask)),used:Home[]=pairs(ask).slice(0,slot).map(p=>p.main.home)
 while(used.length<=slot){const next=inTurn(first,used,seed,undefined,ask)||used.length<2&&inTurn(told,used,seed,undefined,ask)||inTurn(others,used,seed+used.length*5,undefined,ask);if(!next)return;used.push(next)}
 const home=used[slot],form=lends[home.screen].form!,theme=home.theme,shown=ask.hue?inColor(theme,ask.hue,slot===1):theme,own=!!ask.hue||!ask.painted,noun=ask.noun||ask.subject
 const {look:_,month:__,...rows}=block,fresh=renewPages(view),[was,...pages]=fresh.pages.map(p=>({...p,blocks:[...p.blocks]}))
 const main:Block={...rows,span:'full',part:{view:'browse',form,big:true}},rowsAt=()=>pages.find(p=>p.blocks.some(b=>b.kind==='list'||b.kind==='cards'))
 const names=new Set(['홈 화면',was.name,...pages.map(p=>p.name)]),add=(name:string,b:Block)=>{name=name.slice(0,24);while(names.has(name))name+=' 보기';names.add(name);if(pages.length<4)pages.push(paged({name,blocks:[b]}));else pages[pages.length-1].blocks.push(b)}
 if(held&&!rowsAt())add('모아보기',{...rows,span:'full',part:{view:'all',tight:true}})
 for(const b of was.blocks)if(!['text','button',...(held?['list','cards']:[])].includes(b.kind)&&!pages.some(p=>p.blocks.some(x=>x.kind===b.kind)))add(({search:'찾기',field:'기록',calendar:'일정',photo:'사진',map:'지도',choice:'고르기',checklist:'할 일',stats:'통계',chart:'그래프',people:'함께',progress:'진행',audio:'듣기',list:'모아보기',cards:'둘러보기'} as Partial<Record<Kind,string>>)[b.kind]||b.label,b)
 // Narrowing chips stand with the rows they narrow.
 const chips=any&&rowsAt()&&pages.find(p=>p!==rowsAt()&&p.blocks.length===1&&p.blocks[0].kind==='choice'&&ask.columns?.some(c=>c.badge))
 if(chips){pages.splice(pages.indexOf(chips),1);rowsAt()!.blocks.unshift(chips.blocks[0])}
 const near=any?ask.kinds.find((k,i)=>k!==kind&&(i===0&&handy.test(k)||k==='counter')):undefined,tool=near&&dressed(pages.flatMap(p=>p.blocks).find(b=>b.kind===near)),ahead=!!tool&&near===ask.kinds[0]&&near!=='audio'
 const low=tool&&[tool.part?{...tool,part:{...tool.part,page:undefined}}:tool]||[]
 const search=!tool&&ask.kinds.includes('search')&&form!=='seek'?ask.block('search'):undefined,lead=(p:Page)=>p.blocks.find(b=>!['text','button'].includes(b.kind))?.kind,target=ask.kinds.filter(k=>!['list','cards','search'].includes(k)&&(!ask.asked||ask.asked.includes(k))).map(k=>pages.find(p=>lead(p)===k)).find(Boolean)||rowsAt()||pages[0]
 const go:Block={kind:'button',label:ask.step(target,lead(target)||kind),items:[target.name],span:'full',look:'plain'}
 const [title,reason]=shapeOf(form).about!
 return {...fresh,title,reason:reason+' '+(form==='seek'?'찾은 것을 바로 열어 봐요.':search?'아래에서 이름으로도 찾아요.':'아래 버튼으로 다음 일을 이어 가요.'),
  pages:[{...was,blocks:[{kind:'text',label:ask.name,span:'full',items:[]},...(ahead?[...low,go,main]:tool?[main,go,...low]:[main,...(search?[{kind:'search' as const,label:noun+' 검색',items:block.items,span:'full' as const,part:{view:'find' as const,tight:true}}]:[]),go])]},...pages],suggestedDock:lends[home.screen].dock,
  ...(own?{bg:shown.bg,ink:shown.ink,accent:shown.accent,round:parseInt(theme.radius,10),font:'sans' as const,tones:{surface:shown.surface,muted:shown.muted,line:shown.line,onAccent:shown['on-accent']}}:{})}
}
// Apps made for one tool open on that tool: seats, a vote, a timer, a camera, a
// photo to edit. Colours and menu come from a liked home; the other tools that
// were asked for wait on their own pages.
const toolHomes:Partial<Record<HomeForm,[screen:string,dock:Dock]>>={hall:['cinema-01','classic'],desks:['shelter-03','focus'],roomplan:['stage-03','split'],ballot:['choir-02','classic'],leader:['perks-01','stack'],versus:['volunteer-01','island'],
 dial:['pour-01','underline'],nightfall:['night-01','classic'],console:['audio-01','segment'],finder:['scanner-02','ribbon'],reel:['app-01','focus'],instant:['tide-02','underline'],crop:['scanner-02','ribbon'],compare:['tide-03','focus'],darkroom:['orbit-01','classic']}
const editing=/(?:사진|이미지|셀카|인물).{0,8}(?:편집|보정|꾸미|꾸며|수정|합성|자르)|보정\s*(?:앱|어플)|콜라주|사진\s*필터/,shooting=/카메라\s*(?:앱|어플|서비스|$)|셀카\s*(?:앱|어플|$)/,taking=/촬영|찍/
export function toolOf(ask:Ask):[kind:Kind,forms:HomeForm[]]|undefined{
 const said=ask.said||ask.text,has=(k:Kind)=>ask.kinds.includes(k),forms=(kind:Kind,skip?:RegExp)=>formNames.filter(f=>shapeOf(f).tool?.includes(kind)&&!skip?.test(f)),edit=/^(?:crop|compare|darkroom)$/,shoot=/^(?:finder|reel|instant)$/
 if(ask.shop||/손님|고객|회원|명단|직원|관리자/.test(said))return
 if(has('seats'))return ['seats',forms('seats')]
 if(has('vote')&&(ask.kinds[0]==='vote'||/(?:투표|설문|다수결)(?:로|하는|할|를|을)?[^.,]{0,8}(?:앱|어플|서비스|사이트)/.test(said)))return ['vote',forms('vote')]
 if(has('photo')&&editing.test(said))return ['photo',forms('photo',shoot)]
 // A call shows people; only a camera for taking pictures belongs here.
 if((has('camera')||has('photo'))&&(shooting.test(said)||taking.test(said)&&/^(?:camera|photo)$/.test(ask.kinds[0]))&&!/중고|경매|판매|거래/.test(said)&&!has('people')&&!has('invite')&&!has('chat')&&!/화상|통화|면접|회의|방송|라이브|캠|공부|스터디|감시|지켜|홈\s*캠|CCTV/i.test(said))return [has('photo')?'photo':'camera',forms('photo',edit)]
 if(has('timer')&&!onClock(ask.log?.mode)&&!['camera','people','invite','chat'].some(k=>has(k as Kind))&&(ask.kinds[0]==='timer'||/(?:타이머|스톱워치)\s*(?:앱|어플|서비스|$)/.test(said)))return ['timer',forms('timer')]
}
const pageNames:Partial<Record<Kind,string>>={search:'찾기',field:'기록',list:'모아보기',cards:'둘러보기',calendar:'일정',photo:'사진',map:'지도',choice:'고르기',checklist:'할 일',stats:'통계',chart:'그래프',people:'함께',timer:'타이머'}
const nameOf=(b:Block)=>(pageNames[b.kind]||b.label).slice(0,24)
export function toolHome(view:Variant,slot:number,ask:Ask):Variant|undefined{
 const found=toolOf(ask);if(!found)return
 const [kind,forms]=found,told=telling(ask),seed=seedOf(told),turned=forms.map((_,k)=>forms[(seed+k)%forms.length]).sort((a,b)=>Number(!!shapeOf(b).best?.test(told))-Number(!!shapeOf(a).best?.test(told))),form=turned[slot]
 if(!form)return
 const [screen,dock]=toolHomes[form]!,theme=homes.find(h=>h.screen==='sj-'+screen)!.theme,shown=ask.hue?inColor(theme,ask.hue,slot===1):theme,own=!!ask.hue||!ask.painted
 const {look:_,month:__,...block}=ask.block(kind),blank=/^(?:오늘|기록|앱)$/.test(ask.subject),noun=blank?'':ask.noun||ask.subject
 const label=kind==='seats'?'어디에 앉을까요?':kind==='vote'?(/메뉴|음식|점심|저녁|간식/.test(told)?'오늘 뭐 먹을까요?':/여행|장소/.test(told)?'어디로 갈까요?':/날짜|언제/.test(told)?'언제가 좋을까요?':/선거|반장|회장|대표/.test(told)?'누구를 뽑을까요?':'어떤 게 좋을까요?'):
  kind==='timer'?(/요리|레시피/.test(told)?'요리':/운동|수면|낮잠|명상|휴식|공부|독서/.exec(told)?.[0]||noun||'집중')+' 타이머':editing.test(ask.said||ask.text)?'사진 다듬기':/문서|서류|영수증|명함/.exec(told)?.[0]?/문서|서류|영수증|명함/.exec(told)![0]+' 찍기':'오늘의 한 장'
 // Records nobody wrote are no candidates.
 if(kind==='vote'&&block.items.every(s=>/^(?:오늘|지난주|처음).*기록$|번째 후보$/.test(s)))block.items=/선거|반장|회장|대표/.test(told)?['김하늘','이준서','박서연']:['첫 번째 후보','두 번째 후보','세 번째 후보']
 const main:Block={...block,label,span:'full',part:{view:'tool',form,big:true,fields:[(/영화|공연|극장|콘서트|연극|뮤지컬/.exec(told)?.[0]||(kind==='photo'||kind==='camera'?[/강아지|반려|펫|동물/,/음식|맛집|요리/,/식물|꽃|정원/,/여행|풍경|바다/,/문서|서류|영수증|명함|스캔/].map(c=>c.exec(told)?.[0]).find(Boolean):undefined)||noun||kind).slice(0,20)],...(kind==='seats'?{scene:sceneFor(told)}:{})}}
 const fresh=renewPages(view),[was,...rest]=fresh.pages.map(p=>({...p,led:p.blocks.find(b=>!['text','button'].includes(b.kind))?.kind===kind,blocks:p.blocks.filter(b=>b.kind!==kind)})),pages:Page[]=[]
 // A page named after the tool takes the name of what is left on it.
 for(const {led,...p} of rest){const b=p.blocks.find(b=>!['text','button'].includes(b.kind));if(!b)continue;let name=led?nameOf(b):p.name;while(pages.some(q=>q.name===name)||led&&rest.some(q=>!q.led&&q.name===name))name+=' 보기';pages.push({...p,name})}
 const names=new Set(['홈 화면',...pages.map(p=>p.name)])
 for(const p of pages)for(const b of p.blocks)if(b.kind==='button'&&b.items[0]===was.name)b.items=['홈 화면']
 // Rows whose details were asked for have to be readable on the home itself.
 const lead=ask.columns?.length&&(ask.kinds[0]==='list'||ask.kinds[0]==='cards')?ask.kinds[0]:undefined,kept=lead&&{...ask.block(lead),look:undefined,span:'full' as const,part:{view:'all' as const,tight:true}}
 for(const b of was.blocks)if(!['text','button',lead].includes(b.kind)&&!pages.some(p=>p.blocks.some(x=>x.kind===b.kind))){
  let name=nameOf(b)
  while(names.has(name))name+=' 보기';names.add(name)
  if(pages.length<4)pages.push(paged({name,blocks:[b.kind==='list'||b.kind==='cards'?{...b,look:undefined}:b]}));else pages[pages.length-1].blocks.push(b)
 }
 for(const p of pages)p.blocks=p.blocks.filter(b=>b.kind!=='button'||!b.items[0]||names.has(b.items[0]))
 const [title,reason]=shapeOf(form).about!
 return {...fresh,title,tabIcons:undefined,reason:reason+' '+(({seats:'고른 자리를 바로 예약해요.',vote:'아래 버튼으로 바로 투표해요.',timer:'버튼 하나로 시작해요.'} as Partial<Record<Kind,string>>)[kind]||(editing.test(ask.said||ask.text)?'고친 모습을 바로 확인해요.':'아래 버튼으로 바로 찍어요.')),
  pages:[{name:'홈 화면',blocks:[{kind:'text',label:ask.name,span:'full',items:[]},main,...(kept?[kept]:[])]},...pages],suggestedDock:dock,
  ...(own?{bg:shown.bg,ink:shown.ink,accent:shown.accent,round:parseInt(theme.radius,10),font:'sans' as const,tones:{surface:shown.surface,muted:shown.muted,line:shown.line,onAccent:shown['on-accent']}}:{})}
}
export function blendHome(view:Variant,slot:number,ask:Ask):Variant|undefined{
 const chosen=pairs(ask),pair=chosen[slot],view0=view
 if(!pair)return
 const {main,side}=pair,theme=(main.view==='grid'&&!main.form&&chosen.slice(0,slot).some(p=>p.main.view==='market')?blue:(ask.log||ask.plan)&&dark(main.home)&&!dark(side.home)&&chosen.slice(0,slot).some(p=>dark(p.main.home))?side.home:main.home).theme,visit=wholeHome(ask),club=wholeClub(ask)||wholeRoam(ask),diary=wholeLog(ask)||wholePlan(ask)||club,full=visit||diary||wholeShop(ask),shown=full&&ask.hue?inColor(theme,ask.hue,slot===1):theme,own=full&&!!ask.hue||!ask.painted,noun=ask.shop&&!ask.noun&&/^(?:온라인\s*)?(?:쇼핑몰?|구매|거래)(?:\s*앱)?$/.test(ask.subject)?'상품':ask.shop&&!ask.noun&&/^(?:장\s*보기|마트)(?:\s*앱)?$/.test(ask.subject)?'식료품':ask.noun||ask.subject,ware=ask.shop&&wareOf(noun,ask.said||ask.text),spent=/가계부|지출|용돈|생활비/.test(ask.text)
 const plan=ask.plan,past=!plan&&(spent||!ask.kinds.includes('calendar')),booking=/예약|예매/.test(ask.text),log=ask.log
 const stay=booking&&/^(?:stay|camp)$/.test(sceneFor(ask.text+' '+ask.subject)!)
 const span=log&&ask.kinds.includes('stats')?ask.block('stats').items[0].split('|')[0]:''
 const when=/^오늘/.test(span)?'오늘의 '+noun:/^(?:어젯밤|이번 [주달])$/.test(span)?span+' '+noun:noun+' 기록'
 const label:Partial<Record<PartView,string>>={hero:'오늘의 추천',grid:noun+' 둘러보기',market:noun+' 고르기',swatch:'어떤 색이 어울릴까요?',dates:'언제가 좋을까요?',strip:'날짜 고르기',times:stay?'며칠 묵을까요?':'시간 고르기',choices:main.view==='choices'&&booking?(/예매/.test(ask.text)?'무엇을 예매할까요?':'무엇을 예약할까요?'):visit?`바로 ${/예매/.test(ask.text)?'예매':'예약'}할 수 있어요`:noun+' 고르기',
  ticket:'내 예약',...(spent?{total:'쓴 돈'}:{}),cart:full&&main.view!=='market'?'담기':'장바구니 담기',find:noun+' 검색',list:full?(/예매/.test(ask.text)?'예매 가능한 ':'예약 가능한 ')+noun:noun+' 비교하기',ledger:spent?'최근 지출':noun+' 내역',bars:spent?'어디에 많이 썼나요?':noun+' 비교',days:past?'최근 기록':'다가오는 일정',...(log?{ledger:'지난 기록',ring:when,big:when,streak:'꾸준히 하고 있어요',trio:noun+' 한눈에 보기',notes:log.noun==='일기'?'지난 일기':'지난 '+noun+' 기록',today:'오늘도 하나씩 해요',todo:'오늘 할 일',...(log.look?{ledger:log.look,ring:'지금 '+noun,big:'지금 '+noun}:{})}:{}),
  ...(plan?{today:'오늘도 하나씩 해요',todo:'오늘 할 일',pack:plan.pack||noun,next:/마감|남음|남았|D-/.test(ask.kinds.some(k=>k==='list')?ask.block('list').items[0]||'':'')&&!/^(?:기념일|시험)$/.test(noun)?'가장 급한 일':'다음 '+noun,agenda:'이번 주 '+noun,timeline:'시간 순서로 보기',dday:'며칠 남았을까요?',dates:'언제가 궁금해요?',strip:'날짜별로 보기',ledger:noun+' 모아보기',days:'다가오는 '+(noun==='수업'||noun==='근무'?noun:noun==='할 일'?'마감':/일정$/.test(noun)?'일정':entryOf(noun))}:{})}
 const mode=log?.mode,social=isSocial(log?.mode),place=isPlace(log?.mode),show=isShow(log?.mode)
 if(show)Object.assign(label,{playing:'지금 듣는 '+noun,feature:'오늘의 추천',shelf:log!.mode==='listen'?'요즘 많이 듣는 '+noun:log!.mode==='cook'?'오늘 뭐 해 먹을까요?':'새로 나온 '+noun,titles:main.view==='playing'?'이어서 들을 '+noun:log!.mode==='read'&&noun==='뉴스'?'방금 들어온 뉴스':'추천 '+noun,find:noun+' 검색',topics:'무엇을 찾나요?'})
 else if(place)Object.assign(label,{mapview:log!.mode==='bus'?'지금 어디쯤 왔나요?':log!.mode==='spots'?'내 주변 '+noun:'지도로 보기',places:'가까운 '+noun,spot:!/^(?:맛집|장소|카페|빵집)$/.test(noun)?'가장 가까운 '+noun:'오늘 가 볼 만한 곳',where:'어디로 갈까요?',ways:'가는 방법',cars:'어떤 택시를 부를까요?',soon:'가장 먼저 와요',arrivals:'곧 도착해요',find:noun+' 검색',topics:'어떤 곳을 찾나요?'})
 else if(social)Object.assign(label,{friends:log!.mode==='feed'?'친구들 소식':'지금 대화할 수 있는 친구',latest:'새 메시지',rooms:'최근 대화',find:noun+' 검색',posts:'새 게시물',gallery:'오늘의 사진',hot:'지금 많이 보는 글',topics:log!.mode==='meet'?'어떤 모임을 찾나요?':'어떤 글을 볼까요?',threads:'새로 올라온 글',gather:'이번 주 모임',meets:'함께할 모임'})
 else if(mode==='group')Object.assign(label,{total:'내가 공부한 시간',orbit:'집중 타이머',streak:'꾸준히 공부하고 있어요',today:'오늘도 하나씩 해요',week:'이번 주 공부 시간',shares:'오늘의 공부 순위',voices:'오늘의 공부 순위',faces:'지금 함께 공부 중'})
 else if(log?.mode)Object.assign(label,{people:'누구에게 보낼까요?',total:log.mode==='bank'?'쓸 수 있는 돈':'지금까지 모은 돈',flip:'오늘 외울 단어',resume:'이어서 듣기',goals:log.mode==='save'?'적금마다 얼마나 모았나요?':'듣고 있는 강의',clock:'집중 타이머',today:'오늘도 하나씩 해요',todo:noun==='집중'?'오늘 할 일':'오늘 할 공부',
  ledger:log.mode==='bank'?'최근 거래':'최근에 넣은 단어',days:'최근 거래',ring:({save:'목표까지 모은 돈',words:'오늘 외운 단어',course:'이번 주 강의'} as Record<string,string>)[log.mode]||label.ring})
 const make=({kind,view,form}:Slot):Block=>{
  const {look:_,month:__,...block}=ask.block(kind)
  const tones=view==='swatch'?block.items.map(s=>shadeOf(s.split('|')[0])!):view==='ticket'&&full&&ask.hue?warmer(shown.accent):ask.painted?view==='total'&&mode==='group'?[view0.accent,lighter(view0.accent)]:undefined:view==='total'?['#4C4DCA','#8A5FEA']:view==='ticket'?['#FF7D45','#FFB45F']:undefined
  if(view==='people')block.items=receivers(ask)
  if(social)block.items=socialItems(ask,kind,block.items)
  if(place)block.items=placeItems(ask,kind,block.items)
  if(show)block.items=showItems(ask,kind,block.items)
  return {...block,span:'full',label:form&&shapeOf(form).label||label[view]||block.label,part:{view,...(form?{form}:{}),...(form==='trail'&&/반려|강아지|애견|댕댕|펫/.test(telling(ask))?{fields:['강아지']}:{}),...(diary?{big:true,...(view!==main.view&&!club?{...(/^(?:strip|people)$/.test(main.view)?{}:{tight:true}),...(main.form&&!(main.form==='onair'&&view==='goals')||main.view==='ring'&&/^(?:days|goals|ledger)$/.test(view)||main.view==='clock'&&view==='todo'||mode==='group'&&/^(?:today|week|streak)$/.test(main.view)||main.view==='notes'&&view==='todo'||ask.plan&&/^(?:dday|today|agenda|pack)$/.test(main.view)?{fields:['하나']}:{})}:mode==='group'&&view==='today'?{tight:true,fields:['하나']}:{})}:{}),...(visit&&/^(?:dates|choices|ticket|strip|list)$/.test(view)?{big:true,scene:sceneFor(ask.text+' '+ask.subject)}:full&&!visit&&(single.test(view)||view==='cart')?{big:true,...(ware?{fields:[ware]}:{}),...(view==='cart'?main.view==='market'?{}:{tight:true}:(side.view==='find')!==(view==='grid')?{tight:true}:{})}:{}),...(wholeRoam(ask)&&view!==main.view&&main.view!=='topics'&&/^(?:titles|places|ways|cars|arrivals|where)$/.test(view)?{tight:true,...(main.view==='playing'?{fields:['하나']}:{})}:{}),...(view==='clock'&&main.view!=='clock'||view==='topics'&&main.view!=='topics'?{tight:true}:{}),...(view==='friends'&&log?.mode==='feed'?{past:true}:{}),...(view==='mapview'||view==='where'?{fields:[ground[log!.mode!]]}:{}),...(show&&view==='feature'?{fields:[useOf(ask)]}:{}),...(view==='playing'&&main.view!=='playing'?{tight:true}:{}),...(view==='mapview'&&main.view!=='mapview'?{tight:true}:{}),...(tones?{tones}:{}),...(view==='days'&&past?{past}:{}),...(view==='choices'&&main.view!=='choices'||view==='find'&&(ask.shop?.meals||club||full&&main.view==='dates'||/^(?:hero|grid|swatch)$/.test(main.view))?{tight:true}:{}),...(view==='dates'||view==='times'&&stay?{scene:sceneFor(ask.text+' '+ask.subject)}:(log||plan)&&(diary&&!club||/^(?:big|notes|today|pack|next)$/.test(view))?{scene:(log||plan)!.scene}:{}),...(plan&&(view==='dates'||view==='strip')?{tight:true,...(view==='dates'?{scene:plan.scene}:{})}:{})}}
 }
 // The large picture fills the home, unless rows were asked for first.
 const alone=main.form==='seek'&&side.view==='find'||!!main.form&&side.view!=='cart'&&(/^(?:scenery|turntable|score|record|way|recorder)$/.test(main.form)||main.form==='film'&&/^(?:mapview|places)$/.test(side.view))||!!ask.plan&&diary&&main.view==='pack'&&!/^(?:list|cards)$/.test(ask.kinds[0])
 const blocks:Block[]=[{kind:'text',label:ask.name,span:'full',items:[]},make(main),...(alone?[]:[make(side)])]
 const names:Partial<Record<Kind,string>>={search:'검색',chat:'채팅',map:'지도',calendar:booking?'예약':'일정',photo:'사진 기록',field:plan?'추가하기':'기록하기',stats:'통계',chart:'그래프',checklist:'할 일',choice:ask.shop?.meals?'수령':'조건',progress:'진행 상황',
  list:ask.shop?.meals?'주문함':ask.shop?ask.shop.used?'찜':'장바구니':spent?'내역':noun+' 목록',cards:'둘러보기'}
 if(log?.mode)Object.assign(names,({words:{field:'추가',cards:'외우기',list:'단어장'},course:{list:'듣기'},bank:{list:'내역'},save:{list:'목록'},focus:{},group:{people:noOrder(ask)?'친구':'순위',invite:'친구 초대',timer:'타이머'},talk:{},feed:{},board:{},meet:{},spots:{},route:{},ride:{},bus:{},listen:{},watch:{},read:{},cook:{}} as Record<Mode,Partial<Record<Kind,string>>>)[log.mode])
 const pages:Page[]=[],press=full?'plain':view.pages[0].blocks.find(b=>b.kind==='button')?.look||'plain'
 const flow=booking&&ask.kinds.includes('calendar')?bookingPages(ask,slot===1,press):[]
 const money=(mode==='bank'||mode==='save')&&ask.kinds.includes('field')?moneyPages(ask,press):[]
 const inner=!booking&&!ask.shop&&!!(log||plan||spent),paired=inner&&ask.kinds.includes('stats')&&ask.kinds.includes('chart')
 const others=(skip:Kind[],most:number)=>{
  const list:Page[]=[]
  for(const kind of ask.kinds){
   if(skip.includes(kind)&&!(paired&&kind===main.kind)&&!(mode==='course'&&kind==='list'))continue
   if(money.length&&kind==='field')continue
   const block=inner&&innerBlock(ask,kind,[main.view,side.view],noun)||ask.block(kind)
   // Numbers and their graph read as one page.
   const mate=paired&&(kind==='stats'||kind==='chart')&&list.find(p=>p.blocks.some(b=>b.kind==='stats'||b.kind==='chart'))
   if(mate){mate.name=names.stats!;if(kind==='stats')mate.blocks.unshift(block);else mate.blocks.push(block);continue}
   const room=mode==='group'&&kind==='invite'&&list.find(p=>p.blocks.some(b=>b.kind==='people'))
   if(room){room.blocks.push(block);continue}
   if(list.length===most)list[list.length-1].blocks.push(block)
   else list.push({name:(names[kind]||block.label).slice(0,28),blocks:mode==='course'&&kind==='search'&&block.part?[block,{...ask.block('list'),look:undefined,label:'듣고 있는 강의',span:'full' as const,part:{view:'goals' as const}}]:[block]})
  }
  return list
 }
 const sale=ask.shop&&!flow.length?shopPages({...ask,noun,used:ask.shop.used,meals:ask.shop.meals,look:press},'홈 화면',others):undefined
 pages.push(...show?showPages(ask):place?placePages(ask):social?socialPages(ask,[main.view,side.view]):sale||others(flow.length?['calendar',...flow[0].blocks.map(b=>b.kind),...(main.kind==='calendar'?[]:[main.kind])]:main.kind==='calendar'?[]:[main.kind],flow.length?2:4))
 // Five places fit the menu; small extra tools move in with the figures.
 const figures=mode&&!social&&!place&&!show&&pages.find(p=>p.blocks.some(b=>b.kind==='stats'))
 for(let k=pages.length-1;figures&&k>=0&&pages.length+(money.length?1:0)>4;k--)if(pages[k]!==figures&&pages[k].blocks.every(b=>['progress','counter','checklist','choice'].includes(b.kind))&&figures.blocks.length<4)figures.blocks.push(...pages.splice(k,1)[0].blocks)
 if(money.length)pages.unshift(...money)
 if(flow.length){pages.unshift(...flow.slice(0,2));pages.push(flow[2])}
 const seen=new Set(['홈 화면'])
 for(const p of pages){while(seen.has(p.name))p.name+=' 보기';seen.add(p.name)}
 // The cart brings its own button. Elsewhere lead on to what is not here yet.
 const home=[main.kind,side.kind]
 const next=(log||plan||ask.shop?.meals?((log||plan?['timer','field']:['list']) as Kind[]).find(k=>ask.kinds.includes(k)):undefined)||(flow.length?'calendar':undefined)||ask.kinds.find(k=>!home.includes(k)&&pages.some(p=>p.blocks.some(b=>b.kind===k)))||(booking?'calendar':plan?pages[0]?.blocks[0].kind:undefined)
 const target=place||show?pages[0]:social?pages.find(p=>p.blocks.some(b=>b.kind==='field'||mode==='talk'&&b.part?.view==='friends')):sale?.[0]||money[0]||mode==='focus'&&[main.view,side.view].includes('clock')&&pages.find(p=>p.blocks.some(b=>b.kind==='checklist'&&main.kind!=='checklist'||b.kind==='chart'&&main.kind==='checklist'))||mode==='course'&&pages.find(p=>p.blocks.some(b=>b.part?.view==='lessons'))||mode==='words'&&pages.find(p=>p.blocks.some(b=>b.kind===(main.view==='flip'?'field':'cards')))||next&&pages.find(p=>p.blocks.some(b=>b.kind===next))
 // A long list may run on below the fold; the button may not.
 const early=!diary&&(main.view==='ticket'||main.view==='chart'&&side.view==='choices'||main.view==='today'||main.view!=='strip'&&['list','ledger','bars','days','todo','timeline','goals','rooms','posts','threads','meets','topics','places','ways','cars','arrivals','mapview','titles'].includes(side.view)||main.view==='pack'||main.view==='agenda')
 // On the shelf every picture leads on, so the search goes on top instead.
 const shelf=!!sale&&full&&main.view==='grid'&&side.view==='find'&&!alone
 if(shelf)blocks.splice(1,2,blocks[2],blocks[1])
 if(target&&!shelf&&side.view!=='cart'&&main.view!=='clock'&&main.view!=='orbit'&&side.view!=='clock')blocks.splice(early?2:blocks.length,0,{kind:'button',span:'full',look:press,items:[target.name],label:show?noun+' 모두 보기':place?({spots:'가까운 곳 모두 보기',route:'길찾기 시작하기',ride:'택시 부르기',bus:'도착 정보 모두 보기'} as Record<string,string>)[mode!]:social?({talk:'새 대화 시작하기',feed:'게시물 올리기',board:'글쓰기',meet:'모임 만들기'} as Record<string,string>)[mode!]:money.length?target.name:mode==='course'?'이어서 듣기':mode==='words'?target.name==='외우기'?'단어 외우기':'단어 추가하기':onClock(mode)?target.blocks.some(b=>b.kind==='timer')?'집중 시작하기':target.blocks.some(b=>b.kind==='checklist')?noun==='집중'?'오늘 할 일 보기':'오늘 할 공부 보기':'이번 주 그래프 보기':sale?(ask.shop!.meals?'메뉴':'상품')+' 자세히 보기':next==='calendar'&&booking?(full&&/예매/.test(ask.text)?'예매하기':'예약하기'):next==='list'&&ask.shop&&!ask.shop.meals?(ask.shop.used?'찜한 상품 보기':'장바구니 보기'):ask.step(target,next!)})
 const tabIcons:Record<string,string>={}
 if(flow.length)tabIcons['예약']='calendar'
 for(const p of pages){const icon=({'찜':'heart','장바구니':'bag','내 예약':'bookmark',...(log?.mode?{'보내기':'send','저금하기':'plus','외우기':'book','듣기':'book','내역':'list','추가':'plus','채팅':'chat','둘러보기':'search','찾기':'search','모든 글':'list','친구':'user','올리기':'plus','만들기':'plus','글쓰기':'edit','내 모임':'bookmark','지도':'map','저장':'bookmark','길찾기':'compass','부르기':'send','도착':'timer','재생':'play','보관함':'bookmark'}:{})} as Record<string,string>)[p.name];if(icon)tabIcons[p.name]=icon}
 const [title,reason]=main.form&&shapeOf(main.form).about||about[main.view]!
 const dock=lends[main.home.screen].dock
 return {...view,title,reason:reason+' '+(shelf?'위에서 이름으로도 찾아요.':main.view==='market'?'아래에서 합계를 보고 주문해요.':stay&&side.view==='times'?'이어서 며칠 묵을지 골라요.':alone?main.form==='seek'?'찾은 것을 바로 열어 봐요.':main.form?'아래 버튼으로 모두 볼 수 있어요.':'챙긴 것은 바로 표시해요.':then[side.view]),pages:[{name:'홈 화면',blocks},...pages.map(paged)],...(dock?{suggestedDock:dock}:{}),
  ...(own?{bg:shown.bg,ink:shown.ink,accent:shown.accent,round:parseInt(theme.radius,10),font:'sans' as const,tones:{surface:shown.surface,muted:shown.muted,line:shown.line,onAccent:shown['on-accent']}}:{}),
  ...(Object.keys(tabIcons).length?{tabIcons}:{tabIcons:undefined})}
}
