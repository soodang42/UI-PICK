import {createContext,useContext,useState,useEffect,useRef,type CSSProperties} from 'react'
import {Camera,ImagePlus,X} from 'lucide-react'
import type {Frame} from './schema'
import {photoExample} from './photoExamples'
import './frame.css'

export const PhotoBrief=createContext({idea:'',index:0})

// Object URLs live only inside this preview. No upload and no camera access on render.
export function Photo({label,mode,frame,onSelect,small=false,live,offset=0}:{
 label:string;mode?:string;frame?:Frame;onSelect?:()=>void;small?:boolean;live:boolean;offset?:number
}){
 const [url,set]=useState('')
 const [error,warn]=useState(false)
 const input=useRef<HTMLInputElement>(null)
 const {idea,index}=useContext(PhotoBrief)
 const example=!url&&(!small||!onSelect)?photoExample(label,idea,index+offset):undefined
 useEffect(()=>()=>{if(url)URL.revokeObjectURL(url)},[url])
 const shoot=/촬영|찍기|카메라|camera/i.test(mode||label)&&!/앨범|선택|album/i.test(mode||label)
 const Icon=shoot?Camera:ImagePlus
 return <div className="co-photo co-lens free-node" data-compact={small||undefined} data-shot={shoot||undefined}
   data-example={example?index%3:undefined} data-selected={!!url||undefined}
   style={{'--lens-size':Math.round(134+154*(frame?.area??.4))+'px',
    '--lens-x':((frame?.focusX??.5)*100)+'%','--lens-y':((frame?.focusY??.5)*100)+'%'} as CSSProperties}>
   {url?<img src={url} alt={label} onError={()=>{warn(true);set('')}}/>:example?<>
    <img className="lens-example" src={example.src} alt={'예시 사진 · '+example.alt} draggable={false}/>
    <span className="lens-badge" aria-hidden>예시</span>
   </>:!small&&<span className="lens-guide" aria-hidden><Icon size={28} strokeWidth={1.7}/></span>}
   <span className="lens-action">{(url||example||small)&&<Icon size={18} aria-hidden/>}{url?'사진 변경':label}</span>
   {!url&&!example&&!small&&!error&&<small className="lens-hint">{shoot?'카메라로 촬영하기':'JPG · PNG · WebP'}</small>}
   {error&&<small role="alert">다른 사진을 선택해 주세요.</small>}
   <input ref={input} disabled={!live} aria-label={label} type="file" accept="image/png,image/jpeg,image/webp" capture={shoot?'environment':undefined} onChange={e=>{
    const f=e.target.files?.[0]
    e.target.value=''
    if(!f)return
    if(!/^image\/(png|webp|jpeg)$/.test(f.type)){warn(true);return}
    warn(false);set(URL.createObjectURL(f));onSelect?.()
   }}/>
   {url&&!onSelect&&<button type="button" className="lens-clear" disabled={!live} aria-label="선택한 사진 지우기"
     onClick={()=>{set('');warn(false);input.current?.focus()}}><X size={17} aria-hidden/></button>}
 </div>
}
