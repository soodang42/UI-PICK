import type {Layer,Paint} from './figmaPlugin'

const round=(n:number)=>Math.round(n*100)/100
const px=(s:string)=>parseFloat(s)||0
const paintCache=new Map<string,Paint|undefined>()
const swatch=document.createElement('canvas')
swatch.width=swatch.height=1
function paint(css:string){
  if(!css||css==='none'||css==='transparent')return
  if(paintCache.has(css))return paintCache.get(css)
  const g=swatch.getContext('2d',{willReadFrequently:true})!
  g.clearRect(0,0,1,1)
  g.fillStyle=css
  g.fillRect(0,0,1,1)
  const [r,gc,b,a]=g.getImageData(0,0,1,1).data
  const out=a?{r:r/255,g:gc/255,b:b/255,a:a/255}:undefined
  paintCache.set(css,out)
  return out
}

function vector(svg:SVGSVGElement,w:number,h:number){
  const copy=svg.cloneNode(true) as SVGSVGElement
  const nodes=[svg,...svg.querySelectorAll('*')]
  ;[copy,...copy.querySelectorAll('*')].forEach((node,i)=>{
    const style=getComputedStyle(nodes[i])
    for(const prop of ['fill','stroke','stroke-width','stroke-linecap','stroke-linejoin','stroke-opacity','fill-opacity','stop-color','stop-opacity','color']){
      const value=style.getPropertyValue(prop)
      if(value && !value.includes('url('))node.setAttribute(prop,value)
    }
    node.removeAttribute('class')
    node.removeAttribute('style')
    for(const a of Array.from(node.attributes)){
      if(/^on/i.test(a.name)||(/href/i.test(a.name)&&!a.value.startsWith('#')))node.removeAttribute(a.name)
    }
  })
  copy.querySelectorAll('script,foreignObject,style').forEach(n=>n.remove())
  copy.setAttribute('width',String(w))
  copy.setAttribute('height',String(h))
  return new XMLSerializer().serializeToString(copy)
}

function imageData(img:HTMLImageElement){
  const canvas=document.createElement('canvas')
  const factor=Math.min(1,2048/Math.max(1,img.naturalWidth,img.naturalHeight))
  canvas.width=Math.max(1,Math.round(img.naturalWidth*factor))
  canvas.height=Math.max(1,Math.round(img.naturalHeight*factor))
  canvas.getContext('2d')!.drawImage(img,0,0,canvas.width,canvas.height)
  return canvas.toDataURL('image/png')
}

function textStyle(s:CSSStyleDeclaration,zoom:number){
  return {family:s.fontFamily,weight:px(s.fontWeight),size:round(px(s.fontSize)*zoom),
    spacing:round(px(s.letterSpacing)*zoom),fill:paint(s.color)}
}

// Each line is a native text layer. Measuring the actual line boxes retains
// Korean wrapping, alignment, edited tracking and per-element zoom.
function textLayers(text:Text,rect:DOMRect,s:CSSStyleDeclaration,zoom:number){
  if(!text.data.trim())return []
  const range=document.createRange()
  range.selectNodeContents(text)
  const parts:{box:DOMRect;value:string}[]=[]
  const boxes=Array.from(range.getClientRects()).filter(r=>r.width>0&&r.height>0)
  if(boxes.length===1)parts.push({box:boxes[0],value:text.data})
  else if(boxes.length>1){
    let index=0
    for(const char of text.data){
      range.setStart(text,index)
      index+=char.length
      range.setEnd(text,index)
      const box=range.getBoundingClientRect()
      if(!box.height||!box.width)continue
      const previous=parts.at(-1)
      if(previous&&Math.abs(previous.box.y-box.y)<1){
        previous.value+=char
        previous.box.width=Math.max(previous.box.width,box.right-previous.box.x)
      }else parts.push({box,value:char})
    }
  }
  return parts.map<Layer>(({box,value})=>{
    const line=s.whiteSpace.startsWith('pre')?value:value.replace(/\s+/g,' ')
    return {kind:'text',name:line.trim().slice(0,42),text:s.textTransform==='uppercase'?line.toUpperCase():line,
      x:round(box.x-rect.x),y:round(box.y-rect.y),w:round(box.width),h:round(box.height),
      lineHeight:round(box.height),...textStyle(s,zoom)}
  }).filter(layer=>layer.name&&layer.fill)
}

