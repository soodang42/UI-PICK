import type {El,Project} from './types'

// Match the selected text on the canvas before the user overrides a theme default.
export function renderedLayer(id:string){
 return Array.from(document.querySelectorAll<HTMLElement>('.ed-center .ed-phone-wrap .ph-el')).find(n=>n.dataset.element===id)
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
  return {size:Math.round(parseFloat(css.fontSize)),weight:parseInt(css.fontWeight),tracking:Number((parseFloat(css.letterSpacing)||0).toFixed(2)),align,
   radius,bg,color:box?rgbHex(css.color):undefined}
}
