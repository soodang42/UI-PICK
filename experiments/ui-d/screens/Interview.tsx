import {useLayoutEffect,useMemo,useRef,useState} from 'react'
import {createPortal} from 'react-dom'
import {ArrowLeft,ArrowRight,Check,ChevronRight,Columns3,Monitor,PenLine,Search,SlidersHorizontal,X} from 'lucide-react'
import {matchHomes,needsTopic,searchApps,type CatalogApp,type Home} from './recommend'
import {initialKit} from './recommendKit'
import {RequestBlocks} from './KitControls'
import {Planner} from './optional-plan'
import './interview.css'

type InterviewProps={
 apps:any[]
 previews:Record<string,string>
 onSelect:(key:string,v:number,request:string,reason:string,notes?:string[],kit?:string)=>void
 onClose:()=>void
}
type Step='plan'|'write'|'choose'|'priority'|'answers'
const ideas=[
 ['캠 스터디','친구들이랑 캠을 켜고 같이 공부하는 앱을 만들고 싶어요.'],
 ['카메라 대여','여행 갈 때 마음에 드는 필름 카메라를 골라 빌릴 수 있으면 좋겠어요.'],
 ['리허설 관리','공연장에서 여러 팀의 리허설 일정을 조정하는 앱이 필요해요.'],
 ['바다 유리','바다에서 주운 유리 조각으로 작품을 만드는 앱을 만들고 싶어요.'],
 ['무대 큐','공연 리허설에서 대사 옆에 조명 큐를 찍고 싶어. 홈에 메모와 일정도 넣어줘.'],
 ['키캡 쇼핑','키보드 배열에 맞는 키캡을 가격순으로 찾고 비교할래. 표와 배송 조회도 추가해줘.'],
 ['음반 변환','LP 음반을 디지털 파일로 변환하고 곡 구간을 편집할래. 폴더도 있으면 좋겠어.']
]
const code=(v:number)=>'ABC'[v]

// The shared gallery thumbnail contains three 390px screens with two 18px gutters.
function Thumbnail({src,v,spec}:{src?:string,v:number,spec:Home}){
 if(!src)return null
 return <span aria-hidden="true" className="iv-thumb" style={{background:spec.theme.bg}}>
  <img alt="" src={src} style={{left:-(v*408/390)*100+'%'}}/>
 </span>
}
function swatches(spec:Home) {
 return <span className="iv-swatches" aria-hidden="true">{[spec.theme.bg,spec.theme.accent,spec.theme.ink].map((color,i)=><i key={i} style={{background:color}}/>)}</span>
}

