import {useEffect,useLayoutEffect,useRef,useState} from 'react'
import {ArrowRight,Check,Layers,LoaderCircle,RotateCcw,ShieldCheck,Sparkles} from 'lucide-react'
import {Dialog} from '../Home'
import {recommendationRequested} from './session'
import './ranking.css'

type Candidate={id:string;name:string}
type Role='customer'|'admin'
type Context={
  projectId:string;surface:'app'|'web';role:Role
  options:Candidate[];description:string;target:string;goal:string;feedback?:string
  goals:{name:string;count:number}[];selectGoal:(goal:string)=>void
}
type Status={available:boolean;token:string;model:string|null;warning:boolean;remaining_krw:number}
type Ranking={source:'ai'|'hybrid';ranking:{id:string;reason:string}[];questions:string[];model:string|null;warning:boolean}
type Result={scope:string;value?:Ranking;message?:string}
const local=typeof location!=='undefined'&&location.protocol==='http:'&&['127.0.0.1','localhost','[::1]'].includes(location.hostname)
const sourceNames={rules:'기본 추천(규칙)',ai:'AI 추천',hybrid:'AI + 자체 모델 추천'}
const fallback:Record<string,string>={
  invalid_input:'이메일, 전화번호, 키 또는 코드를 지우고 요청을 확인해 주세요.',
  auth:'모델을 사용할 권한이 없어요. 이 PC의 키 설정을 확인해 주세요.',
  schema:'AI가 보낸 추천 형식이 맞지 않아 기본 순서를 유지했어요.',
  rate_limit:'잠시 요청이 몰렸어요. 조금 뒤 다시 시도해 주세요.',
  quota:'모델의 사용 한도에 도달해 기본 추천으로 돌아왔어요.',
  network:'AI 서비스에 연결하지 못해 기본 순서를 유지했어요.',
  unknown_id:'목록에 없는 결과가 있어 원래 추천을 유지했어요.',
  session:'서버 연결이 바뀌었어요. 전송할 내용을 다시 확인해 주세요.',
  timeout:'AI 응답 시간이 길어 기본 순서를 유지했어요.',
  budget:'설정한 사용 한도에 도달했어요.',
  budget_exceeded:'설정한 사용 한도에 도달했어요.',
  unavailable:'AI 연결을 확인해 주세요.',
  invalid_response:'AI 답변을 확인할 수 없어 기본 순서를 유지했어요.',
  invalid_json:'AI 답변을 읽을 수 없어 기본 순서를 유지했어요.',
  missing_key:'서버에 AI 연결 설정이 필요해요.'
}

function message(code:unknown){
  if(typeof code==='string'&&Object.hasOwn(fallback,code))return fallback[code]
  return 'AI 추천을 가져오지 못해 기본 순서를 유지했어요.'
}

// The server checks the catalog first. Keep the displayed recommendation tied
// to exactly the same choices the user saw and approved before sending.
function isRanking(data:unknown,options:Candidate[]):data is Ranking{
  if(!data||typeof data!=='object')return false
  const {ranking,source,questions,model}=data as Ranking
  if(source!=='ai'&&source!=='hybrid')return false
  if(!Array.isArray(ranking)||ranking.length!==3)return false
  if(model!==null&&typeof model!=='string')return false
  if(!Array.isArray(questions)||questions.length>1||!questions.every(q=>typeof q==='string'&&q.trim()))return false
  const allowed=new Set(options.map(o=>o.id))
  return ranking.every(r=>r&&allowed.delete(r.id)&&typeof r.reason==='string'&&r.reason.trim())
}

function Review({context,initial,question,onClose,onApprove}:{
  context:Context;initial:string;question?:string;onClose:()=>void
  onApprove:(text:string,token:string)=>void
}){
  const [text,setText]=useState(initial)
  const [status,setStatus]=useState<Status>()
  const [checking,check]=useState(0)
  const [error,setError]=useState('')
  useEffect(()=>{
    const controller=new AbortController()
    const timer=setTimeout(()=>controller.abort(),6000)
    let mounted=true
    setError('');setStatus(undefined)
    async function load(){
      try{
        const response=await fetch('/api/status',{mode:'same-origin',cache:'no-store',redirect:'error',signal:controller.signal})
        if(!response.ok)throw Error()
        const data:Status=await response.json()
        if(!mounted)return
        if(data.available!==true||!data.token||!data.model){
          setError(data.remaining_krw<=0?fallback.budget:'AI 연결이 아직 준비되지 않았어요. 서버 설정을 확인해 주세요.')
        }else setStatus(data)
      }catch{
        if(mounted)setError('AI 서버에 연결할 수 없어요. 기본 추천은 계속 사용할 수 있어요.')
      }finally{clearTimeout(timer)}
    }
    void load()
    return ()=>{mounted=false;clearTimeout(timer);controller.abort()}
  },[checking])
  return <Dialog title="AI 추천받기" width={508} close={onClose}>
    <div className="pick-ai-review">
      <p>{question||'어떤 디자인이 필요한가요?'}</p>
      <textarea className="u-field" aria-label="AI에 보낼 요청" maxLength={1800} value={text} onChange={e=>setText(e.target.value)}
        placeholder="누가 어떤 일을 할 때 쓰는 화면인지 적어 주세요."/>
      <div className="pick-ai-context">
        <strong>{context.target} · {context.role==='admin'?'관리자용':'고객용'} · 비교할 디자인 {context.options.length}개</strong>
        <span>{context.options.map(c=>c.name).join(' · ')}</span>
      </div>
      <p className="pick-ai-note"><ShieldCheck size={17}/>위 요청과 이용자·기기 조건, 후보 정보만 모델에 보내요. 기획서와 첨부 파일은 보내지 않아요. 개인정보는 빼 주세요.</p>
      <div role="status" className="pick-ai-state">
        {error?<>{error}<button onClick={()=>check(n=>n+1)}><RotateCcw size={13}/>연결 다시 확인</button></>
          :status?<>{status.model} 사용 예정 · 요청 후 취소해도 비용이 발생할 수 있어요.
            {/gemini|google/i.test(status.model||'')&&<strong>Google 무료 모델에는 공개해도 되는 내용만 입력해 주세요.</strong>}
            {status.warning&&<strong>남은 예산 {Math.floor(status.remaining_krw).toLocaleString('ko-KR')}원</strong>}</>
          :'연결을 확인하고 있어요…'}
      </div>
      <footer>
        <button className="btn" onClick={onClose}>취소</button>
        <button className="btn primary" disabled={!text.trim()||!status} onClick={()=>status&&onApprove(text.trim(),status.token)}>
          동의하고 추천받기<ArrowRight size={15}/>
        </button>
      </footer>
    </div>
  </Dialog>
}

