import {useRef} from 'react'
import {ChevronDown,RotateCcw} from 'lucide-react'
import {CraftGlyph,iconNames,semanticIcon} from './CraftGlyph'
import './icon-picker.css'

type Props={label:string;hint:string;base:string;value?:string;choose:(name?:string)=>void}
export function IconPicker({label,hint,base,value,choose}:Props){
 const popup=useRef<HTMLDetailsElement>(null)
 const current=value||semanticIcon(base,hint)
 function select(next?:string){
  choose(next)
  if(popup.current){
   popup.current.open=false
   popup.current.querySelector('summary')?.focus({preventScroll:true})
  }
 }
 return <details ref={popup} className="ip-glyph">
  <summary aria-label={label}><CraftGlyph fixed name={current} size={18}/>{label}<ChevronDown size={13}/></summary>
  <div role="group" aria-label={label+' 바꾸기'}>
   {Object.entries(iconNames).map(([name,description])=>
    <button type="button" key={name} aria-label={description} title={description}
      aria-pressed={current===name} onClick={()=>select(name)}><CraftGlyph fixed name={name} size={19}/></button>)}
   <button type="button" onClick={()=>select()} title="자동으로 선택" aria-label="아이콘 자동 선택"><RotateCcw size={16}/></button>
  </div>
 </details>
}
