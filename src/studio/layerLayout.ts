import type {El,Project} from '../types'
import {deviceElement} from '../edits/platform'

// .ph-el flows vertically. Each margin changes the position of every following row.
export function layoutSelection(root:HTMLElement|null,project:Project,elements:El[],ids:string[],axis:'x'|'y'):El[]|string{
 const frame=root?.querySelector<HTMLElement>('.ph-scroll')
 if(!frame||!frame.offsetWidth)return '화면을 표시한 다음 다시 시도해 주세요.'
 const rows=elements.filter(e=>ids.includes(e.id))
 const fixed=new Set(elements.filter(e=>e.group&&(e.locked||e.locks?.position)).map(e=>e.group))
 if(rows.some(e=>e.locked||e.locks?.position||e.group&&fixed.has(e.group)))return '위치가 잠긴 요소가 있어요. 레이어나 속성에서 잠금을 풀어 주세요.'
 const css=getComputedStyle(frame)
 const bounds=frame.getBoundingClientRect()
 const scale=bounds.width/frame.offsetWidth
 const nodes=new Map([...frame.querySelectorAll<HTMLElement>('.ph-el')].map(n=>[n.dataset.element,n]))
 if(rows.some(e=>!nodes.has(e.id)))return '선택한 요소가 화면에 표시되면 다시 정렬해 주세요.'
 const boxes=rows.map(e=>nodes.get(e.id)!.getBoundingClientRect())
 const key=project.device==='Android'?'Android':'iOS'
 const local=project.layoutScope==='device'
 const positions=new Map<string,number>()
 if(axis==='x'){
  const center=(bounds.left+bounds.right)/2
  boxes.forEach((box,i)=>positions.set(rows[i].id,(center-(box.left+box.right)/2)/scale))
 }else{
  if(rows.length<3)return '요소를 3개 이상 선택해 주세요.'
  if(css.display!=='flex'||css.flexDirection!=='column'||rows.some(e=>e.zone==='top'||e.zone==='bottom'||nodes.get(e.id)?.parentElement!==frame)){
   return '고정되지 않은 세로 목록에서 간격을 맞출 수 있어요.'
  }
  const gaps=boxes.slice(1).map((box,i)=>(box.top-boxes[i].bottom)/scale)
  const desired=Math.max(0,gaps.reduce((sum,gap)=>sum+gap,0)/gaps.length)
  for(let i=1;i<rows.length;i++){
   const node=nodes.get(rows[i].id)!
   const delta=desired-gaps[i-1]
   const previous=node.previousElementSibling
   if(previous&&previous!==nodes.get(rows[i-1].id)&&node.getBoundingClientRect().top+delta*scale<previous.getBoundingClientRect().bottom-0.5){
    return '중간에 있는 요소와 겹쳐요. 이어진 요소를 선택해 주세요.'
   }
   positions.set(rows[i].id,delta)
  }
 }
 if([...positions.values()].every(x=>Math.abs(x)<0.1))return axis==='x'?'이미 가운데에 정렬되어 있어요.':'이미 간격이 같아요.'
 return elements.map(e=>{
  const delta=positions.get(e.id)
  if(!delta||Math.abs(delta)<0.01)return e
  const current=deviceElement(e,key)
  const next=Math.round(((current.style?.[axis]??0)+delta)*100)/100
  if(local)return {...current,style:{...current.style,[axis]:next}}
  // Respect an existing device-specific offset when editing the common layout.
  if(e.platformStyle?.[key]?.[axis]!==undefined){
   return {...e,platformStyle:{...e.platformStyle,[key]:{...e.platformStyle[key],[axis]:next}}}
  }
  return {...e,style:{...e.style,[axis]:next}}
 })
}