export function useRanking(scope:string){
  const [result,setResult]=useState<Result>()
  const [pending,setPending]=useState(false)
  const [review,open]=useState(false)
  const input=useRef('')
  const running=useRef<AbortController|undefined>(undefined)
  function stop(){
    const controller=running.current
    running.current=undefined
    controller?.abort()
  }
  useLayoutEffect(()=>{
    setResult(undefined);setPending(false);open(false);input.current=''
    return stop
  },[scope])
  const current=result?.scope===scope?result:undefined
  const resultData=current?.value
  async function request(context:Context,text:string,token:string){
    if(running.current)return
    const controller=new AbortController()
    running.current=controller
    open(false);setPending(true);setResult(undefined);input.current=text
    const timer=setTimeout(()=>controller.abort(),35000)
    try{
      const requestPromise=fetch('/api/recommend',{
        method:'POST',mode:'same-origin',cache:'no-store',redirect:'error',signal:controller.signal,
        headers:{'Content-Type':'application/json','X-UI-Pick':token},
        body:JSON.stringify({project_id:context.projectId,task:'recommend',surface:context.surface,role:context.role,
          text,candidate_ids:context.options.map(o=>o.id),consent:true})
      })
      recommendationRequested(context.projectId,token)
      const reply=await requestPromise
      const data=await reply.json().catch(()=>null)
      if(running.current!==controller)return
      if(reply.ok&&isRanking(data,context.options))setResult({scope,value:data})
      else setResult({scope,message:message(data?.fallback_reason||(reply.ok?'invalid_response':'unavailable'))})
    }catch{
      if(running.current===controller)setResult({scope,message:controller.signal.aborted?fallback.timeout:fallback.unavailable})
    }finally{
      clearTimeout(timer)
      if(running.current===controller){running.current=undefined;setPending(false)}
    }
  }
  function panel(context:Context){
    const source=resultData?.source||'rules'
    const enough=context.options.length>=3
    const question=resultData?.questions[0]
    const role=context.role==='admin'?'관리자':'고객'
    const initial=input.current||([context.target,role+'용 화면',context.goal].filter(Boolean).join(' · ')+'에 어울리는 디자인을 추천해 줘.\n'+(context.feedback||'')).slice(0,1800)
    return <section className="pick-ai" aria-label="추천 방식" data-source={source}>
      <div className="pick-ai-summary" aria-live="polite">
        <div>
          <b>{resultData?<Check size={14}/>:<Layers size={14}/>}{sourceNames[source]}</b>
          <span>{pending?'후보를 비교하고 있어요…':resultData?[context.goal,resultData.model].filter(Boolean).join(' · '):context.description}</span>
        </div>
        {current?.message&&<p>{current.message}</p>}
        {question&&<p>{question}</p>}
        {resultData?.warning&&<p>팀의 AI 사용 예산이 얼마 남지 않았어요.</p>}
        {local&&!enough&&<p>같은 동작을 지원하는 후보가 3개 이상이면 AI 추천을 받을 수 있어요.</p>}
      </div>
      {local&&enough&&<div className="pick-ai-actions">
        {!pending&&!resultData&&(context.goals.length>1
          ?<select aria-label="AI로 비교할 동작" value={context.goal} onChange={e=>context.selectGoal(e.target.value)}>
            {context.goals.map(({name,count})=><option key={name} value={name}>{name} {count}개 비교</option>)}
          </select>
          :<span>{context.goal} {context.options.length}개 비교</span>)}
        {pending?<button className="btn small" onClick={()=>{stop();setPending(false);setResult({scope,message:'추천을 취소했어요.'})}}><LoaderCircle size={15}/>취소</button>:<>
          {resultData&&<button className="btn small ghost" onClick={()=>setResult(undefined)}>기본 순서로</button>}
          <button className="btn small primary" onClick={()=>open(true)}><Sparkles size={15}/>{question?'답변하기':resultData?'다시 추천':current?.message?'다시 시도':'AI 추천받기'}</button>
        </>}
      </div>}
      {local&&review&&enough&&<Review context={context} question={question} initial={initial}
        onClose={()=>open(false)} onApprove={(text,token)=>request(context,text,token)}/>}
    </section>
  }
  return {ranking:resultData?.ranking,panel}
}
