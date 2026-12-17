import model from './actions-model.json' with {type:'json'}

// Kept in sync with learning/actions/train.py, including the exclusions. These
// are candidate controls, never permission to submit, send or schedule anything.
const terms:Record<string,number[]> = model.terms
const deny = new RegExp(model.deny)
const split = new RegExp(model.split)
function normalize(text:string) {
  let s=text.normalize('NFKC').toLowerCase()
  if(deny.test(s))s=s.split(split).map(clause=>clause.split(deny).at(-1)).join(' ')
  return s.replace(/[^가-힣a-z0-9]+/g,'')
}

export function predictActions(text:string):string[]{
  const input=normalize(text)
  const scores=model.labels.map(()=>0)
  const seen=new Set<string>()
  // Binary n-grams. Repeating an ambiguous phrase cannot increase confidence.
  for(let i=0;i<input.length-1;i++){
    for(let n=2;n<=4&&i+n<=input.length;n++){
      const term=input.slice(i,i+n)
      if(seen.has(term)||!Object.hasOwn(terms,term))continue
      seen.add(term)
      for(const code of terms[term])scores[Math.floor(code/10000)]+=code%10000
    }
  }
  return scores.map((_,i)=>i).filter(i=>scores[i]>=model.threshold)
    .sort((a,b)=>scores[b]-scores[a]).map(i=>model.labels[i])
}
