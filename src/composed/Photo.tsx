import {useState,useEffect,type CSSProperties} from 'react'
import {Camera,ImagePlus,ScanLine} from 'lucide-react'
import type {Frame} from './schema'
import './frame.css'

// Object URLs live only inside this preview. No upload and no camera access on render.
export function Photo({label,mode,frame,onSelect,small=false,live}:{
 label:string;mode?:string;frame?:Frame;onSelect?:()=>void;small?:boolean;live:boolean
}){
 const [url,set]=useState('')
 const [error,warn]=useState(false)
 useEffect(()=>()=>{if(url)URL.revokeObjectURL(url)},[url])
 const shoot=/촬영|찍기|카메라|camera/i.test(mode||label)&&!/앨범|선택|album/i.test(mode||label)
 const Icon=shoot?Camera:ImagePlus
 return <label className="co-photo co-lens free-node" data-compact={small||undefined} data-shot={shoot||undefined}
   style={{'--lens-size':Math.round(134+154*(frame?.area??.4))+'px','--lens-x':((frame?.focusX??.5)*100)+'%'} as CSSProperties}>
   {url?<img src={url} alt={label} onError={()=>{warn(true);set('')}}/>:!small&&<span className="lens-guide"><ScanLine size={44} strokeWidth={1.35}/></span>}
   <span><Icon size={18} aria-hidden/>{url?'사진 변경':label}</span>
   {error&&<small role="alert">다른 사진을 선택해 주세요.</small>}
   <input disabled={!live} aria-label={label} type="file" accept="image/png,image/jpeg,image/webp" capture={shoot?'environment':undefined} onChange={e=>{
    const f=e.target.files?.[0]
    e.target.value=''
    if(!f)return
    if(!/^image\/(png|webp|jpeg)$/.test(f.type)){warn(true);return}
    warn(false);set(URL.createObjectURL(f));onSelect?.()
   }}/>
 </label>
}
