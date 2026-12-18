// Audit the development split only. Never open compare/final or write labels.
import {readFile,mkdir,writeFile} from 'node:fs/promises'
const catalog=JSON.parse(await readFile(new URL('../data/ui-catalog.json',import.meta.url),'utf8')).items
const requests=JSON.parse(await readFile(new URL('../data/day3/train.json',import.meta.url),'utf8'))
const byId=new Map(catalog.map(item=>[item.id,item]))
const devices={app:['iOS','Android'],web:['desktop','tablet','mobile'],both:['iOS','Android','desktop','tablet','mobile']}
const rows=requests.map(request=>{
 const seen=new Set(),candidates=[],excluded=[]
 let common
 for(const id of request.candidate_ids){
  const item=byId.get(id)
  const reason=!item?'미등록':devices[request.surface].some(device=>!item.devices.includes(device))?'기기 미지원':seen.has(item.structure)?'구조 중복':''
  if(reason){excluded.push({id,reason});continue}
  seen.add(item.structure);candidates.push(id)
  common=common?common.filter(action=>item.actions.includes(action)):item.actions.slice()
 }
 return {request:request.project_id,task:request.task,surface:request.surface,candidates,commonActions:common??[],shortage:Math.max(0,5-candidates.length),excluded}
})
const report={source:'data/day3/train.json only',requests:rows.length,candidatePairs:rows.reduce((n,row)=>n+row.candidates.length,0),shortage:rows.reduce((n,row)=>n+row.shortage,0),rows}
await mkdir(new URL('../.local/qa/',import.meta.url),{recursive:true})
await writeFile(new URL('../.local/qa/day5-candidates.json',import.meta.url),JSON.stringify(report,null,2)+'\n')
console.log('개발용 '+report.requests+'건 · 후보 '+report.candidatePairs+'쌍 · 부족 '+report.shortage+'개 · 원문·평가 점수·최종 시험 자료 제외')
if(rows.some(row=>row.shortage||!row.commonActions.length))process.exitCode=1
