import type {El,Project,Screen,CardPartStyle} from '../types'
import {getScene,suggestScene} from '../screens/spec'
import {kit,cardOption} from '../screens/blocks'
import {setLook,styles} from '../visual'
import {cardLayers,readPart,designKey} from '../screens/cards/partNames'
import {geometry} from '../screens/cards/useCardParts'
import {parseBrief} from './parse'
import type {Brief} from './parse'
import {uid,element} from '../data'
import {suited} from '../Styles'
import {isButton} from '../triggers'
import {contrast} from '../Phone'

const unique=(items:string[])=>[...new Set(items)]
const themes=['Minimal','Editorial','Glassmorphism','Pastel','Modern Dark','Bento Grid','Luxury','City Pop','Botanical','Diary','Monochrome','Boarding Pass']
const rot=<T,>(a:T[],n:number)=>a.slice(n%a.length).concat(a.slice(0,n%a.length))
function blend(a:string,b:string,t:number){
 const read=(s:string,i:number)=>parseInt(s.slice(i,i+2),16)
 return '#'+[1,3,5].map(i=>Math.round(read(a,i)*(1-t)+read(b,i)*t).toString(16).padStart(2,'0')).join('')
}
export function makeOptions(p:Project,screen:Screen,query:string,round:number){
 const spec=getScene(screen.id)
 const b=parseBrief(query)
 const palette=unique([...b.themes,suited(p),p.design.shape,...themes]).filter(k=>styles.some(s=>s.name===k))
 const names=rot(b.themes.length>=3?b.themes:palette,round)
 const photo=screen.elements.find(e=>cardOption(e.type)&&!e.locked)
 const need=Object.keys(b.parts)
 const exact=need.length>0||/포스터|커버|그리드|격자|스택|캐러셀|티켓|필름/.test(query)
 const all=unique([...b.designs,...(photo?[designKey(photo)]:[]),'poster','stack','grid','film','ticket','carousel']).filter(k=>cardLayers[k]&&need.every(n=>cardLayers[k].includes(n)))
 const photoKeys=rot(all,round*2)
 const first=exact&&all.includes('poster')&&(!b.designs.length||need.includes('heart')&&need.includes('title'))?'poster':all[0]
 const initial=spec?suggestScene({...p,idea:query},spec.key):0
 const options=[0,1,2].map(i=>{
  const n=(i+round)%3, v=(initial+i+2*round)%3
  const name=names[i%names.length]
  const theme=styles.find(s=>s.name===name)!
  const themeBase=setLook(p,name)
  const dark=b.dark??(b.color&&['#000000','#111111','#0b0b0b'].includes(b.color.toLowerCase())?true:!!theme.dark)
  const radius=b.radius??(round?[theme.radius,6,24,12,2,32][(i+round)%6]:theme.radius)
  let accent=b.color??(dark?theme.color:theme.lightAccent||theme.color)
  let canvas:string|undefined
  if(b.color){
   const neutral=/^#(000000|ffffff|111111|121212|101010|0b0b0b)$/i.test(b.color)
   const bg=/배경|바탕/.test(query)
   if(neutral&&(bg||dark)){canvas=b.color;accent=dark?'#e8eaff':'#151724'}
   else if(bg&&!/포인트/.test(query)){
    canvas=b.color
    accent=dark?blend('#ffffff',b.color,.13):blend('#121a3f',b.color,.24)
   }else canvas=blend(dark?'#10131a':'#ffffff',b.color,[.08,.19,.12][n])
  }
  const design={...themeBase.design,dark,canvas,accent,radius,font:b.font||p.design.font}
  const layout=photo?(exact?first:photoKeys[i%photoKeys.length])||'poster':''
  const source=spec?kit(p,spec.key,v,false).screens.find(s=>s.id===screen.id)!:screen
  const items=source.elements.length?source.elements:[
   element(uid(),'title',screen.name), element(uid(),['pro-gallery','pro-studio','pro-comparison'][n],['사진 모아보기','오늘의 추천','나란히 비교'][n],'demo'),
   element(uid(),'button','관심 목록에 저장','notify')
  ]
  const cards=photo?cardLayers[layout]:[]
  const variant=spec?.variants[v]||['정보 중심','여백 중심','작은 카드'][n]
  const draft:Screen={...source,elements:items.map(e=>{
   if(e.locked)return e
   const style={...e.style}
   if(e.id===photo?.id){
    const type='app-cards-'+layout
    const next={...e,type,style,parts:{...e.parts}}
    style.radius=b.radius??(round?radius:[18,3,27][n])
    if(layout==='poster'){
     style.size=[37,30,40,34,25,41][(n+round*3)%6]
     style.weight=[500,680,500][n]
     style.boxH=Math.round(Math.max(214,Math.min(446,[351,315,365][n]*(b.scale||100)/100)))
    }else if(b.scale)style.boxH=Math.round(342*b.scale/100)
    for(const id of cards){
     const req=b.parts[id]
     const current=readPart(next,id)
     const part:CardPartStyle={...current}
     if(req?.scale)part.scale=req.scale
     if(req?.color)part.color=req.color
     if(req?.text)part.text=req.text
     if(id==='heart'&&!req?.color&&!part.color&&b.color&&dark&&contrast(b.color)!=='#ffffff')part.color=b.color
     if(Object.keys(part).length)next.parts[layout+'.'+id]=part
    }
    return next
   }
   if(isButton(e)){
    style.radius=b.radius??[radius,4,28][n]
    style.color=contrast(accent)
    style.bg=accent
    if(b.density||!spec)style.pad=b.density==='compact'?8:b.density==='airy'?18:[12,15,10][n]
   }
   if(!spec&&e.type==='hero'){
    style.radius=radius
    style.height=Math.round([212,247,184][n]*(b.scale||100)/100)
    style.width=b.density==='airy'?92:100
    style.shadow=n===1
   }
   if(!spec&&e.type==='title'){style.size=[20,26,17][n];style.align=n===1?'center':'left'}
   if(!spec&&b.density)style.pad=b.density==='compact'?6:15
   return {...e,style}
  })}
  // Generic screens also need distinct hierarchy, rather than three palettes.
  // Keep every input/action and its ID so comparisons share the same task.
  if(!spec&&!photo){
   const movable=draft.elements.filter(e=>!e.locked)
   if(i===1)movable.sort((a,b)=>Number(isButton(b))-Number(isButton(a)))
   if(i===2)movable.reverse()
   let position=0
   draft.elements=draft.elements.map(e=>e.locked?e:movable[position++]).map(e=>e.locked||!e.block?e:{...e,block:{...e.block,span:i===2?'half':'full'}})
  }
  const display=cardOption('app-cards-'+layout)?.label
  const key=theme.ko+' · '+(display||variant)
  const reason=layout==='poster'?['사진에 시선이 먼저 가도록 제목과 여백을 정리했어요.','짧은 제목과 각진 프레임으로 잡지 표지처럼 구성했어요.','둥근 프레임 안에 사진을 넉넉하게 담았어요.'][n]:cardOption('app-cards-'+layout)?.reason||theme.desc
  const project:Project={...p,design,selectedScreen:screen.id,screens:p.screens.map(s=>s.id===screen.id?draft:s)}
  return {key,project,draft,reason,brief:b,layout,n,photo:photo?.id}
 })
 return {options,brief:b}
}
export type Model=ReturnType<typeof makeOptions>['options'][number]

