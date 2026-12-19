// Material pass for translucent objects. The shape, internal cuts and pigments
// all come from this project. No outside textures and no extra network request.
import {shadeColor} from './pigment'

export type Pane={d:string;fill:string;stroke:string;width:string;prob:number;hidden:boolean;mat:boolean}
const clamp=(x:number)=>Math.max(0,Math.min(1,x))
const cache=new Map<string,string>()
const bell=(q:number)=>Math.exp(-q*q)
const fract=(n:number)=>n-Math.floor(n)
const noise=(n:number)=>fract(Math.sin(n*12.9898+78.233)*43758.5453)-.5

// Two-pass distance to the nearest exposed edge in the original silhouette.
function edgeField(image:Uint8ClampedArray,w:number,h:number){
 const z=new Float32Array(w*h)
 for(let i=0;i<z.length;i++){
  if(image[4*i+3]<120||i<w||i%w===0||i%w===w-1||i>=w*(h-1))continue
  z[i]=Math.min(z[i-1]+1,z[i-w]+1,z[i-w-1]+1.414,z[i-w+1]+1.414)
 }
 for(let i=z.length-w-2;i>w;i--)if(z[i])
  z[i]=Math.min(z[i],z[i+1]+1,z[i+w]+1,z[i+w+1]+1.414,z[i+w-1]+1.414)
 return z
}

function opticalPass(layers:Pane[],view:string){
 const [left,top,width,height]=view.split(' ').map(Number)
 if(!(width>=20&&height>=20&&width<300&&height<300))return ''
 const scale=480/Math.max(width,height),w=Math.ceil(width*scale),h=Math.ceil(height*scale)
 const canvas=document.createElement('canvas')
 canvas.width=w;canvas.height=h
 const ctx=canvas.getContext('2d',{willReadFrequently:true})
 if(!ctx)return ''
 const objects=layers.filter(p=>!p.hidden&&!p.mat&&p.fill!=='none'&&/Z/.test(p.d))
 if(objects.length<2)return ''
 const mosaic=layers.some(p=>p.hidden)
 ctx.setTransform(scale,0,0,scale,-left*scale,-top*scale)
 const paths=layers.map(p=>new Path2D(p.d))
 // Keep the underlying colour shapes intact. Store the learned light response
 // on a separate channel so boundary-aware shading can use it at every pixel.
 let mask:Uint8ClampedArray|undefined
 for(const useMask of [true,false]){
  ctx.clearRect(left,top,width,height)
  layers.forEach((p,i)=>{
   if(p.hidden||p.mat||p.fill==='none'||!p.d.includes('Z'))return
   if(useMask)ctx.fillStyle='rgb('+Math.round(255*p.prob)+',0,0)'
   else{
    const paint=ctx.createLinearGradient(left+.22*width,top,left+.8*width,top+height)
    paint.addColorStop(0,p.fill)
    paint.addColorStop(.48,p.fill)
    paint.addColorStop(1,shadeColor(p.fill,p.prob))
    ctx.fillStyle=paint
   }
   ctx.fill(paths[i])
  })
  const data=ctx.getImageData(0,0,w,h)
  if(useMask){mask=data.data;continue}
  if(!mask)return ''
  const spot=shade(data,mask,w,h,scale,mosaic)
  ctx.putImageData(data,0,0)
  // A small highlight sits directly on a high-incidence edge of the silhouette.
  if(spot){
   ctx.save()
   ctx.resetTransform()
   ctx.translate(spot.x,spot.y)
   ctx.rotate(.22)
   const radius=.073*Math.min(w,h)
   const beam=ctx.createRadialGradient(0,0,0,0,0,radius*1.4)
   beam.addColorStop(0,'#fffffffe');beam.addColorStop(.26,'#ffffff8c');beam.addColorStop(1,'#ffffff00')
   ctx.fillStyle=beam;ctx.fillRect(-2*radius,-2*radius,4*radius,4*radius)
   ctx.fillStyle='#ffffffec';ctx.beginPath()
   ctx.moveTo(0,-radius)
   for(let j=0;j<4;j++){
    ctx.quadraticCurveTo(0,0,radius,0)
    ctx.rotate(Math.PI/2)
   }
   ctx.fill();ctx.restore()
  }
 }
 // Fine strokes and highlight lines stay vector-aligned to the original subject.
 ctx.lineCap='round';ctx.lineJoin='round'
 layers.forEach((p,i)=>{
  if(p.mat)return
  if(p.stroke!=='none'&&Number(p.width)>0){
   ctx.globalAlpha=p.hidden ? .7 : .8
   ctx.strokeStyle=p.stroke;ctx.lineWidth=Number(p.width)
   ctx.stroke(paths[i])
  }
 })
 return canvas.toDataURL('image/png')
}

