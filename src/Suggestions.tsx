import {useAttachments} from './intake/Attachments'
import {combine,type BriefFile} from './intake/model'
import { useState } from 'react'
import { ArrowRight, Check, Sparkles, WandSparkles } from 'lucide-react'
import { Dialog } from './Home'
import { suited } from './Styles'
import { popups } from './Overlay'
import { palette, setLook, styles, uxName } from './visual'
import { summarize } from './data'
import { isButton } from './triggers'
import type { Project, Screen, El, Commit } from './types'
import './suggestions.css'

type Props = { p:Project; screen:Screen; el?:El; commit:Commit; close:()=>void; notify:(message:string)=>void }
type Suggestion = {title:string; before:string; after:string; apply:(current:Project)=>Project; colors?:string[]}
type Context = Pick<Props, 'p'|'screen'|'el'>
const popup = (e:El) => ['modal','alert-dialog','popover','action-sheet'].includes(e.type)
function primary(e:El){
  return isButton(e)&&!['link','secondary-button','toggle-button','pro-love'].includes(e.type)&&!e.type.endsWith('-guest')
}
const shipping = (e:El) => e.tag === 'shipping' || e.target === 'shipping'
const hasShipping = (p:Project) => p.kind==='book' && (p.rules.shipping || p.screens.some(s=>s.id==='shipping'||s.elements.some(shipping)))
const colors: [RegExp,string][]=[
  [/파랑|파란|파랗|파래|블루|blue/i,'#2254ed'],[/초록|녹색|그린|green/i,'#087950'],
  [/빨강|빨간|붉은|레드|red/i,'#c73439'],[/주황|오렌지|orange/i,'#ed862f'],
  [/분홍|핑크|pink/i,'#db477c'],[/보라|퍼플|violet/i,'#6948c6'],[/민트|mint/i,'#52dcb5'],
  [/노랑|노란|옐로|yellow/i,'#ffcf4f'],[/검정|검은|블랙|black/i,'#172033'],[/하얀|흰색|화이트|white/i,'#ffffff'],
]
function ink(bg:string) {
  const l = bg.slice(1).match(/../g)!.map(x=>parseInt(x,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4)
  return l[0]*.2126+l[1]*.7152+l[2]*.0722>.179 ? '#000000' : '#ffffff'
}
function mutate(id:string, fn:(e:El)=>El|null) {
  return (p:Project) => ({...p,screens:p.screens.map(s=>({...s,elements:s.elements.flatMap(e=>e.id===id?(fn(e)??[]):e)}))})
}
function proposals({p,screen,el}:Context, query:string):Suggestion[] {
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
    const attached=all.filter(({e,s})=>!e.locked && (chosen?e.id===chosen.id:bulk||s.id===screen.id)
      && (e.overlay&&e.overlay.type!==kind&&!(kind==='bottom-sheet'&&e.overlay.type==='summary-sheet')||
        !e.overlay&&chosen?.id===e.id&&isButton(e)&&/연결|누르면|열어|붙여/.test(q)))
    const rows:Suggestion[]=attached.map(({s,e})=>({
      title:s.name+' · '+e.label+'에 연결된 팝업',
      before:e.overlay?popups[e.overlay.type as keyof typeof popups]||e.overlay.type:'연결 없음',
      after:popups[kind],
      apply:mutate(e.id,item=>({...item,overlay:{...item.overlay,type:kind}})),
    }))
    if(kind!=='bottom-sheet')return rows
    const candidates=all.filter(({e})=>popup(e)&&!e.locked)
    const targets=bulk?candidates:chosen?candidates.filter(({e})=>e.id===chosen.id):candidates.filter(({s})=>s.id===screen.id)
    rows.push(...targets.map(({s,e})=>({
      title:s.name+' · '+e.label, before:e.type, after:'바텀시트',
      apply:mutate(e.id,item=>({...item,type:'bottom-sheet',variant:undefined,placement:undefined,
        label:/^(모달|경고 대화상자|팝오버|작업 메뉴)$/.test(item.label)?'바텀시트':item.label})),
    })))
    if ((!rows.length&&!chosen?.overlay || /취소|모든|전체/.test(q)) && p.ux!=='sheet' && all.some(({e})=>e.action==='cancel')) {
      rows.push({title:'취소 전 확인 방법',before:uxName[p.ux],after:'바텀시트',apply:project=>({...project,ux:'sheet'})})
    }
    return rows
  }
  const color=q.match(/#[\da-f]{6}(?![\da-f])/i)?.[0] || colors.find(([pattern])=>pattern.test(q))?.[1]
  if (color && /버튼|요소|선택|배경|색상|컬러|글자|텍스트/.test(q)) {
    const onlySelected=el && /선택|이버튼|이요소/.test(q) && !/모든|전체/.test(q)
    const matches=/주요|메인|핵심/.test(q)?primary:isButton
    const targets=all.filter(({s,e})=>!e.locked&&(onlySelected ? e.id===el.id : matches(e)&&(!/이화면|현재화면/.test(q)||s.id===screen.id)))
    const textOnly=/글자|텍스트/.test(q)
    return targets.flatMap(({s,e})=>{
      const old=textOnly?e.style?.color||current.ink:e.style?.bg||current.accent
      if(old.toLowerCase()===color.toLowerCase()) return []
      return [{
        title:s.name+' · '+e.label+(textOnly?' 글자색':' 배경색'),before:old,after:color,colors:[old,color],
        apply:mutate(e.id,item=>({...item,style:{...item.style,...(textOnly?{color}:{bg:color,color:ink(color)})}}))
      }]
    })
  }
  if (/단순|간소|간결|정리|심플|덜복잡/.test(q)&&!/(스타일|분위기)/.test(q)) {
    const rows:Suggestion[]=[]
    for (const item of screen.elements) {
      if(item.locked)continue
      if (item.type==='detail' && item.action==='none' && !shipping(item)) {
        rows.push({title:screen.name+' · 보조 설명',before:item.label,after:'설명 삭제',apply:mutate(item.id,()=>null)})
      } else if (item.style?.shadow!==false || item.style?.icon) {
        rows.push({title:screen.name+' · '+item.label,before:item.style?.icon?item.style.icon+' 아이콘':'기존 그림자 설정',
          after:'아이콘과 그림자 없이 표시',apply:mutate(item.id,e=>({...e,style:{...e.style,shadow:false,icon:undefined}}))})
      }
    }
    return rows
  }
  const exact=styles.find(s=>q.toLowerCase().includes(s.name.toLowerCase().replaceAll(' ','')) || q.includes(s.ko))
  if (!exact&&!/스타일|추천|분위기|다크|깔끔|어두|유리|포근|발랄|부드럽|귀여|따뜻|차분|투명|고급|레트로|픽셀|입체|격자|세련/.test(q)) return []
  const desired=exact?.name || (/포근|따뜻|부드럽/.test(q)?'Pastel':/차분|세련/.test(q)?'Modern Dark':
    /입체/.test(q)?'Neumorphism':/격자/.test(q)?'Bento Grid':
    /추천/.test(q)?suited(p):suited({...p,idea:q,notes:''}))
  const target=setLook(p,desired)
  const desc=styles.find(s=>s.name===desired)!.desc
  const rows:Suggestion[]=[]
  if (p.design.palette!==desired || p.design.accent!==target.design.accent || p.design.dark!==target.design.dark) {
    rows.push({title:'앱 전체 색상 · '+desc,before:p.design.palette,after:desired,colors:[current.accent,target.design.accent],
      apply:project=>({...project,design:{...project.design,palette:desired,accent:target.design.accent,dark:target.design.dark}})})
  }
  if (p.design.shape!==desired || p.design.radius!=null) {
    rows.push({title:'앱 전체 요소 모양',before:p.design.shape+' · '+current.radius+'px',after:desired+' · '+palette(target).radius+'px',
      apply:project=>({...project,design:{...project.design,shape:desired,radius:undefined}})})
  }
  return rows
}

export default function Suggestions({p,screen,el,commit,close,notify}:Props) {
  const [query,setQuery]=useState('')
  const [excluded,setExcluded]=useState<number[]>([])
  const [files,setFiles]=useState<BriefFile[]>([])
  const intake=useAttachments(files,f=>{setFiles(f);setExcluded([])})
  const merged=combine(query,files)
  const ctx={p,screen,el}
  const rows=proposals(ctx,merged)
  const selected=rows.filter((_,i)=>!excluded.includes(i))
  const chips=[
    proposals(ctx,'스타일 추천').length?'스타일 추천':p.design.dark?'미니멀 스타일':'모던 다크 스타일',
    ...(el?['선택한 요소를 민트색으로']:[]),
    ...(el&&isButton(el)?[el.overlay?'연결된 팝업을 중앙 확인창으로':'중앙 확인창 연결']:[]),
    '모든 주요 버튼을 파란색으로','이 화면을 더 단순하게','팝업을 바텀시트로','택배 없애고 직거래만',
  ].filter(text=>proposals(ctx,text).length)
  function change(text:string) {setQuery(text);setExcluded([])}
  function apply() {
    if(!selected.length)return
    const next=selected.reduce((project,row)=>row.apply(project),p)
    commit(next,'도우미 · '+selected.map(r=>r.title+' → '+r.after).join(', '))
    notify(selected.length+'개 변경을 적용했어요. 실행 취소로 되돌릴 수 있어요.')
    close()
  }
  return <Dialog title="AI 디자인 도우미" close={close} width={550}>
    <div className="sgg" {...intake.drop}>
      <p>로컬 데모예요. 지원하는 요청을 규칙으로 해석해 변경할 내용을 보여드려요.</p>
      <label className="sgg-field"><Sparkles size={18}/>
        <textarea aria-label="디자인 변경 요청" rows={2} value={query} onChange={e=>change(e.target.value)}
          placeholder="예) 모든 주요 버튼을 파란색으로 바꿔줘"/>
      </label>
      <div className="ip-aux">{intake.list}{intake.button}</div><div className="sgg-chips">{chips.map(text=><button key={text} aria-pressed={query===text} onClick={()=>change(text)}>{text}</button>)}</div>
      {merged.trim() && (rows.length ? <>
        <div className="sgg-top"><b>변경 미리보기 · {selected.length}/{rows.length}</b>
          {rows.length>1&&<button onClick={()=>setExcluded(selected.length===rows.length?rows.map((_,i)=>i):[])}>{selected.length===rows.length?'전체 해제':'전체 선택'}</button>}
        </div>
        <div className="sgg-preview">{rows.map((row,i)=><label key={i}>
          <input type="checkbox" aria-label={row.title} checked={!excluded.includes(i)} onChange={()=>setExcluded(excluded.includes(i)?excluded.filter(n=>n!==i):[...excluded,i])}/>
          <span><strong>{row.title}</strong>
            <span className="sgg-diff"><span>{row.colors&&<i style={{background:row.colors[0]}}/>}{row.before}</span><ArrowRight size={14}/>
              <span>{row.colors&&<i style={{background:row.colors[1]}}/>}{row.after}</span></span>
          </span>
        </label>)}</div>
      </>:<p className="sgg-none" role="status">바꿀 항목을 찾지 못했어요. 현재 설정과 같은 내용인지 확인하거나 위의 예시를 선택하세요.</p>)}
      <div className="sgg-buttons"><button className="btn" onClick={close}>취소</button><button className="btn primary" disabled={!selected.length||intake.busy} onClick={apply}>
        {selected.length?<Check size={16}/>:<WandSparkles size={16}/>}선택 적용
      </button></div>
    </div>
  </Dialog>
}
