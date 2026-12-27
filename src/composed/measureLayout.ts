import {drawnAs,shapeOf} from './homeForms'
import {crowding} from './homeContrast'
import model from './heights.json'
import compactLimits from './limits.json'
import {pictureFor} from './mediaTopics'
import {rhythm} from './spacing'
import type {Block,Variant,Proportions,Kind} from './schema'

type Tree=number|[number,number,Tree,Tree]
const trees:Partial<Record<Kind,Tree>>=model.trees as Partial<Record<Kind,Tree>>
export type Context={form:Proportions;nav:Variant['nav'];brief:string}
function hasImage(b:Block,brief:string){
 if(b.shop||b.part)return true
 if(b.kind==='photo')return !!pictureFor(b.label,brief,0)
 if(b.kind==='list'||b.kind==='search'||b.kind==='cards'){
  const matches=b.items.map(s=>!!pictureFor(s.split('|')[0],b.label,0))
  return b.kind==='cards'?matches.every(Boolean):matches.some(Boolean)
 }
 return b.kind==='camera'||b.kind==='people'
}

// The height model was fitted on rows with a name only. Estimate the names,
// then add the measured height of the detail line under each one.
const detailLine:Partial<Record<Kind,[lead:number,support:number]>>={list:[15,18],search:[22,20],cards:[15,38],vote:[15,18],checklist:[18,18]}
// Measured in the gallery phone.
function partHeight({part,items}:Block){
 const form=drawnAs(part)
 if(form)return shapeOf(form).height
 const rows=items.length
 if(part!.big){const n=part!.fields?1:part!.tight?Math.min(2,rows):rows,h=({total:200,chart:216,week:204,ring:262,big:214,streak:210,notes:276,today:130+51*rows,dday:262,friends:120,rooms:30+62*rows,latest:216,posts:234,gallery:300,hot:290,topics:78,threads:28+70*rows,gather:226,meets:28+70*rows,mapview:part!.tight?128:188,places:28+66*n,spot:264,where:part!.tight?120:200,ways:28+64*n,cars:32+72*n,soon:240,arrivals:28+64*n,...(part!.tight?{}:{playing:236}),feature:292,shelf:284,titles:28+66*n,people:190,flip:300,resume:200,clock:316,next:200,agenda:104+53*rows,pack:218+46*rows,...(part!.tight?{strip:102}:{}),...(part!.tight?{trio:50,todo:28+51*n,ledger:28+47*n,bars:30+44*n,days:28+47*n,timeline:28+54*n,goals:28+56*n,clock:92}:{})} as Record<string,number>)[part!.view];if(h)return h}
 if(part!.big&&part!.view==='dates')return 290
 if(part!.big&&part!.view==='ticket')return 268
 if(part!.big&&part!.view==='choices')return part!.tight?52:38+104*Math.ceil(rows/2)
 if(part!.big){const h=({hero:part!.tight?300:336,swatch:336,cart:52,grid:38+176*Math.ceil(rows/2),market:38+186*Math.ceil(rows/2)} as Record<string,number>)[part!.view];if(h)return h}
 return {browse:330,tool:540,hero:267,market:38+186*Math.ceil(rows/2),grid:42+115*Math.ceil(rows/2),swatch:273,choices:part!.tight?134:34+95*Math.ceil(rows/2),ticket:210,list:28+47*rows,cart:97,ledger:28+47*rows,bars:30+44*rows,days:28+47*rows,
  dates:174,strip:part!.tight?90:136,times:76,slots:300,month:480,review:360,mine:330,detail:400,goods:40+104*rows,wish:180+104*rows,bag:120+74*rows,placed:300,write:380,all:90+58*rows,planner:420,people:150,rooms:30+62*rows,latest:206,shares:part!.tight?230:360,faces:140,voices:part!.tight?250:380,orbit:370,friends:part!.tight?30+58*rows:116,posts:338,gallery:306,hot:34+66*rows,topics:part!.tight?34+52*Math.ceil(rows/2):82,threads:30+92*rows,gather:192,meets:30+62*rows,meetup:330,joined:200,talk:430,comments:430,post:330,mapview:part!.tight?212:276,places:30+62*rows,spot:330,saved:200,spotinfo:420,where:200,ways:30+62*rows,guide:430,cars:34+68*rows,called:420,trips:200,soon:206,arrivals:30+62*rows,stops:330,playing:part!.tight?72:212,feature:276,shelf:part!.tight?190:380,titles:30+62*rows,kept:200,player:430,reader:480,recipe:560,send:330,sendcheck:330,sent:250,goals:30+66*rows,resume:176,lessons:510,flip:290,clock:part!.tight?96:300,total:180,ring:226,big:216,streak:204,trio:76,today:112+47*rows,pack:158+40*rows,next:186,agenda:102+58*rows,timeline:28+54*rows,dday:248,todo:28+50*rows,notes:206,chart:234,week:212,find:part!.tight?44:87}[part!.view]
}
export function estimateBlock(b:Block,ctx:Context,first=false,width=306):number{
 if(b.part)return partHeight(b)
 if(b.shop)return {feature:344+82*(b.items.length-1),shelf:86+226*Math.ceil(b.items.length/2),versus:288+52*b.shop.columns.length}[b.shop.form]
 const line=detailLine[b.kind]
 const detailed=line?b.items.filter(item=>item.split('|')[1]).length:0
 if(line&&b.items.some(item=>item.includes('|')))
  return estimateBlock({...b,items:b.items.map(item=>item.split('|')[0])},ctx,first,width)+detailed*line[first?0:1]
   // Measured difference of each form of the leading rows.
   +(first&&(b.kind==='list'||b.kind==='cards')?({bloom:-6,print:28,horizon:-18,orbit:-10} as Partial<Record<string,number>>)[b.look||'']||0:0)
   +(first&&(b.kind==='list'||b.kind==='cards')&&b.look&&b.items.some(item=>item.split('|')[2])?20:0)
   // A state badge narrows the name, so a long one wraps to a second line.
   +b.items.filter(item=>{const [name,,state]=item.split('|');return state&&name.length>(first?8:10)}).length*20
 // The large counter that opens a screen: number, two buttons and a label.
 if(b.kind==='counter'&&first&&b.look==='print')return 290
 // Month grids include up to six week rows and their own header.
 if(b.kind==='calendar'&&b.month)return 421
 if(b.kind==='seats')return b.items[0]==='전체'?540:350
 let node=trees[b.kind]
 if(node==null)return 150
 if(typeof node==='number')return node
 const f=ctx.form
 const facts:Record<string,number>={
  width,items:b.items.length,longest:Math.max(0,...b.items.map(t=>t.length)),label:b.label.length,
  total:b.items.reduce((n,t)=>n+t.length,0),parts:b.items.filter(t=>t.includes('|')).length,
  photo:+hasImage(b,ctx.brief),title:+(b.kind==='text'),heading:f.head,media:f.media,
  button:f.button,body:f.body,first:+first,center:+f.center,weight:f.weight,
  peak:f.balance?.[0]??3,spread:f.balance?.[1]??5,power:f.balance?.[3]??116,
  ['nav='+ctx.nav]:1,['look='+b.look]:1
 }
 while(typeof node!=='number'){
  node=(facts[model.features[node[0]]]??0)<=node[1]?node[2]:node[3]
 }
 return node
}

