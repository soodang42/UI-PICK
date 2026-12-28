import type {Project,Screen} from '../types'
import {guardProject} from '../edits/locks'
import {deviceElement,writeElement} from '../edits/platform'
import {mutate} from '../Suggestions'

export const samples=['구름 사이로|인디 · 새봄 · 3:28','푸른 새벽|재즈 · 윤슬 · 4:12','오래된 편지|발라드 · 서림 · 3:51']
const numerals:Record<string,number>={두:2,둘:2,세:3,셋:3,네:4,넷:4,다섯:5,여섯:6}

export function songCount(p:Project,screen:Screen,text:string){
 const query=text.replace(/\s/g,'')
 const match=query.match(/(\d+|두|둘|세|셋|네|넷|다섯|여섯)(개|곡|줄)(?!밖에|에서)/)
 if(!match||!/보이|보였|보여|한화면|한눈|늘려|추가|나오/.test(query))return
 const layer=screen.elements.find(e=>e.block?.part?.view==='titles'&&!e.block.part.fields&&/노래|음악|곡/.test(e.label))
 const block=layer?.block
 if(!layer||!block?.part)return
 const count=numerals[match[1]]??Number(match[1])
 if(count<2||count>6)return {message:'이 음악 예시에서는 한 화면에 2~6곡까지 맞출 수 있어요.'}
 if(layer.locked||Object.values(layer.locks??{}).some(Boolean))return {message:'노래 목록에 잠금이 있어요. 잠금을 풀면 개수를 맞출 수 있어요.'}
 const items=[...block.items]
 if(items.length<count){
  if(!['밤바다를 걷는 마음','느린 왈츠','골목 끝 불빛'].every((name,i)=>items[i]?.split('|')[0]===name))
   return {message:'현재 곡이 '+items.length+'개예요. 예시 곡을 더 넣어도 될까요?'}
  for(const song of samples)if(items.length<count&&!items.includes(song))items.push(song)
 }
 const part={...block.part,visibleRows:count,big:false,page:undefined}
 const next=mutate(screen.id,layer.id,e=>writeElement(e,{...e,block:{...block,items,part},
  style:{...(p.layoutScope==='device'?deviceElement(e,p.device):e).style,scale:100,width:100,pad:0,boxH:undefined}},p.device,p.layoutScope==='device'))(p)
 const checked=guardProject(p,next)
 if(checked.blocked.length)return {message:'잠금과 충돌해서 원래 목록을 유지했어요.'}
 const added=items.length-block.items.length
 return {next:checked.project,message:(added?'예시 곡을 '+added+'개 추가하고 ':'')+'목록 너비를 살려 한 화면에 '+count+'곡이 보이도록 간격을 맞췄어요.'}
}
