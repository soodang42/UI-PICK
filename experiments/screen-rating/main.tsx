import {useEffect,useLayoutEffect,useMemo,useRef,useState,type CSSProperties} from 'react'
import {createRoot} from 'react-dom/client'
import {entries} from 'studio:registry'
import menus from './menus.json'
import {Pref,Slot} from '../ui-d/screens/parts'
import {AppFrame} from '../ui-d/screens/AppNav'
import {Member} from '../ui-d/screens/Member'
import {Wifi,Signal,BatteryFull,ChevronLeft,ChevronRight,Download,FolderOpen,LayoutGrid,RotateCcw,X} from 'lucide-react'
import '../ui-d/screens/styles.css'
import './rating.css'

const grades=['좋음','수정 필요','별로'] as const
type Grade=typeof grades[number]
type Row={grade?:Grade,note?:string}
type Book=Record<string,Row>
const people=[['A','정민'],['B','서현'],['C','수진']]
const list=menus as Record<string,string[]>
const screens=entries.flatMap((app:any)=>app.specs.map((s:any,v:number)=>({id:s.id as string,app,v,letter:'ABC'[v],name:app.title+' '+'ABC'[v],tabs:list[s.id]||[]})))
const total=screens.reduce((n:number,s:any)=>n+s.tabs.length,0)
const id=(screen:string,tab:string)=>screen+'/'+tab
const known=new Set<string>(screens.flatMap((s:any)=>s.tabs.map((t:string)=>id(s.id,t))))
const store=(who:string)=>'uipick-screen-rating.v1.'+who
const read=(who:string):Book=>{try{return JSON.parse(localStorage.getItem(store(who))||'{}')||{}}catch{return {}}}
const write=(who:string,b:Book)=>{try{localStorage.setItem(store(who),JSON.stringify(b));return true}catch{return false}}
const remember=(k:string,v?:string)=>{try{if(v===undefined)return localStorage.getItem('uipick-screen-rating.'+k)||'';localStorage.setItem('uipick-screen-rating.'+k,v)}catch{}return ''}

/* The menu bar is the lowest visible <nav> of a phone; most apps share one, some draw their own. */
const label=(b:Element)=>{const s=b.closest('.xpl-nav')?b.getAttribute('aria-label'):b.textContent||b.getAttribute('aria-label')
 return (b.matches('[data-account=my]')?'MY':s||'').replace(/\s+/g,' ').trim().replace(/ \d+$/,'')}
function bar(phone:Element|null){
 const box=phone?.getBoundingClientRect();if(!phone||!box)return
 const shared=[...phone.querySelectorAll('.xpl-nav')].find(n=>n.getClientRects().length)
 if(shared)return shared
 return [...phone.querySelectorAll('nav')].filter(n=>{const r=n.getBoundingClientRect();return r.height>0&&n.querySelectorAll('button').length>2&&(r.bottom>box.top+box.height*.85||r.top<box.top+box.height*.15)&&r.width>box.width*.6})
  .sort((a,b)=>b.getBoundingClientRect().bottom-a.getBoundingClientRect().bottom)[0]
}
// Where the bar has no MY, the person icon at the top of the phone opens it.
function tabs(phone:Element|null){
 const found=[...(bar(phone)?.querySelectorAll('button')||[])] as HTMLElement[]
 const my=found.some(b=>label(b)==='MY')?null:[...(phone?.querySelectorAll('[data-account=my]')||[])].find(b=>b.getClientRects().length)
 return my?[...found,my as HTMLElement]:found
}
const active=(phone:Element|null)=>{const b=tabs(phone).find(b=>b.matches('[aria-current=page],[aria-pressed=true]'));return b&&label(b)}
;(window as any).ratingTools={tabs,label,screens:screens.map((s:any)=>s.id)}

const theme=(t:Record<string,string>)=>Object.fromEntries(Object.entries(t).map(([k,v])=>['--ui-'+k.replace('onAccent','on-accent'),v])) as CSSProperties
function Phone({screen,scale}:{screen:any,scale:number}){
 const {app,v}=screen,spec=app.specs[v],Device=app.default
 return <div className="phone-wrap"><div className="fitbox" style={{width:390*scale,height:844*scale}}>
  <div style={{...theme(spec.theme),width:390,height:844,transform:'scale('+scale+')'}} className="phone ios" data-id={spec.id} data-part-viewport>
   <div className="system-bar" aria-hidden="true"><span>9:41</span><i/><div><Signal size={15} strokeWidth={3}/><Wifi size={15} strokeWidth={2.6}/><BatteryFull size={19}/></div></div>
   <div className="device-body"><Pref.Provider value={{os:'ios',selected:{},screenId:spec.id}}><Member app={app} v={v} trigger={0}><AppFrame app={app} v={v}><Device variant={v} os="ios" slot={Slot}/></AppFrame></Member></Pref.Provider></div>
   <div className="system-home"><div/></div>
  </div></div></div>
}

