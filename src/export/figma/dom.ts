import {box,clean,excluded,number,round,type Box,type Layer} from './model'
import {color,decoration} from './style'
import {photo} from './photos'
import {vector} from './vector'

const fromRect=(r:DOMRect)=>box(r.x,r.y,r.width,r.height)
const inside=(b:Box,parent:Box)=>box(b.x-parent.x,b.y-parent.y,b.w,b.h)
const names:Record<string,string>={button:'버튼',nav:'탐색',article:'카드',input:'입력란',textarea:'입력란',img:'사진',svg:'아이콘',label:'항목',header:'머리말',footer:'바닥글'}
function layerName(e:Element){
  if(e.matches('.ph-scroll'))return '스크롤 영역'
  if(e.matches('.ph-stats'))return '상태 표시줄'
  if(e.matches('.ph-line'))return '홈 표시줄'
  if(e.matches('.uip-dock,.co-nav,.ph-nav'))return '탐색 메뉴'
  if(e.matches('.ph-el'))return '화면 요소'
  return names[e.localName]||'레이어'
}

function textLayer(value:string,r:Box,s:CSSStyleDeclaration,parent:Box,zoom:number):Layer|undefined{
  if(!value.trim()||!r.w||!r.h)return
  const fill=color(s.color)
  if(!fill?.a)return
  const family=clean(s.fontFamily.split(',')[0].replace(/['"]/g,'').trim()).slice(0,60)
  const size=round(Math.min(1000,Math.max(1,number(s.fontSize)*zoom)))
  return {...inside(r,parent),name:value.trim().slice(0,42),fill,
    text:{value,family,size,weight:number(s.fontWeight)||400,spacing:round(number(s.letterSpacing)*zoom),
      underline:s.textDecorationLine.includes('underline')||undefined,
      strike:s.textDecorationLine.includes('line-through')||undefined,
      italic:s.fontStyle==='italic'||undefined}}
}

// Range positions include flex/grid alignment, CSS zoom and wrapping. Avoid
// estimating line breaks from character counts (especially for mixed scripts).
function textLines(n:Text,s:CSSStyleDeclaration,parent:Box,zoom:number):Layer[]{
  const original=n.data
  if(!original.trim())return []
  const range=document.createRange()
  range.selectNodeContents(n)
  const rects=Array.from(range.getClientRects()).filter(r=>r.width>0&&r.height>0)
  if(!rects.length)return []
  const safe=clean(original)
  const rows:{text:string;rect:Box}[]=[]
  if(rects.length===1||safe!==original){
    rows.push({text:safe,rect:fromRect(rects[0])})
  }else{
    let pos=0
    for(const ch of original){
      range.setStart(n,pos);pos+=ch.length;range.setEnd(n,pos)
      const rect=range.getBoundingClientRect()
      if(rect.width<=0||rect.height<=0)continue
      const last=rows.at(-1)
      if(last&&Math.abs(last.rect.y-rect.y)<1){
        last.rect.w=round(Math.max(last.rect.x+last.rect.w,rect.right)-Math.min(last.rect.x,rect.x))
        last.rect.x=Math.min(last.rect.x,rect.x)
        last.text+=ch
      }else rows.push({text:ch,rect:fromRect(rect)})
    }
  }
  return rows.flatMap(({text,rect})=>{
    const shown=/^(normal|nowrap)$/.test(s.whiteSpace)?text.replace(/\s+/g,' ').trim():text
    const result=textLayer(shown,rect,s,parent,zoom)
    return result?[result]:[]
  })
}

function borders(s:CSSStyleDeclaration,b:Box,zoom:number,layer:Layer){
  const sides=['top','right','bottom','left'].map(side=>({
    width:round(number(s.getPropertyValue('border-'+side+'-width'))*zoom),
    color:color(s.getPropertyValue('border-'+side+'-color'))
  }))
  if(sides.every(side=>side.width===sides[0].width&&side.color===sides[0].color)){
    const {width,color}=sides[0]
    if(width>0&&color?.a)layer.stroke={width,color}
    return []
  }
  return sides.flatMap(({width,color},i)=>{
    if(!color?.a||!width)return []
    const rect=i%2?box(i===1?b.w-width:0,0,width,b.h):box(0,i===2?b.h-width:0,b.w,width)
    return [{...rect,name:'구분선',fill:color}]
  })
}

function pseudo(el:HTMLElement,kind:'::before'|'::after',b:Box,zoom:number){
  const s=getComputedStyle(el,kind)
  if(s.display==='none'||s.position!=='absolute'||s.content!=='""'||!number(s.opacity))return
  const w=number(s.width)*zoom,h=number(s.height)*zoom
  if(w<=0||h<=0)return
  const x=s.left==='auto'?b.w-w-number(s.right)*zoom:number(s.left)*zoom
  const y=s.top==='auto'?b.h-h-number(s.bottom)*zoom:number(s.top)*zoom
  const rect=box(x,y,w,h)
  const layer:Layer={...rect,name:'장식',...decoration(s,rect,zoom)}
  borders(s,rect,zoom,layer)
  if(layer.fill||layer.gradient||layer.stroke)return layer
}

export function screenLayer(node:HTMLElement,name:string,images:string[]):Layer{
  const frame=node.getBoundingClientRect()
  const s=getComputedStyle(node)
  const left=number(s.borderLeftWidth),top=number(s.borderTopWidth)
  const viewport=box(frame.left+left,frame.top+top,frame.width-left-number(s.borderRightWidth),frame.height-top-number(s.borderBottomWidth))
  if(viewport.w<1||viewport.h<1)throw Error('앱 화면의 크기를 확인할 수 없어요.')
  let nextIcon=0
  function children(el:HTMLElement,r:Box,style:CSSStyleDeclaration,zoom:number):Layer[]{
    const parts:{z:number;layers:Layer[]}[]=[]
    const before=pseudo(el,'::before',r,zoom)
    if(before)parts.push({z:number(getComputedStyle(el,'::before').zIndex),layers:[before]})
    for(const child of el.childNodes){
      if(child instanceof Text){
        parts.push({z:0,layers:textLines(child,style,r,zoom)})
      }else if(child instanceof HTMLElement||child instanceof SVGSVGElement){
        if(child.matches(excluded))continue
        const css=getComputedStyle(child)
        if(css.display==='none'||css.visibility!=='visible'||css.opacity==='0')continue
        const childZoom=zoom*(number(css.zoom)||1)
        const layers=visit(child,r,css,childZoom)
        if(layers.length)parts.push({z:number(css.zIndex),layers})
      }
    }
    const after=pseudo(el,'::after',r,zoom)
    if(after)parts.push({z:number(getComputedStyle(el,'::after').zIndex),layers:[after]})
    return parts.sort((a,b)=>a.z-b.z).flatMap(p=>p.layers)
  }
  function visit(el:HTMLElement|SVGSVGElement,parent:Box,s:CSSStyleDeclaration,zoom:number):Layer[]{
    const r=fromRect(el.getBoundingClientRect())
    if(el instanceof HTMLElement&&(s.display==='contents'||(!r.w||!r.h)&&s.overflow==='visible')){
      return children(el,parent,s,zoom)
    }
    if(r.w<=0||r.h<=0)return []
    const rect=inside(r,parent)
    if(el instanceof SVGSVGElement){
      const svg=vector(el,r,'v'+nextIcon+++'-')
      return svg?[{...rect,name:'아이콘',vector:svg,opacity:number(s.opacity)}]:[]
    }
    if(el.matches('.uip-photo > [data-plate]:not(img)')){
      const index=photo(el,parent,s,images)
      return index===undefined?[]:[{...box(0,0,parent.w,parent.h),name:'사진',photo:index}]
    }
    const layer:Layer={...rect,name:layerName(el),...decoration(s,r,zoom)}
    const lines=borders(s,r,zoom,layer)
    if(el instanceof HTMLImageElement)layer.photo=photo(el,r,s,images)
    const form=el instanceof HTMLInputElement||el instanceof HTMLTextAreaElement||el instanceof HTMLSelectElement
    const nested=form?[]:children(el,r,s,zoom)
    if((el instanceof HTMLInputElement||el instanceof HTMLTextAreaElement)&&el.placeholder){
      const placeholder=getComputedStyle(el,'::placeholder')
      const pad=number(s.paddingLeft)*zoom,h=number(placeholder.fontSize)*zoom*1.18
      const text=textLayer(clean(el.placeholder),box(r.x+pad,r.y+(r.h-h)/2,Math.max(1,r.w-pad*2),h),placeholder,r,zoom)
      if(text)nested.push(text)
    }
    nested.push(...lines)
    const visible=layer.fill||layer.gradient||layer.shadow||layer.stroke||layer.photo!==undefined
    if(!visible&&!nested.length)return []
    const clip=[s.overflowX,s.overflowY].some(v=>/hidden|scroll|auto|clip/.test(v))
    if(!visible&&!clip&&!layer.opacity&&layer.name==='레이어'){
      for(const n of nested){n.x=round(n.x+rect.x);n.y=round(n.y+rect.y)}
      return nested
    }
    if(nested.length){
      layer.children=nested
      if(clip)layer.clip=true
      const caption=nested.find(n=>n.text)?.name
      if(caption)layer.name=layer.name==='레이어'?caption:layer.name+' · '+caption
    }
    return [layer]
  }
  return {name,...box(0,0,viewport.w,viewport.h),...decoration(s,viewport,1,true),clip:true,
    children:children(node,viewport,s,1)}
}
