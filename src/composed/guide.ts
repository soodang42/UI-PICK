import {deviceIntent,featureCues,repairDirection} from './local'
import {readClauses} from './exclusions'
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
export function isReview(v:any,p:StudioPlan):v is Review{
 return Number.isInteger(v?.best)&&v.best>=1&&v.best<=9&&Array.isArray(v.notes)&&v.notes.length===9&&
  v.notes.every((n:Review['notes'][number],i:number)=>n?.slot===i+1&&line(n.reason,100)&&(n.promote==='keep'||p.required.includes(n.promote)))
}
export function devicePlan(text:string):StudioPlan{
 const {topic,relevant,blocked}=deviceIntent(text)
 const excluded=[...new Set([...readClauses(text,featureCues).excluded,...[...blocked].filter(k=>featureCues[k]?.test(text))])].filter(isTool)
 const required=relevant.filter(isTool).filter(k=>!excluded.includes(k)).slice(0,12)
 const subject=topic.subject.slice(0,12).replaceAll('|','')||'오늘'
 const examples=[...new Set([...topic.examples,...[1,2,3].map(n=>subject+' '+n)].map(s=>s.split('|')[0].trim().slice(0,32)).filter(Boolean))].slice(0,3)
 const style=text.match(/#[a-fA-F0-9]{6}|파란색?|블루|민트|핑크|노란색?|보라|초록|빨간색?|다크|화이트|검정|고딕|명조|미니멀|깔끔|심플|파스텔|따뜻|귀여운|세리프|모노톤|고정폭|네온|각진|둥근|\b(?:sans(?:-serif)?|serif|monospace|mono|dark|light|blue|green|teal|pink|purple|warm|soft|simple|black|white)\b/gi)?.join(' ').slice(0,60)||''
 // An amount written into every sample is a detail of its own.
 const amounts=examples.map(s=>/^(.+?)\s+([\d,]+원)$/.exec(s))
 const priced=amounts.every(Boolean)&&new Set(amounts.map(m=>m![1])).size===3
 const found=(topic.rows?.columns||[]).filter(d=>!priced||!d.values.every(v=>/원$/.test(v)))
 const details=[...(priced?[{name:'금액',values:amounts.map(m=>m![2]),badge:false}]:[]),...found].filter(isDetail).slice(0,3)
 return carry({purpose:text.slice(0,100).replaceAll('|',' ').trim(),subject,audience:text.match(/대학생|직장인|어린이|청소년|초등학생|시니어/)?.[0]||'일반 사용자',
  required,excluded,examples:priced?amounts.map(m=>m![1]):examples,details,style,unsupported:[]})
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
 const count=Object.keys(fixes).length
 const variants=draft.variants.map((v,i)=>{
  if(fixes[i])return repairDirection(text,p,draft,i,fixes[i])
  const reason=review?.notes[i]?.reason
  return reason?{...v,reason}:v
 })
 const design={...draft,variants}
 if(!validDesign(design,undefined,9)||variants.some(v=>!matches(v,p)))throw Error('invalid design')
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