// Preserve multi-stop CSS backgrounds as image fills. Foreground content
// (including all text and icons) remains separate from the background.
function gradientImage(css:string,layer:Layer){
  const canvas=document.createElement('canvas')
  const scale=Math.min(2,1200/Math.max(layer.w,layer.h))
  const w=canvas.width=Math.max(1,Math.round(layer.w*scale))
  const h=canvas.height=Math.max(1,Math.round(layer.h*scale))
  const ctx=canvas.getContext('2d')!
  let drawn=false
  for(const part of css.split(/,\s*(?=(?:linear|radial)-gradient\()/).reverse()){
    const stops=Array.from(part.matchAll(/((?:rgba?|color|oklab|oklch)\([^)]+\))(?:\s+([\d.]+)%)?/g))
    if(stops.length<2)continue
    ctx.save()
    let gradient:CanvasGradient
    if(part.startsWith('radial-gradient(')){
      const pos=part.match(/at ([\d.]+)% ([\d.]+)%/)
      const x=pos?+pos[1]/100:.5,y=pos?+pos[2]/100:.5
      ctx.translate(x*w,y*h)
      ctx.scale(w*Math.max(x,1-x)*Math.SQRT2,h*Math.max(y,1-y)*Math.SQRT2)
      gradient=ctx.createRadialGradient(0,0,0,0,0,1)
    }else if(part.startsWith('linear-gradient(')){
      const angle=Number(part.match(/\(([-\d.]+)deg/)?.[1]??180)*Math.PI/180
      const dx=Math.sin(angle),dy=-Math.cos(angle),r=(Math.abs(w*dx)+Math.abs(h*dy))/2
      gradient=ctx.createLinearGradient(w/2-r*dx,h/2-r*dy,w/2+r*dx,h/2+r*dy)
    }else{ctx.restore();continue}
    stops.forEach(([,color,percent],i)=>{
      if(CSS.supports('color',color))gradient.addColorStop(percent?Math.min(1,+percent/100):i/(stops.length-1),color)
    })
    ctx.restore()
    ctx.fillStyle=gradient
    ctx.fillRect(0,0,w,h)
    drawn=true
  }
  return drawn?canvas.toDataURL('image/png'):undefined
}
function decoration(layer:Layer,s:CSSStyleDeclaration,zoom:number){
  layer.fill=paint(s.backgroundColor)
  const radii=[s.borderTopLeftRadius,s.borderTopRightRadius,s.borderBottomRightRadius,s.borderBottomLeftRadius]
    .map(x=>round(Math.min(layer.w/2,layer.h/2,x.includes('%')?px(x)*layer.w/100:px(x)*zoom)))
  if(radii.some(Boolean))layer.radii=radii
  if(s.backgroundImage.includes('gradient(')){
    const image=gradientImage(s.backgroundImage,layer)
    if(image)layer.children=[{kind:'image',name:'그라데이션',image,x:0,y:0,w:layer.w,h:layer.h,radii:layer.radii}]
  }
  if(+s.opacity!==1)layer.opacity=+s.opacity
  if(s.overflowX!=='visible'||s.overflowY!=='visible')layer.clip=true
  const shadow=s.boxShadow.match(/^(rgba?\([^)]+\)) (-?[\d.]+)px (-?[\d.]+)px ([\d.]+)px/)
  if(shadow){
    const color=paint(shadow[1])
    if(color)layer.shadow={color,x:+shadow[2]*zoom,y:+shadow[3]*zoom,blur:+shadow[4]*zoom}
  }
  const {w,h}=layer
  const sides=[s.borderTopWidth,s.borderRightWidth,s.borderBottomWidth,s.borderLeftWidth].map(x=>px(x)*zoom)
  const colors=[s.borderTopColor,s.borderRightColor,s.borderBottomColor,s.borderLeftColor]
  if(sides[0]&&sides.every(x=>x===sides[0])&&colors.every(c=>c===colors[0])){
    layer.strokeWidth=sides[0];layer.stroke=paint(colors[0])
  }else sides.forEach((v,i)=>{
    if(!v)return
    const fill=paint(colors[i])
    if(fill)(layer.children??=[]).push({kind:'box',name:'구분선',fill,x:i===1?w-v:0,y:i===2?h-v:0,w:i%2?v:w,h:i%2?h:v})
  })
}

