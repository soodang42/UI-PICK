import React,{useEffect,useRef} from 'react'

export type Print = {v:number;text:string;align:'left'|'center'|'right';size:number;paper:string;ink:string;edition:number}
export const prints:Print[]=[
 {v:0,text:'봄의 식탁',align:'left',size:108,paper:'#F9EBC9',ink:'#253E37',edition:0},
 {v:1,text:'재즈의 밤',align:'left',size:124,paper:'#11132B',ink:'#FF714D',edition:0},
 {v:2,text:'크게\n보라',align:'center',size:422,paper:'#EAFF55',ink:'#112952',edition:0}
]
export const papers=['#F9EBC9','#FFFFFF','#11132B','#EAFF55','#FFE1D9','#C2DAFB','#32342F']
export const inks=['#253E37','#FF714D','#112952','#E3402E','#8C78FF','#FEF9EB','#121213']
export function contrast(a:string,b:string){
 const l=(hex:string)=>[1,3,5].reduce((sum,j,i)=>{
   const c=parseInt(hex.slice(j,j+2),16)/255
   return sum+[.2126,.7152,.0722][i]*(c<=.04045?c/12.92:((c+.055)/1.055)**2.4)
 },.05)
 return Math.max(l(a),l(b))/Math.min(l(a),l(b))
}
type Ctx=CanvasRenderingContext2D
const W=1000,H=3508*1000/2480
function ellipse(g:Ctx,c:string,x:number,y:number,rx:number,ry=rx,angle=0){
 g.fillStyle=c;g.beginPath();g.ellipse(x,y,rx,ry,angle,0,Math.PI*2);g.fill()
}
function path(g:Ctx,c:string,d:string,w=0){
 const p=new Path2D(d)
 if(w){g.strokeStyle=c;g.lineWidth=w;g.stroke(p)}
 else {g.fillStyle=c;g.fill(p)}
}
function text(g:Ctx,s:string,c:string,x:number,y:number,sz:number,weight=660,face='Pretendard,sans-serif',align:CanvasTextAlign='left'){
 g.font=weight+' '+sz+'px '+face
 g.textAlign=align;g.fillStyle=c;g.fillText(s,x,y)
}
function ink(g:Ctx,c:string,x:number,y:number,w:number,h:number){g.fillStyle=c;g.fillRect(x,y,w,h)}
// Fixed-size repeat keeps the subtle paper grain independent of device pixel ratio.
let grain:HTMLCanvasElement|undefined
function paper(g:Ctx){
 if(!grain){
   grain=document.createElement('canvas')
   grain.width=grain.height=256
   const tile=grain.getContext('2d')!
   const noise=tile.createImageData(256,256)
   let r=241
   for(let i=0;i<noise.data.length;i+=4){
     r=r*16807%2147483647
     const a=r%100
     noise.data[i]=noise.data[i+1]=noise.data[i+2]=a<48?0:255
     noise.data[i+3]=a%31
   }
   tile.putImageData(noise,0,0)
 }
 g.fillStyle=g.createPattern(grain,'repeat')!
 g.fillRect(0,0,W,H)
}
function arrangement(g:Ctx,{edition,ink:c,paper:bg}:Print){
 const green=['#246241','#0C656C','#445F32'][edition],leaf='#174735',petals=['#ED4923','#FCB424','#C73354'][edition],dark=['#AF281A','#CB6515','#731F36'][edition],blue=['#2849BD','#354441','#753C92'][edition]
 const light=contrast(bg,'#172031')>3?'#172031':'#FEF5D7'
 text(g,'01    /    THE STILL LIFE SERIES',light,57,76,26)
 text(g,'PRINT NO. 0'+(edition+1),light,945,76,25,650,undefined,'right')
 ink(g,light,56,102,888,3)
 ellipse(g,c,858,236,86)
 for(let i=0;i<12;i++){
   g.save();g.translate(858,236);g.rotate(Math.PI*2*i/12);ellipse(g,bg,0,-36,10,24);g.restore()
 }
 ellipse(g,bg,858,236,11)
 text(g,'Flower market',light,57,319,44,470,'Georgia,serif')
 path(g,'#91B3AE','M0 952L1000 853L1000 1450H0Z')
 g.save();g.clip(new Path2D('M0 952L1000 853L1000 1450H0Z'))
 ink(g,'#ECDAB2',0,848,1000,590)
 for(let i=-4;i<13;i++){
   g.globalAlpha=.48
   path(g,'#5FA39E',`M${i*90} 838l240 620`,38)
   path(g,'#5FA39E',`M0 ${870+i*66}L1000 ${770+i*66}`,30)
 }
 g.restore()
 ellipse(g,'#4E7467',468,1128,345,54,-.08)
 path(g,leaf,'M473 892Q505 561 183 500M496 855Q606 640 858 485M447 896Q594 605 465 394M438 901Q389 727 235 695M511 873Q659 720 808 718',15)
 path(g,green,'M453 824Q363 513 195 645Q187 727 453 824M489 760Q449 454 303 484Q277 630 489 760M513 779Q578 435 782 510Q770 685 513 779M485 693Q509 397 584 354Q687 493 485 693')
 path(g,leaf,'M325 708Q304 526 140 555Q144 657 325 708M537 820Q629 664 803 741Q725 830 537 820M644 648Q768 525 868 637Q785 709 644 648')
 function petal(x:number,y:number,r:number,scale:number,n:number){
   g.save();g.translate(x,y);g.rotate(r);g.scale(scale,scale)
   path(g,dark,'M-85 -15Q-123 -119 -85 -145L-5 -83L27 -174L85 -98Q127 9 0 26Q-59 21 -85 -15Z')
   path(g,petals,'M-94 -96Q5 -101 28 -17L92 -105Q127 -13 0 28Q-116 25 -94 -96Z')
   path(g,'#F09A40','M-61 -80Q-54 11 4 22Q-63 5 -61 -80Z')
   if(n===1){for(let i=0;i<9;i++){g.rotate(.7);ellipse(g,petals,0,-72,47,79)}ellipse(g,'#703D1A',0,0,54);ellipse(g,'#FFB636',0,0,39)}
   g.restore()
 }
 petal(251,539,-.68,.96,edition===1?1:0);petal(466,497,.16,1.03,edition===2?1:0);petal(776,548,.59,1.19,edition===0?0:1);petal(267,698,-.86,.94,0);petal(781,732,.36,.83,1)
 path(g,blue,'M333 781Q445 759 558 786L554 842Q640 903 575 1098Q424 1178 300 1102Q225 952 344 843Z')
 path(g,blue,'M557 842C777 766 706 1029 556 992',38)
 ellipse(g,'#142553',444,782,115,16)
 path(g,'#AFCCEF','M315 961Q335 881 371 860L363 989Q397 1103 341 1085Z')
 path(g,'#111D5E','M484 1123Q552 1059 535 853Q623 976 559 1098Z')
 path(g,'#FFF1D1','M332 791Q449 814 560 792',9)
 for(let i=0;i<8;i++)ellipse(g,'#FCF6DF',369+i*24,936+Math.sin(i*.43)*20,7,12)
 ellipse(g,'#687559',746,1186,202,45,-.12)
 ellipse(g,'#F5E5C6',715,1143,204,78,-.11)
 g.save();g.translate(715,1143);g.rotate(-.11);g.beginPath();g.ellipse(0,0,177,64,0,0,6.29);g.strokeStyle=blue;g.lineWidth=7;g.stroke();g.restore()
 for(const [x,y,s] of [[676,1091,93],[805,1096,74],[726,1148,67]]){
   ellipse(g,'#EB6918',x,y,s,s*.79);ellipse(g,'#FFA51E',x-8,y-12,s*.86,s*.62)
   path(g,green,`M${x} ${y-s*.6}q-16 -48 -61 -42q8 50 61 42`)
 }
 g.save();g.translate(777,968);g.rotate(.22);ellipse(g,'#FBF0DB',0,0,84,40);ellipse(g,'#E34019',0,2,73,31);for(let i=-2;i<=2;i++)ink(g,'#FFC853',i*22,-21,4,43);g.restore()
 ink(g,light,0,1297,1000,H-1297)
 text(g,'FLEURS  /  FRUITS',bg,52,1371,44,600,'Georgia,serif')
 text(g,'2026   ·   SEOUL',bg,946,1363,26,640,undefined,'right')
}
function music(g:Ctx,{ink:c,paper:bg}:Print){
 const lilac=contrast('#AE94E8',bg)>2?'#AE94E8':'#705AB2',milk=contrast('#F8F1D3',bg)>3?'#F8F1D3':'#282D48',mint='#6CDAB7'
 text(g,'AFTER HOURS',milk,58,78,36,790)
 text(g,'JAZZ SESSION     ●     08',milk,942,76,28,570,undefined,'right')
 ink(g,milk,58,106,884,4)
 g.save();g.beginPath();g.rect(60,353,880,856);g.clip()
 ellipse(g,c,337,604,318)
 ellipse(g,bg,337,604,190)
 ellipse(g,milk,337,604,49)
 for(let i=0;i<19;i++){
  g.beginPath();g.ellipse(337,601,178+i*7.5,178+i*7.5,0,0,Math.PI*2)
  g.strokeStyle=bg;g.lineWidth=i%3===0?4:2;g.stroke()
 }
 ink(g,lilac,552,352,400,410)
 for(let i=0;i<8;i++)ink(g,bg,555+i*53,350,25,412)
 ellipse(g,mint,799,529,140)
 path(g,bg,'M749 518L861 474V579L749 543Z')
 ink(g,bg,674,518,108,25)
 ink(g,c,60,792,372,420)
 for(let i=0;i<8;i++)path(g,milk,`M${88+45*i} 1136v-260`,16)
 for(let i=0;i<3;i++)ink(g,bg,100+i*90,859,25,132)
 ellipse(g,lilac,697,1088,320)
 for(let i=0;i<10;i++){
  g.beginPath();g.arc(693,1084,150+i*21,-Math.PI,0)
  g.strokeStyle=bg;g.lineWidth=9;g.stroke()
 }
 ellipse(g,c,698,1087,137);ellipse(g,bg,698,1087,60)
 path(g,milk,'M488 667L907 788L507 821ZM488 667L390 751L474 900Z')
 g.restore()
 text(g,'LATE NIGHT',milk,57,1295,61,820)
 text(g,'SET  20:30',c,944,1294,52,720,undefined,'right')
 text(g,'LIVE QUARTET',milk,60,1360,33,620)
 text(g,'SEOUL    /    DEC  21',milk,943,1360,31,620,undefined,'right')
}
function typography(g:Ctx,{ink:c,paper:bg}:Print){
 ink(g,c,47,45,906,8)
 text(g,'HANGUL',c,45,120,59,880)
 text(g,'활자 표본집     03',c,948,115,37,760,undefined,'right')
 ink(g,c,47,151,906,4)
 ink(g,c,47,1196,906,5)
 text(g,'가나다라마바사',c,48,1299,62,860)
 text(g,'TYPE',c,47,1365,60,880)
 text(g,'LETTERPRESS',c,237,1364,28,660)
 ink(g,c,736,1239,218,128)
 text(g,'03',bg,845,1343,112,940,undefined,'center')
}
export function draw(canvas:HTMLCanvasElement,p:Print,width=760){
 const g=canvas.getContext('2d')!
 canvas.width=width;canvas.height=Math.round(H*width/W);g.setTransform(width/W,0,0,width/W,0,0)
 ink(g,p.paper,0,0,W,H)
 ;[arrangement,music,typography][p.v](g,p)
 const rect=[[53,132,677,136],[53,119,892,209],[32,167,936,1026]][p.v]
 const [x,y,w,h]=rect
 const lines=p.text.split('\n')
 g.font='900 100px Pretendard,sans-serif'
 g.letterSpacing='-4px'
 const max=lines.reduce((w,s)=>Math.max(w,g.measureText(s).width),1)
 const fit=Math.min(p.size,100*w/max,h/lines.length)
 g.letterSpacing=(-.04*fit)+'px'
 g.textBaseline='middle'
 const X=x+(p.align==='left'?0:p.align==='right'?w:w/2)
 g.save()
 g.translate(X,y+h/2)
 const weight=p.v===2?920:850
 lines.forEach((line,i)=>text(g,line,p.ink,0,(i-(lines.length-1)/2)*fit,fit,weight,'Pretendard,sans-serif',p.align))
 g.restore()
 paper(g)
 return fit
}
export function Poster({value,onFit}:{value:Print;onFit?:(n:number)=>void}){
 const ref=useRef<HTMLCanvasElement>(null)
 useEffect(()=>{
   let live=true
   const render=()=>{if(live&&ref.current){const n=draw(ref.current,value);onFit?.(Math.round(n))}}
   render()
   document.fonts.ready.then(render)
   return ()=>{live=false}
 },[value,onFit])
 return <canvas ref={ref} role="img" aria-label={'포스터 '+value.text} className="pr-sheet" width={760} height={1075}/>
}
// Canvas PNG export labels images as 96 dpi in some browsers. Keep the pixels intact
// and supply the A4 print density explicitly in the PNG physical dimensions chunk.
async function a4Density(blob:Blob){
 const bytes=new Uint8Array(await blob.arrayBuffer())
 const view=new DataView(bytes.buffer)
 const chunk=new Uint8Array(21)
 const data=new DataView(chunk.buffer)
 data.setUint32(0,9)
 data.setUint32(4,0x70485973)
 data.setUint32(8,11811)
 data.setUint32(12,11811)
 chunk[16]=1
 let check=0xFFFFFFFF
 for(const x of chunk.subarray(4,17)){
   check^=x
   for(let i=0;i<8;i++)check=(check>>>1)^((check&1)?0xEDB88320:0)
 }
 data.setUint32(17,(check^0xFFFFFFFF)>>>0)
 for(let i=8;i+12<=bytes.length;){
   const tag=view.getUint32(i+4),next=i+12+view.getUint32(i)
   if(tag===0x70485973||tag===0x49444154)return new Blob([bytes.slice(0,i),chunk,bytes.slice(tag===0x70485973?next:i)],{type:'image/png'})
   i=next
 }
 return blob
}
export async function exportPng(value:Print){
 await document.fonts.ready
 const canvas=document.createElement('canvas')
 draw(canvas,value,2480)
 const blob=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,'image/png'))
 if(!blob)return false
 const url=URL.createObjectURL(await a4Density(blob))
 const link=document.createElement('a')
 link.href=url;link.download='press-'+value.text.trim().replace(/[\\/:*?"<>|\r\n]/g,'_').slice(0,40)+'.png'
 document.body.appendChild(link);link.click();link.remove()
 window.setTimeout(()=>URL.revokeObjectURL(url),30000)
 return true
}
