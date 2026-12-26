import {similarSpaces} from './spaceDistance'
import type {Variant} from './schema'

type Motif={shape:string;xy:number[];mass:number}
type Part={kind:string;children:Part[];cols?:number}
type Profile={motifs:Motif[];layout:string[]}
const splitAttrs=(attrs:string)=>new Map(Array.from(attrs.matchAll(/(?:^|\s)([a-z]+)=(.*?)(?=\s+[a-z]+=|$)/g),m=>[m[1],m[2]]))
// Compare the actual contours on the 320-unit drawing plane. Use the midpoint
// of a bound interval instead of sampling a person's live input.
function contour(attrs:Map<string,string>,height:number):Motif|undefined{
 const num=(key:string,fallback=0)=>{
  const raw=attrs.get(key)
  if(!raw)return fallback
  if(Number.isFinite(+raw))return +raw
  const [,lo,hi]=raw.split(':')
  return Number.isFinite(+lo+ +hi)?(+lo+ +hi)/2:fallback
 }
 const d=attrs.get('d')||''
 let shape=attrs.get('shape')||(d?'path':'circle')
 let points:number[]
 if(shape==='path'){
  points=(d.match(/-?(?:\d+(?:\.\d+)?|\.\d+)/g)||[]).map(Number)
  shape=(d.match(/[A-Za-z]/g)||[]).join('').replace(/Z$/,'')
 }else{
  const x=num('x',160),y=num('y',height/2),w=num('w',20),h=num('h',w)
  if(shape==='rect')points=[x,y,x+w,y+h]
  else if(shape==='line')points=[x,y,num('xend',x+w),num('yend',y)]
  else if(shape==='ellipse'||shape==='circle'){
   const rx=shape==='circle'?num('r',w/2):w/2,ry=shape==='circle'?rx:h/2
   shape='ellipse'
   points=[x-rx,y-ry,x+rx,y+ry]
  }else return
 }
 if(points.length<4||points.length%2)return
 const xy=points.map((p,i)=>p/(i%2?height:320))
 const span=(axis:number)=>{
  const values=xy.filter((_,i)=>i%2===axis)
  return Math.max(...values)-Math.min(...values)
 }
 const width=span(0),tall=span(1)
 // Ignore hairlines, registration marks, and large backing panels. A shared
 // background or a few specks in the same place do not make two scenes equal.
 if(shape==='rect'&&width>.6&&tall>.6||Math.max(width,tall)<.08)return
 const mass=Math.sqrt(width*tall)+Math.max(width,tall)*.07
 return {shape,xy,mass}
}

function artworkMatches(a:Motif[],b:Motif[]){
 // A match must cover the important parts of *both* scenes. Use one-to-one
 // assignments so duplicating a tiny layer can't raise the score.
 const candidates:{i:number;j:number;error:number}[]=[]
 a.forEach((x,i)=>b.forEach((y,j)=>{
  if(x.shape!==y.shape||x.xy.length!==y.xy.length)return
  let sum=0
  for(let k=0;k<x.xy.length;k++){
   const delta=Math.abs(x.xy[k]-y.xy[k])
   if(delta>.17)return
   sum+=delta*delta
  }
  const error=Math.sqrt(sum/x.xy.length)
  if(error<.073)candidates.push({i,j,error})
 }))
 const left=new Set<number>(),right=new Set<number>()
 let complex=false
 for(const {i,j} of candidates.sort((x,y)=>x.error-y.error)){
  if(left.has(i)||right.has(j))continue
  left.add(i);right.add(j)
  if(a[i].xy.length>=8&&Math.min(a[i].mass,b[j].mass)>.25)complex=true
 }
 const covers=(all:Motif[],selected:Set<number>)=>{
  const total=all.reduce((n,m)=>n+m.mass,0)
  const matched=all.reduce((n,m,i)=>n+(selected.has(i)?m.mass:0),0)
  return matched>.24&&matched>=total*.76
 }
 return (complex||left.size>=2)&&covers(a,left)&&covers(b,right)
}