// Predict the first fold conservatively at the gallery's smallest native
// viewport. The editor and exports keep their normal scroll behaviour.
export function footprint(blocks:Block[],ctx:Context){
 const gap=parseFloat(rhythm(blocks)['--co-gap'])
 const first=blocks.findIndex(b=>b.kind!=='text'&&b.kind!=='button')
 return blocks.reduce((sum,b,i)=>sum+estimateBlock(b,ctx,i===first)+(i?gap:0),0)
}

// Sequence of predicted boundaries in the first viewport. Preserve useful
// content and the primary action; compare shapes, not colours or nav names.
type Band={kind:Kind;top:number;height:number;image:boolean;style?:string;items:number}
export type Fold={edges:number[];action:number;dominant:number;bands:Band[];center:boolean;head:number;nav:Context['nav'];form:Proportions}
export function fold(blocks:Block[],ctx:Context):Fold{
 const gap=parseFloat(rhythm(blocks)['--co-gap'])
 const lead=blocks.findIndex(b=>b.kind!=='text'&&b.kind!=='button')
 let bottom=0,action=0,dominant=0
 const edges:number[]=[],bands:Band[]=[]
 for(const [i,b] of blocks.entries()){
  const h=estimateBlock(b,ctx,lead===i)
  bands.push({kind:b.kind,top:bottom,height:h,image:hasImage(b,ctx.brief),items:b.items.length,
   style:b.month?'month':b.part?.view??b.shop?.form??b.look})
  if(b.kind==='button')action=bottom
  if(i===lead)dominant=h
  bottom+=h
  if(bottom<500)edges.push(bottom)
  bottom+=gap
 }
 return {edges,action,dominant,bands,center:ctx.form.center,head:ctx.form.head,nav:ctx.nav,form:ctx.form}
}
export function distance(a:Fold,b:Fold){
 const near=(x:Fold,y:Fold)=>x.edges.reduce((s,edge)=>s+Math.min(100,...y.edges.map(bound=>Math.abs(edge-bound))),0)
 const shape=(near(a,b)+near(b,a))/Math.max(1,a.edges.length+b.edges.length)
 return shape+Math.abs(a.action-b.action)*.35+Math.abs(a.dominant-b.dominant)*.22
}
export function supportingBlock(head:Block[],primary:Block,candidates:Block[],cta:Block,ctx:Context,prior:Variant[]=[]){
 const previous=prior.flatMap(v=>v.proportions?[fold(v.pages[0].blocks,{...ctx,nav:v.nav,form:v.proportions})]:[])
 if(!candidates.length)return
 const alone=footprint([...head,primary,cta],ctx)
 if(alone>464||primary.kind==='timer'||primary.kind==='camera')return
 // Keep supporting content on a separate page when it's larger than the
 // main interaction and would compete with it. A small lead may need a list.
 let best:Block|undefined
 let budget=Infinity,baseCost=Infinity
 for(const [rank,block] of candidates.entries()){
  const n=footprint([...head,primary,block,cta],ctx)
  const overshoot=Math.max(0,n-490)
  // A richly illustrated, scrollable continuation often works better than
  // repeating a second small form. Place the action first when needed.
  const isVisual=block.kind==='map'||block.kind==='chart'||hasImage(block,ctx.brief)
  const proposal=[...head,primary,block,cta]
  arrangeAction(proposal,ctx)
  const plan=fold(proposal,ctx)
  const match=Math.min(74,...previous.map(view=>distance(plan,view)))
  const cost=Math.abs(n-452)+overshoot*1.35+rank*20-(isVisual?62:0)
  const repeated=prior.some(v=>{
   const content=v.pages[0].blocks.filter(b=>b.kind!=='text'&&b.kind!=='button')
   return primary.kind===content[0]?.kind&&block.kind===content[1]?.kind
  })
  const sameSupport=prior.slice(-2).filter(v=>v.pages[0].blocks.filter(b=>!['text','button'].includes(b.kind))[1]?.kind===block.kind).length
  const score=cost+Math.max(0,65-match)*2.5+(repeated?215:0)+sameSupport*74+crowding(plan,previous)*.8
  if(score<budget){
   budget=score
   baseCost=cost
   best=block
  }
 }
 return baseCost>188&&alone>355?undefined:best
}

