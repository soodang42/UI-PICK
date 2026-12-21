import {artId,validArtwork} from './ProjectArt'
// The provider describes a layer, never HTML, arbitrary CSS or event handlers.
// Coordinates are local to a 360-unit reference surface, including on Android.
export type Plane={
 x:number;y:number;w:number;h:number
 fill:string;end:string;radius:number;stroke:string;edge:number
 color:string;size:number;weight:number;align:'l'|'c'|'r'
 icon:string;paths:string[]
 photo?:string;shade?:[number,number];artwork?:string;technique?:string;manualShade?:boolean
}
export const photoNames={
 sea:['바다 유리','물결과 유리','노을 유리창','해변','코발트 유리','달빛 유리창','노을과 유리','수집함','파도 판화'],
 sport:['선수','경기 준비','풋살 코트','승리','축구공','야간 구장','질주','축구 판화','골망'],
 daily:['비행기','책','고양이','달리기','화분','덮밥','헤드폰','도자기','별밤','등산','도시','강아지','저금통','테니스','빵과 커피','튤립']
}
export function photoId(id:unknown):id is string{
 return artId(id)||typeof id==='string'&&/^((sea|sport)[1-9]|daily([1-9]|1[0-6]))$/.test(id)
}
const origins=new WeakMap<Plane,{x:number;y:number}>()
// Some drawings use page coordinates in an otherwise local SVG. Only translate
// an axis if almost all endpoints agree and most would otherwise be cut off.
// Leave relative paths and intentional bleed alone.
export function drawingOrigin(p:Plane){
 const cached=origins.get(p)
 if(cached)return cached
 const xs:number[]=[],ys:number[]=[]
 for(const line of p.paths){
  const d=line.split('|')[3]
  if(/[a-y]/.test(d))return {x:0,y:0}
  for(const [,cmd,args] of d.matchAll(/([MLCQHVAST])([^A-Za-z]*)/g)){
   const values=(args.match(/-?(?:\d+(?:\.\d*)?|\.\d+)/g)||[]).map(Number)
   const stride=cmd==='A'?7:cmd==='C'?6:cmd==='Q'||cmd==='S'?4:cmd==='H'||cmd==='V'?1:2
   for(let i=stride;i<=values.length;i+=stride){
    if(cmd!=='V')xs.push(values[i-(cmd==='H'?1:2)])
    if(cmd!=='H')ys.push(values[i-1])
   }
  }
 }
 const offset=(v:number[],pos:number,len:number)=>{
  if(pos<6||v.length<3)return 0
  const inside=(base:number)=>v.filter(x=>x>=base-2&&x<=base+len+2).length/v.length
  const local=inside(0),page=inside(pos)
  const halfClipped=local===.5&&page===1&&Math.max(...v)>len*1.3
  return (local<.45&&page>=.9)||halfClipped?pos:0
 }
 const result={x:offset(xs,p.x,p.w),y:offset(ys,p.y,p.h)}
 origins.set(p,result)
 return result
}
// A solid page-coloured rectangle can be emitted as the last path in
// an otherwise finished illustration. Treat a complete cover as paper.
// Keep frames, intentional foreground shapes, and the stored layer unchanged.
let probe:CanvasRenderingContext2D|null|undefined
export function paintOrder(lines:string[],w:number,h:number,origin={x:0,y:0}){
 if(lines.length<2||typeof Path2D==='undefined')return lines
 const [fill,stroke,,d]=lines[lines.length-1].split('|')
 if(fill==='none'||stroke!=='none'||!/^M[0-9 .LHV,-]+Z$/i.test(d))return lines
 if(probe===undefined)probe=document.createElement('canvas').getContext('2d')
 if(!probe)return lines
 const field=new Path2D(d)
 for(const x of [.001,.25,.5,.75,.999])for(const y of [.001,.25,.5,.75,.999]){
  if(!probe.isPointInPath(field,origin.x+x*w,origin.y+y*h))return lines
 }
 return [lines[lines.length-1],...lines.slice(0,-1)]
}

const icons=new Set(['','home','search','compass','camera','mic','bookmark','user','chat','map',
 'calendar','chart','bag','heart','bell','edit','play','clock','grid','book','settings',
 'music','activity','list','wallet','plus','compare','image','scan','location','video','box',
 'leaf','moon','star','sun','bolt','shield','check','send','timer'])
const hex=(v:unknown)=>typeof v==='string'&&/^#[a-f0-9]{6}$/i.test(v)
const color=(v:unknown)=>v==='none'||hex(v)
const integer=(v:number,min:number,max:number)=>Number.isInteger(v)&&v>=min&&v<=max
const paint=(v:string)=>v==='none'||/^#[a-f0-9]{6}(?::#[a-f0-9]{6})?$/i.test(v)
export function validLayerPath(line:unknown):line is string{
 if(typeof line!=='string'||line.length>632)return false
 const parts=line.split('|')
 if(parts.length!==4)return false
 const [fill,stroke,w,d]=parts
 return paint(fill)&&paint(stroke)&&/^(?:\d+(?:\.\d+)?|\.\d+)$/.test(w)&&+w<=10&&
  d.length<=600&&/^M[0-9 .MLCQHVASTZ,-]+$/i.test(d)&&
  !(d.match(/-?\d+(?:\.\d+)?/g)||[]).some(n=>Math.abs(+n)>10000)
}
export function validPlane(p:any):p is Plane{
 return !!p&&(p.technique===undefined||['gouache','risograph','porcelain','cutpaper','engraving','glass','flat'].includes(p.technique))&&(p.photo===undefined||photoId(p.photo))&&
  (p.artwork===undefined||artId(p.photo)&&validArtwork(p.artwork))&&
  (p.manualShade===undefined||p.photo!==undefined&&typeof p.manualShade==='boolean')&&
  (p.shade===undefined||p.photo!==undefined&&Array.isArray(p.shade)&&p.shade.length===2&&integer(p.shade[0],0,100)&&integer(p.shade[1],0,100))&&
  integer(p.x,0,359)&&integer(p.y,0,1799)&&integer(p.w,1,360-p.x)&&integer(p.h,1,1800-p.y)&&
  color(p.fill)&&color(p.end)&&integer(p.radius,0,180)&&color(p.stroke)&&integer(p.edge,0,6)&&
  hex(p.color)&&(p.size===0||integer(p.size,9,96))&&integer(p.weight,300,950)&&['l','c','r'].includes(p.align)&&
  icons.has(p.icon)&&Array.isArray(p.paths)&&p.paths.length<=36&&p.paths.every(validLayerPath)
}
