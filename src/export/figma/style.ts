import {number,round,type RGBA,type Box,type Decoration,type Gradient} from './model'

// Canvas resolves computed CSS Color 4 values, including color(srgb …) from
// color-mix(). Only a single color swatch is read, never a DOM screenshot.
const palette=new Map<string,RGBA>()
let swatch:CanvasRenderingContext2D|null|undefined
export function color(css:string){
  const old=palette.get(css)
  if(old)return old
  if(swatch===undefined){
    const canvas=document.createElement('canvas')
    canvas.width=canvas.height=1
    swatch=canvas.getContext('2d',{willReadFrequently:true})
  }
  const c=swatch
  if(!c||!css||css==='none'||!CSS.supports('color',css))return
  c.clearRect(0,0,1,1)
  c.fillStyle=css
  c.fillRect(0,0,1,1)
  const [r,g,b,a]=c.getImageData(0,0,1,1).data
  const result={r:r/255,g:g/255,b:b/255,a:a/255}
  if(palette.size>1200)palette.clear()
  palette.set(css,result)
  return result
}
export const rgb=(c:RGBA)=>'rgb('+[c.r,c.g,c.b].map(n=>Math.round(n*255)).join(',')+')'
function pieces(css:string){
  let start=0,depth=0
  const list:string[]=[]
  for(let i=0;i<css.length;i++){
    if(css[i]==='(')depth++
    if(css[i]===')')depth--
    if(!depth&&css[i]===','){list.push(css.slice(start,i).trim());start=i+1}
  }
  list.push(css.slice(start).trim())
  return list
}
function linear(css:string):Gradient|undefined{
  const part=pieces(css).find(s=>s.startsWith('linear-gradient('))
  if(!part)return
  const args=pieces(part.slice(16,-1))
  const direction=args[0]
  let angle=180
  if(direction.endsWith('deg')){angle=number(direction);args.shift()}
  else if(direction.startsWith('to ')){
    const x=direction.includes('right')?1:direction.includes('left')?-1:0
    const y=direction.includes('top')?1:direction.includes('bottom')?-1:0
    angle=Math.atan2(x,y)*180/Math.PI
    args.shift()
  }
  const stops:Gradient['stops']=[]
  for(const [i,s] of args.entries()){
    const match=s.match(/^(.+\))\s+(-?[\d.]+)%$/)
    const c=color(match?.[1]||s)
    if(!c)continue
    const position=match?number(match[2])/100:i/Math.max(1,args.length-1)
    stops.push({position:Math.max(stops.at(-1)?.position||0,Math.min(1,position)),color:c})
  }
  if(stops.length>=2)return {angle:round(angle),stops}
}
export function radii(s:CSSStyleDeclaration,b:Box,zoom:number){
  const max=Math.min(b.w,b.h)/2
  const values=[s.borderTopLeftRadius,s.borderTopRightRadius,s.borderBottomRightRadius,s.borderBottomLeftRadius]
    .map(v=>round(Math.min(max,v.endsWith('%')?number(v)*max/50:number(v)*zoom)))
  return values.some(n=>n>0)?values:undefined
}
export function decoration(s:CSSStyleDeclaration,b:Box,zoom:number,root=false){
  const d:Decoration={}
  const fill=color(s.backgroundColor)
  if(fill?.a)d.fill=fill
  if(s.backgroundImage.includes('linear-gradient('))d.gradient=linear(s.backgroundImage)
  if(root)return d
  const radius=radii(s,b,zoom)
  if(radius)d.radii=radius
  if(number(s.opacity)<1)d.opacity=number(s.opacity)
  if(s.boxShadow!=='none'){
    const parts=pieces(s.boxShadow)
    for(const shadow of parts){
      const match=shadow.match(/^(.+\))\s+(-?[\d.]+)px\s+(-?[\d.]+)px\s+([\d.]+)px\s+(-?[\d.]+)px( inset)?$/)
      if(!match)continue
      const c=color(match[1])
      if(!c?.a)continue
      const [x,y,blur,spread]=match.slice(2,6).map(n=>round(number(n)*zoom))
      if(match[6]){
        if(!x&&!y&&!blur&&spread>0)d.stroke={width:spread,color:c}
      }else if(!d.shadow)d.shadow={x,y,blur,color:c}
    }
  }
  return d
}
