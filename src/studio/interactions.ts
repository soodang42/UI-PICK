import type {El} from '../types'
import {entranceSpeeds} from './entrance'

export const pressOptions=['없음','살짝 눌림','통통 튀기','흐려짐']
export const exitOptions=['없음','페이드','슬라이드','축소']
export type Interaction='press'|'exit'
type Style=NonNullable<El['style']>

const tracks:Record<string,Keyframe[]>={
 '살짝 눌림':[{scale:1},{scale:.95,offset:.4},{scale:1}],
 '통통 튀기':[{translate:'0 0'},{translate:'0 -5px'},{translate:'0 1px'},{translate:'0 0'}],
 '흐려짐':[{opacity:1},{opacity:.5},{opacity:1}],
 '페이드':[{opacity:1},{opacity:0}],
 '슬라이드':[{opacity:1,translate:'0 0'},{opacity:0,translate:'0 16px'}],
 '축소':[{opacity:1,scale:1},{opacity:0,scale:.87}]
}
function reduced(){
 return document.documentElement.dataset.motion==='off'||matchMedia('(prefers-reduced-motion:reduce)').matches
}
export function playInteraction(layer:HTMLElement,style:Style,kind:Interaction,manual=false){
 const target=layer.querySelector<HTMLElement>(':scope > .pn-content')
 if(!target||(!manual&&reduced()))return
 const press=kind==='press'
 const name=press?style.pressEffect:style.exitEffect
 const speed=press?style.pressSpeed:style.exitSpeed
 const options=press?pressOptions:exitOptions
 for(const a of target.getAnimations())if(a.id.startsWith('studio-'))a.cancel()
 if(!name||name==='없음'||!options.includes(name))return
 const duration=(press?190:270)/(speed&&entranceSpeeds.includes(speed)?speed:1)
 return target.animate(tracks[name],{id:'studio-'+kind,duration,easing:press?'ease-out':'ease-in',fill:!manual&&!press?'forwards':'none'})
}

// A page change waits only for effects the designer actually enabled.
export function beforeNavigation(root:HTMLElement,els:El[],signal:AbortSignal){
 if(reduced())return
 const layers=Array.from(root.querySelectorAll<HTMLElement>('.ph-scroll .ph-el'))
 const presses=layers.flatMap(layer=>layer.querySelector('.pn-content')?.getAnimations().filter(a=>a.id==='studio-press')??[])
 const exits=layers.map(layer=>({layer,style:els.find(e=>e.id===layer.dataset.element)?.style}))
  .filter(({style})=>style?.exitEffect&&style.exitEffect!=='없음')
 if(!presses.length&&!exits.length)return
 const playExits=()=>{
  if(signal.aborted)return
  const anims=exits.map(({layer,style})=>playInteraction(layer,style!,'exit')).filter((a):a is Animation=>!!a)
  signal.addEventListener('abort',()=>anims.forEach(a=>a.cancel()),{once:true})
  return Promise.allSettled(anims.map(a=>a.finished))
 }
 return presses.length?Promise.allSettled(presses.map(a=>a.finished)).then(playExits):playExits()
}
