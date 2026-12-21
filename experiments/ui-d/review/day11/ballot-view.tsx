import {useEffect,useRef,useState} from 'react'
import {createRoot} from 'react-dom/client'
import {ArrowLeft, ArrowRight, Check, Download, RotateCcw, MousePointer2} from 'lucide-react'
import {Demo} from '../../../../src/library/Demo'
import {Extra} from '../../../../src/visuals'
import {makeProject,ideas} from '../../../../src/data'
import './ballot-view.css'
const sample=makeProject(ideas.study,true)
Object.assign(sample.design,{palette:'Minimal',shape:'Minimal',accent:'#285aff',dark:false})
function Preview({id}:{id:string}){
 if(!id.startsWith('pro-'))return <Demo id={id} showcase/>
 return <div className="lib-extra"><Extra compact p={sample} el={{id:'ui-'+id,type:id,label:'',action:'demo',variant:'Minimal',placement:'기본'}}/></div>
}

type Request = {project_id:string,action:string,prompt?:string,goal:string,role:string,device:string,
 styles:string[],density:number,fast:boolean,candidates:string[]}
type Package = {version:string,rater:string,requests:Request[]}
const {version,rater,requests}:Package=JSON.parse(document.querySelector('#data')!.textContent!)
const labels=['부적합','보통','적합']
const key='ui-pick.training.'+version+'.'+rater
const blank=requests.flatMap(q=>q.candidates.map(()=>-1))
function read():number[]{
 try{
  const saved=JSON.parse(localStorage.getItem(key)||'null')
  if(Array.isArray(saved)&&saved.length===blank.length&&saved.every(n=>[-1,0,1,2].includes(n)))return saved
 }catch{}
 return blank
}
function saveCsv(scores:number[]){
 if(scores.some(v=>v<0))return
 const rows=requests.flatMap((q,index)=>q.candidates.map((id,j)=>[rater,q.project_id,id,scores[index*5+j],version]))
 const csv='rater_id,project_id,candidate_id,score,version\r\n'+rows.map(row=>row.map(s=>'"'+String(s).replaceAll('"','""')+'"').join(',')).join('\r\n')+'\r\n'
 const link=document.createElement('a')
 const uri=URL.createObjectURL(new Blob(['\uFEFF',csv],{type:'text/csv;charset=utf-8'}))
 link.download='train-'+version+'-'+rater+'.csv';link.href=uri;link.click()
 window.setTimeout(()=>URL.revokeObjectURL(uri),3000)
}
function Card({id,i,score,vote}:{id:string,i:number,score:number,vote:(n:number)=>void}){
 const [epoch,set]=useState(0)
 return <article className="bt-item" aria-label={'후보 '+(i+1)}>
  <div className="bt-caption"><strong>후보 {i+1}</strong>
   <button type="button" onClick={()=>set(v=>v+1)} aria-label={'후보 '+(i+1)+' 다시 체험'}><RotateCcw size={14}/>다시 체험</button>
  </div>
  <div className="bt-live"><Preview key={epoch} id={id}/></div>
  <div className="bt-votes" role="group" aria-label={'후보 '+(i+1)+' 적합도'}>
   {labels.map((name,j)=><button key={name} aria-pressed={score===j} onClick={()=>vote(score===j?-1:j)}>
     {score===j&&<Check size={14}/>}{name}</button>)}
  </div>
 </article>
}
function App(){
 const [scores,update]=useState(read)
 const [pos,move]=useState(()=>Math.max(0,Math.floor(scores.indexOf(-1)/5)))
 const [persisted,saved]=useState(true)
 const [download,done]=useState(false)
 const title=useRef<HTMLHeadingElement>(null)
 const count=scores.filter(n=>n>=0).length,complete=count===blank.length
 const request=requests[pos]
 const missing=scores.slice(pos*5,pos*5+5).filter(n=>n===-1).length
 const lastSaved=useRef(scores)
 useEffect(()=>{
  const sync=(event:StorageEvent)=>{
   if(event.key===key||event.key===null){
    const latest=read()
    lastSaved.current=latest;update(latest);done(false)
   }
  }
  window.addEventListener('storage',sync)
  return()=>window.removeEventListener('storage',sync)
 },[])
 function vote(index:number,n:number){
  // Keep changes made to other candidates in a second open tab.
  const next=[...(persisted?read():lastSaved.current)]
  next[index]=n
  try{localStorage.setItem(key,JSON.stringify(next));saved(true)}catch{saved(false)}
  lastSaved.current=next
  update(next);done(false)
 }
 useEffect(()=>{
  const tab=document.querySelector<HTMLElement>('nav button[aria-current]')
  if(tab?.parentElement){
   const list=tab.parentElement
   list.scrollLeft+=tab.getBoundingClientRect().left-list.getBoundingClientRect().left-list.clientWidth/2+tab.offsetWidth/2
  }
 },[pos])
 function go(n:number){
  move(n);requestAnimationFrame(()=>{title.current?.focus({preventScroll:true});window.scrollTo(0,0)})
 }
 function next(){
  if(pos+1<requests.length)go(pos+1)
  else if(!complete){
   const k=scores.indexOf(-1)
   if(Math.floor(k/5)!==pos)go(Math.floor(k/5))
   else document.querySelectorAll('.bt-item')[k%5]?.scrollIntoView({block:'center'})
  }
 }
 return <>
  <header className="bt-top"><div>
   <div className="bt-brand"><MousePointer2 fill="white" size={29}/><b>UI PICK</b><span>요소 평가</span></div>
   <div className="bt-progress"><label>평가한 후보 <b>{count} / {blank.length}</b></label>
   <progress aria-label="전체 진행률" max={blank.length} value={count}/></div>
   <div className="bt-id">{rater.slice(1)}번 평가자</div>
  </div></header>
  <main className="bt-wrap">
   <nav aria-label="요청 선택">{requests.map((q,i)=>{
    const finished=scores.slice(i*5,i*5+5).every(n=>n>=0)
    return <button key={q.project_id} aria-label={String(i+1)+'번째 요청'+(finished?' 평가 완료':'')} aria-current={i===pos?'step':undefined}
      data-done={finished} onClick={()=>go(i)}>{finished&&i!==pos?<Check size={17}/>:i+1}</button>
   })}</nav>
   <section className="bt-intent">
    <div className="bt-count">요청 {String(pos+1).padStart(2,'0')} / {requests.length} <i/> {request.action}</div>
    <h1 ref={title} tabIndex={-1}>{request.prompt||request.role+'의 '+request.goal}</h1>
    <div className="bt-tags">{[request.role,request.device==='both'?'iOS · Android':request.device,
     request.action!==request.goal?request.goal:'','정보량 '+['','적음','보통','많음'][request.density],
     ...(request.fast?['빠른 조작']:[]),...request.styles].filter(Boolean).map((s,i)=><span key={i}>{s}</span>)}</div>
   </section>
   {!persisted&&<p className="bt-warning" role="alert">브라우저 저장이 차단됐어요. 이 탭을 닫기 전에 평가를 마치고 CSV를 받으세요.</p>}
   <section className="bt-instructions">
    <h2>이 요청에 얼마나 잘 맞나요?</h2>
    <p>후보를 눌러 조작 방식과 구성을 비교해 주세요. 예시 사진과 문구는 평가에서 빼 주세요.</p>
    <details><summary>점수를 고르는 기준</summary>
     <p>부적합은 쓰기 어려움, 보통은 수정하면 가능, 적합은 그대로 쓸 수 있다는 뜻이에요. 같은 점수를 여러 번 줄 수 있고 다시 누르면 취소돼요.</p>
    </details>
   </section>
   <section className="bt-grid" key={pos}>
    {request.candidates.map((id,j)=><Card key={id} id={id} i={j} score={scores[pos*5+j]} vote={n=>vote(pos*5+j,n)}/>)}
   </section>
   <footer className="bt-meta"><span>훈련용 · {version}</span><span role="status">{download?'CSV를 다운로드했어요. 담당자에게 본인 파일만 전달하세요.':persisted?'이 기기에 저장됨 · 자동 전송 안 함':'저장 불가'}</span></footer>
  </main>
  <div className="bt-foot"><div>
   <button className="bt-prev" disabled={pos===0} onClick={()=>go(pos-1)}><ArrowLeft size={16}/>이전</button>
   <span aria-live="polite">{complete?'평가 완료':missing?'이 요청에 '+missing+'개 남음':'다섯 후보 완료'}</span>
   {complete?<button className="bt-main" onClick={()=>{saveCsv(scores);done(true)}}><Download size={17}/>CSV 저장</button>:
    <button className="bt-main" onClick={next}>{pos===requests.length-1?'미평가 보기':'다음 요청'}<ArrowRight size={16}/></button>}
  </div></div>
 </>
}
createRoot(document.querySelector('#root')!).render(<App/>)
