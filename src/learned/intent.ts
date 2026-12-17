import weights from './intent-weights.json' with {type:'json'}

// Mirrors learning/train.py. All vocabulary entries and coefficients were
// learned offline. No network access, raw training text or user state needed.
const terms:Record<string,number[]>=weights.terms
export type IntentPrediction={label:string;confidence:number;accepted:boolean}

export function predictIntent(text:string):IntentPrediction {
  const input=text.normalize('NFKC').toLowerCase().replace(/[^가-힣a-z0-9]+/g,'')
  const counts=new Map<string,number>()
  for(let start=0;start<input.length-1;start++){
    for(let size=2;size<=4&&start+size<=input.length;size++){
      const term=input.slice(start,start+size)
      if(Object.hasOwn(terms,term))counts.set(term,(counts.get(term)??0)+1)
    }
  }
  if(!counts.size)return {label:'other',confidence:0,accepted:false}
  const logits=weights.bias.map(()=>0)
  let sum=0
  for(const [term,n] of counts){
    const column=terms[term]
    const tfidf=(1+Math.log(n))*column[0]
    sum+=tfidf*tfidf
    for(let i=0;i<logits.length;i++)logits[i]+=tfidf*column[i+1]
  }
  const scale=1000*Math.sqrt(sum)
  for(let i=0;i<logits.length;i++)logits[i]=logits[i]/scale+weights.bias[i]
  const max=Math.max(...logits),index=logits.indexOf(max)
  const scores=logits.map(v=>Math.exp(v-max))
  const confidence=1/scores.reduce((a,b)=>a+b,0)
  const runnerUp=Math.max(...scores.filter((_,i)=>i!==index))*confidence
  const label=weights.labels[index]
  return {label,confidence,accepted:label!=='other'&&confidence>=weights.threshold&&confidence-runnerUp>=weights.margin}
}
