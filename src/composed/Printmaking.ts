import {paintOrder,validLayerPath} from './CanvasModel'
import {validArtwork} from './ProjectArt'

export type Print={
 paper:string;light:string
 technique:'gouache'|'risograph'|'porcelain'|'cutpaper'|'engraving'|'glass'|'flat'
 marks:string[]
}

// The model supplies every silhouette. Render at two samples per design
// unit, then reduce to the editable project's JPEG size in a single pass.
const size=640
const hex=/^#[a-f0-9]{6}$/i
const pigments=['gouache','risograph','porcelain','cutpaper','engraving','glass','flat']
const rgb=(s:string)=>[1,3,5].map(i=>parseInt(s.slice(i,i+2),16))
const clamp=(x:number)=>Math.max(0,Math.min(1,x))
const bell=(x:number)=>1/(1+x*x)
function surface(n:number){
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=n
 const ctx=canvas.getContext('2d',{willReadFrequently:true})
 if(!ctx)throw Error('print_canvas')
 return ctx
}

// Local distance to the nearest contour, including holes. Two chamfer
// sweeps give silhouettes a bevel without assuming a cylinder or sphere.
function contour(mask:Uint8ClampedArray,x:number,y:number,w:number,h:number){
 const d=new Float32Array(w*h)
 for(let j=0,k=0;j<h;j++)for(let i=0;i<w;i++,k++){
  const a=mask[4*((j+y)*size+x+i)+3]
  d[k]=a<255?a/255:Math.min(
   i?d[k-1]+1:x?1:size,j?d[k-w]+1:y?1:size,
   i&&j?d[k-w-1]+1.414:size,j&&i<w-1?d[k-w+1]+1.414:size)
 }
 for(let j=h-1,k=w*h-1;j>=0;j--)for(let i=w-1;i>=0;i--,k--){
  if(d[k])d[k]=Math.min(d[k],i<w-1?d[k+1]+1:x+w<size?1:size,
   j<h-1?d[k+w]+1:y+h<size?1:size,
   i&&j<h-1?d[k+w-1]+1.414:size,i<w-1&&j<h-1?d[k+w+1]+1.414:size)
 }
 return d
}

function grad(ctx:CanvasRenderingContext2D,color:string,x:number,y:number,w:number,h:number){
 if(!color.includes(':'))return color
 const [a,b]=color.split(':'),g=ctx.createLinearGradient(x,y,x+w*.82,y+h)
 g.addColorStop(0,a)
 g.addColorStop(1,b)
 return g
}

// A 1:1 tile is finally displayed using a centred object-fit:cover. Keep
// the foreground together in its visible band. Fields crossing the long
// axis (sky, a tabletop or the horizon) should still reach the bleed.
function frame(box?:{w:number;h:number}){
 if(!box||![box.w,box.h].every(n=>Number.isFinite(n)&&n>0))return
 const ratio=Math.min(box.w,box.h)/Math.max(box.w,box.h)
 if(ratio>=.95)return
 const view=surface(40),wide=box.w>box.h
 view.scale(1/8,1/8)
 const factor=Math.max(.11,ratio)
 const scale=(x:number,y:number)=>new DOMMatrix([x,0,0,y,160*(1-x),160*(1-y)])
 const fit=factor*(1-.055*Math.min(1,(1-ratio)*8))
 const breadth=Math.min(1,fit*1.12)
 const foreground=wide?scale(breadth,fit):scale(fit,breadth)
 const back=Math.min(1,factor*1.11)
 const background=wide?scale(1,back):scale(back,1)
 return (path:Path2D,filled:boolean)=>{
  view.clearRect(0,0,320,320)
  if(filled)view.fill(path)
  else view.stroke(path)
  const mask=view.getImageData(0,0,40,40).data
  let start=40,end=0,shortStart=40,shortEnd=0,area=0
  for(let j=0,k=3;j<40;j++)for(let i=0;i<40;i++,k+=4)if(mask[k]){
   const at=wide?i:j,across=wide?j:i
   start=Math.min(start,at)
   end=Math.max(end,at)
   shortStart=Math.min(shortStart,across)
   shortEnd=Math.max(shortEnd,across)
   area++
  }
  if(area>=1580)return path
  const field=(start===0||end===39)&&end-start>=22||shortStart===0&&shortEnd===39
  const transformed=new Path2D()
  transformed.addPath(path,field?background:foreground)
  return transformed
 }
}

