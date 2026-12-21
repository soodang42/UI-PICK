import {useEffect,useRef,useState,type ReactNode} from 'react'
import {RenderedPair} from './RenderedPair'
import {Heart,ChevronDown,Undo2,Check} from 'lucide-react'
import type {Variant} from './schema'
import {emptyPreference,preferences,remember,learnChoice,areas,type Area,visibleStyle,tastes,describe,nomination,type Preference,type Sample} from './taste'
import {mobileFeatures,mobileAppeal} from './mobileAppeal'
import {visualFeatures,webAppeal} from './webAppeal'
import {snapshot} from './snapshot'
import './appeal.css'

async function analyze(scene:HTMLElement,v:Variant,web:boolean){
 const node=web?scene:scene.querySelector<HTMLElement>('.ph-frame')
 if(!node)return null
 const img=await snapshot(node,web?160:96,web?100:160)
 if(!img)return null
 const pixels=visualFeatures(img)
 if(!pixels.length||pixels[1]<.003)return null
 const regions=web?[]:mobileFeatures(node)
 const visual=visibleStyle(node)
 return {features:describe(v,pixels,regions,visual),support:[...Array(10).fill(true),...visual.map(x=>x!=null)],base:web?webAppeal(img):mobileAppeal(node)}
}

type Choice={base:Preference;index:number;focus:Area;group:Sample[]}
export function useAppeal(variants:Variant[],web:boolean,visible:boolean,compare?:{show:(i:number)=>ReactNode;open:(i:number)=>void}){
 const grid=useRef<HTMLDivElement>(null)
 const [profile,update]=useState(()=>preferences(web))
 const [previous,stash]=useState<{profile:Preference;choice:Choice|null}|null>(null)
 const [choice,setChoice]=useState<Choice|null>(null)
 const [samples,collect]=useState<Sample[]>([])
 const [issue,report]=useState(false)
 const [similar,notice]=useState(false)
 const [transient,session]=useState(false)
 const [retry,refresh]=useState(0)
 const count=variants.length
 const canVote=visible&&count>=2
 useEffect(()=>{
  update(preferences(web));stash(null);setChoice(null);session(false)
 },[web])
 useEffect(()=>{
  collect([]);report(false);notice(false)
  if(!canVote)return
  let gone=false
  const frame=requestAnimationFrame(async()=>{
   try{
    await document.fonts.ready
    if(gone)return
    const scenes=Array.from(grid.current?.querySelectorAll<HTMLElement>('.cg-option>.cg-scene')||[])
    if(scenes.length!==count)throw Error('mismatch')
    const result:Sample[]=[]
    for(const [i,scene] of scenes.entries()){
     if(gone)return
     const measurement=await analyze(scene,variants[i],web)
     if(!measurement)throw Error('empty')
     result.push(measurement)
    }
    if(!gone)collect(result)
   }catch{if(!gone)report(true)}
  })
  return ()=>{gone=true;cancelAnimationFrame(frame)}
 },[canVote,count,web,retry])
 const save=(value:Preference)=>{
  session(!remember(web,value))
  update(value)
 }
 const picked=choice?.index
 const ready=samples.length===count
 function pick(index:number){
  if(!ready)return
  notice(false)
  const base=choice?.base??profile
  if(index===picked){save(base);setChoice(null);return}
  const value=learnChoice(base,samples,index)
  if(value===base){notice(true);return}
  setChoice({base,index,focus:'all',group:samples});stash(null);save(value)
 }
 const share=(enabled:boolean)=>{
  save({...profile,share:enabled})
  if(choice)setChoice({...choice,base:{...choice.base,share:enabled}})
 }
 // Never turn a user's explicit vote into a purported independent AI win.
 const best=choice?null:nomination(samples,profile)
 const tags=tastes(profile)
 const webRated=web&&samples.length>0&&samples.every(s=>s.base!=null)
 const controls=canVote&&<div className="ap-control">
  <details>
   <summary><Heart size={15} fill={profile.count?'currentColor':'none'}/>내 디자인 취향
    {!!profile.count&&<span>{profile.count}회</span>}<ChevronDown size={14}/></summary>
   <div className="ap-body">
    <strong>{web?'웹':'앱'} 시안 중 가장 마음에 드는 하나에 하트를 눌러 보세요.</strong>
    <p>특히 좋았던 부분을 고르면 그 차이만 이 브라우저에서 학습해요. 하트를 옮기면 이번 선택이 바뀌고 다시 누르면 취소돼요.</p>
    {tags.length>0&&<div className="ap-tags">{tags.map(t=><span key={t.key}>{t.label}</span>)}</div>}
    {(tags.length>0||profile.share)&&<label><input type="checkbox" checked={profile.share} onChange={e=>share(e.currentTarget.checked)}/>
     다음 AI 생성 요청에 위 취향 단어만 함께 보내기</label>}
    <p>{webRated?'웹 추천은 사람들이 평가한 홈페이지의 시각적 특징을 참고해요. 비슷한 안은 순위를 매기지 않아요.':'앱과 웹의 취향은 따로 기억해요. 사용자의 선택이 충분히 구분될 때만 취향 추천이 표시돼요.'} 화면 이미지와 문구는 취향 기록에 남기지 않아요.</p>
    {!!profile.count&&<button onClick={()=>{stash({profile,choice});setChoice(null);save(emptyPreference())}}>이 취향 초기화</button>}
    {previous&&<button onClick={()=>{save(previous.profile);setChoice(previous.choice);stash(null)}}><Undo2 size={14}/>초기화 취소</button>}
   </div>
  </details>
  {!web&&compare&&variants.every(v=>v.canvas)&&<RenderedPair key={count} grid={grid} variants={variants} {...compare}/>}
  <span role="status">{issue?<button onClick={()=>refresh(retry+1)}>시안 분석 다시 시도</button>:
   similar?'시안이 비슷해 취향을 구분하기 어려워요':transient?'이 창에서만 반영돼요':choice?<><Check size={13}/>취향 반영됨</>:
   !ready?'시안 살펴보는 중':best?.personal?'내 취향과 가까운 시안을 찾았어요':
   best?(web?'웹 미감 추천을 확인해 보세요':'앱 구성 추천을 확인해 보세요'):'가장 마음에 드는 시안에 하트를 눌러 보세요'}</span>
 </div>
 // Recompute from the original comparison set, even after new designs arrive.
 const adjustments=choice?areas.map(([key,label,hint])=>({
  key,label,hint,result:learnChoice(choice.base,choice.group,choice.index,key)
 })):[]
 function heart(index:number){
  if(!canVote||issue)return null
  const title=variants[index].title
  return <><button type="button" className="ap-heart" disabled={!ready} aria-pressed={picked===index}
   aria-label={title+' 취향 선택'} title={picked===index?'이번 선택 취소':'이 디자인이 가장 마음에 들어요'} onClick={()=>pick(index)}>
    <Heart size={17} fill={picked===index?'currentColor':'none'} strokeWidth={2}/>
  </button>
  {choice&&picked===index&&<div className="ap-why" role="group" aria-label="어떤 점이 좋았나요?">
   <strong>어떤 점이 좋았나요?</strong><span>선택 사항</span>
   <div>{adjustments.map(({key,label,hint,result})=>
    <button key={key} type="button" disabled={!ready||result===choice.base}
     title={result===choice.base?'시안 간 차이를 확인하기 어려워요':hint} aria-pressed={choice.focus===key}
     onClick={()=>{setChoice({...choice,focus:key});save(result)}}>{label}</button>)}</div>
   <small role="status">{adjustments.find(a=>a.key===choice.focus)?.hint}</small>
  </div>}</>
 }
 function badge(i:number){
  return picked===i?'내가 고른 시안':best?.index===i?best.personal?'내 취향 추천':web?'웹 미감 추천':'앱 구성 추천':undefined
 }
 return {grid,heart,badge,controls}
}
