import {intentWeights} from './intent-weights'
import {entries} from './model'
import {similar} from './terms'

// The margin compares the best two independent action categories.
// Values are decision scores, not percentages.
export function readIntent(text:string){
 const {values,hits}=similar(text,intentWeights,entries.length)
 const order=Array.from(values.keys()).sort((a,b)=>values[b]-values[a])
 const top=order[0]
 const action=entries[top].actions[0]
 const next=order.find(i=>entries[i].actions[0]!==action)!
 return {entry:entries[top],score:values[top],gap:values[top]-values[next],hits:hits[top],action,values,order}
}

export function independentPair(left:string,right:string){
 if(left.length<4||right.length<4)return false
 const sure=(r:ReturnType<typeof readIntent>)=>r.score>=.72&&r.hits>=4&&r.gap>.29
 const a=readIntent(left)
 if(!sure(a))return false
 const b=readIntent(right)
 return sure(b)&&a.action!==b.action
}
