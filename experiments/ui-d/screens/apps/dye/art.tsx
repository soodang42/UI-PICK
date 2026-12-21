import {useLayoutEffect,useRef} from 'react'
type Paint=CanvasRenderingContext2D
type Shade={h:string,txt:string}
function random(seed=107){
 let n=seed
 return ()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296}
}
function prep(el:HTMLCanvasElement,width:number,height:number){
 const ctx=el.getContext('2d')!
 el.width=width*2;el.height=height*2
 ctx.scale(2,2)
 return ctx
}
const samples=new Map<string,HTMLCanvasElement>()
// Generate one piece of plain weave. Alternating warp/weft floats, occasional
// slubs, two scales of dye pooling and hand-torn selvages are deterministic.
function textile(hex:string){
 const cached=samples.get(hex)
 if(cached)return cached
 const rand=random()
 const c=document.createElement('canvas')
 const w=c.width=540,h=c.height=384
 const ctx=c.getContext('2d')!,im=ctx.createImageData(w,h)
 const rgb=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16))
 const thread=Array.from({length:640},()=>rand()**3*25-5)
 const edge=Array.from({length:710},()=>Math.floor(rand()**.6*11)+2)
 const fiber=[-.12,.03,.12,.04,-.07]
 const tide=Array.from({length:1700},(_,i)=>Math.sin(i*.039)*.018+Math.sin(i*.012)*.027+Math.sin(i*.51)*.006)
 for(let y=0;y<h;y++){
  const fy=y%5,dy=Math.floor(y/5)
  for(let x=0;x<w;x++){
   const fx=x%5,dx=Math.floor(x/5)
   const over=(dy+dx)%2,shift=over?fx:fy
   const scale=1+fiber[shift]+tide[y+x]+tide[w+y-x]+tide[x+1090]
   const z=(y*w+x)*4
   let m=(rand()-.54)*28+thread[over?dx:dy+211]+fiber[over?fy:fx]*47
   const looseX=Math.min(x,w-1-x),looseY=Math.min(y,h-1-y)
   if(looseX<15||looseY<15){
     if(x<edge[dy]||y<edge[dx+100]||x>w-edge[dy+300]||y>h-edge[dx+500])continue
     if(looseX<10&&fy===0||looseY<10&&fx===0)continue
     m+=12
   }
   for(let i=0;i<3;i++)im.data[z+i]=rgb[i]*scale+m
   im.data[z+3]=255
  }
 }
 ctx.putImageData(im,0,0)
 ctx.lineWidth=.8
 for(let i=0;i<250;i++){
   const x=rand()*w,y=rand()*h
   ctx.beginPath()
   ctx.moveTo(x,y)
   if(i%2)ctx.bezierCurveTo(x+4,y+6,x+15,y-5,x+19,y+2)
   else ctx.bezierCurveTo(x-4,y+3,x+1,y+10,x-2,y+15)
   ctx.strokeStyle=i%7?'#ffefdc26':'#28150522';ctx.stroke()
 }
 if(samples.size>=22)samples.delete(samples.keys().next().value!)
 samples.set(hex,c)
 return c
}
function shadow(ctx:Paint,how:number){
 ctx.shadowColor='rgba(45,26,15,.35)'
 ctx.shadowBlur=how*2
 ctx.shadowOffsetY=how
 ctx.shadowOffsetX=how*.2
}
function metal(ctx:Paint,x:number,y:number,r:number){
 const g=ctx.createLinearGradient(x-r,y-r,x+r,y+r)
 ;['#92532a','#fff3bd','#986034','#68421d','#fbcb75','#644320','#f9c276'].forEach((k,i)=>g.addColorStop(i/6,k))
 return g
}
export function Swatch({hex}:{hex:string}){
 const ref=useRef<HTMLCanvasElement>(null)
 useLayoutEffect(()=>{
  const ctx=prep(ref.current!,270,192)
  ctx.drawImage(textile(hex),0,0,270,192)
 },[hex])
 return <canvas ref={ref} className="dy-swatch" aria-hidden="true"/>
}
export function Bundle({colors}:{colors:string[]}){
 const ref=useRef<HTMLCanvasElement>(null)
 useLayoutEffect(()=>{
   const ctx=prep(ref.current!,390,314)
   colors.slice().reverse().forEach((h,j)=>{
     const i=colors.length-1-j
     ctx.save();ctx.translate(74+2*i,81+i*2);ctx.rotate(.118-i*.08);ctx.translate(-25,-25)
     shadow(ctx,7);ctx.drawImage(textile(h),0,0,261,197);ctx.shadowColor='transparent'
     ctx.beginPath();ctx.arc(25,25,9,0,Math.PI*2);ctx.fillStyle=metal(ctx,25,25,9);ctx.fill()
     ctx.beginPath();ctx.arc(25,25,5.6,0,Math.PI*2);ctx.fillStyle='#352017';ctx.fill()
     if(i===0){
       ctx.strokeStyle='#fff6';ctx.lineWidth=.9;ctx.setLineDash([3,3])
       ctx.strokeRect(12,12,237,173)
     }
     ctx.restore()
   })
   ctx.beginPath();ctx.moveTo(74,81);ctx.bezierCurveTo(24,84,32,26,63,32);ctx.bezierCurveTo(74,35,77,47,82,64)
   ctx.lineCap='round';ctx.strokeStyle=metal(ctx,62,58,24);ctx.lineWidth=5.5;shadow(ctx,3);ctx.stroke()
   ctx.shadowColor='transparent';ctx.strokeStyle='#fff9e097';ctx.translate(-1,-1);ctx.lineWidth=1;ctx.stroke()
 },[colors.join('')])
 return <canvas ref={ref} className="dy-fan" aria-hidden="true"/>
}
function radial(c:Paint,x:number,y:number,rx:number,ry:number,color:string|CanvasGradient){
 c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);c.fillStyle=color;c.fill()
}
function gradient(c:Paint,y1:number,y2:number,inks:string[]){
 const g=c.createLinearGradient(0,y1,0,y2)
 inks.forEach((s,i)=>g.addColorStop(i/(inks.length-1),s));return g
}
// Side-lit spool, warm beech end pieces, an individual shadow and highlight
// per strand. The loose tail length responds to the duration control.
export function Spool({hex,duration}:{hex:string,duration:number}){
 const ref=useRef<HTMLCanvasElement>(null)
 useLayoutEffect(()=>{
   const c=prep(ref.current!,390,286),rand=random(253)
   c.save()
   c.filter='blur(14px)';c.globalAlpha=.23
   c.translate(190,183);c.rotate(-.27)
   radial(c,0,0,141,55,'#65320f')
   c.restore()
   c.save()
   shadow(c,2)
   const stretch=Math.min(1.5,duration/35)
   c.beginPath();c.moveTo(123,196);c.bezierCurveTo(213,168,207,265,324,241);c.bezierCurveTo(386,225,358,192,320,216)
   c.bezierCurveTo(265,253,292,273,246-stretch*67,268)
   c.lineCap='round';c.lineWidth=2.7;c.strokeStyle=hex;c.stroke();c.lineWidth=.7;c.strokeStyle='#fcf6da66';c.stroke()
   c.restore()
   c.save();c.translate(189,137);c.rotate(-.34)
   function cap(x:number){
     const rim=gradient(c,-76,76,['#b98450','#f5d6a3','#fff0cb','#f6cd96','#bc8157','#9d623e','#7e4729'])
     c.fillStyle=rim
     c.fillRect(x-20,-76,20,152)
     radial(c,x-20,0,19,76,rim)
     c.save();c.translate(x,0);c.scale(.28,1)
     radial(c,0,0,76,76,gradient(c,-76,76,['#ffebb9','#f4c68d','#b97a49']))
     for(let k=7;k<74;k+=3){
       c.beginPath();c.ellipse(0,0,k,k+2,.2,0,Math.PI*2)
       c.strokeStyle='#7b381838';c.stroke()
     }
     radial(c,0,0,20,20,'#f7d9b7');radial(c,2,0,18,19,'#734325');radial(c,5,1,15,18,'#422915')
     c.restore()
   }
   cap(-95)
   c.beginPath()
   c.moveTo(-97,-63)
   c.bezierCurveTo(-126,-58,-126,52,-96,63)
   c.quadraticCurveTo(0,70,94,64)
   c.bezierCurveTo(123,61,123,-61,94,-63)
   c.quadraticCurveTo(8,-70,-97,-63)
   c.fillStyle=hex;c.fill()
   c.save();c.clip()
   for(let i=0;i<650;i++){
     const x=rand()*242-121
     const drift=rand()*30-15
     c.beginPath()
     c.moveTo(x,-72)
     c.bezierCurveTo(x+9+drift,-36,x+8+drift*1.4,50,x+drift,72)
     c.strokeStyle=i%3?'#17090836':'#ffecd846'
     c.lineWidth=.3+rand()*1.2;c.stroke()
   }
   c.fillStyle=gradient(c,-70,70,['#46211e60','#fff7cb21','#fff5e666','#fff4d21c','#1d080c03','#23060749','#270d0f86','#281310c1'])
   c.fillRect(-140,-76,280,152)
   c.restore()
   for(let j=0;j<19;j++){
     c.strokeStyle=j%2?'#fff8dc41':'#3d1f1b40';c.lineWidth=.55
     const x=rand()*168-84
     c.beginPath();c.moveTo(x,-65);c.quadraticCurveTo(x+29,0,x+4,66);c.stroke()
   }
   cap(118)
   c.restore()
 },[hex,duration])
 return <canvas ref={ref} className="dy-spool" aria-hidden="true"/>
}

