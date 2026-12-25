import {entranceEffects,type entranceFor} from './entrance'

type Props={
 value:ReturnType<typeof entranceFor>
 onChange:(stored:string,selected:string)=>void
 disabled?:boolean
 className?:string
}

export default function EntranceSelect({value,onChange,disabled,className}:Props){
 return <select className={className} aria-label="등장 효과" disabled={disabled} value={value.motion} onChange={e=>{
  const selected=e.currentTarget.value
  // Keep reading old projects and preserve an explicit opt-out across theme changes.
  onChange(selected===value.defaultMotion&&selected!=='없음'?'기본':selected,selected)
 }}>
  {entranceEffects.map(m=><option key={m} value={m}>{m===value.defaultMotion?m+' (기본)':m}</option>)}
 </select>
}
