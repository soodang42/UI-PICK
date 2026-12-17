import {items} from '../library/catalog'
import {directory} from '../library/directory'
import {extras} from '../visuals/catalog'
import model from './weights.json' with {type:'json'}

// Match training/train.py exactly. Only the fixed catalog is cached.
const normalize=(text:string)=>text.normalize('NFKC').toLowerCase().replace(/[^가-힣a-z0-9]/g,'')
function fragments(strings:string[]){
  const out=[new Set<string>(),new Set<string>()]
  for(const s of strings)for(let n=2;n<=3;n++){
    for(let i=0;i+n<=s.length;i++)out[n-2].add(s.slice(i,i+n))
  }
  return out
}

function buildIndex(){
  const rows=directory([...items,...extras]).items
  const df=new Map<string,number>()
  const docs=rows.map(item=>{
    const fields=[[item.name,item.en],[item.easyName],[item.alias],[item.description],
      [item.use],[item.pro],[item.feature,...item.actions]].map(values=>values.map(normalize))
    const all=fragments(fields.flat())
    for(const grams of all)for(const g of grams)df.set(g,(df.get(g)??0)+1)
    return {id:item.id,names:[...fields[0],...fields[1]],fields:[...fields.flatMap(fragments),...all]}
  })
  const weights=new Map<string,number>()
  for(const [key,freq] of df)weights.set(key,(1+Math.log((rows.length+1)/(freq+1)))**2)
  function mass(grams:Set<string>){
    let total=0
    for(const g of grams)total+=weights.get(g)??0
    return total
  }
  const vectors=new Map(docs.map(doc=>[doc.id,{...doc,norms:doc.fields.map(mass)}]))
  return {weights,mass,vectors}
}
let cached:ReturnType<typeof buildIndex>|undefined

type Reason='ranked'|'ambiguous'|'no-evidence'|'not-enough-candidates'
export type Decision={
  ids:string[]
  applied:boolean
  reason:Reason
  // Raw dot products in input order for parity tests, not percentages.
  scores:number[]
}

/** Rerank only already-eligible designs. No API, storage or additional candidates. */
export function learnedDecision(text:string,ids:string[]):Decision{
  const scores=ids.map(()=>0)
  const keep=(reason:Reason):Decision=>({ids:ids.slice(),scores,applied:false,reason})
  if(ids.length<2)return keep('not-enough-candidates')
  const query=normalize(text)
  if(query.length<2)return keep('no-evidence')
  const {weights,mass,vectors}=cached??=buildIndex()
  const parts=fragments([query]),lengths=parts.map(mass)
  if(!lengths[0]||vectors.size!==model.catalogSize)return keep('no-evidence')
  const results=new Map<string,{score:number;match:boolean}>()
  for(const [i,id] of ids.entries()){
    const doc=vectors.get(id)
    if(!doc)continue
    if(!results.has(id)){
      const exact=doc.names.some(name=>name.length>=2&&query.includes(name))
      let score=exact?model.weights.at(-1)!:0,match=exact
      for(const [j,grams] of doc.fields.entries()){
        const n=j%2
        if(!doc.norms[j]||!lengths[n])continue
        let shared=0,count=0
        for(const g of grams)if(parts[n].has(g)){
          shared+=weights.get(g)!
          count++
        }
        if(j>=doc.fields.length-2&&count>=2-n)match=true
        score+=model.weights[j]*shared/Math.sqrt(doc.norms[j]*lengths[n])
      }
      results.set(id,{score,match})
    }
    scores[i]=results.get(id)!.score
  }
  if(results.size<2)return keep('not-enough-candidates')
  // Round only for tie-breaking to avoid changing the order for numerical noise.
  const compare=(a:string,b:string)=>Math.round(results.get(b)!.score*1e10)-Math.round(results.get(a)!.score*1e10)
  const [first,second]=Array.from(results.keys()).sort(compare)
  const best=results.get(first)!
  if(!best.match)return keep('no-evidence')
  if(best.score-results.get(second)!.score<model.minGap)return keep('ambiguous')
  // Keep unknown IDs at their original positions and retain duplicates and stable ties.
  const ranked=ids.filter(id=>results.has(id)).sort(compare)
  let i=0
  return {ids:ids.map(id=>results.has(id)?ranked[i++]:id),applied:true,reason:'ranked',scores}
}

export function learnedRank(text:string,ids:string[]):string[]{
  return learnedDecision(text,ids).ids
}
