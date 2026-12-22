import type {Variant} from './schema'

// Read the learned values only as starting proportions. A user's explicit
// type size, radius, palette, etc. win via the element's own style rules.
export function profileVars(v:Variant,radius:number):Record<string,number|string>{
 const f=v.proportions
 if(!f)return {}
 const limit=(x:number,min:number,max:number,base:number)=>Number.isFinite(x)?Math.min(max,Math.max(min,x)):base
 const px=(x:number)=>x+'px'
 const head=limit(f.head,21,30,24)
 const [peak,columns,mid,power]=f.balance||[3,5,47,116]
 const metrics={
  '--ref-emphasis':px(Math.round(limit(head*.76+(power-116)*.24,17,26,19))),
  '--ref-leading':px(Math.round(limit(64+(power-108)*1.45+(columns-4)*5,66,117,84))),
  '--ref-entry':px(Math.round(limit(56+(peak-2)*1.8+(6-columns)*2.5,52,72,57))),
  '--ref-index':px(Math.round(limit((50-mid)*2+23,20,40,28))),
 }
 return {
  ...metrics,'--ref-heading':px(head),
  '--ref-weight':limit(f.weight,610,890,760),
  '--ref-body':px(limit(f.body,13,16,14)),
  '--ref-cta':px(limit(f.button,44,57,48)),
  '--ref-round':px(radius!==v.round||radius<4||f.curve<0?radius:limit(f.curve,3,29,radius)),
  '--ref-align':f.center?'center':'flex-start',
  '--ref-media':px(Math.round(176+limit(f.media,0,48,25)*2.5)),
 }
}
