import {useState,useMemo,useRef,useEffect} from 'react'
import {ArrowRight,ArrowLeft,Check,ChevronRight,ShieldCheck,Sparkles,ClipboardCheck,Plus,Link2,CheckCircle2,RotateCcw,Play,MousePointerClick,PanelTop,Layers3} from 'lucide-react'
import type {El,Project,Screen,Commit} from '../types'
import type {Gap} from './rules'
import {featureGaps} from './rules'
import {pathIssues} from './checks'
import {Dialog} from '../Home'
import {Phone} from '../Phone'
import {uid,element} from '../data'
import {ordered,insertPage} from '../screens/flow'
import {screenFor} from '../screens/blocks'
import {getScene,suggestScene,variantOf} from '../screens/spec'
import Release from '../release/Release'
import './hub.css'
type Props={dialog?:{close:()=>void;actions:React.ReactNode};p:Project;commit:Commit;screen?:Screen;locate:(id:string,eid:string)=>void;compact?:boolean;undo:()=>void}
const label=(p:Project,id:string)=>p.screens.find(s=>s.id===id)?.name||getScene(id)?.label||'화면'
function build(p:Project,g:Gap,choices:Record<string,number>,wire:boolean){
 let next=p
 let pos=g.after?ordered(p).findIndex(s=>s.id===g.after)+1:0
 let from=g.after
 for(const id of g.pages){
  const old=p.screens.find(s=>s.id===id),spec=getScene(id)
  const s=old||spec&&screenFor(p,spec.key,choices[id]??suggestScene(p,spec.key))
  if(!s)continue
  next=insertPage(next,s,pos++)
  if(wire&&from){
   next={...next,screens:next.screens.map(src=>{
    if(src.id!==from||src.elements.some(e=>e.action==='navigate'&&e.target===id))return src
    const link=element(uid(),'link',s.name+' 열기','navigate',id,'custom-route')
    return {...src,elements:[...src.elements,link]}
   })}
  }
  from=id
 }
 return {...next,selectedScreen:g.pages[0]}
}
export function GapHub({p,screen,locate,commit,compact,undo,dialog}:Props){
 const [open,show]=useState(!!dialog),[tab,switchTab]=useState('기능 점검')
 const [chosen,choose]=useState(''),[options,select]=useState<Record<string,number>>({}),[page,view]=useState(''),[wire,connect]=useState(true)
 const [message,notice]=useState(''),[recent,done]=useState(''),[targets,pick]=useState<Record<string,string>>({})
 const content=useRef<HTMLDivElement>(null)
 const flow=ordered(p),gaps=useMemo(()=>featureGaps(p),[p]),issues=useMemo(()=>pathIssues(p),[p])
 const tabs=['기능 점검','출시 점검']
 const current=tab
 const gap=gaps.find(g=>g.id===chosen)
 const id=gap?.pages.find(t=>t===page)||gap?.pages[0]||'',old=p.screens.find(s=>s.id===id),spec=getScene(id)
 const v=old?variantOf(old):options[id]??(spec?suggestScene(p,spec.key):0)
 const core=gaps.filter(g=>g.priority==='핵심').length
 const amount=issues.length+core
 useEffect(()=>{content.current?.closest('dialog')?.scrollTo(0,0)},[chosen,tab,open])
 const enter=(s:string,e='')=>{show(false);locate(s,e)}
 const change=(n:Project,why:string,where:string)=>{commit(n,why);choose('');notice(why);done(where)}
 const patch=(sid:string,el:El,why:string)=>change({...p,screens:p.screens.map(s=>s.id!==sid?s:{...s,elements:s.elements.map(e=>e.id===el.id?el:e)})},why,sid)
 const close=()=>{dialog?.close();show(false);choose('');notice('');done('');switchTab('기능 점검')}
 const start=(t='기능 점검')=>{switchTab(t);show(true)}
 const activeScreen=screen||p.screens.find(s=>s.id===p.selectedScreen)||flow[0]||p.screens[0]
 const apply=()=>{if(gap)change(build(p,gap,options,wire),gap.title+' · 화면 '+gap.pages.length+'개를 흐름에 추가했어요',gap.pages[0])}
 return <>
  {dialog?null:compact?<button className="gh-compact" onClick={()=>start()}><ClipboardCheck size={17}/><span>빠진 기능과 추천 화면 <small>{amount?'확인 '+amount+'건 · ':''}추가 제안 {gaps.length-core}건</small></span><ChevronRight size={16}/></button>:
   <div className="gh-bar"><button onClick={()=>start()}><Sparkles size={16}/><b>기능 점검</b><span>{amount?'확인 '+amount+'건 · ':''}추천 {gaps.length-core}건</span><ChevronRight size={14}/></button>
   <button onClick={()=>start('출시 점검')}><ShieldCheck size={16}/><b>출시 점검</b><span>국내 법령 · Apple · Google Play</span><ChevronRight size={14}/></button></div>}
  {open&&<Dialog title={p.name+' · 앱 점검'} width={940} close={close}>
   <div className="gh" ref={content}>
    <div className="gh-tabs">{tabs.map(t=><button key={t} aria-pressed={current===t} onClick={()=>{switchTab(t);choose('');notice('');done('')}}>{t==='기능 점검'?<Sparkles size={15}/>:<ShieldCheck size={15}/>}{t}</button>)}</div>
    {dialog?.actions}
    {current!=='기능 점검'?<div className="gh-release">
     <Release key={current} p={p} screen={activeScreen} commit={commit} locate={enter} notify={notice}/>
    </div>:gap?<div className="gh-detail">
     <button className="gh-back" onClick={()=>choose('')}><ArrowLeft size={15}/>점검 목록</button>
     <h3>{gap.title}</h3><p>{gap.reason}</p>
     <div className="gh-route"><span>{gap.after?label(p,gap.after):'앱 시작'}</span>{gap.pages.map(pid=><div key={pid}><ChevronRight size={15}/><button aria-pressed={id===pid} onClick={()=>view(pid)}>{label(p,pid)}</button></div>)}</div>
     {old?<p>기존에 편집한 화면을 그대로 흐름에 다시 넣어요.</p>:<p>화면마다 디자인을 골라 보세요. 따로 고르지 않은 화면에는 추천안을 적용해요.</p>}
     <div className="gh-designs">{(old?[v]:[0,1,2]).map(i=>{
      const example=old||screenFor(p,spec!.key,i)
      return <button key={i} aria-pressed={i===v} onClick={()=>select({...options,[id]:i})}>
       <div className="gh-device"><div inert><Phone p={p} screen={example}/></div></div>
       <div><span>{old?'기존 디자인':spec?.variants[i]}</span>{i===v&&<Check size={15}/>}</div>
      </button>
     })}</div>
     <div className="gh-foot"><label><input type="checkbox" checked={wire} onChange={e=>connect(e.target.checked)}/>앞 화면에 이동 경로가 없으면 버튼 추가</label>
      <button className="btn primary" onClick={apply}><Plus size={16}/>{gap.pages.length}개 화면 추가</button>
     </div>
    </div>:<>
     {message&&<div className="gh-success" role="status"><CheckCircle2 size={18}/><b>{message}</b><button onClick={()=>{undo();notice('');done('')}}><RotateCcw size={13}/>되돌리기</button>{recent&&<button onClick={()=>enter(recent)}>편집하기 <ArrowRight size={13}/></button>}</div>}
     <div className="gh-intro"><div><small>화면 {flow.length}개 · 로컬 분석</small><h3>{amount?'먼저 확인할 부분이 '+amount+'개 있어요':'핵심 흐름에서 발견한 누락이 없어요'}</h3><p>입력한 아이디어와 화면 순서, 연결된 버튼을 비교했어요. 실제 서비스 동작은 별도로 확인하세요.</p></div><ClipboardCheck size={38}/></div>
     {issues.map(({s,e,kind,title,reason})=>{
       const key=s.id+'-'+e?.id
       const other=flow.filter(t=>t.id!==s.id)
       return <div className="gh-item" key={key}><div><small>동작 확인 · {s.name}{e?' / '+e.label:''}</small><h4>{title}</h4><p>{reason}</p>
        {e&&!e.locked&&kind==='confirm'&&<div className="gh-adjust">{['중앙 확인창','요약형 바텀시트'].map((name,i)=><button className="btn small" key={name} onClick={()=>patch(s.id,{...e,overlay:{type:i?'bottom-sheet':'modal'}},name+' 연결')}>{name} 연결</button>)}</div>}
        {e&&!e.locked&&kind==='connect'&&other.length>0&&<div className="gh-adjust"><select aria-label="도착 화면" className="ins-wide" value={targets[key]||''} onChange={ev=>pick({...targets,[key]:ev.target.value})}><option value="">도착 화면 선택</option>{other.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}</select><button disabled={!other.some(t=>t.id===targets[key])} className="btn small" onClick={()=>patch(s.id,{...e,target:targets[key],action:'navigate',tag:'custom-route'},'화면 연결 변경')}>연결</button></div>}
       </div><button className="btn small" onClick={()=>enter(s.id,e?.id)}>편집하기 <ArrowRight size={14}/></button></div>
     })}
     {['핵심','추천'].map(level=>{
      const items=gaps.filter(g=>g.priority===level)
      return items.length?<section key={level}><h4>{level==='핵심'?'빠진 핵심 화면':'추가하면 좋은 기능'} <span>{items.length}</span></h4>
      {items.map(g=><div className="gh-item" key={g.id} data-gap={g.id}><div className="gh-icon">{level==='핵심'?<Link2 size={19}/>:<Layers3 size={19}/>}</div>
       <div><h4>{g.title}</h4><p>{g.reason}</p>
        <div className="gh-labels">{g.pages.map(t=><span key={t}>{label(p,t)}</span>)}</div>
       </div><button className="btn small" onClick={()=>{choose(g.id);select({});view('');connect(true)}}>디자인 보기 <ChevronRight size={14}/></button></div>)}</section>:null
     })}
     <p className="gh-note">화면을 추가하면 점검 결과가 갱신돼요. 계정 삭제, 결제와 공개 콘텐츠에 관한 검토는 출시 점검에서 확인하세요.</p>
    </>}
   </div>
  </Dialog>}
 </>
}
