import type {El,Project,Screen} from './types'

// Match the selected text on the canvas before the user overrides a theme default.
export function renderedLayer(id:string){
 return Array.from(document.querySelectorAll<HTMLElement>('.ed-center .ed-phone-wrap .ph-el')).find(n=>n.dataset.element===id)
}
export function roomBelowContent(screen:Screen){
 const layers=screen.elements.flatMap(el=>{
  const node=renderedLayer(el.id)
  const scroll=node?.parentElement
  if(!node||!scroll?.classList.contains('ph-scroll')||!node.getClientRects().length)return []
  return [{el,scroll,bottom:node.getBoundingClientRect().bottom}]
 })
 const lowest=layers.reduce<(typeof layers)[number]|undefined>((last,layer)=>!last||layer.bottom>=last.bottom?layer:last,undefined)
 if(!lowest||lowest.el.group||lowest.el.zone==='top'||lowest.el.zone==='bottom')return
 const {el,scroll,bottom}=lowest
 const rect=scroll.getBoundingClientRect()
 const scale=rect.height/scroll.offsetHeight
 if(!scale||scroll.scrollTop>0)return
 const dock=scroll.closest('.ph-frame')?.querySelector<HTMLElement>('.uip-dock')
 const dockTop=dock?.getBoundingClientRect().top??rect.bottom
 const edge=dockTop>rect.top?Math.min(rect.bottom,dockTop):rect.bottom
 const gap=Math.floor((edge-bottom)/scale)-12
 return gap>0?{el,amount:Math.min(gap,Math.max(4,Math.round(gap/3)))}:undefined
}
export function measureLayers(first:El,second:El){
 const a=renderedLayer(first.id),b=renderedLayer(second.id),root=a?.closest<HTMLElement>('.ph-scroll')
 if(!a||!b||!root||b.closest('.ph-scroll')!==root||!a.getClientRects().length||!b.getClientRects().length)return
 const box=root.getBoundingClientRect()
 const sx=box.width/root.offsetWidth,sy=box.height/root.offsetHeight
 if(!Number.isFinite(sx)||!Number.isFinite(sy)||!sx||!sy)return
 const measure=(node:HTMLElement)=>{
  const {left,right,top,bottom}=node.getBoundingClientRect()
  return {x:{start:(left-box.left)/sx,end:(right-box.left)/sx},y:{start:(top-box.top)/sy,end:(bottom-box.top)/sy}}
 }
 return [measure(a),measure(b)] as const
}
function rgbHex(input:string){
 const values=/^rgb\((\d+),\s*(\d+),\s*(\d+)\)$/.exec(input)
 return values?'#'+values.slice(1).map(n=>Number(n).toString(16).padStart(2,'0')).join(''):undefined
}
export function measureLayer(el:El,p:Project):NonNullable<El['style']>{
  const root=renderedLayer(el.id)?.querySelector<HTMLElement>('.pn-content')
  if(!root)return {}
  const cursor=document.createTreeWalker(root,NodeFilter.SHOW_TEXT)
  let first:HTMLElement|undefined
  while(cursor.nextNode()){
   const node=cursor.currentNode,text=node.textContent?.trim()
   const parent=node.parentElement
   if(!text||!parent||parent.closest('svg,[aria-hidden="true"]')||!parent.getClientRects().length)continue
   first??=parent
   if(el.label&&text.includes(el.label)){first=parent;break}
  }
  const css=getComputedStyle(first||root.firstElementChild||root)
  const align=css.textAlign==='center'?'center':/right|end/.test(css.textAlign)?'right':'left'
  const surface=root.querySelector<HTMLElement>('.co-story,.co-box,.co-cta,.co-meeting,.co-lens,.co-tool>.op-tool,.up-home-cell')
  const box=surface?getComputedStyle(surface):undefined
  const corner=box?.borderTopLeftRadius
  const radius=corner?.endsWith('px')?Math.min(100,Math.round(parseFloat(corner))):undefined
  const paper=surface?.closest('.ph-frame')
  const bg=box&&(rgbHex(box.backgroundColor)||
    (surface?.classList.contains('co-cta')&&box.backgroundImage!=='none'?p.design.accent:
      paper&&box.backgroundImage==='none'?rgbHex(getComputedStyle(paper).backgroundColor):undefined))
  const padding=box?.paddingTop??getComputedStyle(root).paddingTop
  const pad=padding?.endsWith('px')?Math.round(parseFloat(padding)):undefined
  return {pad,size:Math.round(parseFloat(css.fontSize)),weight:parseInt(css.fontWeight),tracking:Number((parseFloat(css.letterSpacing)||0).toFixed(2)),align,
   radius,bg,color:box?rgbHex(css.color):undefined}
}
