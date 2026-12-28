import { suited } from './Styles'
import { popups } from './Overlay'
import { palette, setLook, styles, uxName } from './visual'
import { summarize } from './data'
import { isButton } from './triggers'
import type {Project, Screen, El} from './types'
import {propertyLocked} from './edits/locks'

export type Suggestion={
  reason?:string
  title:string
  before:string
  after:string
  colors?:string[]
  locked?:boolean
  same?:boolean
  apply:(current:Project)=>Project
}
type Context={p:Project;screen:Screen;el?:El}
const popup = (e:El) => ['modal','alert-dialog','popover','action-sheet'].includes(e.type)
const shipping = (e:El) => e.tag === 'shipping' || e.target === 'shipping'
const hasShipping = (p:Project) => p.kind==='book' && (p.rules.shipping || p.screens.some(s=>s.id==='shipping'||s.elements.some(shipping)))
export function mutate(sid:string,id:string,fn:(e:El)=>El|null) {
  return (p:Project) => ({...p,screens:p.screens.map(s=>s.id!==sid?s:{...s,elements:s.elements.flatMap(e=>e.id===id?(fn(e)??[]):e)})})
}
const protectedElement=(e:El)=>!!e.locked||Object.values(e.locks||{}).some(Boolean)
export function proposals({p,screen,el}:Context, query:string):Suggestion[] {
  const q=query.replace(/\s+/g,'')
  const all=p.screens.flatMap(s=>s.elements.map(e=>({e,s})))
  const current=palette(p)
  if (!q || /하지마|하지않|취소해|그대로둬/.test(q)) return []
  if (/(택배|배송).*(빼|제외|없|삭제|제거|중단)|직거래만/.test(q)) {
    if (!hasShipping(p)) return []
    const affected=all.filter(({s,e})=>s.id==='shipping'||shipping(e))
    const names=p.screens.filter(s=>s.id==='shipping').map(s=>s.name+' 화면')
    return [{
      title:'직거래 전용으로 변경 · 연결된 항목 함께 정리',
      locked:affected.some(({e})=>protectedElement(e)),
      before:[...(p.rules.shipping?['택배 허용']:[]), ...names,...affected.map(({e})=>e.label)].join(' · '),
      after:'직거래만 허용 · 관련 연결과 기획 항목 제거',
      apply:project=>{
        const keep=(s:string)=>!/택배|배송|운송장/.test(s)
        const plan=project.plan
        return summarize({...project,rules:{...project.rules,shipping:false},
          selectedScreen:project.selectedScreen==='shipping'?'home':project.selectedScreen,
          plan:{...plan,features:[...new Set([...plan.features.filter(keep),'직거래'])],
            optional:plan.optional.filter(keep),flow:plan.flow.filter(keep),exceptions:plan.exceptions.filter(keep),
            cautions:plan.cautions.filter(keep),ui:plan.ui.filter(keep)},
          screens:project.screens.filter(s=>s.id!=='shipping').map(s=>({...s,elements:s.elements.filter(e=>!shipping(e))})),
          report:undefined,
        })
      }
    }]
  }
  if (/바텀시트|아래에서올라|하단시트|bottomsheet|중앙확인창|중앙모달|전체화면요약|풀스크린/i.test(q)) {
    const kind=/중앙확인창|중앙모달/.test(q)?'modal':/전체화면요약|풀스크린/.test(q)?'full-screen':'bottom-sheet'
    const bulk=/모든|전체버튼|전체팝업/.test(q)
    const chosen=el && (el.overlay||popup(el)||isButton(el))&&!bulk?el:undefined
    const attached=all.filter(({e,s})=>(chosen?e.id===chosen.id:bulk||s.id===screen.id)
      && (e.overlay&&e.overlay.type!==kind&&!(kind==='bottom-sheet'&&e.overlay.type==='summary-sheet')||
        !e.overlay&&chosen?.id===e.id&&isButton(e)&&/연결|누르면|열어|붙여/.test(q)))
    const rows:Suggestion[]=attached.map(({s,e})=>({
      title:s.name+' · '+e.label+'에 연결된 팝업',
      before:e.overlay?popups[e.overlay.type as keyof typeof popups]||e.overlay.type:'연결 없음',
      after:popups[kind],
      locked:propertyLocked(e,'action'),
      apply:mutate(s.id,e.id,item=>({...item,overlay:{...item.overlay,type:kind}})),
    }))
    if(kind!=='bottom-sheet')return rows
    const candidates=all.filter(({e})=>popup(e))
    const targets=bulk?candidates:chosen?candidates.filter(({e})=>e.id===chosen.id):candidates.filter(({s})=>s.id===screen.id)
    rows.push(...targets.map(({s,e})=>({
      title:s.name+' · '+e.label, before:e.type, after:'바텀시트',
      locked:protectedElement(e),
      apply:mutate(s.id,e.id,item=>({...item,type:'bottom-sheet',variant:undefined,placement:undefined,
        label:/^(모달|경고 대화상자|팝오버|작업 메뉴)$/.test(item.label)?'바텀시트':item.label})),
    })))
    if ((!rows.length&&!chosen?.overlay || /취소|모든|전체/.test(q)) && p.ux!=='sheet' && all.some(({e})=>e.action==='cancel')) {
      rows.push({title:'취소 전 확인 방법',locked:all.some(({e})=>e.action==='cancel'&&propertyLocked(e,'action')),before:uxName[p.ux],after:'바텀시트',apply:project=>({...project,ux:'sheet'})})
    }
    return rows
  }
  if (/단순|간소|간결|정리|심플|덜복잡/.test(q)&&!/(스타일|분위기)/.test(q)) {
    const rows:Suggestion[]=[]
    for (const item of screen.elements) {
      if (item.type==='detail' && item.action==='none' && !shipping(item)) {
        rows.push({title:screen.name+' · 보조 설명',before:item.label,after:'설명 삭제',locked:protectedElement(item),apply:mutate(screen.id,item.id,()=>null)})
      } else if (item.style?.shadow!==false) {
        rows.push({title:screen.name+' · '+item.label,before:'기존 그림자 설정',
          after:'그림자 없이 표시',locked:propertyLocked(item,'shadow'),apply:mutate(screen.id,item.id,e=>({...e,style:{...e.style,shadow:false}}))})
      }
    }
    return rows
  }
  const exact=styles.find(s=>q.toLowerCase().includes(s.name.toLowerCase().replaceAll(' ','')) || q.includes(s.ko.replaceAll(' ','')))
  if (!exact&&!/스타일|추천|분위기|다크|깔끔|어두|유리|포근|발랄|부드럽|귀여|따뜻|차분|투명|고급|레트로|픽셀|입체|격자|세련/.test(q)) return []
  const desired=exact?.name || (/포근|따뜻|부드럽/.test(q)?'Pastel':/차분|세련/.test(q)?'Modern Dark':
    /입체/.test(q)?'Neumorphism':/격자/.test(q)?'Bento Grid':
    /추천/.test(q)?suited(p):suited({...p,idea:q,notes:''}))
  const target=setLook(p,desired)
  const desc=styles.find(s=>s.name===desired)!.desc
  const rows:Suggestion[]=[]
  if (p.design.palette!==desired || p.design.accent!==target.design.accent || p.design.dark!==target.design.dark || (p.composed&&p.design.canvas!==palette(target).bg)) {
    rows.push({title:'앱 전체 색상 · '+desc,before:p.design.palette,after:desired,colors:[current.accent,target.design.accent],
      apply:project=>({...project,design:{...project.design,palette:desired,accent:target.design.accent,dark:target.design.dark,canvas:project.composed?palette(target).bg:undefined}})})
  }
  if (p.design.shape!==desired || current.radius!==palette(target).radius) {
    rows.push({title:'앱 전체 요소 모양',before:p.design.shape+' · '+current.radius+'px',after:desired+' · '+palette(target).radius+'px',
      apply:project=>({...project,design:{...project.design,shape:desired,radius:project.composed?palette(target).radius:undefined}})})
  }
  return rows
}