// Drop a redundant introduction only when another home already has nearly
// the same sequence of boundaries. The content heading becomes the title.
export function leadWithContent(blocks:Block[],ctx:Context,prior:Variant[]){
 if(!prior.length||blocks.length<3||blocks[0].kind!=='text'||blocks[1].kind==='button')return
 const first=blocks[1]
 if(!['cards','list','search','field','chart','stats','checklist','vote'].includes(first.kind)||first.label.length>17)return
 const same=prior.map(v=>v.pages[0].blocks)
 if(same.some(b=>b.map(x=>x.kind).join()===blocks.slice(1).map(x=>x.kind).join()))return
 const before=fold(blocks,ctx)
 const after=fold(blocks.slice(1),ctx)
 const delta=(a:Fold,b:Fold)=>a.edges.length!==b.edges.length?Infinity:
  Math.max(...a.edges.map((y,i)=>Math.abs(y-b.edges[i])),Math.abs(a.dominant-b.dominant))
 const history=prior.flatMap(v=>v.proportions?[fold(v.pages[0].blocks,{...ctx,nav:v.nav,form:v.proportions})]:[])
 const similar=Math.min(...history.map(b=>delta(before,b)))<58
 const room=Math.min(...history.map(b=>delta(after,b)))>58
 const gain=crowding(before,history)-crowding(after,history)
 if(same.some(b=>b.map(x=>x.kind).join()===blocks.map(x=>x.kind).join())){
  blocks.shift()
  return
 }
 if(room&&(similar&&gain>=-24||gain>76))blocks.shift()
}