// A solitary wrapper is not a new visual column. Retain actual parallel tools,
// grouped controls, and their order, ignoring labels and duplicated readouts.
function structure(part:Part):string[]{
 if(!['col','row','grid'].includes(part.kind))return [part.kind]
 const groups=part.children.map(structure).filter(g=>g.length)
 if(part.kind==='col'||part.cols===1||groups.length<2)return groups.flat()
 const track=part.kind==='grid'&&part.cols&&part.cols<groups.length?'grid'+part.cols:'row'
 return [track+'(',...groups.flatMap(g=>[...g,',']),')']
}
function profile(v:Variant):Profile{
 const motifs:Motif[]=[],layout:string[]=[]
 const add=(attrs:Map<string,string>,height:number)=>{
  const m=contour(attrs,height)
  if(m)motifs.push(m)
 }
 for(const b of v.pages[0].blocks){
  if(b.panel){
   layout.push([b.span,b.panel.role,b.panel.zone||''].join('-'))
   if(b.panel.zone==='lead'&&v.compositionId!==undefined){
    // The primary grid/position matters. Colour, menu and illustration finish alone do not.
    layout.push('placement-'+v.compositionId)
   }
   continue
  }
  if(b.kind!=='layout'){
   if(b.kind==='illustration')for(const row of b.items){
    const d=row.split('|')[3]
    if(d?.startsWith('M'))add(new Map([['d',d]]),240)
   }
   if(b.kind==='scene')for(const item of b.items){
    const [x,y,w,h]=item.split('|').slice(0,4).map(p=>Number(p)/100)
    motifs.push({shape:item.split('|')[5],xy:[x,y,x+w,y+h],mass:Math.sqrt(w*h)})
   }
   if(b.kind!=='text')layout.push(b.span+'-'+b.kind)
   continue
  }
  const root:Part={kind:'col',children:[]},stack=[root]
  let h=240
  const linked=new Set<string>()
  for(const row of b.items){
   const [,kind,,attrs]=row.split('|')
   if(['input','range','step','date','time'].includes(kind))linked.add(splitAttrs(attrs).get('key')||'')
  }
  for(const row of b.items){
   const [depth,kind,,attrs]=row.split('|')
   if(['badge','icon','derive','swatch','text'].includes(kind))continue
   const props=splitAttrs(attrs)
   if(kind==='mark'){add(props,h);continue}
   if(kind==='read'&&linked.has(props.get('key')||'-'))continue
   if(kind==='stage')h=Math.max(100,Math.min(420,Number(props.get('h'))||240))
   const child:Part={kind,children:[]}
   if(kind==='grid')child.cols=Math.min(4,Math.max(1,Math.round(Number(props.get('cols'))||2)))
   stack.length=Math.min(stack.length,Number(depth)+1)
   stack[stack.length-1].children.push(child)
   if(['col','row','grid'].includes(kind))stack.push(child)
  }
  if(b.span==='half')layout.push('half')
  layout.push(...structure(root))
 }
 // Keep work bounded for long forms. The first viewport dominates comparison.
 return {motifs:motifs.sort((a,b)=>b.mass-a.mass).slice(0,24),layout:layout.slice(0,48)}
}

