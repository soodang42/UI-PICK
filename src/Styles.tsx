import {useState} from 'react'
import {ArrowLeft,Check,CheckCircle2,SlidersHorizontal,Columns2,Sparkles,ArrowRight} from 'lucide-react'
import {setLook,styles} from './visual'
import type {Project,Commit} from './types'
import {Phone} from './Phone'
import './styles.css'
import './newthemes.css'
const filters=['전체','기본','테마','다크']
const title=(name:string)=>styles.find(s=>s.name===name)?.ko||name
export function suited(p:Project){
 const t=p.idea+' '+(p.notes||'')
 if(/럭셔리|명품|주얼리|호텔|프리미엄|금빛/.test(t))return 'Luxury'
 if(/운동|스포츠|피트니스|러닝|헬스|경기/.test(t))return 'Sport'
 if(/노트|일기|다이어리|손글씨/.test(t))return 'Diary'
 if(/시티팝|네온|야경|노을|신스웨이브/.test(t))return 'City Pop'
 if(/여행|탑승|공항|항공|티켓|보딩패스/.test(t))return 'Boarding Pass'
 if(/청사진|도면|건축|설계|블루프린트/.test(t))return 'Blueprint'
 if(/다이너|버거|햄버거|체커보드/.test(t))return 'Diner'
 if(/신문|뉴스|기사|취재/.test(t))return 'Newsprint'
 if(/젤리|사탕|버블|말랑/.test(t))return 'Jelly'
 if(/식물|정원|보태니컬|온실/.test(t))return 'Botanical'
 if(/코딩|터미널|개발자|프로그래밍/.test(t))return 'Terminal'
 if(/고대비|큰\s*글씨|시니어|저시력/.test(t))return 'High Contrast'
 if(/다크|어두|게임|검정|야간|고급/.test(t))return 'Modern Dark'
 if(/유리|투명|몽환/.test(t))return 'Glassmorphism'
 if(/레트로|옛날|픽셀/.test(t))return 'Retro Pixel'
 if(/귀여|파스텔|사랑스|발랄/.test(t))return 'Pastel'
 if(/간결|단순|깔끔|미니멀/.test(t))return 'Minimal'
 if(/일러스트|그림/.test(t))return 'Illustration'
 return {pet:'Pastel',book:'Bento Grid',study:'Minimal',cafe:'Illustration',other:'Minimal'}[p.kind]
}
export default function Styles({p,commit,onClose}:{p:Project;commit:Commit;onClose:()=>void}){
 const [palette,setPalette]=useState(p.design.palette),[shape,setShape]=useState(p.design.shape)
 const [compare,setCompare]=useState(false),[mixed,setMixed]=useState(shape!==palette)
 const [choice,setChoice]=useState([p.design.shape,styles.find(s=>s.name!==p.design.shape&&s.name===suited(p))?.name||styles.find(s=>s.name!==p.design.shape)!.name])
 const [filter,setFilter]=useState(styles.findIndex(s=>s.name===p.design.shape)>=12?2:0)
 const [screenId,setScreenId]=useState(p.selectedScreen)
 const sample=p.screens.find(s=>s.id===screenId)??p.screens[0]
 const groups=[styles,styles.slice(0,12),styles.slice(12),styles.filter(s=>s.dark)]
 const options=styles.map(s=><option key={s.name} value={s.name}>{s.ko} · {s.name}</option>)
 const choose=(name:string)=>{setShape(name);if(!mixed)setPalette(name)}
 const apply=()=>{commit(setLook(p,palette,shape),shape+' 스타일 · '+palette+' 색상 적용');onClose()}
 return <main className="st-page">
  <header><div><button className="btn ghost small" onClick={onClose}><ArrowLeft size={15}/>편집기로</button><h1>앱 스타일 고르기</h1><p className="u-sub">같은 화면을 24가지 스타일로 살펴보고 색상과 모양을 조합해 보세요.</p></div>
   <div className="u-flex"><button className={'btn'+(compare?' active':'')} onClick={()=>{setCompare(!compare);if(!compare){setChoice([shape,choice.find(n=>n!==shape)||styles.find(s=>s.name!==shape)!.name])}}}><Columns2 size={16}/>{compare?'전체 보기':'나란히 비교'}</button>
    <button className={'btn'+(mixed?' active':'')} onClick={()=>{if(mixed)setPalette(shape);setMixed(!mixed)}}><SlidersHorizontal size={16}/>스타일 조합</button></div></header>
  <section className="st-controls">
   {!compare&&<div className="st-filters" role="group" aria-label="스타일 필터">{filters.map((f,i)=><button key={f} aria-pressed={filter===i} onClick={()=>setFilter(i)}>{f}<span>{groups[i].length}</span></button>)}</div>}
   <label className="st-screen">미리 볼 화면<select value={sample.id} onChange={e=>setScreenId(e.target.value)}>{p.screens.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
   {compare&&choice.map((v,i)=><label key={i}>{i?'오른쪽':'왼쪽'}<select value={v} onChange={e=>{const n=e.target.value;setChoice(choice.map((old,j)=>j===i?n:n===old?v:old));if(shape===v)choose(n)}}>{options}</select></label>)}
   {mixed&&<label>색상 가져오기<select aria-label="색상 스타일" value={palette} onChange={e=>setPalette(e.target.value)}>{options}</select></label>}
  </section>
  <div className={'st-grid'+(compare?' compare':'')}>{(compare?choice.map(c=>styles.find(x=>x.name===c)!):groups[filter]).map((s,i)=>
   <div key={s.name+i} className={'st-option'+(shape===s.name?' chosen':'')} role="button" tabIndex={0} aria-pressed={shape===s.name} onClick={()=>choose(s.name)} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();choose(s.name)}}}>
    <div className="st-picture" style={{background:s.dark?'linear-gradient(145deg,color-mix(in srgb,'+s.base+' 60%, white),'+s.base+')':s.base==='#ffffff'?'#eef3f9':s.base}}>
     {s.name===suited(p)&&<span className="st-badge"><Sparkles size={13}/>추천</span>}
     <div inert><Phone p={setLook(p,mixed?palette:s.name,s.name)} screen={sample}/></div>
    </div>
    <div className="st-txt">{shape===s.name&&<CheckCircle2 size={19}/>}<b>{s.ko}</b><small>{s.name}</small><p>{s.desc}</p></div>
   </div>
  )}</div>
  <footer><div><b>{title(shape)}</b><span>{mixed?' + '+title(palette)+' 색상':''}</span></div><button className="btn primary" onClick={apply}><Check size={17}/>편집기에 적용<ArrowRight size={16}/></button></footer>
 </main>
}
