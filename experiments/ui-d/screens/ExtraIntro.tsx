import type {ReactNode} from 'react'
import {ArrowRight,ArrowUpRight} from 'lucide-react'
import {extra} from 'studio:registry'
import {JoinLabel} from './account'
import './extraIntro.css'
const looks:Record<string,string[]>={
 circle:['stamp','page','sheet'],pour:['page','seal','bleed'],studio:['sheet','cover','page'],
 rally:['cover','sheet','stamp'],court:['bleed','stamp','seal'],bouquet:['seal','page','sheet'],
 paddle:['cover','bleed','page'],cinema:['page','stamp','bleed'],shelf:['sheet','seal','cover']
}
export function ExtraIntro({app,v,brand,children,enter,join}:{app:string,v:number,brand:string,children?:ReactNode,join?:()=>void,enter?:()=>void}){
 const meta=extra[app],{Art,Icon}=meta
 const look=looks[app]?.[v]||['stamp','cover','seal'][v]
 const headline=children?meta.login[v]:meta.headlines[v]
 const mark=<div className="xi-mark"><Icon size={25} strokeWidth={2.1}/>{brand}</div>
 const art=<div className="xi-art" aria-hidden><Art v={v}/></div>
 const title=<h1>{headline}</h1>
 const vertical=['stamp','sheet','seal'].includes(look)
 return <div className={'xi xi-'+look+(children?' xi-login':' xi-start')}>
  <div className="xi-hero">
   {mark}{!vertical&&title}{art}{vertical&&title}
  </div>
  <div className="xi-floor">{children||<>
   <button data-go="signin" onClick={enter}>{meta.start[v]}{v===1?<ArrowUpRight size={20}/>:<ArrowRight size={19}/>}</button>
   <button data-go="alternative" onClick={join}><JoinLabel/></button>
  </>}</div>
 </div>
}
