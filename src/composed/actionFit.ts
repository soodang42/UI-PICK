import fit from './action-fit.json' with {type:'json'}
import type {Kind} from './schema'

const model:Partial<Record<Kind,Partial<Record<Kind,number>>>>=fit

// The caller determines eligibility (requested actions vs secondary tools,
// available destinations, permissions and exclusions). Co-occurrence is not
// a reason to insert a new permission or infer the next step of a workflow.
export function rankCompanions(seen:Kind[],candidates:Kind[]):Kind[]{
 const anchors=[...new Set(seen)]
 const scores=candidates.map((kind,index)=>({
  kind,index,score:anchors.reduce((sum,k)=>sum+(model[k]?.[kind]??0),0)
 }))
 return scores.sort((a,b)=>b.score-a.score||a.index-b.index).map(row=>row.kind)
}

// Only offer low-risk local tools to round out an unfamiliar brief. Avoid
// third-party access, location or a made-up schedule when the prompt is sparse.
export function localTools(kinds:Kind[]):Kind[]{
 const candidates:Kind[]=['list','field','search','choice','stats']
 // Search and cards both reuse the topic inventory. If one is already present,
 // do not add yet another copy of the same collection for a different control.
 const compact=kinds.includes('cards')?candidates.filter(k=>k!=='search'):candidates
 return rankCompanions(kinds,compact.filter(k=>!kinds.includes(k)))
}
