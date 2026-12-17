import type {Project,Taste} from '../types'

export const fonts=['Pretendard','Batang','Malgun Gothic']
export const motions=['없음','페이드','슬라이드','확대']
export const fontName=(name:string)=>({Pretendard:'고딕',Batang:'명조','Malgun Gothic':'맑은 고딕'}[name]??'고딕')
export const motionName=(name:string)=>({없음:'바로 표시',페이드:'서서히',슬라이드:'밀어 올리기',확대:'커지기'}[name]??'바로 표시')

export const designs=[
  ['맑은 블루','#2852dd','Pretendard',24,14,'cards','슬라이드'],
  ['정원 수첩','#216353','Batang',0,22,'list','페이드'],
  ['라일락','#7844bd','Pretendard',12,22,'cards','페이드'],
  ['잉크 블랙','#262939','Malgun Gothic',0,8,'list','없음'],
  ['오렌지 소다','#bc4125','Pretendard',24,14,'cards','확대'],
  ['바다 일지','#086877','Batang',12,14,'list','슬라이드'],
  ['로즈 버드','#ae3764','Batang',24,22,'cards','페이드'],
  ['올리브','#566527','Malgun Gothic',12,8,'list','없음']
] as const
export function starterStyles(large:boolean):Entry[] {
  return designs.map(([name,color,font,radius,spacing,structure,motion])=>({
    name,taste:{color,font,radius,spacing,structure,motion,large} as Taste
  }))
}

export function cleanTaste(raw:unknown):Taste|undefined{
  if(!raw||typeof raw!=='object')return
  const {color,font,radius,spacing,structure,motion,large}=raw as Taste
  if(typeof color!=='string'||!/^#[0-9a-f]{6}$/i.test(color)||!fonts.includes(font)||
    !Number.isInteger(radius)||radius<0||radius>28||!Number.isInteger(spacing)||spacing<8||spacing>24||
    !['cards','list'].includes(structure)||!motions.includes(motion)||typeof large!=='boolean')return
  return {color,font,radius,spacing,structure,motion,large}
}
export function describeTaste(t:Taste){
  const tone=designs.find(s=>s[1]===t.color.toLowerCase())?.[0]??'직접 고른 색'
  return [tone+' '+t.color,fontName(t.font)+(t.large?' 큰 글자':''),
    t.radius===0?'각진 모서리':t.radius<20?'살짝 둥근 모서리':'둥근 모서리',
    t.spacing<12?'좁은 간격':t.spacing<19?'보통 간격':'넉넉한 간격',
    t.structure==='cards'?'카드형':'목록형',motionName(t.motion)].join(' · ')
}

export type Entry={name:string;taste:Taste}
export type Choice='first'|'second'|'both'|'neither'|'skip'
export const traits={color:'색상',font:'글꼴',radius:'모서리',spacing:'여백',structure:'구성',motion:'움직임'}
// Keep the incumbent on a tie. A rejection withdraws earlier votes for these
// two designs. A skip leaves earlier choices intact. No round is persisted.
export function compare(entries:Entry[],votes:Choice[]){
  let next=2,pair=entries.slice(0,2),selected:Entry[]=[]
  for(const vote of votes){
    const [a,b]=pair
    const winner=vote==='second'?b:vote==='first'||vote==='both'?a:undefined
    if(vote==='neither')selected=selected.filter(e=>e!==a&&e!==b)
    if(winner)selected.push(winner)
    if(vote==='both')selected.push(b)
    pair=next<entries.length?[winner??entries[next++],entries[next++]].filter(Boolean):[]
  }
  const latest=selected.at(-1)??entries[0]
  const result={...latest.taste}
  const common:string[]=[],conflicts:string[]=[]
  for(const key of Object.keys(traits) as (keyof typeof traits)[]){
    const values=selected.map(entry=>entry.taste[key])
    const counts=[...new Set(values)].map(value=>({value,n:values.filter(x=>x===value).length}))
      .sort((a,b)=>b.n-a.n||values.lastIndexOf(b.value)-values.lastIndexOf(a.value))
    if(!counts.length)continue
    const top=counts[0]
    if(top.n===counts[1]?.n)conflicts.push(traits[key])
    else if(top.n>=2)common.push(traits[key])
    Object.assign(result,{[key]:top.value})
  }
  return {pair,result,common,conflicts,total:selected.length}
}

export function applyTaste(p:Project,input:Taste):Project{
  const taste=cleanTaste(input)
  if(!taste)return p
  const {color:accent,font,radius,spacing}=taste
  const web=p.web
  return {...p,taste,design:{...p.design,accent,font,radius},
    ...(web?{web:{...web,layouts:{
      desktop:{...web.layouts.desktop,gap:spacing*2},
      tablet:{...web.layouts.tablet,gap:Math.round(spacing*1.5)},
      mobile:{...web.layouts.mobile,gap:spacing}
    }}}:{})}
}
