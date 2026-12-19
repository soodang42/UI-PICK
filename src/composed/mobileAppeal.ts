import model from './mobile-appeal.json'

const classes=['button','image','row','field','text','icon'] as const
type Kind=typeof classes[number]
export type MobileBox=[Kind,number,number,number,number]
type Box=MobileBox
const sum=(values:number[])=>values.reduce((a,b)=>a+b,0)

// Exact counterpart of features() in training/mobile_appeal.py, in model.names order.
function vector(boxes:Box[]){
 const out:number[]=[]
 const cells=new Set<number>()
 for(const key of ['all',...classes]){
  const group=boxes.filter(([kind])=>key==='all'||key===kind)
  const n=group.length
  if(!n){out.push(...Array(9).fill(0));continue}
  const widths=group.map(([,l,r])=>(r-l)/999)
  const heights=group.map(([,,,t,b])=>(b-t)/999)
  const areas=widths.map((v,i)=>v*heights[i])
  out.push(Math.min(1,Math.log1p(n)/Math.log(65)),Math.min(1,sum(areas)),Math.max(...areas),
   sum(widths)/n,sum(heights)/n,Math.max(...widths),Math.max(...heights),
   sum(group.map(([,l,r])=>l+r))/(1998*n),sum(group.map(([,,,t,b])=>t+b))/(1998*n))
 }
 for(const values of [boxes.map(([,l])=>l),boxes.map(([,,r])=>r),
   boxes.map(([,l,r])=>r-l),boxes.map(([,,,t,b])=>b-t)]){
  out.push(values.length?1-new Set(values.map(v=>Math.floor(v/20))).size/values.length:0)
 }
 for(const [,l,r,t,b] of boxes){
  for(let i=Math.floor(l/50);i<Math.ceil(r/50);i++)
   for(let j=Math.floor(t/25);j<Math.ceil(b/25);j++)cells.add(i*40+j)
 }
 const points=[...cells]
 out.push(points.length/800,points.filter(k=>k%40<10).length/200,points.filter(k=>k%40>=30).length/200,
  Math.abs(sum(points.map(k=>k<400?1:-1)))/400)
 return out
}

/** Only geometry enters the vector. No strings, screenshots or SVG paths are read. */
export function mobileBoxes(node:HTMLElement):MobileBox[]{
 const frame=node.getBoundingClientRect()
 if(!(frame.width>0&&frame.height>0))return []
 const scroll=node.querySelector('.ph-scroll')
 const clip=scroll?.getBoundingClientRect()
 const boxes=new Map<string,Box>()
 for(const el of node.querySelectorAll('*')){
  if(el.matches('.ph-stats,.ph-line,script,style,[hidden]')||el.closest('.ph-stats,[hidden]'))continue
  const bounds=clip&&scroll?.contains(el)?clip:frame
  function add(kind:Kind,rect:DOMRect){
   const x=(v:number)=>Math.round((v-frame.left)*999/frame.width)
   const y=(v:number)=>Math.round((v-frame.top)*999/frame.height)
   const left=x(Math.max(rect.left,bounds.left,frame.left)),right=x(Math.min(rect.right,bounds.right,frame.right))
   const top=y(Math.max(rect.top,bounds.top,frame.top)),bottom=y(Math.min(rect.bottom,bounds.bottom,frame.bottom))
   if(right-left<20||bottom-top<10)return
   const box:Box=[kind,left,right,top,bottom]
   boxes.set(box.join(','),box)
  }
  if(el.matches('svg')){
   const rect=el.getBoundingClientRect()
   add(rect.width>=frame.width*.25||rect.height>=frame.height*.12?'image':'icon',rect)
   continue
  }
  if(el.closest('svg'))continue
  if(el.matches('input,textarea,select,[role=switch],[role=checkbox],[role=slider]'))add('field',el.getBoundingClientRect())
  else if(el.matches('button,a[href],[role=button]'))add('button',el.getBoundingClientRect())
  else if(el.matches('video,img,canvas,[role=img],.free-stage'))add('image',el.getBoundingClientRect())
  if(el.matches('li,tr,[role=listitem],.up-home-cell[data-role=recent],.up-home-cell[data-role=story]'))add('row',el.getBoundingClientRect())
  for(const child of el.childNodes){
   if(child.nodeType!==3)continue
   const range=node.ownerDocument.createRange()
   range.selectNodeContents(child)
   add('text',range.getBoundingClientRect())
  }
 }
 return [...boxes.values()].filter(([kind,...pos])=>kind!=='image'||!boxes.has(['icon',...pos].join(',')))
}

export function mobileFeatures(node:HTMLElement):number[]{
 return vector(mobileBoxes(node))
}

export function mobileAppeal(node:HTMLElement):number|null{
 if(!model.enabled||model.sd<=1e-6)return null
 const x=mobileFeatures(node)
 if(!x[0])return null
 let raw=model.bias
 for(let i=0;i<x.length;i++){
  const z=(x[i]-model.center[i])/model.scale[i]
  raw+=model.weights[i]*Math.min(4,Math.max(-4,z))
 }
 return Number.isFinite(raw)?(raw-model.mean)/model.sd:null
}