function Rate({who,leave}:{who:string[],leave:()=>void}){
 const [book,setBook]=useState<Book>(()=>read(who[0])),[ok,setOk]=useState(true)
 const [at,setAt]=useState(()=>Math.max(0,screens.findIndex((s:any)=>s.id===(new URLSearchParams(location.search).get('screen')||remember('at.'+who[0])))))
 const [now,setNow]=useState(''),[run,setRun]=useState(0),[auto,setAuto]=useState(()=>remember('auto')!=='off')
 const [msg,say]=useState(''),[size,setSize]=useState([innerWidth,innerHeight])
 const want=useRef(''),stage=useRef<HTMLDivElement>(null),all=useRef<HTMLDialogElement>(null),file=useRef<HTMLInputElement>(null)
 const screen=screens[at],done=useMemo(()=>[...known].filter(k=>book[k]?.grade).length,[book])
 const left=(s:any)=>s.tabs.filter((t:string)=>!book[id(s.id,t)]?.grade).length
 useEffect(()=>{const f=()=>setSize([innerWidth,innerHeight]);addEventListener('resize',f);return()=>removeEventListener('resize',f)},[])
 useEffect(()=>{if(!msg)return;const t=setTimeout(()=>say(''),6000);return()=>clearTimeout(t)},[msg])
 const save=(key:string,row:Row)=>{const next={...read(who[0]),...(ok?{}:book),[key]:{...book[key],...row}};setBook(next);setOk(write(who[0],next))}
 const phone=()=>stage.current?.querySelector('.phone')||null
 // Every visit starts from a fresh app, so a menu always opens in its first state.
 const show=(tab:string)=>{want.current=tab;setNow(tab);setRun(n=>n+1)}
 const move=(i:number)=>{const n=(i+screens.length)%screens.length;setAt(n);remember('at.'+who[0],screens[n].id);want.current='';setNow('');setRun(x=>x+1);all.current?.close()}
 useLayoutEffect(()=>{
  const tab=want.current;want.current=''
  const t=setTimeout(()=>{const p=phone(),first=active(p)||screen.tabs[0]
   if(!tab)return setNow(first)
   if(tab!==first)tabs(p).find(b=>label(b)===tab)?.click()},30)
  return()=>clearTimeout(t)
 },[run])
 // Follow the menu the rater opens inside the phone itself.
 const follow=(e:React.MouseEvent)=>{
  const b=(e.target as Element).closest('button')
  if(b&&tabs(phone()).includes(b)&&screen.tabs.includes(label(b)))return setNow(label(b))
  setTimeout(()=>{const p=phone();if(p?.querySelector('.mp-root,.journey-host'))return
   const on=active(p);if(on&&screen.tabs.includes(on))setNow(on)},80)
 }
 const grade=(tab:string,g:Grade)=>{
  const key=id(screen.id,tab),again=book[key]?.grade===g
  save(key,{grade:again?undefined:g})
  if(again||!auto||g==='수정 필요')return
  const i=screen.tabs.indexOf(tab),next=[...screen.tabs.slice(i+1),...screen.tabs.slice(0,i)].find((t:string)=>!book[id(screen.id,t)]?.grade)
  if(next)show(next)
 }
 const send=()=>{
  const ratings=screens.flatMap((s:any)=>s.tabs.map((tab:string,i:number)=>({screen:s.id,app:s.app.key,title:s.app.title,variant:s.letter,menu:tab,order:i,grade:book[id(s.id,tab)]?.grade||null,note:book[id(s.id,tab)]?.note||''})))
  const data={kind:'uipick-screen-rating',version:1,evaluator:{code:who[0],name:who[1]},savedAt:new Date().toISOString(),total,done,ratings}
  const a=document.createElement('a'),d=new Date(),p=(n:number)=>String(n).padStart(2,'0')
  a.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,1)],{type:'application/json'}))
  a.download=`화면평가_${who[0]}_${who[1]}_${p(d.getMonth()+1)}${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}.json`
  a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
  say(`${a.download} 파일을 저장했어요. 다운로드 폴더에서 찾아 정민에게 보내 주세요.`+(done<total?` 아직 ${total-done}개가 남았어요.`:''))
 }
 const load=async(f?:File)=>{
  if(!f)return
  try{
   const d=JSON.parse(await f.text())
   if(d.kind!=='uipick-screen-rating'||!Array.isArray(d.ratings))throw 0
   if(d.evaluator?.code!==who[0])return say(`${d.evaluator?.name||'다른 사람'}의 결과 파일이에요. ${who[1]}의 파일을 골라 주세요.`)
   const got=d.ratings.filter((r:any)=>known.has(id(r.screen,r.menu))&&(grades.includes(r.grade)||typeof r.note==='string'&&r.note))
   if(done&&!confirm(`파일에 있는 평가 ${got.length}개를 불러올까요? 같은 메뉴의 평가는 파일 내용으로 바뀌어요.`))return
   const next={...read(who[0])};for(const r of got)next[id(r.screen,r.menu)]={grade:grades.includes(r.grade)?r.grade:undefined,note:String(r.note||'').slice(0,300)}
   setBook(next);setOk(write(who[0],next));say(`평가 ${got.length}개를 불러왔어요.`)
  }catch{say('평가 결과 파일이 아니에요. 화면평가로 시작하는 파일을 골라 주세요.')}
 }
 const small=size[0]<820,scale=small?Math.min(.9,(size[0]-46)/390):Math.min(1,(size[1]-106)/860)
 const nextOpen=()=>{for(let i=1;i<=screens.length;i++){const n=(at+i)%screens.length;if(left(screens[n]))return move(n)}say('모든 화면을 평가했어요. 결과 저장을 눌러 주세요.')}
 return <main className="rate">
  <header><b>{who[0]} {who[1]}</b><button onClick={leave}>평가자 바꾸기</button>
   <div className="meter" role="progressbar" aria-label="평가 진행" aria-valuemax={total} aria-valuenow={done}><i style={{width:done/total*100+'%'}}/></div><span className="count">{done} / {total}</span>
   <button onClick={()=>all.current?.showModal()}><LayoutGrid size={16}/>전체 목록</button>
   <button onClick={()=>file.current?.click()}><FolderOpen size={16}/>불러오기</button><input ref={file} hidden type="file" accept=".json,application/json" onChange={e=>{load(e.target.files?.[0]);e.target.value=''}}/>
   <button className="main" onClick={send}><Download size={16}/>결과 저장</button></header>
  {!ok&&<p className="warn" role="alert">이 브라우저에는 자동 저장이 안 돼요. 창을 닫기 전에 결과 저장을 눌러 주세요.</p>}
  <div className="work">
   <div className="stage" ref={stage} onClickCapture={follow}><Phone key={screen.id+run} screen={screen} scale={scale}/></div>
   <section className="side">
    <div className="title"><h1>{screen.app.title} <em>{screen.letter}</em></h1><span>{at+1} / {screens.length}</span></div>
    <div className="abc">{[0,1,2].map(v=>{const i=at-screen.v+v;return <button key={v} aria-pressed={v===screen.v} onClick={()=>move(i)}>{'ABC'[v]}{!left(screens[i])&&' ✓'}</button>})}<button onClick={()=>now?show(now):setRun(n=>n+1)}><RotateCcw size={15}/>처음 상태로</button></div>
    <div className="rows">{screen.tabs.map((tab:string)=>{const r=book[id(screen.id,tab)]||{}
     return <div className={'row'+(tab===now?' on':'')} key={tab}><button className="menu" aria-current={tab===now||undefined} onClick={()=>show(tab)}>{tab}</button>
      <div role="group" aria-label={tab+' 평가'}>{grades.map((g,i)=><button key={g} className={'g'+i} aria-pressed={r.grade===g} onClick={()=>grade(tab,g)}>{g}</button>)}</div>
      {(r.grade==='수정 필요'||r.note)&&<input aria-label={tab+' 고칠 점'} maxLength={300} placeholder="고칠 점 (안 적어도 돼요)" value={r.note||''} onChange={e=>save(id(screen.id,tab),{note:e.target.value})}/>}</div>})}</div>
    <label className="auto"><input type="checkbox" checked={auto} onChange={e=>{setAuto(e.target.checked);remember('auto',e.target.checked?'on':'off')}}/>좋음이나 별로를 누르면 다음 메뉴로 이동</label>
    <div className="step"><button onClick={()=>move(at-1)}><ChevronLeft size={18}/>이전</button><button className="main" onClick={()=>move(at+1)}>다음 화면<ChevronRight size={18}/></button></div>
    <button className="skip" onClick={nextOpen}>평가 안 한 화면으로 가기</button>
   </section>
  </div>
  <dialog ref={all} className="all" onClick={e=>{if(e.target===e.currentTarget)all.current?.close()}}><div><h2>전체 목록</h2><button aria-label="닫기" onClick={()=>all.current?.close()}><X size={20}/></button></div>
   <ul>{entries.map((a:any,n:number)=><li key={a.key}><span>{a.title}</span>{[0,1,2].map(v=>{const s=screens[n*3+v],l=left(s);return <button key={v} className={!l?'full':l<s.tabs.length?'part':''} aria-label={s.name+(l?` ${l}개 남음`:' 완료')} onClick={()=>move(n*3+v)}>{'ABC'[v]}</button>})}</li>)}</ul></dialog>
  {msg&&<p className="toast" role="status">{msg}</p>}
 </main>
}
function Start(){
 const [who,set]=useState<string[]|undefined>(()=>people.find(p=>p[0]===(new URLSearchParams(location.search).get('who')||'')))
 if(who)return <Rate key={who[0]} who={who} leave={()=>set(undefined)}/>
 return <main className="who"><h1>누가 평가하나요?</h1><p>화면 {screens.length}개의 메뉴를 하나씩 보고 디자인을 평가해요. 평가는 이 브라우저에 자동으로 저장되고, 언제든 이어서 할 수 있어요.</p>
  <div>{people.map(p=>{const n=Object.entries(read(p[0])).filter(([k,r])=>known.has(k)&&r.grade).length;return <button key={p[0]} onClick={()=>set(p)}><b>{p[0]}</b>{p[1]}<small>{n?`${n}개 평가함`:'시작 전'}</small></button>})}</div></main>
}
createRoot(document.getElementById('root')!).render(<Start/>)
