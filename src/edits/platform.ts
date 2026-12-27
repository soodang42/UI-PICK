import type {El,Screen} from '../types'

const osOf=(device?:string)=>device==='Android'?'Android':'iOS'
export const screenGap=(screen:Screen,device?:string)=>screen.deviceGap?.[osOf(device)]??screen.contentGap
export function writeScreenGap(screen:Screen,gap:number,device:string|undefined,onlyDevice:boolean):Screen{
 return onlyDevice?{...screen,deviceGap:{...screen.deviceGap,[osOf(device)]:gap}}:{...screen,contentGap:gap,deviceGap:undefined}
}
export const layoutFields=['x','y','width','height','boxH','scale','pad','align'] as const
export function deviceElement(el:El,device?:string):El{
 const overrides=el.platformStyle?.[osOf(device)]
 return overrides?{...el,style:{...el.style,...overrides}}:el
}
export function writeElement(old:El,next:El,device:string|undefined,onlyDevice:boolean):El{
 if(!onlyDevice)return next
 const os=osOf(device),previous=deviceElement(old,os)
 const style={...next.style},overrides={...old.platformStyle?.[os]}
 for(const field of layoutFields){
  if(next.style?.[field]!==previous.style?.[field]){
   // Reset means inherit the common value; do not save undefined JSON values.
   if(next.style?.[field]===undefined||next.style?.[field]===old.style?.[field])delete overrides[field]
   else Object.assign(overrides,{[field]:next.style[field]})
  }
  delete style[field]
  if(old.style?.[field]!==undefined)Object.assign(style,{[field]:old.style[field]})
 }
 return {...next,style,platformStyle:{...old.platformStyle,[os]:overrides}}
}
