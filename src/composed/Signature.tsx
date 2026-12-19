import type {Composition} from './schema'

// Keep the mark identical across a project's pages and devices.
export function Signature({name,composition}:{name:string;composition:Composition}){
 const {index:variant,design}=composition
 const v=design.variants[variant]
 const timer=v?.pages[0]?.blocks.find(b=>b.kind==='timer')
 if(timer){
  const look=timer.look??(v.nav==='rail'?'orbit':v.nav==='tabs'?'print':'plain')
  return <i aria-hidden="true" data-symbol={look}/>
 }
 const seed=Array.from(name).reduce((n,c)=>(31*n+c.codePointAt(0)!)>>>0,0)
 const count=5+seed%4
 const style=(seed+variant)%3
 return <i aria-hidden="true"><svg viewBox="0 0 24 24" fill="currentColor">
  {style===0?Array.from({length:count},(_,i)=>
   <ellipse key={i} cx="12" cy="5.8" rx={16/count} ry="5.4" transform={`rotate(${i*360/count} 12 12)`}/>):
   style===1?<g transform={`rotate(${seed%2?-28:28} 12 12)`}>
    <path d="M1 12A11 11 0 0 1 12 1v11zm11 11V12h11a11 11 0 0 1-11 11Z"/>
    <circle cx="17.5" cy="6.5" r="4.2"/><circle cx="6.5" cy="17.5" r="4.2"/>
   </g>:<g fill="none" stroke="currentColor" strokeWidth="3.1" strokeLinecap="round" transform={`rotate(${seed%3*15-15} 12 12)`}>
    {[0,5.7,11.4].map(y=><path key={y} transform={`translate(0 ${y})`} d="M3 8c5 0 6-4 9-4s4 4 9 4"/>)}
   </g>}
 </svg></i>
}
