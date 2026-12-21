// Each expectation and each recommendation group contribute at most one hit.
// Augmenting paths let a later, more constrained group take an earlier hit.
export function match(expected,groups){
 const chosen=new Map()
 function assign(group,visited){
  for(const item of groups[group].items.slice(0,3)){
   if(!expected.includes(item.key)||visited.has(item.key))continue
   visited.add(item.key)
   if(!chosen.has(item.key)||assign(chosen.get(item.key),visited)){
    chosen.set(item.key,group)
    return true
   }
  }
  return false
 }
 for(let i=0;i<groups.length;i++)assign(i,new Set())
 const used=new Set(chosen.values())
 const matches=expected.map(key=>{
  const group=chosen.get(key)
  if(group===undefined)return {key,group:null,rank:null}
  return {key,group:group+1,rank:groups[group].items.findIndex(item=>item.key===key)+1}
 })
 const extra=groups.flatMap((_,index)=>used.has(index)?[]:[index+1])
 const hits=chosen.size
 return {hits,extra,matches,pass:hits===expected.length&&extra.length===0}
}

export function summary(records){
 const counts={sentences:records.length,passed:0,expected:0,matched:0,extraGroups:0,features:{}}
 for(const row of records){
  counts.passed+=Number(row.pass)
  counts.expected+=row.expected.length
  counts.matched+=row.hits
  counts.extraGroups+=row.extra.length
  for(const {key,name} of row.expected){
   const feature=counts.features[key]??={name,expected:0,matched:0}
   feature.expected++
   if(row.matches.some(hit=>hit.key===key&&hit.group!==null))feature.matched++
  }
 }
 return counts
}

export const normalized=text=>text.normalize('NFKC').toLowerCase().replace(/[\s,.!?。！？~]+/gu,'')
export function checkInput(query,chosen,records){
 const key=normalized(query)
 if(!key)return '먼저 새로운 요청을 입력해 주세요.'
 if(records.some(row=>normalized(row.query)===key))return '이미 평가한 요청입니다. 새 문장을 입력해 주세요.'
 if(new Set(chosen).size<2)return '기대하는 기능을 2개 이상 선택해 주세요.'
 return ''
}