export function overlap(a:Variant,b:Variant):boolean{
 if(a.canvas&&b.canvas)return similarSpaces(a,b)
 const left=profile(a),right=profile(b)
 if(artworkMatches(left.motifs,right.motifs))return true
 const x=left.layout,y=right.layout
 if(!x.length||!y.length)return opening(a)===opening(b)
 // A truly different illustration on a bare viewing screen is sufficient;
 // on a tool screen the arrangement and interactions must also change.
 if(x.length<=2&&y.length<=2&&left.motifs.length&&right.motifs.length){
  return x.join('|')===y.join('|')&&JSON.stringify(left.motifs)===JSON.stringify(right.motifs)
 }
 if(x.join('|')===y.join('|'))return true
 // Resist an extra secondary button, passive readout or trailing reset.
 const tools=(s:string[])=>s.filter(t=>!['read','button','reset'].includes(t))
 const tx=tools(x),ty=tools(y)
 return tx.length>=3&&tx.join('|')===ty.join('|')&&Math.abs(x.length-y.length)<=2
}
// Ignore copy, palette and cosmetic changes. Only compare the opening screen,
// since secondary pages often need identical forms and navigation.
export function opening(v:Variant){
 if(v.canvas)return JSON.stringify(v.pages[0].blocks.map(({plane:p})=>p&&[p.x,p.y,p.w,p.h,p.size,!!p.paths.length]))
 return JSON.stringify(v.pages[0].blocks.map(b=>[b.kind,b.span,b.kind==='layout'?b.items.flatMap(line=>{
  const [depth,type,,attrs]=line.split('|')
  if(['badge','icon','derive','swatch','text'].includes(type))return []
  const feature=type==='grid'?'cols':type==='mark'?'shape':type==='stage'?'finish':''
  return [[depth,type,feature?attrs.split(/\s+/).find(s=>s.startsWith(feature+'=')):'']]
 }):b.part?.view??b.shop?.form??null]))
}

// Describe geometry and tools, never field contents, runtime values or device data.
export function outlineStyle(v?:Variant){
 if(!v)return ''
 if(v.canvas){
  const {nav:n}=v.canvas
  const layers=v.pages[0].blocks.flatMap(b=>b.plane?[{p:b.plane,link:b.kind==='button'}]:[])
  const media=layers.flatMap(({p})=>p.photo?['@'+p.photo+(p.technique?' '+p.technique:'')]:[]).slice(0,6).join(' ')
  const key=layers.sort((a,b)=>b.p.w*b.p.h-a.p.w*a.p.h).filter(({p,link})=>p.photo||p.paths.length||link||p.size>=20)
   .slice(0,6).map(({p,link})=>[p.paths.length||p.photo?'그림':link?'동작':'활자',p.x,p.y,p.w,p.h].join(',')).join(' ')
  const actions=v.pages[0].blocks.filter(b=>b.kind==='button'&&b.plane?.size&&b.plane.h>=36).slice(0,4).map(b=>b.items[0]).join('/')
  const first=layers.filter(({p})=>p.size>0).sort((a,b)=>a.p.y-b.p.y)[0]?.p
  return [v.title,media,v.bg,v.ink,v.accent,'첫글',first?.x,first?.y,first?.size,'radius='+v.round,actions.slice(0,36),'메뉴',n.top?'상':'하',n.radius,n.height,n.labels.map((x,i)=>!x?'기호':!n.icons[i]?'글':n.inline[i]?'옆':'밑').join(''),key].join(' ').slice(0,370)
 }
 const outline=v.pages[0].blocks.map(b=>{
  if(b.panel)return b.panel.role+'-'+b.span+(b.panel.zone==='lead'?'-main':'')
  if(b.kind!=='layout')return b.kind
  return b.items.flatMap(line=>{
   const [depth,kind]=line.split('|')
   return ['badge','mark','derive','icon','swatch'].includes(kind)?[]:[depth+kind]
  }).join(' ')
 }).join(' / ')
 return [v.title,v.bg,v.ink,v.accent,v.nav,'radius='+v.round,...(v.compositionId!=null?['structure='+v.compositionId,'art='+v.artEdition]:[]),...(v.suggestedDock?['dock='+v.suggestedDock]:[]),...(v.craft||v.suggestedCraft?['craft='+(v.craft||v.suggestedCraft)]:[]),outline.slice(0,155),v.reason.slice(0,64)].join(' ').slice(0,375)
}
export function avoid(variants:Variant[],except=-1){
 return variants.filter((v,i)=>v&&i!==except).slice(-12).map(v=>outlineStyle(v).slice(0,275))
}
