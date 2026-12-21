import {model} from './model'
import {features,onAccent,readable,type Theme} from './features'
export function presentation(t:Theme){
 const z=[1,...features(t).map((x,i)=>(x-model.m[i])/model.d[i])]
 const values=model.w.map(w=>w.reduce<number>((s,c,i)=>s+c*z[i],0))
 const style=model.names[values.indexOf(Math.max(...values))]
 const links=style==='editorial'||style==='clean'?'line':style==='soft'?'icon':'pill'
 const {bg,ink,surface,action,muted}=readable(t)
 const c=onAccent(t)
 return {style,links,contrast:{'--hk-contrast':c,'--ui-on-accent':c,'--ui-surface':surface,
  '--ui-ink':ink,'--ui-bg':bg,'--ui-muted':muted,'--hk-action':action}}
}