function lay(ctx:CanvasRenderingContext2D,tmp:CanvasRenderingContext2D,line:string,index:number,s:Print,fit:ReturnType<typeof frame>){
 const [fill,stroke,width,data]=line.split('|')
 const shape=new Path2D(data)
 const p=fit?fit(shape,fill!=='none'):shape
 const tech=s.technique
 const glass=tech==='glass',glaze=tech==='porcelain'||glass,cut=tech==='cutpaper'
 const paint=tech==='gouache',press=tech==='risograph',etch=tech==='engraving'
 tmp.clearRect(0,0,320,320)
 // Uncoloured coverage lets a local gradient or light source follow small
 // shapes anywhere in the drawing rather than the whole page's diagonal.
 if(fill!=='none')tmp.fill(p)
 else if(stroke!=='none'&&+width>0){tmp.lineWidth=+width;tmp.stroke(p)}
 else return false
 const layer=tmp.getImageData(0,0,size,size)
 const m=layer.data
 let x=size,y=size,right=0,bottom=0,area=0
 for(let j=0,t=3;j<size;j++)for(let i=0;i<size;i++,t+=4){
  if(!m[t])continue
  x=Math.min(x,i);right=Math.max(right,i)
  y=Math.min(y,j);bottom=j;area++
 }
 if(!area)return false
 const w=right-x+1,h=bottom-y+1
 const short=Math.min(w,h),ratio=area/(size*size)
 const major=short>=10&&area>195&&ratio<.94&&fill!=='none'
 const [f,g=f]=(fill==='none'?stroke:fill).split(':')
 const a=rgb(f),b=rgb(g)
 const light=rgb(s.light).map(c=>230+c*.098)
 const d=major&&(glaze||cut||etch||paint)?contour(m,x,y,w,h):undefined
 const angle=(index*1.53+.32)%3.14,co=Math.cos(angle),si=Math.sin(angle)
 const bevel=Math.max(2,Math.min(26,Math.round(short*.10)))
 const round=clamp((short-9)/50)
 const field=(w>=size-1||h>=size-1)&&ratio>.18
 const complex=s.marks.length>16
 const backdrop=glass&&major&&!field?ctx.getImageData(x,y,w,h).data:undefined
 for(let j=0,k=0;j<h;j++)for(let i=0;i<w;i++,k++){
  const ix=4*((y+j)*size+x+i)
  if(!m[ix+3])continue
  const u=(i+.5)/w,v=(j+.5)/h,t=u*.42+v*.58
  let gain=1,tint=0,bias=0
  if(major&&glaze&&d){
   // A soft key light, two long reflected softboxes and a grazing back
   // light. Vary the direction with the true mask, even on concave shapes.
   const dist=d[k],rim=clamp(1-dist/(.39*short))
   const dx=(d[k-Math.min(i,bevel)]-d[k+Math.min(w-1-i,bevel)])/(2*bevel)
   const dy=(d[k-w*Math.min(j,bevel)]-d[k+w*Math.min(h-1-j,bevel)])/(2*bevel)
   const nx=.72*dx*rim+(u-.5)*(1.28-.68*rim)
   const ny=.72*dy*rim+(v-.5)*(1.28-.68*rim)
   const facing=.55*nx+.83*ny
   const sheen=bell((nx+.39)*22)*bell((ny+.27)*4)
   const glint=bell((ny+.5)*33)*bell((nx+.2)*5)
   const edge=clamp(1-dist/Math.min(6,short*.07))
   if(glass&&backdrop){
    const sx=Math.max(0,Math.min(w-1,Math.round(i-nx*bevel*2)))
    const sy=Math.max(0,Math.min(h-1,Math.round(j-ny*bevel*2)))
    const reflect=bell((rim-.77)*15)
    const band=bell((u+.05*v-.21)*28)+.45*bell((u-.075*v-.82)*20)
    const transmission=(complex?.19:.32)*(1-.73*rim)
    for(let c=0;c<3;c++)m[ix+c]=backdrop[4*(sy*w+sx)+c]*transmission
    gain=(1-transmission)*(1-.41*rim-.26*facing-.28*reflect)
    tint=round*(.55*edge+.18*band+.18*reflect+.47*sheen+.35*glint+.13*clamp(facing*2))
   }else{
    gain=1-.3*clamp(facing*1.45+.22)-.11*rim
    tint=round*(.24*clamp(-facing*1.5+.22)+.57*sheen+.32*glint+.2*edge)
   }
   if(field){gain+=(1-gain)*.82;tint*=.08}
   else if(complex){gain+=(1-gain)*.11;tint*=.78}
  }else if(major&&cut&&d){
   const dx=(i?d[k-1]:0)-(i<w-1?d[k+1]:0)
   const dy=(j?d[k-w]:0)-(j<h-1?d[k+w]:0)
   const edge=clamp((4-d[k])/3)
   const dir=(.6*dx+.8*dy)*edge
   tint=.048*(1-t)+.16*clamp(-dir)
   gain=1-.084*t-.18*clamp(dir)
  }else if(major&&etch&&d){
   // Vary the line weight with distance from the edge, and crosshatch
   // shadows only. Keep the keyline and the source's colour identities.
   const rim=clamp(1-d[k]/(.26*short))
   const shade=clamp(.68*t+.45*rim)
   const wave=i*.2+Math.sin(i*.018+angle)*6+d[k]*.24
   const main=Math.sin((j+wave)*.96)
   const cross=Math.sin((i-j*.36+Math.sin(j/40)*5)*.82)
   const ink=clamp((main-.94+shade*.97)*4)+.54*clamp((cross-1.46+shade*.83)*5)
   gain=1-.23*ink-.4*clamp((2.8-d[k])/2)
   tint=(1-clamp(ink))*(.17-.1*t)
   bias=-10*ink
  }else if(press){
   // Shift each pigment screen independently. Ink accumulates in the dot
   // cores and fades to warm paper in the intervening spaces.
   const xx=(i*co+j*si)*.94,yy=(j*co-i*si)*.94
   const dot=clamp(.62+.43*(Math.cos(xx)+Math.cos(yy))+.39*(t-.5))
   tint=(1-dot)*.32
   gain=.99-.11*dot
  }else if(paint&&d&&major){
   const bristle=Math.sin(.39*(j*co+i*si+5*Math.sin(i*.045+j*.013)))
   const wash=.5+.5*Math.sin(i*.039-j*.033+Math.sin(j*.07)+angle)
   gain=1-.13*t-.065*wash-.13*clamp(1-d[k]/9)
   tint=.11*(1-t)+.037*wash
   bias=bristle*(2+4*wash)
  }
  for(let c=0;c<3;c++){
   const val=(a[c]+(b[c]-a[c])*t)*gain+bias+(backdrop?m[ix+c]:0)
   m[ix+c]=val+(light[c]-val)*clamp(tint)
  }
 }
 tmp.putImageData(layer,0,0,x,y,w,h)
 ctx.save()
 const blit=()=>ctx.drawImage(tmp.canvas,x,y,w,h,x,y,w,h)
 // Faint full-bleed bands in an engraved sky are printed as translucent
 // ink. They can tone the paper but should not erase foreground contours.
 if(etch&&w===size&&h<size*.4&&area<size*size*.095&&y+h<size*.52&&
    a[0]+a[1]+a[2]>450&&s.marks.filter(v=>v.startsWith(fill+'|')).length>=3){
  ctx.globalCompositeOperation='darken'
 }
 if(major&&(cut||glaze||paint)){
  const height=clamp(short/180)
  ctx.shadowColor=cut?'#1a112955':paint?'#281e3425':complex?'#0b112d28':'#0b112d44'
  ctx.shadowOffsetX=height*(cut?6:4)
  ctx.shadowOffsetY=height*(paint?3:cut?11:9)
  ctx.shadowBlur=height*(cut?13:paint?5:complex?6:12)
  if(cut){
   blit()
   ctx.shadowColor='#15071e35'
   ctx.shadowOffsetX=1;ctx.shadowOffsetY=3;ctx.shadowBlur=4
  }
 }else if(press){
  ctx.globalAlpha=.28
  ctx.globalCompositeOperation='multiply'
  ctx.drawImage(tmp.canvas,x,y,w,h,x+3*co,y+3*si,w,h)
  ctx.globalCompositeOperation='source-over'
  ctx.globalAlpha=.94
 }
 blit()
 ctx.restore()
 if(fill!=='none'&&stroke!=='none'&&+width>0){
  ctx.save()
  ctx.scale(2,2)
  ctx.lineWidth=+width
  ctx.strokeStyle=grad(ctx,stroke,x/2,y/2,w/2,h/2)
  ctx.stroke(p)
  ctx.restore()
 }
 return true
}