export function Interview({apps,previews,onSelect,onClose}:InterviewProps){
 const catalog:CatalogApp[]=apps
 const box=useRef<HTMLDialogElement>(null), text=useRef<HTMLTextAreaElement>(null), title=useRef<HTMLHeadingElement>(null)
 const body=useRef<HTMLDivElement>(null)
 const [step,go]=useState<Step>('write'),[request,write]=useState(''),[key,setKey]=useState('')
 const [selected,choose]=useState<number>(),[filter,filterBy]=useState('')
 const [kit,assemble]=useState('')
 const [advice,setAdvice]=useState<{notes:string[],terms:string}>()
 const keywords=advice?request+' '+advice.terms:request
 const matches=useMemo(()=>step==='write'||step==='plan'?[]:searchApps(catalog,keywords),[step,catalog,keywords])
 const best=matches[0]
 const app=catalog.find(x=>x.key===key)??best?.app
 const result=app&&matchHomes(app,keywords,selected)
 const ambiguous=needsTopic(matches)
 useLayoutEffect(()=>{
   const d=box.current!
   d.showModal()
   return ()=>d.close()
 },[])
 useLayoutEffect(()=>{
   if(body.current)body.current.scrollTop=0
   if(step==='write')text.current?.focus({preventScroll:true})
   else title.current?.focus({preventScroll:true})
 },[step])
 function selectTopic(next:CatalogApp){
   setKey(next.key);choose(undefined)
   go(matchHomes(next,keywords).ask?'priority':'answers')
 }
 function adoptPlan(notes:string[],terms:string){
   assemble(initialKit(request+' '+terms).join())
   setAdvice({notes,terms})
   filterBy('');choose(undefined);setKey('')
   go('choose')
 }
 function submit(){
   setAdvice(undefined)
   if(!request.trim())return
   assemble(initialKit(request).join())
   const possible=searchApps(catalog,request)
   filterBy('');choose(undefined);setKey('')
   if(needsTopic(possible))go('choose')
   else selectTopic(possible[0].app)
 }
 function back(){
   if(step==='answers'){go('priority');return}
   if(step==='priority'&&(ambiguous||key!==best?.app.key)){go('choose');return}
   setAdvice(undefined);go('write')
 }
 function send(v:number){
   if(!app||!result)return
   const lead=result.ranked[0].spec
   const priority=result.preferred==null?'':'첫 화면의 우선 동작은 ‘'+lead.action+'’입니다. '
   const pick=app.specs[v]
   const reason=v<0?priority+app.title+' 홈 세 안을 비교합니다.':pick.action+' · '+pick.layout
   onSelect(app.key,v,request.trim(),reason,advice?.notes,kit)
 }
 const term=filter.replace(/\s/g,'').toLowerCase()
 const shortlist=useMemo(()=>{
  if(step!=='choose')return []
  if(term){
   const byName=catalog.filter(x=>[x.title,...x.features,...x.specs.map(s=>s.action)].join(' ').replace(/\s/g,'').toLowerCase().includes(term))
   const byAlias=searchApps(catalog,term).filter(m=>m.kind==='close').map(m=>m.app)
   return [...new Set([...byName,...byAlias])]
  }
  return [...new Set([...matches.map(x=>x.app),...catalog])]
 },[term,catalog,step,matches])
 const heading={
   plan:'앱 기획을 정리할까요?',
   write:'어떤 앱을 만들고 싶나요?',
   choose:!best?'딱 맞는 예시를 찾지 못했어요':'어떤 앱에 더 가까운가요?',
   priority:'홈에서 무엇부터 할까요?',
   answers:result?.preferred!=null?code(result.preferred)+'안을 먼저 살펴보세요':'세 가지 홈을 비교해 보세요'
 }[step]
 const draw=step==='answers'&&app&&result
 return createPortal(
  <dialog className={'iv-dialog iv-'+step} ref={box} aria-labelledby="iv-title"
   onCancel={e=>{e.preventDefault();onClose()}}
   onClick={e=>{if(e.target===e.currentTarget)onClose()}}>
   <div className="iv-panel">
    <header className="iv-header">
     {step!=='write'&&<button className="iv-icon" onClick={back} aria-label="이전 단계"><ArrowLeft size={19}/></button>}
     <span><Monitor size={15}/>이 기기의 예시 {catalog.length}개에서 찾기</span>
     <button className="iv-icon" aria-label="예시 찾기 닫기" onClick={onClose}><X size={19}/></button>
    </header>
    <div className="iv-body" ref={body}>
     {app&&['priority','answers'].includes(step)&&<div className="iv-switch"><button className="iv-topic" aria-label="앱 주제 변경" onClick={()=>{filterBy('');go('choose')}}>{app.title}<ChevronRight size={14}/></button>
      {draw&&<button className="iv-adjust" onClick={()=>go('priority')}><SlidersHorizontal size={14}/>우선순위 바꾸기</button>}
     </div>}
     <h2 tabIndex={-1} id="iv-title" ref={title}>{heading}</h2>
     {step==='plan'&&Planner&&<Planner request={request.trim()} onUse={adoptPlan} onSkip={submit}/>}
     {step==='write'&&<>
      <p>누가 언제 무엇을 하려는지 알려 주면 더 잘 찾을 수 있어요.</p>
      <label className="iv-entry">
       <textarea ref={text} aria-label="만들고 싶은 앱" rows={4} value={request} onChange={e=>write(e.currentTarget.value)}
        onKeyDown={e=>{
         if(e.key==='Enter'&&!e.shiftKey&&!e.nativeEvent.isComposing&&e.nativeEvent.keyCode!==229){e.preventDefault();submit()}
        }}
        placeholder="예) 친구들과 캠을 켜고 공부하는 앱을 만들고 싶어요. 가장 먼저 집중 시간을 정하고 싶어요."/>
       <span>줄 바꿈은 Shift + Enter</span>
      </label>
      <div className="iv-ideas"><span>예시 문장 넣기</span><div>{ideas.map(([label,phrase])=>
       <button key={label} onClick={()=>{write(phrase);text.current?.focus()}}>{label}</button>)}</div></div>
     </>}
     {step==='choose'&&<>
      <p>{advice?'AI 기획을 참고해 관련 예시를 먼저 보여 드려요. 기능을 비교하고 가까운 주제를 골라 주세요.':best?.kind==='close'||key?'원하는 주제를 하나 고르면 그 앱의 홈 세 안을 볼 수 있어요.':best?'입력한 단어와 관련된 예시부터 보여 드려요. 원한 용도와 맞는지 확인해 주세요.':'다른 말로 다시 적거나 아래에서 가까운 주제를 골라 주세요.'}</p>
      <label className="iv-search"><Search size={18}/><input type="search" value={filter} onChange={e=>filterBy(e.currentTarget.value)} placeholder="앱 이름이나 기능 찾기" aria-label="예시 주제 찾기"/></label>
      <div className="iv-topics">
       {shortlist.map(a=><button key={a.key} aria-pressed={key===a.key} onClick={()=>selectTopic(a)}><span><b>{a.title}</b><small>{a.features.slice(0,3).join(' · ')}</small></span><ChevronRight size={16}/></button>)}
       {!shortlist.length&&<p>해당하는 주제가 없어요. 다른 단어로 찾아보세요.</p>}
      </div>
     </>}
     {step==='priority'&&app&&<>
      <p>첫 화면에서 가장 중요한 행동을 하나 골라 주세요.</p>
      <div className="iv-options">{app.specs.map((spec,v)=>
       <button key={v} aria-pressed={result?.preferred===v} onClick={()=>{choose(v);go('answers')}}>
        <span className="iv-letter">{code(v)}</span>
        <span><b>{spec.action}</b><small>{spec.layout}</small></span>
        {selected===v?<Check size={19}/>:<ChevronRight size={19}/>}
       </button>)}</div>
     </>}
     {draw&&<div className="iv-results">
       <p>{draw.preferred!=null?
        '홈에서 ‘'+draw.ranked[0].spec.action+'’ 단계로 바로 이어져요.':
        '같은 기능을 서로 다른 방식으로 시작해요. 마음에 드는 안을 골라 직접 눌러 보세요.'}</p>
       <RequestBlocks app={app} v={draw.ranked[0].v} query={request} value={kit} onChange={assemble}/>
       <div className="iv-cards">
       {draw.ranked.map(({spec,v})=>
        <button className="iv-card" key={v} data-priority={v===draw.preferred} onClick={()=>send(v)} aria-label={code(v)+'안 '+spec.title+' 열기'}>
         <span className="iv-cardhead"><strong>{code(v)}안</strong>{v===draw.preferred?<span><Check size={13}/>추천</span>:swatches(spec)}</span>
         <Thumbnail src={previews[app.key]} v={v} spec={spec}/>
         <span className="iv-details"><b>{spec.title}</b><span>{spec.action}</span><small>{spec.layout}</small></span>
         <span className="iv-open">이 안 열기<ArrowRight size={15}/></span>
        </button>)}
       </div>
       {draw.preferred!=null&&draw.ranked[0].spec.tradeoff&&<p className="iv-note">{draw.ranked[0].spec.tradeoff}</p>}
      </div>}
    </div>
    <footer className="iv-bottom">
     {step==='write'?<>
       {Planner?<button className="ma-pick" disabled={!request.trim()} onClick={()=>go('plan')}>AI로 기획하기</button>:<small>이 기기에서 검색하고 조합해요.</small>}
       <button className="iv-main" onClick={submit} disabled={!request.trim()}>예시 찾기<ArrowRight size={17}/></button>
      </>:<>
       <button className="iv-rewrite" onClick={()=>{setAdvice(undefined);go('write')}}><PenLine size={15}/>문장 수정</button>
       {step==='priority'&&<button className="iv-skip" onClick={()=>{choose(-1);go('answers')}}>건너뛰고 세 안 보기<ArrowRight size={16}/></button>}
       {draw&&<button className="iv-main" onClick={()=>send(-1)}><Columns3 size={16}/>세 안 비교하기</button>}
      </>}
    </footer>
   </div>
  </dialog>,document.body)
}
