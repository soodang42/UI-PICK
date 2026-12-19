// The renderer accepts only inert generated previews. Never serialize a live tree,
// a stylesheet, a form value, a URL-bearing attribute, or a media/canvas element.
const svgNS='http://www.w3.org/2000/svg'
const htmlTags=new Set('div section main article aside header footer nav h1 h2 h3 h4 h5 h6 p span strong b u em small time i label button ul ol li br hr figure figcaption'.split(' '))
const svgTags=new Set('svg g path rect circle ellipse line polyline polygon text tspan'.split(' '))
const geometry='viewBox preserveAspectRatio x y width height rx ry cx cy r x1 y1 x2 y2 dx dy points d transform'.split(' ')
const styles=`display box-sizing width height min-width min-height max-width max-height
 position top right bottom left z-index margin padding opacity visibility overflow-x overflow-y
 zoom transform transform-origin object-fit aspect-ratio order flex flex-direction flex-wrap
 justify-content justify-self justify-items align-content align-self align-items row-gap column-gap
 grid-template-columns grid-template-rows grid-auto-flow grid-column grid-row
 background-color background-image background-size background-position background-repeat
 border-top border-right border-bottom border-left border-radius box-shadow
 font-size font-weight font-style font-family line-height letter-spacing text-align text-transform
 color white-space text-overflow overflow-wrap word-break vertical-align`.split(/\s+/)
const svgStyles=[...styles,...'fill fill-opacity fill-rule stroke stroke-opacity stroke-width stroke-linecap stroke-linejoin stroke-dasharray stroke-dashoffset text-anchor'.split(' ')]
const excluded='.cg-hit,[contenteditable],[hidden],[data-private],[data-signature],.signature,.signature-pad,.ph-info,.ph-ghost-layer'
const issues=new WeakMap<HTMLElement,string>()
export const snapshotIssue=(node:HTMLElement)=>issues.get(node)||''

function preview(node:HTMLElement){
 const area=node.matches('.cg-scene')?node.querySelector<HTMLElement>('.cg-window'):node
 if(!area?.closest('.cg-preview[data-live="false"] .cg-window[inert]')||
    area.closest<HTMLElement>('.cg-preview')?.dataset.live!=='false')return null
 if(area.matches('.cg-window')&&area.querySelector('.wb-frame .wb-site[data-composed]'))return area
 const phone='.ph-frame.ph-sample[data-composed]'
 return area.matches(phone)?area:area.matches('.cg-window')?area.querySelector<HTMLElement>(phone):null
}

// Use detached, fresh tags and computed values only. In particular, do not even
// copy an img temporarily: the browser could start a fetch before removal.
function staticCopy(root:HTMLElement){
 let remaining=1800
 function copy(source:Element):HTMLElement|SVGElement|null{
  if(--remaining<0)throw Error('size')
  const svg=source.namespaceURI===svgNS,tag=source.localName
  if(!(svg?svgTags:htmlTags).has(tag)||source.matches(excluded))return null
  const style=getComputedStyle(source)
  if(style.display==='none'||style.visibility==='hidden')return null
  const target=svg?document.createElementNS(svgNS,tag):document.createElement(tag)
  if(svg)for(const name of geometry){
   const value=source.getAttribute(name)
   if(value&&!/url|[:#\\]/i.test(value))target.setAttribute(name,value)
  }
  for(const key of svg?svgStyles:styles){
   const value=style.getPropertyValue(key)
   if(!value||/url\s*\(|image-set\s*\(|paint\s*\(|cross-fade\s*\(|\\/i.test(value))continue
   if(key==='background-image'&&!/^(?:repeating-)?(?:linear|radial|conic)-gradient\(/.test(value))continue
   target.style.setProperty(key,value)
  }
  target.style.scrollbarWidth='none'
  for(const child of source.childNodes){
   if(child.nodeType===Node.TEXT_NODE)target.appendChild(child.cloneNode(false))
   else if(child instanceof Element){
    const part=copy(child)
    if(part)target.appendChild(part)
   }
  }
  return target
 }
 return copy(root)
}

/** Render an app frame (96 × 160) or the web viewport of a scene (160 × 100).
 * No browser capture permission or external resources. On failure see snapshotIssue(node). */
export async function snapshot(node:HTMLElement,width:number,height:number):Promise<ImageData|null>{
 issues.delete(node)
 const fail=(message:string)=>{issues.set(node,message);return null}
 try{
  const root=preview(node)
  if(!root?.isConnected)return fail('정지된 시안 미리보기에서만 화면을 분석할 수 있어요.')
  const w=root.offsetWidth,h=root.offsetHeight
  if(!w||!h||w*h>4000000||![width,height].every(x=>Number.isInteger(x)&&x>0&&x<=512))
   return fail('미리보기 크기를 확인할 수 없어요. 화면이 보이면 다시 시도해 주세요.')
  const tree=staticCopy(root)
  if(!tree)return fail('미리보기가 표시된 뒤 다시 시도해 주세요.')
  tree.style.margin='0'
  const xml=new XMLSerializer().serializeToString(tree)
  const picture='<svg xmlns="'+svgNS+'" width="'+w+'" height="'+h+'"><foreignObject width="100%" height="100%">'+xml+'</foreignObject></svg>'
  const image=new Image()
  image.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(picture)
  let timeout:ReturnType<typeof setTimeout>|undefined
  try{
   await Promise.race([image.decode(),new Promise<never>((_,reject)=>{
    timeout=setTimeout(()=>reject(Error('timeout')),4000)
   })])
  }finally{clearTimeout(timeout)}
  const canvas=document.createElement('canvas')
  canvas.width=width;canvas.height=height
  const ctx=canvas.getContext('2d')
  if(!ctx)throw Error('canvas')
  ctx.imageSmoothingQuality='high'
  ctx.drawImage(image,0,0,width,height)
  const data=ctx.getImageData(0,0,width,height)
  if(!data.data.some((v,i)=>i%4===3&&v))throw Error('empty')
  return data
 }catch{
  return fail('이 브라우저에서 미리보기의 색상과 배치를 읽을 수 없어요. 최신 Chrome에서 다시 시도해 주세요.')
 }
}