function finish(ctx:CanvasRenderingContext2D,tech:Print['technique']){
 if(tech==='flat')return
 // Seeded dry pigment, paper grain and hand-printed gaps. Only warp the
 // gouache edges, and by less than a single design unit.
 const frame=ctx.getImageData(0,0,size,size)
 const out=frame.data
 const paint=tech==='gouache',press=tech==='risograph'
 const input=paint?out.slice():out
 const strength=paint?31:press?26:tech==='cutpaper'?14:tech==='engraving'?12:4
 let seed=98723454
 const next=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296
 for(let y=0,i=0;y<size;y++)for(let x=0;x<size;x++,i+=4){
  const noise=next()-.5,grain=next()-.5
  let src=i
  if(paint&&x>1&&y>1&&x<size-2&&y<size-2){
   src+=4*(Math.round(noise*2.5+Math.sin(y*.48)*.5)+size*Math.round(grain*2.5+Math.sin(x*.28)*.43))
  }
  const speck=(paint||press)&&noise+grain>.86?56:0
  const lift=strength*(noise+grain)*.77+speck
  for(let c=0;c<3;c++)out[i+c]=input[src+c]+lift
 }
 ctx.putImageData(frame,0,0)
}

export function paintPrint(s:Print,box?:{w:number;h:number}):string{
 if(!s||!pigments.includes(s.technique)||typeof s.paper!=='string'||typeof s.light!=='string'||
  !hex.test(s.paper)||!hex.test(s.light)||!Array.isArray(s.marks)||!s.marks.length||
  s.marks.length>64||!s.marks.every(validLayerPath))throw Error('print_shape')
 const ctx=surface(size),tmp=surface(size)
 tmp.scale(2,2)
 tmp.lineCap=tmp.lineJoin=ctx.lineCap=ctx.lineJoin='round'
 ctx.fillStyle=s.paper
 ctx.fillRect(0,0,size,size)
 if(s.technique!=='flat'){
  const g=ctx.createRadialGradient(110,45,0,110,45,810)
  g.addColorStop(0,s.light+'54');g.addColorStop(.6,s.light+'00');g.addColorStop(1,'#06133322')
  ctx.fillStyle=g
  ctx.fillRect(0,0,size,size)
 }
 let visible=0
 const fit=frame(box)
 paintOrder(s.marks,320,320).forEach((line,i)=>{if(lay(ctx,tmp,line,i,s,fit))visible++})
 if(!visible)throw Error('print_empty')
 finish(ctx,s.technique)
 const tile=surface(336)
 tile.imageSmoothingQuality='high'
 tile.drawImage(ctx.canvas,0,0,336,336)
 for(const quality of [.93,.88,.81,.74,.62,.48,.31,.18]){
  const data=tile.canvas.toDataURL('image/jpeg',quality)
  if(validArtwork(data))return data
 }
 throw Error('print_encode')
}
