import {exchangeDesign} from './exchange'
import {productBrief,readProductBrief} from './productBrief'
import {deviceIntent,featureCues,lifeOf,moody,repairDirection,twinOf} from './local'
import {fullSize} from './blend'
import {groceries,sellsAnything} from './goods'
import {pictured} from './artCues'
import {colorWord} from './looks'
import {askedOf,ideaOf,looksOf} from './brief'
import {readClauses,wanted} from './exclusions'
import type {Detail} from './records'
import {validDesign,type Design,type Variant,type Kind,type Block} from './schema'

export const tools={
 seats:'빈자리·좌석 배치도',camera:'카메라',timer:'타이머',people:'참여자',invite:'초대',
 list:'목록',cards:'카드 비교',stats:'통계 요약',chart:'그래프',checklist:'체크리스트',
 field:'메모 입력',choice:'옵션 선택',chat:'채팅',map:'지도',calendar:'달력',search:'검색',
 counter:'수량 조절',photo:'사진 첨부',audio:'오디오',vote:'투표',progress:'진행률'
} satisfies Partial<Record<Kind,string>>
export type Tool=keyof typeof tools
export const toolKeys=Object.keys(tools) as Tool[]
export type StudioPlan={purpose:string;audience:string;subject:string;style:string;required:Tool[];excluded:Tool[];examples:string[];details:Detail[];unsupported:string[]}
export type Review={best:number;notes:{slot:number;reason:string;promote:Tool|'keep'}[]}
export type Guidance={best:number;summary:string;ai:boolean}
const isTool=(v:unknown):v is Tool=>typeof v==='string'&&Object.hasOwn(tools,v)
const line=(v:unknown,n:number)=>typeof v==='string'&&!!v.trim()&&[...v].length<=n&&!v.includes('|')
// Details need rows to live on.
export const carriers:Tool[]=['list','cards','search']
export function isDetail(d:any):d is Detail{
 return !!d&&line(d.name,10)&&typeof d.badge==='boolean'&&Array.isArray(d.values)&&d.values.length===3&&d.values.every((v:unknown)=>line(v,16))
}
export function carry(p:StudioPlan):StudioPlan{
 if(!p.details.length||p.required.some(k=>carriers.includes(k)))return p
 return p.excluded.includes('list')||p.required.length>=12?p:{...p,required:[...p.required,'list']}
}
export function isPlan(p:any):p is StudioPlan{
 if(!p||!line(p.purpose,100)||!line(p.subject,12)||!line(p.audience,32)||typeof p.style!=='string'||p.style.length>60)return false
 if(!Array.isArray(p.required)||!Array.isArray(p.excluded)||!p.required.length||p.required.length>12)return false
 const keys=[...p.required,...p.excluded]
 if(!Array.isArray(p.details)||p.details.length>3||!p.details.every(isDetail)||p.details.filter((d:Detail)=>d.badge).length>1||
  new Set(p.details.map((d:Detail)=>d.name.trim())).size!==p.details.length||p.details.length&&!p.required.some((k:Tool)=>carriers.includes(k)))return false
 return keys.every(isTool)&&new Set(keys).size===keys.length&&Array.isArray(p.examples)&&p.examples.length===3&&
  new Set(p.examples).size===3&&Array.isArray(p.unsupported)&&p.unsupported.length<=6&&[...p.examples,...p.unsupported].every(s=>line(s,32))
}
export function isReview(v:any,p:StudioPlan,count=3):v is Review{
 return Number.isInteger(v?.best)&&v.best>=1&&v.best<=count&&Array.isArray(v.notes)&&v.notes.length===count&&
  v.notes.every((n:Review['notes'][number],i:number)=>n?.slot===i+1&&line(n.reason,100)&&(n.promote==='keep'||p.required.includes(n.promote)))
}
// An AI plan names what the request says. A known kind of app also needs the
// tools and details its pages are made of, so they are added before the plan
// is shown and can still be taken out there. What was ruled out stays out.
const exact=/^(?:route|ride|bus|words)$/
const general=/추천|음악|노래|채팅|메신저|영화|드라마|뉴스|소식|웹툰|만화|책|단어|외우기|적금|은행|지도|길|택시|버스|지하철|찾아\s*(?:주는|보는)?|찾기|찾는|검색|보기|보는|듣기|듣는|읽기|읽는|부르는|호출|도착|스트리밍|공유|간단한|편하게|예쁜|나만의|우리|내|주변|근처|가까운|동네|요리|레시피|영상|모바일|앱|어플(?:리케이션)?|서비스|플랫폼|만들어\s*(?:줘|주세요)|만들고\s*싶어요?|하는|있는|같은|을|를|은|는|이|가|의|[\s.,!?]/g
// A colour the AI made up is not one somebody asked for. Sizes and rows of a
// booking left without details come from the request itself.
function asSaid(p:StudioPlan,text:string):StudioPlan{
 const said=text.toLowerCase(),cue=new RegExp(colorWord.source+'|'+moody.source,'i')
 const style=p.style.split(/\s+/).filter(w=>{const hit=cue.exec(w);return !hit||said.includes(hit[0].toLowerCase())}).join(' ').replace(/^[\s,·]+|[\s,·]+$/g,'')
 const mine=p.details.length?undefined:devicePlan(text)
 const next={...p,style,...(mine?.details.length&&p.required.some(k=>carriers.includes(k))?{examples:mine.examples,details:mine.details}:{})}
 return isPlan(next)?next:p
}
export function complete(p:StudioPlan,text:string):StudioPlan{
 text=productBrief(text)
 if(fullSize(ideaOf(text)))return asSaid(p,text)
 if(p.required.some(k=>k==='seats'||k==='camera'))return p
 // Where nothing in particular is sold, goods without a picture give way to
 // samples that have one. A shop that names its goods keeps the AI's.
 if(sellsAnything(wanted(ideaOf(text)))&&!pictured(p.examples,'')){
  const own=devicePlan(text),next={...p,examples:own.examples,details:p.required.some(k=>carriers.includes(k))?own.details:[]}
  return isPlan(next)?next:p
 }
 // Shopping for groceries needs goods with a price to pick from, not a memo.
 if(groceries(ideaOf(text))){
  const own=devicePlan(text),named=ideaOf(text).replace(/장\s*보기|식료품|온라인|마트|배달|주문/g,'').replace(general,'').length>1,priced=p.details.some(d=>d.values.every(v=>/\d원$/.test(v.trim())))
  const required=[...new Set([...own.required,...p.required])].filter(k=>!p.excluded.includes(k)&&!['checklist','counter'].includes(k)).slice(0,12)
  const next={...p,required,...(named&&priced?{}:{details:own.details}),...(named?{}:{examples:own.examples,details:own.details})}
  return isPlan(next)?next:p
 }
 const life=lifeOf(text,p.purpose)
 if(!life)return p
 const twin=twinOf(life,ideaOf(text)),own=devicePlan(text),out=new Set([...p.excluded,...own.excluded])
 const known=lifeOf(text,'')?own.required:life.kinds.filter(isTool)
 const required=[...new Set([...known,...p.required])].filter(k=>!out.has(k)&&(k!==twin||out.has(k==='cards'?'list':'cards'))).slice(0,12)
 if(!required.length)return p
 const rows=(life.rows?.columns||[]).filter(isDetail)
 const named=wanted(ideaOf(text)).replaceAll(life.noun,'').replace(general,'').length>1
 // A request that names nothing in particular gets samples that fit together.
 const swap=!named||exact.test(life.mode||'')
 const more=p.details.length>1?[]:rows.slice(1).filter(d=>!p.details.some(x=>x.name.trim()===d.name))
 const next={...p,required,excluded:[...out],examples:swap?life.examples.slice(0,3):p.examples,details:swap?rows.slice(0,3):[...p.details,...more].slice(0,3)}
 if(!required.some(k=>carriers.includes(k)))next.details=[]
 return isPlan(next)?next:p
}
export function devicePlan(brief:string):StudioPlan{
 const product=readProductBrief(brief)
 const text=askedOf(product.text)
 const exchange=exchangeDesign(text,1)
 if(exchange){
  const variant=exchange.variants[0]
  const examples=variant.pages[0].blocks.find(b=>b.kind==='cards')!.items.slice(0,3).map(row=>row.split('|')[0])
  return {purpose:exchange.name+'에서 보유·희망 굿즈를 등록하고 교환 상대를 찾기',subject:exchange.name.slice(0,12),audience:'굿즈 교환 사용자',style:'',required:snapshot(variant,0).tools,excluded:[],examples,details:[],unsupported:['실제 자동 매칭과 채팅 연동']}
 }
 const {topic,relevant,blocked}=deviceIntent(text,product.purpose)
 const excluded=[...new Set([...readClauses(text,featureCues).excluded,...[...blocked].filter(k=>featureCues[k]?.test(text))])].filter(isTool)
 const required=relevant.filter(isTool).filter(k=>!excluded.includes(k)).slice(0,12)
 const subject=topic.subject.slice(0,12).replaceAll('|','')||'오늘'
 const examples=[...new Set([...topic.examples,...[1,2,3].map(n=>subject+' '+n)].map(s=>s.split('|')[0].trim().slice(0,32)).filter(Boolean))].slice(0,3)
 const style=text.match(/#[a-fA-F0-9]{6}|(?:분홍|주황|살구|하늘|연두|청록|녹|오렌지|빨강|노랑|파랑)색|파란색?|블루|민트|핑크|노란색?|보라|초록|빨간색?|다크|화이트|검정|고딕|명조|미니멀|깔끔|심플|파스텔|쨍하지|얌전|차분|은은|따뜻|귀여운|세리프|모노톤|고정폭|네온|각진|둥근|\b(?:sans(?:-serif)?|serif|monospace|mono|dark|light|blue|green|teal|pink|purple|warm|soft|simple|black|white)\b/gi)?.join(' ')||''
 // An amount written into every sample is a detail of its own.
 const amounts=examples.map(s=>/^(.+?)\s+([\d,]+원)$/.exec(s))
 const priced=amounts.every(Boolean)&&new Set(amounts.map(m=>m![1])).size===3
 const found=(topic.rows?.columns||[]).filter(d=>!priced||!d.values.every(v=>/원$/.test(v)))
 const details=[...(priced?[{name:'금액',values:amounts.map(m=>m![2]),badge:false}]:[]),...found].filter(isDetail).slice(0,3)
 return carry({purpose:(product.purpose||text).slice(0,100).replaceAll('|',' ').trim(),subject,audience:text.match(/대학생|직장인|어린이|청소년|초등학생|시니어/)?.[0]||'일반 사용자',
  required,excluded,examples:priced?amounts.map(m=>m![1]):examples,details,style:[style,...looksOf(brief)].filter(Boolean).join(' ').slice(0,60),unsupported:[]})
}
export function snapshot(v:Variant,i:number){
 const first=v.pages[0].blocks
 return {slot:i+1,lead:v.title,home:first.map(b=>b.kind).filter(isTool),
  tools:[...new Set(v.pages.flatMap(s=>s.blocks.map(b=>b.kind).filter(isTool)))],
  labels:first.map(b=>b.label.slice(0,32)),
  rows:(first.find(b=>carriers.includes(b.kind as Tool))?.items||[]).slice(0,3).map(s=>s.split('|').filter(Boolean).join(' · ').slice(0,90))}
}
const shows=(blocks:Block[],p:StudioPlan)=>blocks.some(b=>carriers.includes(b.kind as Tool)&&
 p.examples.every((_,i)=>{const cells=b.items[i]?.split('|').slice(1).join('|')||'';return p.details.every(d=>cells.includes(d.values[i].trim()))}))
export function matches(v:Variant,p:StudioPlan){
 const {tools,home}=snapshot(v,0)
 return p.required.every(k=>tools.includes(k))&&tools.every(k=>p.required.includes(k)&&!p.excluded.includes(k))&&
  (p.required[0]!=='seats'||home[0]==='seats')&&
  // Requested details must be readable, on the home when the rows come first.
  (!p.details.length||shows(carriers.includes(p.required[0])?v.pages[0].blocks:v.pages.flatMap(s=>s.blocks),p))
}
// Replace only rejected slots. The reviewer cannot add a tool or start a second request.
export function finish(text:string,p:StudioPlan,draft:Design,review?:Review){
 const fixes:Partial<Record<number,Tool>>={}
 const cards=draft.variants.map(snapshot)
 draft.variants.forEach((v,i)=>{
  const move=review?.notes[i]?.promote
  if(!matches(v,p))fixes[i]=p.required[0]
  else if(move&&move!=='keep'&&p.required.includes(move)&&cards[i].home[0]!==move&&p.required[0]!=='seats')fixes[i]=move
 })
 // Keep an approved domain-specific flow intact during an optional review.
 const exchange=exchangeDesign(productBrief(text),draft.variants.length)
 if(exchange&&draft.variants.every((v,i)=>v.title===exchange.variants[i].title&&matches(v,p))&&validDesign(draft,undefined,draft.variants.length)){
  return {design:draft,best:review?review.best-1:0,count:0}
 }
 const count=Object.keys(fixes).length
 const variants=draft.variants.map((v,i)=>{
  if(fixes[i])return repairDirection(text,p,draft,i,fixes[i])
  const reason=review?.notes[i]?.reason
  return reason?{...v,reason}:v
 })
 const design={...draft,variants}
 if(!validDesign(design,undefined,variants.length)||variants.some(v=>!matches(v,p)))throw Error('invalid design')
 const rank=(v:Variant)=>snapshot(v,0).home.reduce((s,k,i)=>s+(p.required.length-p.required.indexOf(k))/(i+1),0)
 const best=review?review.best-1:variants.reduce((a,v,i)=>rank(v)>rank(variants[a])?i:a,0)
 return {design,best,count}
}

export type Mix={base:number;menu:number;palette:number}
export function parseMix(text:string,total:number):Partial<Mix>{
 const mix:Partial<Mix>={}
 const parts=text.split(/(?<!\d)(?=\d+\s*번)/)
 for(const part of parts){
  const n=part.match(/^(\d+)\s*번/)
  if(!n||+n[1]<1||+n[1]>total)continue
  const i=+n[1]-1
  if(/하단|메뉴|탭바|내비|네비/.test(part))mix.menu=i
  if(/색|컬러|팔레트/.test(part))mix.palette=i
  if(/배치|구성|기본|레이아웃|유지|기준/.test(part)||!/(하단|메뉴|탭바|내비|네비|색|컬러|팔레트)/.test(part))mix.base=i
 }
 return mix
}
export function mixDesign(d:Design,{base,menu,palette}:Mix):Design{
 const {nav,dock,suggestedDock}=d.variants[menu]
 const {bg,ink,accent,tones}=d.variants[palette]
 const v={...d.variants[base],nav,dock,suggestedDock,bg,ink,accent,tones,
  title:(base+1)+'번 기반 조합',reason:(base+1)+'번 화면 구성에 '+(menu+1)+'번 메뉴와 '+(palette+1)+'번 색상을 적용했어요.'}
 return {...d,variants:[...d.variants,v]}
}
