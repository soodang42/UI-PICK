// Only the optional local studio imports this module. It never reads browser or server credentials.
export type Advice={
 name:string
 summary:string
 accent:string
 details:{kind:string,text:string}[]
 steps:{title:string,action:string,description:string}[]
 questions:{prompt:string,options:string[],tip:string}[]
}
const line=(x:unknown):x is string=>typeof x==='string'&&x.trim().length>0
const list=(a:unknown,min:number,max:number):a is unknown[]=>Array.isArray(a)&&a.length>=min&&a.length<=max
const reason:Record<string,string>={
 budget:'남은 이용 한도 안에서 분석할 수 없어요.',
 missing_key:'이 PC에서 사용할 AI 연결을 찾지 못했어요.',
 auth:'AI 연결 설정을 확인해 주세요.',
 quota:'연결된 계정의 이용 한도에 도달했어요.',
 rate_limit:'AI 요청이 몰려 있어요.',
 timeout:'AI 응답이 늦어지고 있어요.',
 session:'연결 정보가 바뀌었어요. 새로고침하면 다시 연결할 수 있어요.',
 size:'한 번에 보낼 수 있는 크기를 넘었어요. 문장을 줄이거나 기기에서 그대로 찾아보세요.',
 invalid_input:'연락처, 비밀 키와 코드를 빼고 앱 설명만 적어 주세요.',
 schema:'AI가 보낸 기획안이 완전하지 않아 사용하지 않았어요.'
}
export function explain(code:unknown):string{
 return typeof code==='string'&&Object.hasOwn(reason,code)?reason[code]:'지금은 AI 분석을 사용할 수 없어요.'
}
type ResponseShape={source?:unknown,error?:unknown,fallback_reason?:unknown,summary?:unknown,blueprint?:{name?:unknown,accent?:unknown,screens?:unknown},findings?:unknown,questions?:unknown}
const object=(a:unknown):a is Record<string,unknown>=>a!==null&&typeof a==='object'&&!Array.isArray(a)
const detail=(f:unknown):f is Advice['details'][number]=>object(f)&&line(f.text)&&line(f.kind)
const screen=(s:unknown):s is Advice['steps'][number]=>object(s)&&line(s.title)&&line(s.description)&&line(s.action)
const question=(q:unknown):q is Advice['questions'][number]=>object(q)&&line(q.prompt)&&list(q.options,2,3)&&q.options.every(line)&&line(q.tip)
export function validate(answer:ResponseShape):Advice{
 if(answer?.source!=='ai'||answer.error||answer.fallback_reason)throw Error(explain(answer?.error||answer?.fallback_reason))
 const b=answer.blueprint
 if(!line(b?.name)||!line(answer.summary)||typeof b.accent!=='string'||!/^#[\da-f]{6}$/i.test(b.accent)
  ||!list(answer.findings,1,12)||!answer.findings.every(detail)
  ||!list(b.screens,3,7)||!b.screens.every(screen)
  ||!list(answer.questions,0,3)||!answer.questions.every(question))
  throw Error(reason.schema)
 return {name:b.name,summary:answer.summary,accent:b.accent,
  steps:b.screens.map(({title,action,description})=>({title,action,description})),
  questions:answer.questions.map(({prompt,options,tip})=>({prompt,options,tip})),
  details:answer.findings.map(({text,kind})=>({text,kind}))}
}
export function selectPlan(plan:Advice,replies:Record<number,string>){
 const answers=plan.questions.flatMap(({prompt},i)=>replies[i]?[prompt+' — '+replies[i]]:[])
 const requirements=plan.details.map(x=>x.text)
 const flow=plan.steps.map((s,i)=>(i+1)+'. '+s.title+' · '+s.action+' — '+s.description)
 const notes=['제안 이름 · '+plan.name,plan.summary,'강조색 제안 · '+plan.accent,
  ...requirements.map(x=>'요구사항 · '+x),...answers.map(x=>'선택한 답변 · '+x),...flow]
 const terms=[...Object.values(replies),...plan.details.filter(f=>['purpose','feature','audience'].includes(f.kind)).map(f=>f.text),
  plan.summary, ...plan.steps.map(s=>s.action)].join(' ')
 return {notes,terms}
}

export async function analyze(request:string,signal:AbortSignal):Promise<Advice>{
 // get fresh status only after an explicit confirmation. No auto retry and no cross-origin redirect.
 if(location.origin!=='http://127.0.0.1:8776')throw Error(explain('session'))
 const options:RequestInit={signal,mode:'same-origin',redirect:'error',cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer'}
 const body=JSON.stringify({project_id:'mobile-'+crypto.randomUUID(),surface:'app',text:request,consent:true})
 if(new TextEncoder().encode(body).length>65536)throw Error(reason.size)
 const status=await fetch('/api/status',options)
 if(!status.ok)throw Error(explain('unavailable'))
 const setup=await status.json()
 if(!setup.available||!setup.model||!line(setup.token))throw Error(explain(setup.remaining_krw===0?'budget':'missing_key'))
 const response=await fetch('/api/analyze',{...options,method:'POST',body,
  headers:{'Content-Type':'application/json','X-UI-Pick':setup.token}})
 if(!response.ok)throw Error(explain(({403:'session',413:'size',422:'invalid_input'} as Record<number,string>)[response.status]))
 return validate(await response.json())
}
