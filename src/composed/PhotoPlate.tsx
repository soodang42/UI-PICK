import {photoId} from './CanvasModel'
import {useLayoutEffect,useRef} from 'react'
import {artId,validArtwork} from './ProjectArt'
import {builtinFrame} from './ArtContact'
import sea from '../media/sea.webp'
import sport from '../media/sport.webp'
import daily from '../media/daily.webp'
import {fitPhotoInk} from './photoShade'
import './Photo.css'

// esbuild embeds each sheet once, shared with the single-cell preview.
const sheets={sea,sport,daily}

// Read just a small downsample of a validated local image, in the same
// centre crop used by object-fit. Strong shadow is only needed where the
// image behind a caption is bright. Merge nearby masks by max, not addition.
function localShade(img:HTMLImageElement,node:HTMLSpanElement,guides:string){
 const w=100,h=100,ratio=img.clientWidth/img.clientHeight
 if(!ratio||!Number.isFinite(ratio))return
 const sample=document.createElement('canvas')
 sample.width=w;sample.height=h
 const ctx=sample.getContext('2d')
 if(!ctx)return
 const sw=img.naturalWidth*Math.min(1,ratio),sh=img.naturalHeight*Math.min(1,1/ratio)
 ctx.drawImage(img,(img.naturalWidth-sw)/2,(img.naturalHeight-sh)/2,sw,sh,0,0,w,h)
 const mask=ctx.getImageData(0,0,w,h)
 const pixels=mask.data
 const alpha=new Float32Array(w*h)
 for(const line of guides.split(',')){
  const [l,t,r,b,size,brightness,ratio,spare]=line.trim().split(/\s+/).map(Number)
  if(![l,t,r,b].every(n=>Number.isInteger(n)&&n>=0&&n<=100)||l>=r||t>=b)continue
  const {opacity,radius}=fitPhotoInk(pixels,l,t,r,b,size,brightness/100,ratio,spare)
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const dx=Math.max(0,l-x,x-r)/31,dy=Math.max(0,t-y,y-b)/25
   const k=Math.min(1,Math.sqrt(dx*dx+dy*dy)/radius)
   alpha[y*w+x]=Math.max(alpha[y*w+x],opacity*(1-k*k*(3-2*k)))
  }
 }
 for(let i=0;i<alpha.length;i++){
  pixels[4*i]=4;pixels[4*i+1]=9;pixels[4*i+2]=17;pixels[4*i+3]=255*alpha[i]
 }
 ctx.putImageData(mask,0,0)
 node.style.background='center / 100% 100% no-repeat url('+sample.toDataURL()+')'
}

function Shadow({top:t,bottom:b,artwork}:{top:number;bottom:number;artwork?:string}){
 const ref=useRef<HTMLSpanElement>(null)
 const last=useRef<{img:string;key:string}>(undefined)
 const fallback='linear-gradient(180deg,rgba(4,9,17,'+t/100+'),rgba(4,9,17,'+Math.max(Math.min(t,b),t*.50)/100+') 31%,rgba(4,9,17,'+Math.min(t,b)/100+') 50%,rgba(4,9,17,'+Math.max(Math.min(t,b),b*.50)/100+') 69%,rgba(4,9,17,'+b/100+'))'
 useLayoutEffect(()=>{
  const node=ref.current
  if(!node)return
  const img=node.previousElementSibling
  const guides=artwork&&getComputedStyle(node).getPropertyValue('--photo-guides').trim()
  if(!(img instanceof HTMLImageElement)||!guides){
   node.style.background=fallback
   last.current=undefined
   return
  }
  const key=[guides,t,b,img.clientWidth,img.clientHeight].join('/')
  if(last.current?.img===artwork&&last.current.key===key)return
  const draw=()=>{
   if(!img.naturalWidth)return
   localShade(img,node,guides)
   last.current={img:artwork,key}
  }
  if(img.complete)draw()
  else{img.addEventListener('load',draw);return()=>img.removeEventListener('load',draw)}
 })
 return <span className="photo-shadow" ref={ref} style={{background:fallback}}/>
}

export function Photo({id,shade=[0,0],artwork}:{id:string;shade?:[number,number];artwork?:string}){
 if(!photoId(id))return null
 const custom=artId(id)
 if(custom&&!validArtwork(artwork))return null
 const frame=builtinFrame(id)
 const sheet=frame&&sheets[frame.group]
 const [t,b]=shade
 return <span className="uip-photo" aria-hidden>
   {custom?<img alt="" draggable={false} data-plate="art" src={artwork}
    style={{width:'100%',height:'100%',objectFit:'cover',left:0,top:0}}/>:
    frame&&<span data-plate={frame.group} style={{width:frame.percent+'cqmax',height:frame.percent+'cqmax',
     backgroundImage:typeof sheet==='string'&&sheet.startsWith('data:image/webp;base64,')?'url('+sheet+')':undefined,
     transform:'translate(-'+100*frame.x+'%,-'+100*frame.y+'%)'}}/>}
   {!!(t||b)&&<Shadow top={t} bottom={b} artwork={custom?artwork:undefined}/>}
 </span>
}
