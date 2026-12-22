import {match,normalized,summary} from './score.mjs'

// Both inputs are JSON values. Ignore object key order but preserve candidate rank.
function equal(a,b){
 if(Object.is(a,b))return true
 if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false
 const keys=Object.keys(a)
 return keys.length===Object.keys(b).length&&keys.every(k=>Object.hasOwn(b,k)&&equal(a[k],b[k]))
}
function check(ok,message){
 if(!ok)throw new Error(message)
}
const text=s=>typeof s==='string'&&s.trim().length>0
const date=s=>text(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString()===s
// summary() indexes a plain object by feature ID. Never allow inherited keys.
const validItem=x=>x&&text(x.name)&&text(x.key)&&/^(?:ui:)?[a-zA-Z][\w-]*$/.test(x.key)&&!Object.hasOwn(Object.prototype,x.key)
const unique=items=>new Set(items.map(x=>x.key)).size===items.length

function rescore(row,where){
 check(row&&text(row.id)&&text(row.query)&&normalized(row.query)&&date(row.at)&&
  typeof row.version==='string'&&/^[0-9a-f]{12}$/.test(row.version),where+'기록 형식 오류')
 const {expected,groups}=row
 check(Array.isArray(expected)&&expected.length>=2&&expected.length<=83&&
  expected.every(e=>validItem(e)&&e.kind===(e.key.startsWith('ui:')?'ui':'native'))&&unique(expected),
  where+'기대 기능이 잘못됐습니다.')
 check(Array.isArray(groups)&&groups.every(g=>g&&text(g.text)&&text(g.action)&&Array.isArray(g.items)&&
  g.items.length>0&&g.items.length<=3&&g.items.every(validItem)&&unique(g.items)),
  where+'추천 그룹이 잘못됐습니다.')
 const keys=expected.map(e=>e.key)
 const score=match(keys,groups)
 check(Object.keys(score).every(k=>equal(score[k],row[k])),where+'저장한 점수와 재계산 결과가 다릅니다.')
 return {expected,...score,labels:keys.sort(),predictions:groups.map(g=>g.items.map(it=>it.key))}
}

export function aggregate(exports){
 return aggregateRanks(exports).counts
}

export function aggregateRanks(exports){
 check(exports.length===3,'추천평가 JSON 파일 3개를 순서대로 지정하세요.')
 const ids=new Set(),byQuery=new Map()
 let version,duplicates=0
 for(const [i,data] of exports.entries()){
  const file=(i+1)+'번 파일 '
  check(data?.format==='ui-pick-field-1'&&data.topK===3&&date(data.at)&&
   Array.isArray(data.records)&&data.records.length>0,file+'형식이 다르거나 비어 있습니다.')
  const rows=data.records.map((row,index)=>{
   const where=file+(index+1)+'번째 기록 · '
   const result=rescore(row,where)
   version??=row.version
   check(row.version===version,where+'다른 버전이 섞였습니다.')
   check(!ids.has(row.id),where+'같은 기록이 두 번 들어왔습니다.')
   ids.add(row.id)
   const key=normalized(row.query)
   const prior=byQuery.get(key)
   if(prior){
    check(equal(prior.labels,result.labels)&&equal(prior.predictions,result.predictions),
     where+prior.where+'같은 요청의 정답이나 추천 결과가 다릅니다.')
    duplicates++
   }else byQuery.set(key,{...result,where})
   return result
  })
  check(equal(summary(rows),data.counts),file+'합계가 재계산 결과와 다릅니다.')
 }
 const uniqueRows=[...byQuery.values()]
 const {sentences,passed,expected,matched,extraGroups}=summary(uniqueRows)
 // A valid top-three assignment can use lower ranks even if all first picks
 // match. Re-run the matching using only the first candidate in each group.
 const firstPassed=uniqueRows.filter(({labels,predictions})=>
  match(labels,predictions.map(([key])=>({items:[{key}]}))).pass
 ).length
 return {firstPassed,counts:{version,duplicates,sentences,passed,expected,matched,extraGroups}}
}
