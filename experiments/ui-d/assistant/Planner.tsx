import {useEffect,useRef,useState} from 'react'
import {ArrowRight,Check,ChevronDown,Compass,LoaderCircle,ShieldCheck} from 'lucide-react'
import {analyze,selectPlan,type Advice} from './analysis'
import './planner.css'

export function Planner({request,onUse,onSkip}:{request:string,onUse:(notes:string[],terms:string)=>void,onSkip:()=>void}){
 const [error,fail]=useState(''),[busy,wait]=useState(false),[plan,show]=useState<Advice>()
 const [values,pick]=useState<Record<number,string>>({})
 const pending=useRef<AbortController|null>(null),top=useRef<HTMLElement>(null)
 useEffect(()=>()=>{const op=pending.current;pending.current=null;op?.abort()},[])
 useEffect(()=>{if(top.current?.parentElement)top.current.parentElement.scrollTop=0},[plan,busy])
 async function start(){
  if(pending.current||plan||!request.trim()||error)return
  const controller=new AbortController()
  pending.current=controller
  wait(true)
  const timer=setTimeout(()=>controller.abort(),48000)
  try{
   const result=await analyze(request,controller.signal)
   if(controller===pending.current)show(result)
  }catch(e){
   if(controller===pending.current)fail(controller.signal.aborted?'응답을 기다리다 중단했어요.':e instanceof Error&&e.constructor===Error?e.message:'분석 서버와 연결하지 못했어요.')
  }finally{
   clearTimeout(timer)
   if(controller===pending.current){pending.current=null;wait(false)}
  }
 }
 function use(){
  if(!plan)return
  const {notes,terms}=selectPlan(plan,values)
  onUse(notes,terms)
 }
 return <section className="ma-plan" ref={top}>
  {!plan?<><p>앱의 목적과 필요한 화면을 정리하고, 정하지 않은 조건이 있으면 질문을 받아요.</p>
   <blockquote>{request}</blockquote>
   {error?<div className="ma-note" role="alert">{error} 자동으로 다시 요청하지 않아요. 입력한 내용으로 계속할 수 있어요.</div>:
    <div className="ma-note"><ShieldCheck size={19}/><span>위 문장을 OpenAI에 한 번 보내요. API 이용료가 발생할 수 있어요. 개인정보나 비밀 키가 있다면 먼저 지워 주세요.</span></div>}
   <div aria-live="polite">{!error&&<button className="iv-main" disabled={busy} onClick={start}>
    {busy?<><LoaderCircle size={17} className="ma-spin"/>기획하는 중</>:<>동의하고 한 번 분석하기<ArrowRight size={16}/></>}</button>}</div>
   {!busy&&<button className="ma-quiet" onClick={onSkip}>AI 없이 기기에서 찾기</button>}
   {busy&&<p>창을 닫으면 기다리기를 멈춰요. 이미 전송한 요청에는 요금이 발생할 수 있어요.</p>}
  </>:<>
   <div className="ma-intro">
    <span><Compass size={16}/>AI 기획안</span>
    <h3>{plan.name}</h3><p>{plan.summary}</p>
    <div className="ma-ink"><i style={{background:plan.accent}}/>추천 강조색 {plan.accent}</div>
   </div>
   <details className="ma-facts"><summary>반영할 조건 {plan.details.length}개<ChevronDown size={16}/></summary>
    <ul>{plan.details.map((d,i)=><li key={i}>{d.text}</li>)}</ul></details>
   <div className="ma-steps"><b>제안된 화면 흐름</b>
    {plan.steps.map((s,i)=><details key={i}><summary><em>{i+1}</em><strong>{s.title}</strong><span>{s.action}</span><ChevronDown size={15}/></summary><p>{s.description}</p></details>)}
   </div>
   {plan.questions.length>0&&<div className="ma-options">
    <b>정해 둔 것만 골라 주세요</b><p>답변은 이 기기에서만 반영해요. 다시 누르면 선택을 풀 수 있어요.</p>
    {plan.questions.map(({prompt,options,tip},i)=>
     <fieldset key={i}><legend>{prompt}</legend>
      {options.map((label,j)=><button key={j} aria-pressed={values[i]===label} onClick={()=>pick(prev=>{
       const copy={...prev}
       if(copy[i]===label)delete copy[i];else copy[i]=label
       return copy
      })}>{values[i]===label&&<Check size={15}/>}{label}</button>)}
      <small>{tip}</small>
     </fieldset>)}
   </div>}
   <p>이 계획은 개발 지시서에 들어가요. 다음 단계에서는 미리 만든 앱 중 비슷한 홈을 찾아요.</p>
   <button className="iv-main" onClick={use}>이 계획으로 예시 찾기<ArrowRight size={16}/></button>
  </>}
 </section>
}
