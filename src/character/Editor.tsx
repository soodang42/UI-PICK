import {useState} from 'react'
import {PencilLine,Smile,Undo2} from 'lucide-react'
import {Avatar} from './Avatar'
import {Dialog} from '../Home'
import {accessories,bodies,defaults,initial,kinds,moods,parseAvatar,placeAvatar,type AvatarSpec} from './model'
import type {Project,Commit} from '../types'
import './editor.css'

export function CharacterEditor({p,commit,close,request=''}:{p:Project;commit:Commit;close:()=>void;request?:string}){
 const [base,set]=useState<AvatarSpec>(p.avatar||initial)
 const [text,write]=useState(request)
 const spec=parseAvatar(text,base)
 const patch=(diff:Partial<AvatarSpec>)=>{set({...spec,...diff});write('')}
 const setting=(label:string,key:'mood'|'accessory'|'body',options:Record<string,string>)=>
   <label>{label}<select value={spec[key]} onChange={e=>patch({[key]:e.target.value})}>
    {Object.entries(options).map(([id,name])=><option key={id} value={id}>{name}</option>)}
   </select></label>
 return <Dialog title="캐릭터 만들기" width={660} close={close}>
   <div className="av-dialog">
    <div className="av-write"><PencilLine size={18}/><textarea aria-label="원하는 캐릭터" value={text}
      placeholder="보라색 토끼에 노란 왕관을 씌우고 윙크하게 해 줘" rows={2} onChange={e=>write(e.target.value)}/></div>
    <div className="av-samples">{['분홍 고양이에 빨간 리본','왕관 쓴 보라 토끼','안경 낀 하늘색 로봇'].map(t=>
      <button key={t} onClick={()=>write(t)}>{t}</button>)}</div>
    <div className="av-content">
     <div className="av-preview"><Avatar spec={spec}/><strong>{kinds[spec.kind]} · {accessories[spec.accessory]} · {moods[spec.mood]}</strong></div>
     <div className="av-choices">{(Object.keys(kinds) as AvatarSpec['kind'][]).map(kind=>
       <button key={kind} title={kinds[kind]} aria-label={kinds[kind]} aria-pressed={spec.kind===kind}
        onClick={()=>patch({kind,color:defaults[kind]})}>
         <Avatar spec={{...initial,kind,color:defaults[kind],accessory:kind==='sprout'?'leaf':'none'}}/>
       </button>)}</div>
    </div>
    <div className="av-settings">
     {setting('소품','accessory',accessories)}{setting('표정','mood',moods)}{setting('체형','body',bodies)}
     <label>몸 색<input type="color" value={spec.color} onChange={e=>patch({color:e.target.value})}/></label>
     <label>소품 색<input type="color" value={spec.accent} onChange={e=>patch({accent:e.target.value})}/></label>
    </div>
    <small>이 기기에서 16가지 기본 모양을 조합해요. 원하는 모양과 다르면 옆에서 직접 골라 주세요.</small>
    <footer><button className="btn" onClick={()=>{write('');set(p.avatar||initial)}}><Undo2 size={15}/>되돌리기</button>
     <button className="btn primary" onClick={()=>{commit(placeAvatar(p,spec),'캐릭터 적용');close()}}>디자인에 적용</button></footer>
   </div>
 </Dialog>
}
export function CharacterButton({p,commit}:{p:Project;commit:Commit}){
 const [open,show]=useState(false)
 return <><button className="btn av-open" onClick={()=>show(true)}><Smile size={16}/>캐릭터</button>
   {open&&<CharacterEditor p={p} commit={commit} close={()=>show(false)}/>}</>
}