function shade(data:ImageData,mask:Uint8ClampedArray,w:number,h:number,scale:number,mosaic:boolean){
 const rgb=data.data,dist=edgeField(rgb,w,h)
 let x0=w,y0=h,x1=0,y1=0
 for(let i=0;i<dist.length;i++)if(dist[i]){
  const x=i%w,y=(i/w)|0
  x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y)
 }
 let peak=.8,spot:{x:number;y:number}|undefined
 const W=Math.max(1,x1-x0),H=Math.max(1,y1-y0)
 const bevel=Math.max(3,Math.min(W,H)*(mosaic?.034:.102))
 const offset=Math.max(1,Math.round(scale))
 for(let i=0;i<dist.length;i++){
  const k=i*4
  if(!rgb[k+3])continue
  const x=(i%w-x0)/W,y=(((i/w)|0)-y0)/H
  const d=dist[i],rim=d/bevel
  const trace=(j:number)=>(dist[i+j]??0)-(dist[i-j]??0)
  const nx=(trace(1)+trace(offset)+trace(offset*2))/(2+6*offset)
  const ny=(trace(w)+trace(w*offset)+trace(w*offset*2))/(2+6*offset)
  const incidence=.63*nx+.78*ny
  const score=incidence-.42*Math.abs(.34-x)-.65*Math.abs(.22-y)-.13*Math.abs(rim-.12)
  if(score>peak&&x>.06&&y>.045&&d<bevel*.33){
   spot={x:i%w,y:Math.floor(i/w)}
   peak=score
  }
  const grain=noise(i)*.046+noise(i+w)*.03
  const power=.43+.57*mask[k]/255
  const bend=Math.sin(8*x+4*y)*.017+Math.sin(29*y-9*x)*.007
  const inset=clamp(1-rim)
  // Wide, soft studio reflection and smaller displaced internal light bands.
  const u=x+.57*y+bend+inset*incidence*.095
  const core=.22*bell((u-.47)/.18)+.13*bell((u-1.13)/.035)
  const streak=.37*bell((u-.40)/.023)+.23*bell((u-.49)/.05)
  const sky=.34*bell((y-.22-.1*Math.cos(4*x))/.18)
  const ray=bell((y-.76-.09*Math.sin(6*x+1.6*y)+bend)/.042)
  const reflected=bell((rim-.49-.12*Math.sin(11*x+9*y))/.24)
  const glint=(.22+.72*clamp(incidence))*bell((rim-.13)/.14)
  const pearl=(.34+.46*clamp(-incidence))*reflected
  const flare=bell((x-.24)/.21)*bell((y-.19)/.18)
  const vein=y+.22*x+.016*Math.sin(24*x+15*y)+.01*Math.sin(51*x-8*y)+.03*inset
  const caustic=.38*bell((vein-.806)/.012)+.19*bell((vein-.854)/.025)
  const alpha=clamp(power*(core+streak+sky+ray*.23+flare*.28+caustic)+grain)
  const sparkle=clamp(glint+pearl*.7+Math.pow(clamp(incidence),4)*inset*.35)
  const absorb=.19*bell((rim-.89)/.30)+.17*bell((u-.93)/.17)+.19*y
  const r=rgb[k],g=rgb[k+1],b=rgb[k+2],lum=(r+2*g+b)/4
  const strength=(mosaic?1.46:1.28)+power*.14
  const dye=clamp((246-lum)/75)
  for(let c=0;c<3;c++){
   const color=lum+(rgb[k+c]-lum)*strength
   const base=color*(1-absorb*dye)+grain*140
   const refraction=clamp((.125*ray+.15*reflected)*(.5+y)*(c===0 ? .3 : c===1 ? 1 : .85))
   const lift=1-(1-alpha)*(1-sparkle)*(1-refraction)
   rgb[k+c]=base+(255-base)*lift
  }
  rgb[k+3]*=.94+.06*inset
 }
 return spot
}

export function glassLight(layers:Pane[],view:string){
 if(typeof document==='undefined'||typeof Path2D==='undefined'||layers.length>16||layers.length<3)return ''
 const key=view+JSON.stringify(layers)
 const seen=cache.get(key)
 if(seen)return seen
 try{
  const url=opticalPass(layers,view)
  if(url){
   if(cache.size>=16)cache.delete(cache.keys().next().value!)
   cache.set(key,url)
  }
  return url
 }catch{return ''}
}
