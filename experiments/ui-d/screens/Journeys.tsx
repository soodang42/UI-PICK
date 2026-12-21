import {Pref} from './parts'
import {useContext,useState,useRef,useLayoutEffect,type ReactNode,type CSSProperties} from 'react'
import {ArrowLeft,ArrowRight,Check,CheckCircle2,ChevronRight,X,type LucideIcon} from 'lucide-react'
import {remember,startFlow,type Memory} from './flow-memory'
import {groups,stages} from './stories'
import {identity} from './identity'
import {Personal} from './Personal'
import {Places} from './Places'
import {Reader} from './Reader'
import {Tracker} from './Tracker'

import {AssistantDemo} from './AssistantDemo'
import {Applications} from './Applications'
import {TeamSpace} from './TeamSpace'
import {Onboard} from './Onboard'
import {Wallet} from './Wallet'
import {Delivery} from './Delivery'
import {Moments} from './Moments'
import {Calls} from './Calls'
import {Passes} from './Passes'
import {Commerce} from './Commerce'
import {Conversations} from './Conversations'
import {AccountFlows} from './AccountFlows'
import {Orders} from './Orders'
import {Discover} from './Discover'
import {Tools} from './Tools'
import './journeys.css'
import type {Charge} from './account'
export type PageProps={
 page:string,v:number,app:string,brand:string,Icon:LucideIcon,go:(id:string)=>void,back:()=>void,close:()=>void,root:(id:string)=>void,
 data:Record<string,any>,set:(d:Record<string,any>)=>void,notify:(s:string)=>void,charge?:Charge
}
export function Hero({children,label,Icon,caption}:{children:ReactNode,label?:string,Icon?:LucideIcon,caption?:string}){
 return <div className="j-hero">{Icon&&<span className="j-emblem"><Icon size={26} strokeWidth={1.8}/></span>}<div>{label&&<small>{label}</small>}<h1>{children}</h1>{caption&&<p>{caption}</p>}</div></div>
}
export function Line({label,value,go,Icon,selected,desc,disabled=false,id,danger}:{label:string,value?:string,go?:()=>void,Icon?:LucideIcon,selected?:boolean,desc?:string,disabled?:boolean,id?:string,danger?:boolean}){
 const content=<>{Icon&&<i className="j-icon"><Icon size={20}/></i>}<span><b>{label}</b>{desc&&<small>{desc}</small>}</span>{value&&<strong>{value}</strong>}{selected!==undefined?<i className="j-dot">{selected&&<Check size={14}/>}</i>:go?<ChevronRight size={16}/>:null}</>
 const cn='j-line'+(danger?' j-red':'')
 return go?<button className={cn} data-do={id} onClick={go} disabled={disabled} aria-pressed={selected}>{content}</button>:<div className={cn}>{content}</div>
}
export function Next({children,go,muted,disabled,id='next',warn=false}:{children:ReactNode,go:()=>void,muted?:boolean,disabled?:boolean,id?:string,warn?:boolean}){
 return <button className={'j-next'+(muted?' j-quiet':'')+(warn?' j-warn':'')} data-do={id} onClick={go} disabled={disabled}>{children}{!muted&&!warn&&<ArrowRight size={18}/>}</button>
}
export function Choices({items,selected,change}:{items:string[],selected:number,change:(i:number)=>void}){
 return <div className="j-pills">{items.map((x,i)=><button key={x} onClick={()=>change(i)} aria-pressed={i===selected}>{x}</button>)}</div>
}
export function Done({title,caption,children,Icon=CheckCircle2}:{title:string,caption:string,children:ReactNode,Icon?:LucideIcon}){
 return <section className="j-done"><span><Icon size={45} strokeWidth={1.62}/></span><h1>{title}</h1><p>{caption}</p>{children}</section>
}
export function Journey({start,v,app,close,charge,name,avatar,save,memory,subject=''}:{memory?:Memory,subject?:string,start:string,v:number,app:string,close:()=>void,charge?:Charge,name:string,avatar:number,save:(alias:string,pic:number)=>void}){
 const [trail,move]=useState([start]),page=trail.at(-1)!,meta=stages[page],g=groups[meta.section]
 const [data,patch]=useState<Record<string,any>>(()=>({...(memory?startFlow(memory,start,subject,app):{}),alias:name,pic:avatar,...(charge?{product:charge.label,sum:charge.amount}:{})}))
 const [toast,show]=useState(''),timer=useRef(0)
 const notify=(msg:string)=>{show(msg);clearTimeout(timer.current);timer.current=window.setTimeout(()=>show(''),2050)}
 const set=(d:Record<string,any>)=>{
  if(memory){
   remember(memory,page,d)
   if(d.dsDraft===false)remember(memory,page,{dsDraftTitle:'',dsDraftBody:''})
   if(d.dsDraft)remember(memory,page,{dsDraftTitle:d.dsTitle,dsDraftBody:d.dsBody})
   if(d.dsReview&&subject){remember(memory,page,{bySubject:{...memory.discover?.bySubject,[subject]:d.dsReview}});delete memory.discover.dsReview}
  }
  if(d.profileSaved)save(d.alias,d.pic);patch(x=>({...x,...d}))}
 const panel=useRef<HTMLDivElement>(null)
 const top=useRef<HTMLDivElement>(null)
 const root=(p:string)=>{
  if(p==='paid'&&memory)memory.receipt={product:data.product,sum:data.sum,discount:data.discount,method:data.method}
  if(stages[p])move([p])
 }
 const go=(p:string)=>{if(stages[p])move(t=>t.at(-1)===p?t:[...t,p])}
 const back=()=>trail.length===1?close():move(x=>x.slice(0,-1))
 useLayoutEffect(()=>{const f=panel.current;if(f){f.scrollTop=0;if(f.offsetWidth)f.focus({preventScroll:true})}},[page])
 useLayoutEffect(()=>{const appRoot=top.current?.parentElement?.previousElementSibling as HTMLElement|null
  if(appRoot)appRoot.inert=true
  return()=>{if(appRoot)appRoot.inert=false;clearTimeout(timer.current)}
 },[])
 const {brand,Icon}=identity(app,v)
 const week=useContext(Pref).selected.week
 const heading=page==='agenda'&&week?.startsWith('sh-week-')?'일정 달력':meta.label
 const Component=({assistant:AssistantDemo,forms:Applications,team:TeamSpace,wallet:Wallet,setup:Onboard,delivery:Delivery,moments:Moments,calls:Calls,security:Personal,personal:Personal,places:Places,reader:Reader,records:Tracker,tasks:Tracker,feedback:Passes,plan:Commerce,bill:Commerce,people:Conversations,chat:Conversations,access:AccountFlows,order:Orders,booking:Orders,discover:Discover,social:Discover,media:Tools,notice:Tools,help:AccountFlows,state:AccountFlows} as Record<string,React.ComponentType<PageProps>>)[meta.section]
 return <div ref={top} data-story={page} className={'j-view j-v'+v+' j-'+meta.section} role="region" aria-label={heading}>
  {<header className="j-bar"><button data-qa="back" aria-label="이전 화면" onClick={back}><ArrowLeft size={21}/></button><b>{heading}</b>
   <button aria-label="화면 닫기" data-dismiss onClick={close}><X size={20}/></button></header>}
  <div className="j-body" ref={panel} tabIndex={-1}>
   {subject&&page===start&&!['voice','taskNew','talk','review','reviews','ticketCode','compose','support','routeType','placeInfo','directions','callLobby'].includes(page)&&<div className="j-context"><Icon size={15}/>{subject}</div>}
   <Component {...{page,v,app,brand,Icon,go,root,back,data,set,close,notify,charge}}/>
  </div>
  {toast&&<div className="j-toast" role="status">{toast}</div>}
 </div>
}
