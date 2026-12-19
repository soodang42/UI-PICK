// Interpret a stack of open, screen-spanning Bézier profiles as a surface.
// Coordinates, palette and controls come from the scene. No prompt or app-name matching.
import type {ReactNode} from 'react'
type Layer={attrs:Map<string,string>;type:string}
const tau=Math.PI*2
const hex=(s?:string)=>s&&/^#[0-9a-f]{6}$/i.test(s)?s:undefined
const rgb=(s:string)=>[1,3,5].map(i=>parseInt(s.slice(i,i+2),16))
const tint=(a:string,b:string,k:number)=>{
 const target=rgb(b)
 return '#'+rgb(a).map((v,i)=>Math.round(v+(target[i]-v)*Math.max(0,Math.min(1,k))).toString(16).padStart(2,'0')).join('')
}
const tone=(s:string)=>{const [r,g,b]=rgb(s);return r*.21+g*.72+b*.07}
const chroma=(s:string)=>Math.max(...rgb(s))-Math.min(...rgb(s))
const fmt=(n:number)=>+n.toFixed(2)
function sample(d:string){
 const values=[...d.matchAll(/[MCQL]|-?\d+(?:\.\d+)?/g)].map(m=>m[0])
 if(values.shift()!=='M')return []
 let x=Number(values.shift()),y=Number(values.shift())
 const path=[{x,y}]
 while(values.length){
  const cmd=values.shift()!
  const count=cmd==='C'?6:cmd==='Q'?4:cmd==='L'?2:0
  if(!count||values.length<count)return []
  const c=values.splice(0,count).map(Number)
  if(!c.every(n=>Number.isFinite(n)&&Math.abs(n)<2000))return []
  const at=(v:number,t:number,i:number)=>cmd==='C'?v*(1-t)**3+3*c[i]*t*(1-t)**2+3*c[i+2]*t*t*(1-t)+c[i+4]*t**3:
    cmd==='Q'?v*(1-t)**2+2*c[i]*t*(1-t)+c[i+2]*t*t:v*(1-t)+c[i]*t
  for(let j=1;j<=24;j++)path.push({x:at(x,j/24,0),y:at(y,j/24,1)})
  x=c[count-2];y=c[count-1]
 }
 if(path.length<2||x-path[0].x<215||path.some((p,i)=>!Number.isFinite(p.y)||(i>0&&path[i-1].x>=p.x)))return []
 let k=0
 return Array.from({length:81},(_,i)=>{
  const u=path[0].x+i/80*(x-path[0].x)
  while(k<path.length-2&&u>path[k+1].x)k++
  const a=path[k],b=path[k+1]
  return a.y+(b.y-a.y)*(u-a.x)/(b.x-a.x)
 })
}
export function surface(layers:Layer[],bg:string,finish?:string){
 if(finish==='flat'||layers.length>14||layers.some(l=>l.type!=='mark'||['key','repeat','rotate','tx','ty','when','below','above','scale'].some(k=>l.attrs.has(k))))return
 const lines=layers.filter(l=>l.attrs.get('shape')==='path'&&(!l.attrs.has('fill')||l.attrs.get('fill')==='none')&&/^M[0-9MLCQ .,-]+$/.test(l.attrs.get('d')||''))
 const marker=layers.find(l=>l.attrs.get('shape')==='ellipse'||l.attrs.get('shape')==='circle')
 const back=layers.find(l=>l.attrs.get('shape')==='rect'&&Number(l.attrs.get('w'))>=310&&Number(l.attrs.get('x')||0)===0)
 if(!marker||lines.length<2||lines.length+1+Number(!!back)!==layers.length)return
 const axes=['x','y'].map(k=>marker.attrs.get(k)?.split(':')[0]||'')
 if(axes.some(s=>!/^[a-zA-Z]\w*$/.test(s)))return
 const curves=lines.map(l=>sample(l.attrs.get('d')!))
 if(curves.some(p=>!p.length))return
 const paper=hex(back?.attrs.get('fill'))||hex(bg)||'#e8e4d5'
 const accent=hex(marker.attrs.get('stroke'))||hex(marker.attrs.get('fill'))||'#315678'
 const colors=lines.map(l=>hex(l.attrs.get('stroke'))||accent)
 if(!hex(bg))return
 const mode=finish==='polar'||finish==='disc'||finish==='depth'?finish:colors.some(c=>chroma(c)>72)?'disc':tone(bg)<136?'depth':'polar'
 return {axes,paper,accent,colors,mode,curves}
}
type Surface=NonNullable<ReturnType<typeof surface>>
const white='#fffbee',night='#111a29'
export function Relief({s,height:h,uid,x,y}:{s:Surface;height:number;uid:string;x:number;y:number}){
 const {paper,accent,mode,curves,colors}=s
 const polar=mode==='polar',disc=mode==='disc'
 const id=(k:string)=>uid+k,url=(k:string)=>'url(#'+id(k)+')'
 const phase=tau*x,amp=.46+1.48*y
 const paths:ReactNode[]=[]
 const r=Math.min(h*.42,134)
 const ink=tint(colors[0],night,.52)
 const gleam=tint(paper,white,.66)
 const horizon=h*.36
 const sky=disc?tint(colors[0],night,.27):tint(ink,night,.74)
 const glow=polar?accent:tint(accent,white,.18)
 const diskX=160+Math.cos(phase-.64)*r*.57,diskY=h*.34+Math.sin(phase-.64)*r*.23
 // Resample between the original profiles. A closed projection preserves the
 // original silhouette in polar coordinates, with no jump at the seam.
 const row=(k:number)=>curves[k%curves.length]
 const total=polar?33:curves.length*12
 for(let i=0;i<total;i++){
  const t=i/(total-1),f=t*(curves.length-1),a=Math.floor(f),v=f-a
  const points=row(a).map((p,j)=>p+(row(a+1)[j]-p)*v)
  const mean=points.reduce((n,p)=>n+p,0)/points.length
  const path=points.map((p,j)=>{
   const u=j/80
   if(polar){
    const theta=u*tau
    const z=p-((1-u)*points[0]+u*points[80])
    const rad=r*(.18+.69*t)+amp*(z*.4+Math.cos(theta*3+phase+t*3)*4+Math.sin(theta*5-t*3+phase)*2.8)*(.52+t*.5)
    const angle=theta+phase-.7
    const px=160+Math.cos(angle)*rad*1.08+Math.cos(theta*2-phase)*8
    const py=h/2+Math.sin(angle)*rad*.88-Math.cos(angle)*14*(1-t)
    return (j?'L':'M')+fmt(px)+' '+fmt(py)
   }
   const warp=amp*(p-mean+7*Math.cos(tau*u+phase+t*4)+5*Math.sin(3*Math.PI*u-phase+t*7))
   return (j?'L':'M')+fmt(320*u)+' '+fmt(horizon+mean*.65+warp)
  }).join('')
  const major=i%12===0
  if(polar){
   const color=tint(tint(colors[a],accent,.8-.42*t),ink,.67-t*.55)
   paths.push(<path key={i} d={path+'Z'} stroke={color} strokeWidth={i%6===0?1.5:.8} fill={i===0?gleam:'none'} opacity={1-t*.21}/>)
  }else{
   const base=disc?tint(colors[Math.floor(i/12)],night,t*.55):tint(gleam,paper,t*.7)
   const fill=disc?tint(base,white,.26):tint(base,sky,.09+Math.pow(t,1.3)*.87)
   const edge=disc?gleam:tint(fill,white,.35)
   paths.push(<path key={i} d={path+' V'+(h+4)+'H0Z'} fill={fill} stroke={edge} strokeWidth={major?1.1:.42} strokeOpacity={major?.8:.42}/>)
  }
 }
 const ticks=(count:number,radius:number)=>Array.from({length:count},(_,i)=><path key={i} stroke={i===0?accent:ink} strokeOpacity={i%6?.34:.8} strokeWidth={i%6?.75:1.25} transform={'rotate('+i*360/count+' 160 '+h/2+')'} d={'M160 '+(h/2-radius)+'v'+(i%6?2.4:5.4)}/>)
 return <g pointerEvents="none" aria-hidden="true" data-projection={mode}>
  <defs>
   <linearGradient id={id('skyline')} x2=".13" y2="1">
    <stop stopColor={sky}/><stop offset=".32" stopColor={tint(sky,disc?paper:accent,.28)}/><stop offset=".63" stopColor={tint(paper,accent,.48)}/>
   </linearGradient>
   <radialGradient id={id('halo')}><stop stopColor={glow} stopOpacity=".88"/><stop offset="1" stopColor={glow} stopOpacity="0"/></radialGradient>
   <linearGradient id={id('sun')} x2=".25" y2="1"><stop stopColor={gleam}/><stop offset="1" stopColor={glow}/></linearGradient>
   <clipPath id={id('crop')}><circle cx="160" cy={h/2} r={r}/></clipPath>
   <pattern id={id('grain')} patternUnits="userSpaceOnUse" width="53" height="47">
    {Array.from({length:110},(_,i)=><circle key={i} cx={(i*41+i*i*17)%53} cy={(i*11+i*i*3)%47} r={.19+i%4*.1} fill={i%2?night:white}/>)}
   </pattern>
  </defs>
  <rect width="320" height={h} fill={polar?tint(paper,white,.49):gleam}/>
  {polar?<g>
   {ticks(72,r*1.07)}
   <circle cx="160" cy={h/2} r={r*1.12} stroke={ink} strokeOpacity=".28" strokeWidth=".65" fill="none"/>
   <path d={'M22 '+h/2+'H298 M160 8V'+(h-8)} stroke={ink} strokeDasharray="1 4" opacity=".42"/>
   {paths.reverse()}
   <g transform={'rotate('+360*x+' 160 '+h/2+')'}>
    <path d={'M160 '+(h/2-r*1.13)+'V'+h/2} stroke={accent} strokeWidth="1.6"/>
    <path d={'M160 '+(h/2-r*1.13)+'l-5 11 5-3 5 3z'} fill={accent}/>
    <circle cx="160" cy={h/2} r="6" fill={accent} stroke={gleam} strokeWidth="2"/>
   </g>
   {[16,304].flatMap(px=>[16,h-16].map(py=><path key={px+'-'+py} d={'M'+(px-4)+' '+py+'h8m-4 -4v8'} stroke={ink}/>))}
  </g>:<>
   {disc&&ticks(96,r+11)}
   <g clipPath={disc?url('crop'):undefined}>
    <rect width="320" height={h} fill={url('skyline')}/>
    <circle cx={diskX} cy={diskY} r={r*.86} fill={url('halo')}/>
    {Array.from({length:53},(_,i)=><circle key={i} cx={i*i*11.13%320} cy={i*47.18%(h*.53)} r={i%7?.55:1.1} opacity={.34+(i%6)*.11} fill={gleam}/>)}
    <circle cx={diskX} cy={diskY} r={r*(.13+.21*y)} fill={url('sun')}/>
    <circle cx={diskX} cy={diskY} r={r*(.21+.21*y)} fill="none" stroke={gleam} opacity=".38" strokeWidth=".6"/>
    {paths}
   </g>
   {disc&&<circle transform={'rotate('+x*360+' 160 '+h/2+')'} cx={160} cy={h/2-r-11} r={5} fill={ink}/>}
  </>}
  <rect width="320" height={h} fill={url('grain')} opacity=".105"/>
 </g>
}
