import model from './concepts.json' with {type:'json'}

export type Concept = 'folio'|'grid'|'pulse'|'story'

// Each feature is binary. The four logits only order the options; they do
// not estimate visual quality or the probability of user preference.
export function conceptOrder(actions:readonly string[]):Concept[]{
  const scores=model.bias.slice()
  const features:Record<string,number[]>=model.features
  let matched=false
  for(const id of new Set(actions)){
    if(!Object.hasOwn(features,id))continue
    matched=true
    features[id].forEach((weight,i)=>{scores[i]+=weight})
  }
  const labels=model.labels as Concept[]
  // Without recognised actions there is no evidence to rank one first.
  if(!matched)return labels.slice()
  return labels.map((id,i)=>({id,score:scores[i]}))
    .sort((a,b)=>b.score-a.score).map(row=>row.id)
}
