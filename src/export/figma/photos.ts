import {excluded,type Box} from './model'

const sheetImages=new WeakMap<HTMLElement,HTMLImageElement>()
const local=/^data:image\/(?:png|jpeg|webp);base64,[a-z0-9+/]+=*$/i

/** Decode in the browser before synchronous export. Never fetch a URL. */
export async function prepareFigmaImages(nodes:HTMLElement[]){
  const pending=new Set<Promise<unknown>>()
  const sheets=new Map<string,HTMLImageElement>()
  for(const root of nodes){
    for(const el of root.querySelectorAll<HTMLElement>('img,.uip-photo > [data-plate]')){
      if(el.closest(excluded))continue
      if(el instanceof HTMLImageElement){
        if(local.test(el.currentSrc||el.src))pending.add(el.decode().catch(()=>undefined))
        continue
      }
      const url=getComputedStyle(el).backgroundImage.match(/^url\(["']?([^"')]+)["']?\)$/)?.[1]
      if(!url||!local.test(url))continue
      let image=sheets.get(url)
      if(!image){
        image=new Image()
        image.src=url
        pending.add(image.decode().catch(()=>undefined))
        sheets.set(url,image)
      }
      sheetImages.set(el,image)
    }
  }
  await Promise.all(pending)
}
const fraction=(v:string)=>v?.endsWith('%')?parseFloat(v)/100:.5

// Figma accepts JPEG and PNG. Draw just the visible crop of a decoded photo
// into a clean buffer, never an entire screen, sheet, upload or EXIF payload.
export function photo(el:HTMLElement,b:Box,s:CSSStyleDeclaration,images:string[]){
  const img=el instanceof HTMLImageElement?el:sheetImages.get(el)
  if(!img||!img.naturalWidth||!local.test(img.currentSrc||img.src))return
  const canvas=document.createElement('canvas')
  const scale=Math.min(2,1536/Math.max(b.w,b.h))
  canvas.width=Math.max(1,Math.round(b.w*scale))
  canvas.height=Math.max(1,Math.round(b.h*scale))
  const ctx=canvas.getContext('2d')
  if(!ctx)return
  ctx.imageSmoothingQuality='high'
  ctx.scale(canvas.width/b.w,canvas.height/b.h)
  if(img!==el){
    const r=el.getBoundingClientRect()
    if(!r.width||!r.height)return
    ctx.drawImage(img,r.x-b.x,r.y-b.y,r.width,r.height)
  }else{
    const naturalW=img.naturalWidth,naturalH=img.naturalHeight
    const scaleX=b.w/naturalW,scaleY=b.h/naturalH
    const fit=s.objectFit
    const factor=fit==='cover'?Math.max(scaleX,scaleY):fit==='none'?1:Math.min(scaleX,scaleY,fit==='scale-down'?1:Infinity)
    const [px,py]=s.objectPosition.split(' ')
    const w=fit==='fill'?b.w:naturalW*factor,h=fit==='fill'?b.h:naturalH*factor
    ctx.drawImage(img,(b.w-w)*fraction(px),(b.h-h)*fraction(py),w,h)
  }
  const transparent=ctx.getImageData(0,0,canvas.width,canvas.height).data
  let alpha=false
  for(let i=3;i<transparent.length;i+=4)if(transparent[i]<255){alpha=true;break}
  const uri=canvas.toDataURL(alpha?'image/png':'image/jpeg',.93)
  const existing=images.indexOf(uri)
  if(existing!==-1)return existing
  return images.push(uri)-1
}