function polar(a:number,r:number){
 return (180+Math.sin(a)*r).toFixed(3)+' '+(180-Math.cos(a)*r).toFixed(3)
}
function arc(a:number,b:number,r:number,q:number){
 return `M${polar(a,r)} A${r} ${r} 0 0 1 ${polar(b,r)} L${polar(b,q)} A${q} ${q} 0 0 0 ${polar(a,q)}Z`
}
export function Wheel({shades,selected,onSelect}:{shades:Shade[],selected:number,onSelect:(id:number)=>void}){
 const gap=6*Math.PI/180
 return <svg viewBox="0 0 360 360" className="dy-wheel">
  {Array.from({length:144},(_,k)=><line key={k} transform={'rotate('+k*2.5+' 180 180)'} x1="180" x2="180" y1="3" y2={k%6?7:11} stroke={k%6?'#695b53':'#f1cfab'}/>)}
  {shades.map(({h,txt},id)=>{
    const theta=Math.floor(id/3)*Math.PI/3-Math.PI/6
    const q=77+id%3*28
    const chosen=id===selected
    return <path key={id} role="button" tabIndex={0} aria-label={txt} aria-pressed={chosen} fill={h}
      d={arc(theta+gap*.17,theta+Math.PI/3-gap*.17,q+25,q)} stroke={chosen?'#fff7db':'none'} strokeWidth={chosen?2.6:0}
      onClick={()=>onSelect(id)} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();onSelect(id)}}}/>
  })}
  <circle cx="180" cy="180" r="69" fill="none" stroke="#564a41"/>
 </svg>
}
