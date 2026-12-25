// Offline by default. --live --max-krw=N authorizes only these fixed fixture requests.
// A single local gateway handles credentials, payload validation and the shared budget.
import {guideWindow} from './guide-window.mjs'
import {cases} from './fixtures/guide.ts'
import {day20} from './fixtures/day20.mjs'
import {prompts} from './fixtures/mobile-fresh.mjs'
import {devicePlan,finish,isPlan,isReview,snapshot} from '../src/composed/guide.ts'
import {localComposition} from '../src/composed/local.ts'
import {validDesign} from '../src/composed/schema.ts'

const args=process.argv.slice(2)
const live=args.includes('--live')
const cap=Number(args.find(a=>a.startsWith('--max-krw='))?.split('=')[1])
const fresh=args.includes('--fresh')
const extra=args.includes('--day20')
if(extra&&fresh)throw Error('Choose either --day20 or --fresh')
const samples=extra||fresh?(extra?day20:prompts).map(([id,text,must,ban,style])=>({id,text,must:must.split(' '),ban:ban.split(' '),style})):
 cases.map(([text,,must,ban],i)=>({id:'G'+(i+1),text,must,ban}))
const root='http://127.0.0.1:8765/api/'
const options={redirect:'error',signal:AbortSignal.timeout(5000)}
const windowLimit=guideWindow()
let waitMs=0
let status,held=0,spent=0,calls=0
if(live){
 if(!Number.isSafeInteger(cap)||cap<1)throw Error('Set a positive integer --max-krw=N')
 status=await (await fetch(root+'status',options)).json()
 if(!status.available||!status.token||!Number.isFinite(status.guide_max_krw)||status.guide_max_krw<=0)throw Error('AI guide unavailable')
}
async function ask(row,phase,fields={}){
 const ceiling=status.guide_max_krw
 if(!Number.isFinite(status.remaining_krw)||held+ceiling>cap||ceiling>status.remaining_krw)throw Error('Budget ceiling reached')
 const waiting=performance.now()
 await windowLimit.ready()
 waitMs+=performance.now()-waiting
 held+=ceiling
 calls++
 const response=await fetch(root+'guide',{method:'POST',redirect:'error',signal:AbortSignal.timeout(45000),
  headers:{'Content-Type':'application/json','X-UI-Pick':status.token},
  body:JSON.stringify({project_id:'guide-test-'+row.id,surface:'app',consent:true,phase,text:row.text,...fields})})
 windowLimit.completed()
 if(!response.ok)throw Error('HTTP '+response.status)
 const data=await response.json()
 if(!Number.isFinite(data.cost_krw)||data.cost_krw<0||data.cost_krw>ceiling)throw Error('Invalid billing data')
 spent+=data.cost_krw
 held=spent
 status.remaining_krw=data.remaining_krw
 if(data.source!=='ai')throw Error('No AI response')
 return data.guide
}
function check(row,tools){
 return {missing:row.must.filter(k=>!tools.includes(k)),leaked:row.ban.filter(k=>tools.includes(k))}
}
const pass=({missing,leaked})=>!missing.length&&!leaked.length
function grade(row,d){
 if(!validDesign(d,undefined,9))throw Error('Invalid design')
 return d.variants.filter((v,i)=>{
  const c=snapshot(v,i)
  return pass(check(row,c.tools))&&(!row.must.includes('seats')||c.home[0]==='seats')&&
    Object.entries(row.style||{}).every(([k,value])=>String(v[k]).toLowerCase()===String(value).toLowerCase())
 }).length
}
const rows=[]
for(const row of samples){
 const start=performance.now()
 const raw=localComposition(row.text,'app',9)
 const device9=grade(row,raw)
 const deviceMs=Math.round(performance.now()-start)
 const guidedStart=performance.now()
 const p=devicePlan(row.text)
 const result={id:row.id,device9,deviceMs,devicePlan:check(row,p.required),guided9:isPlan(p)?grade(row,localComposition(row.text,'app',9,p)):null}
 result.guidedMs=Math.round(performance.now()-guidedStart)
 rows.push(result)
 if(!live)continue
 const time=performance.now(),before=spent,previousWait=waitMs
 try{
  const plan=await ask(row,'interpret')
  if(!isPlan(plan))throw Error('Invalid plan')
  result.aiPlan=check(row,plan.required)
  const draft=localComposition(row.text,'app',9,plan)
  result.beforeReview9=grade(row,draft)
  const review=await ask(row,'review',{plan,cards:draft.variants.map(snapshot)})
  if(!isReview(review,plan))throw Error('Invalid review')
  const out=finish(row.text,plan,draft,review)
  result.ai9=grade(row,out.design)
  result.repaired=out.count
 }catch(e){
  result.error=e.message
  // Do not retry a failed or possibly billed request.
  process.exitCode=1
  break
 }finally{
  result.waitMs=Math.round(waitMs-previousWait)
  result.aiMs=Math.round(performance.now()-time-(waitMs-previousWait))
  result.krw=spent-before
 }
}
const count=k=>rows.filter(r=>r[k]===9).length
console.log(JSON.stringify({mode:live?'live':'offline',fixture:extra?'day20':fresh?'mobile-fresh':'guide',total:samples.length,
 rowsRun:rows.length,deviceAll:count('device9'),deviceGuidedAll:count('guided9'),aiAll:live?count('ai9'):null,
 calls,reportedKrw:spent,maximumIncludingPending:held,rows},null,2))