export function arrangeAction(blocks:Block[],ctx:Context,prior:Variant[]=[],below=false){
 const at=blocks.findIndex(b=>b.kind==='button')
 const lead=blocks[0]?.kind==='text'?1:0
 if(at<=lead)return
 const previous=prior.flatMap(v=>v.proportions?[fold(v.pages[0].blocks,{...ctx,nav:v.nav,form:v.proportions})]:[])
 const peak=ctx.form.balance?.[0]??3
 const cap=peak<3?426:peak>5?483:454
 const cta=blocks.splice(at,1)[0]
 const first=blocks[lead]
 // Reserve a small gap above the dock. This is fitted to the actual
 // gallery, including its device border, CSS zoom and wrapped headings.
 const limits:Record<string,number>=compactLimits
 const heading=lead?'t':'n'
 const safeEnd=(limits[heading+'-'+first.kind]??limits[heading]??limits['*'])-10
 let target=lead,best=Infinity
 // Compare every useful insertion point against earlier homes. Never
 // push the only next action under the dock to make a new arrangement.
 for(let index=below?lead+1:lead;index<=blocks.length;index++){
  if(index===lead&&first.kind==='camera')continue
  if(index>lead&&first.month)continue
  const proposal=blocks.slice()
  proposal.splice(index,0,cta)
  const plan=fold(proposal,ctx)
  const end=plan.action+estimateBlock(cta,ctx)
  const nearest=Math.min(116,...previous.map(view=>distance(plan,view)))
  const repeat=Math.max(0,110-nearest)
  const penalty=Math.max(0,end-safeEnd)*48+Math.max(0,end-cap)*1.65
  // localComposition supplies the project title above an initial shortcut.
  const order=proposal.map(b=>b.kind)
  if(order[0]==='button')order.unshift('text')
  const echo=prior.some(v=>v.pages[0].blocks.map(b=>b.kind).join()===order.join())
  const cost=penalty+repeat*1.8+(index===lead?96:0)+(blocks.length-index)*19+(echo?450:0)+crowding(plan,previous)
  if(cost<best){best=cost;target=index}
 }
 blocks.splice(target,0,cta)
 // With a tall main part above the button, the part's own label is title enough.
 if(below&&lead&&blocks[1].kind!=='button'){
  const end=fold(blocks,ctx).action+estimateBlock(cta,ctx)
  if(end>safeEnd-22)blocks.shift()
 }
}
