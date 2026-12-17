import assert from 'node:assert/strict'
import test from 'node:test'
import {readFileSync} from 'node:fs'
import {describePattern,registeredIds} from '../src/library/search'
import {structureKey} from '../src/library/counts'

type Request = {
 project_id:string; task:string; text:string; surface:string; role:string
 candidate_ids:string[]; answered:string[]
 elements:{id:string;kind:string;locked:boolean}[]; allowed_targets:string[]
}

const data=(file:string)=>readFileSync(new URL('../data/day3/'+file,import.meta.url),'utf8')
const clean=(v:string)=>v.normalize('NFKC').replace(/[^\p{L}\p{N}]+/gu,'').toLowerCase()
const names=new Set(registeredIds)
const devices:Record<string,string[]>={app:['iOS','Android'],web:['mobile','desktop','tablet'],both:['iOS','Android','mobile','desktop','tablet']}

test('3일차 · 요청 60개와 300쌍을 검증하고 실행용 15개에 최종 평가 자료가 섞이지 않도록 한다',()=>{
 // Validate files locally without printing the hidden brief, submitting calls or grading.
 const projects=new Set<string>(),titles=new Set<string>(),texts=new Set<string>()
 const actions=new Set<string>()
 let pairs=0
 for(const [split,count] of [['train',30],['compare',15],['final',15]] as const){
  const requests:Request[]=JSON.parse(data(split+'.json'))
  const briefs:string[][]=JSON.parse(data('source/'+split+'.json'))
  const csv=data(split+'.csv').trim().split(/\r?\n/).slice(1)
  assert.equal(briefs.length,count)
  assert.equal(requests.length,count)
  assert.equal(csv.length,5*count)
  assert.deepEqual(new Set(requests.map(r=>r.task)),new Set(['recommend','clarify','edit']))
  assert.deepEqual(new Set(requests.map(r=>r.role)),new Set(['customer','admin']))
  assert.deepEqual(new Set(requests.map(r=>r.surface)),new Set(['app','web','both']))
  for(const [i,r] of requests.entries()){
   const [title,action,surface,role,task,text,answer,kind,fixed]=briefs[i]
   const id=r.project_id
   assert.ok(id.startsWith(split==='compare'?'trial-':split+'-'))
   assert.ok(!projects.has(id)&&!titles.has(clean(title))&&!texts.has(clean(r.text)),id)
   assert.ok(clean(r.text).length>15&&/[가-힣]/.test(r.text),id)
   assert.ok(!/@|https?:\/\/|01[016789][ -]?\d{3,4}[ -]?\d{4}|(?:sk-|AIza)[a-zA-Z0-9_-]{10,}/.test(r.text),id)
   assert.ok(r.surface===surface&&r.role===role&&r.task===task&&r.text===text,id)
   assert.deepEqual(r.answered,answer?[answer]:[])
   assert.equal(r.candidate_ids.length,5)
   assert.equal(new Set(r.candidate_ids.map(structureKey)).size,5,id)
   assert.equal(new Set(r.candidate_ids).size,5,id)
   for(const [j,ui] of r.candidate_ids.entries()){
    const meta=describePattern(ui)
    assert.ok(names.has(ui)&&meta,id)
    assert.equal(meta.actions[0],action,id)
    assert.ok(devices[surface].every(d=>meta.devices.includes(d)),id)
    const row=csv[5*i+j]
    assert.ok(row.startsWith('"'+id+'",')&&row.includes(',"'+ui+'",')&&row.endsWith(',""'.repeat(6)),id)
    pairs++
   }
   if(r.task==='edit'){
    assert.ok(r.candidate_ids.includes(kind)&&names.has(fixed),id)
    assert.deepEqual(r.elements,[{id:'focus',kind,locked:false},{id:'fixed',kind:fixed,locked:true}])
    assert.deepEqual(r.allowed_targets,['focus'])
   }else{
    assert.deepEqual(r.allowed_targets,[])
    assert.deepEqual(r.elements,[])
   }
   if(r.task==='clarify')assert.ok(r.answered.length>0)
   projects.add(id);titles.add(clean(title));texts.add(clean(r.text));actions.add(action)
  }
 }
 assert.equal(projects.size,60)
 assert.equal(pairs,300)
 assert.equal(actions.size,8)
})