// Resolve natural-language anchors against the measured bounds of the actual
// preview. Store standard inspector values so the result stays editable.
export function resolve(model:Model,scope:HTMLElement):Project{
 const {project,draft,brief,layout,n,photo}=model
 if(!photo)return project
 const card=draft.elements.find(e=>e.id===photo)!
 const root=Array.from(scope.querySelectorAll<HTMLElement>('[data-element]')).find(e=>e.dataset.element===photo)?.querySelector<HTMLElement>('.pcs')
 if(!root?.offsetWidth)return project
 const parts={...card.parts}
 const requests:Brief['parts']={}
 const heart=brief.parts.heart
 if(layout==='poster'){
  const topTitle=brief.parts.title?.y==='top'||(!brief.parts.title?.y&&n===1)
  if(topTitle){
   requests.title={x:'left',y:'top',dy:2}
   requests.edition={x:'left',y:'bottom',dy:-37}
  }else if(n===2){
   requests.title={x:'center',y:'bottom',dy:-50}
  }
  if(heart?.x==='left'&&heart?.y==='bottom'){
   const shift=Math.round(35*(heart.scale||100)/100)+6
   requests.name={dx:shift};requests.status={dx:shift}
   if(!topTitle)requests.title={x:'left',y:'bottom',dy:-shift-3}
   else requests.edition={x:'left',y:'bottom',dy:-shift-6}
  }else if(heart?.y==='bottom'&&heart?.x!=='center')requests.arrow={x:'right',y:'top'}
  if(heart?.x==='left'&&heart?.y!=='bottom')requests.edition={x:'right',y:'top'}
 }
 for(const id of Object.keys(brief.parts)){
  const req=brief.parts[id]
  requests[id]={...requests[id],...req}
  if(req.y||req.dy!=null)requests[id].dy=req.dy
  if(req.x||req.dx!=null)requests[id].dx=req.dx
 }
 for(const [id,req] of Object.entries(requests)){
  const node=root.querySelector<HTMLElement>('[data-card-part="'+id+'"]')
  if(!node?.offsetWidth)continue
  const v=readPart(card,id),geo=geometry(root,node),a=geo.fit(v)
  const px=Math.min(15,Math.max(0,(a.maxX-a.minX)/2)),py=Math.min(16,Math.max(0,(a.maxY-a.minY)/2))
  const x=(req.x==='left'?a.minX+px:req.x==='right'?a.maxX-px:req.x==='center'?(a.minX+a.maxX)/2:a.x)+(req.dx||0)
  const y=(req.y==='top'?a.minY+py:req.y==='bottom'?a.maxY-py:req.y==='middle'?(a.minY+a.maxY)/2:a.y)+(req.dy||0)
  const fitted=geo.fit({...v,x,y})
  parts[layout+'.'+id]={...v,x:fitted.x,y:fitted.y,scale:fitted.scale}
 }
 const screen={...draft,elements:draft.elements.map(e=>e.id===photo?{...e,parts}:e)}
 return {...project,screens:project.screens.map(s=>s.id===draft.id?screen:s)}
}
