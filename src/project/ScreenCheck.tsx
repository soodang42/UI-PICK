import {useState} from 'react'
import type {Project} from '../types'

type Shot={url:string;width:number;height:number}
function Capture({title,change}:{title:string;change:(shot?:Shot)=>void}){
 const [error,setError]=useState('')
 return <label style={{display:'block',marginBlock:12}}>{title}
  <input type="file" accept="image/png,image/jpeg,image/webp" style={{display:'block',maxWidth:'100%'}} onChange={e=>{
   const input=e.currentTarget,file=input.files?.[0]
   change();setError('')
   if(!file)return
   if(!/^image\/(png|jpeg|webp)$/.test(file.type)){setError('PNG, JPEG, WebP를 선택하세요.');return}
   const reader=new FileReader()
   const fail=()=>setError('이미지를 읽을 수 없어요.')
   reader.onerror=fail
   reader.onload=()=>{
    const image=new Image()
    image.onerror=fail
    image.onload=()=>{if(input.files?.[0]===file)change({url:image.src,width:image.width,height:image.height})}
    image.src=String(reader.result)
   }
   reader.readAsDataURL(file)
  }}/>{error}</label>
}

export function ScreenCheck({project}:{project:Project}){
 const pages=[...(project.surface==='web'?[]:project.screens),...(project.web?.pages||[])]
 const [screen,setScreen]=useState(pages[0]?.id)
 const [base,setBase]=useState<Shot>(),[actual,setActual]=useState<Shot>()
 const [opacity,setOpacity]=useState(50),[overlay,setOverlay]=useState(false)
 const [notes,setNotes]=useState<{point:string;text:string;state:string}[]>([])
 const [condition,setCondition]=useState('')
 const [feedback,setFeedback]=useState('')
 const aligned=base&&actual&&base.width===actual.width&&base.height===actual.height
 const selected=notes.filter(n=>n.state==='수정'&&n.text.trim())
 const instructions=[project.name+' v'+project.revision+' · '+pages.find(s=>s.id===screen)?.name+' · '+condition,
  '다음 위치만 설계에 맞게 수정하고 같은 조건으로 다시 확인하세요. 동작은 별도로 검사하세요.',
  ...selected.map(n=>n.point+' — '+n.text)].join('\n')
 return <details><summary>설계와 구현 화면 비교</summary>
  <p>같은 크기와 배율, 상태로 캡처한 두 이미지를 골라 주세요. 좌측 상단을 기준으로 비교해요. 창을 닫으면 메모가 사라져요.</p>
  <select aria-label="기준 화면" value={screen} onChange={e=>{setScreen(e.target.value);setBase(undefined);setActual(undefined);setNotes([]);setCondition('')}}>{pages.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select>
  <input aria-label="비교 조건" placeholder="기기 · 배율 · 상태" value={condition} onChange={e=>setCondition(e.target.value)}/>
  <div key={screen}>
   <Capture title="확정 설계" change={shot=>{setBase(shot);setNotes([])}}/>
   <Capture title="구현 화면" change={shot=>{setActual(shot);setFeedback('')}}/>
  </div>
  {base&&actual&&(!aligned?<p>크기가 달라 비교를 보류했어요. 같은 영역으로 다시 캡처하세요.</p>:<>
   <button className="btn small" onClick={()=>setOverlay(!overlay)}>{overlay?'나란히 보기':'겹쳐 보기'}</button>
   {overlay&&<input type="range" aria-label="구현 화면 불투명도" value={opacity} onChange={e=>setOpacity(+e.target.value)}/>}
   <p>차이가 보이는 곳을 눌러 위치·크기·여백·색·글꼴 차이를 기록하세요. 구현 화면을 교체하면 같은 지점을 재검사할 수 있어요.</p>
   <div style={{display:'flex',position:'relative',alignItems:'start'}}>
    {[base,actual].map((shot,i)=><img key={i} alt={i?'구현':'설계'} src={shot.url} style={{width:overlay?'100%':'50%',cursor:'crosshair',...(overlay&&i?{position:'absolute',inset:0,opacity:opacity/100}:{})}} onClick={e=>{
     const box=e.currentTarget.getBoundingClientRect()
     const point='x '+Math.floor((e.clientX-box.left)*base.width/box.width)+' y '+Math.floor((e.clientY-box.top)*base.height/box.height)+' px'
     setNotes([...notes,{point,text:'',state:'보류'}])
    }}/>)}
   </div>
   {notes.map((n,i)=>{
    const edit=(delta:Partial<typeof n>)=>{setFeedback('');setNotes(notes.map(row=>row===n?{...row,...delta}:row))}
    return <article key={i}>{n.point}<input aria-label="차이 설명" value={n.text} onChange={e=>edit({text:e.target.value})}/>
     <select aria-label="처리" value={n.state} onChange={e=>edit({state:e.target.value})}>{['보류','수정','의도한 차이','해결'].map(s=><option key={s}>{s}</option>)}</select></article>
   })}
   {!!selected.length&&<><textarea readOnly aria-label="수정 지시" style={{width:'100%'}} value={instructions}/><button className="btn" onClick={async()=>{try{await navigator.clipboard.writeText(instructions);setFeedback('복사했어요.')}catch{setFeedback('위 내용을 직접 복사하세요.')}}}>수정 지시 복사</button>{feedback}</>}
  </>)}
 </details>
}
