import model from './contrast.json'
import type {Fold} from './measureLayout'

// Compare two proposed viewports without painting either one. No brand,
// project identifiers, topic words, colour values or variant numbers.
type Band=Fold['bands'][number]
const content=(b:Band)=>b.kind!=='text'&&b.kind!=='button'
const family=(b:Band)=>{
 if(b.image)return 'image'
 if(['list','search','cards','checklist','vote'].includes(b.kind))return 'rows'
 if(['field','invite','chat'].includes(b.kind))return 'write'
 if(['counter','progress','stats','timer'].includes(b.kind))return 'figure'
 return b.kind
}
const near=(a:number,b:number,width=80)=>Math.max(0,1-Math.abs(a-b)/width)
function share(a:Band,b:Band){
 const end=Math.min(520,a.top+a.height,b.top+b.height)
 return Math.max(0,end-Math.max(a.top,b.top))/Math.max(a.height,b.height,1)
}

export function contrastFeatures(a:Fold,b:Fold){
 const x=a.bands.filter(content),y=b.bands.filter(content)
 const p=x[0],q=y[0]
 const m=a.bands.find(t=>t.kind==='button'),n=b.bands.find(t=>t.kind==='button')
 const ap=a.bands[0].kind==='text',bp=b.bands[0].kind==='text'
 const edges=(x:Fold,y:Fold)=>x.edges.reduce((s,t)=>s+Math.max(0,...y.edges.map(z=>near(z,t,48))),0)
 const titleBoth=ap&&bp
 const similar=p.kind===q.kind,sameFamily=family(p)===family(q)
 const titleCenter=(v:Fold)=>v.nav==='bar'||(v.nav!=='rail'&&v.center)
 const balance=(v:Fold)=>v.form.balance||[3,5,47,116]
 const above=a.action<=p.top,other=b.action<=q.top
 const overlap=share(p,q)
 const cta=near(a.action,b.action)
 const top=near(p.top,q.top)
 return {
  sameNav:+(a.nav===b.nav),headingCenter:+(titleCenter(a)===titleCenter(b)&&titleBoth),
  sameHeaderSymbol:+(a.nav==='tabs'&&b.nav==='tabs'&&titleBoth),
  headingShift:+(ap!==bp&&p.kind===q.kind),rounded:near(a.form.curve,b.form.curve,18),
  type:near(a.form.body,b.form.body,4),bold:near(a.form.weight,b.form.weight,120),
  mass:near(balance(a)[3],balance(b)[3],10),width:near(balance(a)[1],balance(b)[1],6),
  actionForm:+(m?.style==='bloom'||n?.style==='bloom'),
  longer:Math.max(a.bands.length,b.bands.length),shorter:Math.min(a.bands.length,b.bands.length),
  dense:Math.min(...[a,b].map(v=>v.bands.at(-1)!.top+v.bands.at(-1)!.height))/520,
  secondaryTop:x[1]&&y[1]?near(x[1].top,y[1].top,110):0,
  hasMedia:+(p.image||q.image),bothRows:+(family(p)==='rows'&&family(q)==='rows'),
  rowMismatch:+((family(p)==='rows')!==(family(q)==='rows')),
  bothSparse:+(p.items<2&&q.items<2),
  titleBoth:+titleBoth,headingMatch:+(ap===bp),titleSize:titleBoth?near(a.head,b.head,12):0,
  alignment:+(a.center===b.center),leadMatch:+similar,groupMatch:+sameFamily,
  sameLeadStyle:+(similar&&p.style===q.style),imageDiff:+(p.image!==q.image),imageBoth:+(p.image&&q.image),
  shortLead:Math.min(p.height,q.height)/400,longLead:Math.max(p.height,q.height)/400,
  secondaryBoth:+!!(x[1]&&y[1]),secondaryMatch:+!!(x[1]&&y[1]&&family(x[1])===family(y[1])),
  commonContent:new Set(x.filter(t=>y.some(u=>t.kind===u.kind)).map(t=>t.kind)).size,
  leadingAction:+(above&&other),actionOrder:+(above===other),buttonMatch:+(m?.style===n?.style),
  actionClose:cta,actionNear:near(a.action,b.action,190),actionSame:near(a.action,b.action,27),
  top,topNear:near(p.top,q.top,27),bottom:near(p.top+p.height,q.top+q.height),
  height:near(p.height,q.height),overlap,groupOverlap:+sameFamily*overlap,
  sameOverlap:+similar*overlap,sameTop:+similar*top,buttonAndBody:cta*overlap,
  sameCount:+(p.items===q.items&&sameFamily),
  sharedEdges:(edges(a,b)+edges(b,a))/Math.max(1,a.edges.length+b.edges.length),
  alignedContent:x.reduce((s,t)=>s+y.reduce((d,u)=>d+(t.kind===u.kind?share(t,u):0),0),0),
  alignedFamily:x.reduce((s,t)=>s+y.reduce((d,u)=>d+(family(t)===family(u)?share(t,u):0),0),0),
 }
}

const keys=Object.keys(model.weights) as (keyof typeof model.weights)[]
export function predictOverlap(a:Fold,b:Fold){
 if(!a.bands.some(content)||!b.bands.some(content))return 0
 const features=contrastFeatures(a,b)
 return Math.min(1,Math.max(0,keys.reduce((s,key)=>s+model.weights[key]*features[key],model.offset)))
}

// Use the most similar prior home. The regressor is imperfect, so retain
// explicit guards against matching focal regions and a nearly identical CTA.
export function crowding(next:Fold,history:Fold[]){
 const lead=next.bands.find(content)
 if(!lead)return 0
 return history.reduce((worst,view)=>{
  const first=view.bands.find(content)
  if(!first)return worst
  const overlap=predictOverlap(next,view)
  const aligned=share(lead,first)>.74&&Math.abs(next.action-view.action)<54
  const close=aligned?(lead.kind===first.kind?220:family(lead)===family(first)?148:96):0
  return Math.max(worst,Math.max(0,overlap-.63)*600+close)
 },0)
}
