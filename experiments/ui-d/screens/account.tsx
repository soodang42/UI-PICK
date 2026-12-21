import {createContext,useContext,type ReactNode,type CSSProperties} from 'react'
import {UserRound} from 'lucide-react'
export const AccountContext=createContext<(node:HTMLButtonElement)=>void>(()=>{})
export function MyEntry({className='',children,style}:{className?:string,children?:ReactNode,style?:CSSProperties}){
 const show=useContext(AccountContext)
 return <button type="button" className={'me-enter '+className} style={style} onClick={event=>show(event.currentTarget)} data-account="my" title="MY" aria-label="마이페이지">{children??<UserRound size={20} strokeWidth={1.8}/>}</button>
}

export const FirstChoice=createContext<number|null>(null)

export const OnboardingAlt=createContext(false)
export function JoinLabel(){return useContext(OnboardingAlt)?<>로그인 없이 보기</>:<>로그인 · 가입</>}

export type Charge={label:string,amount:number,complete:()=>void}
export const PayContext=createContext<(order:Charge)=>void>(()=>{})
export const usePayment=()=>useContext(PayContext)
export type SceneRequest={id:string,serial:number}

import {groups,stages} from './stories'
import {ChevronRight} from 'lucide-react'
export type OpenFlow=(page:string,subject?:string)=>void
export const FlowContext=createContext<OpenFlow>(()=>{})
export const useFlow=()=>useContext(FlowContext)
export function FlowLink({to,label,subject,className=''}:{to:string,label:string,subject?:string,className?:string}){
 const open=useFlow()
 const GroupIcon=groups[stages[to]?.section]?.Icon
 if(!GroupIcon)throw Error('Unregistered destination: '+to)
 return <button type="button" className={'context-action '+className} data-flow={to} onClick={e=>{e.stopPropagation();open(to,subject)}}>
  <GroupIcon size={16} strokeWidth={1.85}/><span>{label}</span><ChevronRight size={15}/></button>
}