export function readScene(root:HTMLElement,name:string,images:Map<string,string>){
  function walk(node:Element,parent:DOMRect,scale:number):Layer[]{
    const s=getComputedStyle(node)
    if(s.display==='none'||s.visibility==='hidden'||+s.opacity===0||node.matches('script,style,option,link'))return []
    const box=node.getBoundingClientRect()
    const zoom=scale*(px(s.zoom)||1)
    const {width,height}=box
    const group=width>0&&height>0
    const label=node.getAttribute('data-export-label')||node.getAttribute('aria-label')||node.getAttribute('alt')||node.textContent?.trim().slice(0,30)||node.localName
    const layer:Layer={kind:'box',name:label,x:round(box.x-parent.x),y:round(box.y-parent.y),w:round(width),h:round(height)}
    if(group)decoration(layer,s,zoom)
    if(node instanceof SVGSVGElement){
      if(!group)return []
      return [{...layer,kind:'svg',svg:vector(node,layer.w,layer.h)}]
    }
    if(node instanceof HTMLImageElement&&group&&node.naturalWidth){
      const key=node.currentSrc||node.src
      if(!images.has(key))images.set(key,imageData(node))
      return [{...layer,kind:'image',image:images.get(key),fit:s.objectFit==='contain'?'FIT':'FILL'}]
    }
    const kids:Layer[] = layer.children??[]
    if(node instanceof HTMLInputElement||node instanceof HTMLTextAreaElement||node instanceof HTMLSelectElement){
      const text=node instanceof HTMLSelectElement?node.selectedOptions[0]?.textContent:node.value||node.placeholder
      const x=px(s.paddingLeft)*zoom, h=px(s.fontSize)*zoom*1.2
      if(text)kids.push({kind:'text',name:text,text,x,y:(height-h)/2,w:Math.max(width-x,1),h,lineHeight:h,...textStyle(s,zoom),
        ...(!(node instanceof HTMLSelectElement)&&!node.value?{fill:paint(getComputedStyle(node,'::placeholder').color)}:{})})
    }else{
      const children=Array.from(node.childNodes)
      const z=(child:ChildNode)=>child instanceof Element?px(getComputedStyle(child).zIndex):0
      children.sort((a,b)=>z(a)-z(b))
      for(const child of children){
        if(child instanceof Text)kids.push(...textLayers(child,group?box:parent,s,zoom))
        if(child instanceof Element)kids.push(...walk(child,group?box:parent,zoom))
      }
    }
    if(!group)return kids
    if(kids.length)layer.children=kids
    const visible=layer.fill||layer.stroke||layer.shadow
    if(!visible&&node!==root&&!node.hasAttribute('data-export-label')){
      if(!kids.length)return []
      if(!layer.clip&&!layer.opacity&&kids.length===1){
        kids[0].x+=layer.x;kids[0].y+=layer.y
        return kids
      }
    }
    return [layer]
  }
  const [screen]=walk(root,root.getBoundingClientRect(),1)
  if(!screen)throw new Error('화면 크기를 확인할 수 없어요. 편집기에서 다시 열어 주세요.')
  return {...screen,name,x:0,y:0,clip:true,fill:screen.fill??{r:1,g:1,b:1,a:1}}
}
