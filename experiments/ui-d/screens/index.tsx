import {useState,useLayoutEffect,useEffect,useRef,type Ref,type CSSProperties} from 'react'
import {createRoot} from 'react-dom/client'
import {entries, Part} from 'studio:registry'
import {Pref,Slot,Families,list} from './parts'
import {EditPanel} from './EditPanel'
import {shapeValue,type Look} from './styling'
import {portableDefaults} from './portable'
import {unpack,sampleInfo} from './assembly'
import {Interview} from './Interview'
import {MessageSquareText} from 'lucide-react'
import {Wifi,Signal,BatteryFull,RotateCcw,ChevronDown,ChevronLeft,ChevronRight,ArrowLeft,Columns3,Maximize2,SlidersHorizontal,Bookmark,X,MousePointer2,LayoutGrid,Link2,Search,Check} from 'lucide-react'
import './styles.css'
import {SceneMenu} from './SceneMenu'
import {scenes} from './stories'
import type {OpenPart} from './Member'
import type {SceneRequest} from './account'
import {AppFrame} from './AppNav'
import {Member} from './Member'
import {Play,LogIn} from 'lucide-react'

const apps=entries.map(({key,title,prompt,features,specs})=>({key,title,prompt,features,variants:specs.map((s:any)=>s.id)}))
const screens=entries.flatMap(app=>app.specs.map((s:any)=>({...s,appId:app.key,prompt:app.prompt,target:['iOS','Android'],features:app.features,status:'test-only',commonSteps:['스플래시','앱 소개','소셜 로그인 체험·게스트','마이페이지','프로필 편집','알림','설정','개인정보 관리','도움말','로그아웃']})))
const slots=screens.flatMap(s=>(Families[s.appId]||[]).map(family=>{
 const p=list(family)[0];return {screenId:s.id,slotId:s.id+'-'+family,family,partId:p.id,baseId:p.baseId}
}))
;(window as any).library={version:1,apps,screens,slots,parts:Part?'team':'local'}
const portable=portableDefaults(),namespace=portable?.scope||'studio4'
const params=new URLSearchParams(location.search), match=screens.find(s=>s.id===(location.hash.slice(1)||(!params.has('app')?portable?.id:''))), project=match?.appId||(apps.find(a=>a.key===location.hash.slice(1))?.key)||params.get('app')||''
const get=(k:string,d:any)=>{try{return JSON.parse(localStorage.getItem(namespace+'.'+k)||'null')??d}catch{return d}}
const put=(k:string,d:any)=>{try{localStorage.setItem(namespace+'.'+k,JSON.stringify(d))}catch{}}
type BriefInput={request:string,reason:string,home:string,notes?:string[]}
const storageKey=namespace+'.tabRequests'
function readBriefs():Record<string,BriefInput>{
 try{
  const data=JSON.parse(sessionStorage.getItem(storageKey)||'{}')
  return Object.fromEntries(Object.entries(data).filter(([key,item])=>{
   const row=item as BriefInput
   return apps.some(a=>a.key===key)&&row&&typeof row.request==='string'&&typeof row.reason==='string'&&typeof row.home==='string'&&(!row.notes||Array.isArray(row.notes)&&row.notes.every(n=>typeof n==='string'))
  })) as Record<string,BriefInput>
 }catch{return {}}
}
const previews:Record<string,string>=(window as any).homeShots||{}
const fallback=entries[0].key
const initial=apps.find(a=>a.key===(project||get('app','')))?.key||fallback
const theme=(t:Record<string,string>)=>Object.fromEntries(Object.entries(t).map(([k,v])=>['--ui-'+k.replace('onAccent','on-accent'),v])) as CSSProperties
function Phone({app,index,os,scale,w,h,settings,trigger,request,partRef}:{partRef?:Ref<OpenPart>,request?:SceneRequest,app:any,index:number,os:string,scale:number,w:number,h:number,settings:any,trigger:number}){
 const spec=app.specs[index],Device=app.default,ios=os==='ios'
 return <div className="fitbox" style={{width:w*scale,height:h*scale}}>
  <div style={{...theme({...spec.theme,radius:shapeValue(settings.shape)||spec.theme.radius}),width:w,height:h,transform:'scale('+scale+')'}} className={'phone '+os} data-id={spec.id} data-part-viewport data-button-size={settings.buttonSize}>
   <div className="system-bar" aria-hidden="true"><span>9:41</span><i/><div><Signal size={15} strokeWidth={3}/><Wifi size={15} strokeWidth={2.6}/><BatteryFull size={19}/></div></div>
   <div className="device-body"><Pref.Provider value={{os,selected:settings,screenId:spec.id}}><Member partRef={partRef} app={app} v={index} trigger={trigger} request={request}><AppFrame app={app} v={index}><Device variant={index} os={os} slot={Slot}/></AppFrame></Member></Pref.Provider></div>
   <div className="system-home"><div/></div>
  </div>
 </div>
}
function App(){
 const partRef=useRef<OpenPart|null>(null)
 const [explore,browse]=useState(false),[word,search]=useState(''),[copied,mark]=useState('')
 const gallery=useRef<HTMLDialogElement>(null)
 function menu(){search('');browse(true);gallery.current?.showModal()}
 async function share(key:string,identifier=''){
  const u=new URL(location.protocol==='file:'?'https://uipick-studio-gallery.sacred-boot-1908.chatgpt.site':location.origin+location.pathname)
  u.hash=identifier||key
  const device:Element|null=(active.current&&document.querySelector('.stage-wrap:not([hidden]) .phone[data-id="'+active.current+'"] .device-body'))||document.querySelector('.stage-wrap:not([hidden]) .device-body')
   const stage=device?.querySelector<HTMLElement>('[data-story]')?.dataset.story||device?.querySelector<HTMLElement>('[data-view]')?.dataset.view
   if(stage&&stage!=='login'&&stage!=='intro'&&Object.hasOwn(scenes,stage))u.searchParams.set('screen',stage)
   else if(device?.querySelector('.auth-page'))u.searchParams.set('login','1')
   else if(device?.querySelector('.start-view,.op-launch'))u.searchParams.set('start','1')
   if(os==='android')u.searchParams.set('os','android')
  try{await navigator.clipboard.writeText(u.href);mark(identifier||key);setTimeout(()=>mark(''),2100)}
  catch{window.prompt('복사할 주소',u.href)}
 }
 const initialScene=params.get('screen')||''
 const [requests,queue]=useState<Record<string,SceneRequest>>(()=>Object.hasOwn(scenes,initialScene)?{[initial]:{id:initialScene,serial:1}}:{})
 const [appkey,setApp]=useState<string>(initial),[visited,visit]=useState([initial]),[one,focus]=useState<number>(match?apps.find(a=>a.key===initial)!.variants.indexOf(match.id):-1)
 const [intake,interview]=useState(false)
 const [briefs,assign]=useState<Record<string,BriefInput>>(readBriefs)
 const [viewport,resize]=useState([window.innerWidth,window.innerHeight]),[os,device]=useState(params.get('os')||get('os',portable?.os||'ios'))
 const [edit,toggle]=useState(false),[blind,hide]=useState(params.has('blind')),[prefs,set]=useState<any>(get('styles',portable?.styles||{})),[fav,choose]=useState<any>(get('picks',{})),[locks,lock]=useState<any>(get('locks',portable?.locks||{})),[history,remember]=useState<Record<string,{key:string,prev?:string}[]>>({}),[reset,restart]=useState<Record<string,number>>({}),[run,launch]=useState<Record<string,number>>(()=>params.has('login')||params.has('start')?Object.fromEntries(apps.find(a=>a.key===initial)!.variants.map((id:string)=>[id,params.has('login')?-1:1])):match&&!params.has('board')&&!params.has('id')&&location.protocol!=='file:'?{[match.id]:1}:{})
 const app=entries.find(a=>a.key===appkey),index=entries.indexOf(app),small=viewport[0]<850, solo=small||one>=0
 const visible=one<0?0:one,sid=app.specs[visible].id, active=useRef(sid)
 const w=Number(params.get('w'))||(os==='ios'?390:360),h=Number(params.get('h'))||(os==='ios'?844:800)
 const full=params.has('board')
 const scale=full?1:Math.max(.27,Math.min(1.1,(viewport[0]-(solo? (edit&&!small?350:36):154))/(w*(solo?1:3)),(viewport[1]-(small?edit?Math.min(viewport[1]*.46,440)+152:181:202))/h))
 useLayoutEffect(()=>{const fn=()=>resize([innerWidth,innerHeight]);window.addEventListener('resize',fn);return()=>window.removeEventListener('resize',fn)},[])
 function jump(id:string,key=appkey){
  if(id==='home'&&key===appkey)restart(prev=>({...prev,...Object.fromEntries(apps.find(a=>a.key===key)!.variants.map((id:string)=>[id,(prev[id]||0)+1]))}))
  queue(previous=>({...previous,[key]:{id,serial:(previous[key]?.serial||0)+1}}))
  toggle(false)
  const url=new URL(location.href)
  url.searchParams.delete('login');url.searchParams.delete('start')
  if(id==='home')url.searchParams.delete('screen');else url.searchParams.set('screen',id)
  window.history.replaceState(null,'',url.href)
 }
 function switchApp(key:string,variant=-1){
 const preserve=new URLSearchParams(location.search).get('screen')
 if(preserve&&Object.hasOwn(scenes,preserve))jump(preserve,key)
 else if(requests[key])jump('home',key)
 else if(params.has('login')||params.has('start'))launch(last=>({...last,...Object.fromEntries(apps.find(a=>a.key===key)!.variants.map((id:string)=>[id,(params.has('login')?-1:1)*(Math.abs(last[id]||0)+1)]))}))
 const variants=apps.find(a=>a.key===key)!.variants
 setApp(key);visit(v=>Array.from(new Set([...v,key])));focus(variant);toggle(false);put('app',key)
 active.current=variants[variant]||variants[0]
 window.history.replaceState(null,'',location.pathname+location.search+'#'+(variants[variant]||key))
 }
 useEffect(()=>{
  function followSharedLink(){
   const tag=location.hash.slice(1)
   const target=apps.find(a=>a.key===tag||a.variants.includes(tag))
   if(!target)return
   gallery.current?.close()
   interview(false)
   const variant=target.variants.indexOf(tag)
   if(target.key===appkey)pick(variant)
   else switchApp(target.key,variant)
  }
  window.addEventListener('hashchange',followSharedLink)
  return()=>window.removeEventListener('hashchange',followSharedLink)
 })
 function pick(i:number){focus(i);toggle(false);const id=app.specs[i]?.id;active.current=id||app.specs[0].id;window.history.replaceState(null,'',location.pathname+location.search+('#'+(id||appkey)))}
 function save(i:number){const f={...fav,[appkey]:fav[appkey]===i?null:i};choose(f);put('picks',f)}
 function back(){const screen=document.querySelector('.phone[data-id="'+(solo?sid:active.current)+'"]')
  const welcome=screen?.querySelector<HTMLElement>('.start-view [data-go=signin]');if(welcome){welcome.closest('.start-view')?.dispatchEvent(new Event('skipIntro'));return}
  const buttons=screen?.querySelectorAll<HTMLElement>('[data-qa=back]');if(buttons?.length)buttons[buttons.length-1].click();else if(one>=0)pick(-1)}
 useEffect(()=>{function onKey(e:KeyboardEvent){if(explore||intake||document.querySelector('dialog[open]'))return;if(e.key==='Escape' || (os==='android'&&e.key==='Backspace'&&!(e.target as Element)?.closest('input,textarea,[contenteditable]'))){if(e.defaultPrevented)return;e.preventDefault();if(edit)toggle(false);else back()}}
 window.addEventListener('keydown',onKey);return()=>window.removeEventListener('keydown',onKey)})
 const locked=(key:string)=>!!locks[sid+(['kitPos','kitStyle','kitMain','kitWidget','kitChart','kitBoard'].includes(key)?'kit':key)]
 const look:Look=prefs[sid]||{}
 const steps=history[sid]||[],previous=steps.at(-1)
 const canUndo=!!previous&&!locked(previous.key)
 function rememberChange(key:string,id?:string){
  const next={...prefs,[sid]:{...look,[key]:id}}
  set(next);put('styles',next)
 }
 function swap(key:string,id:string){
  if(locked(key)||id===look[key])return
  remember(h=>({...h,[sid]:[...steps.slice(-29),{key,prev:look[key]}]}))
  rememberChange(key,id)
 }
 function undo(){
  if(!previous||!canUndo)return
  rememberChange(previous.key,previous.prev)
  remember(h=>({...h,[sid]:steps.slice(0,-1)}))
 }
 function lockField(key:string,on:boolean){
  const n={...locks,[sid+key]:on}
  lock(n);put('locks',n)
 }
 function recommended(key:string,v:number,request:string,reason:string,notes?:string[],kit?:string){
  const first=apps.find(a=>a.key===key)
  if(!first)return
  if(kit){
   const updated={...prefs},changes={...history}
   for(const id of (v<0?first.variants:[first.variants[v]])){
    if(locks[id+'kit'])continue
    const old=prefs[id]?.kit||'', retained=unpack(old)
    const additions=unpack(kit).filter(k=>!sampleInfo(k)||!retained.some(other=>sampleInfo(other)?.actions[0]===sampleInfo(k)?.actions[0]))
    const value=unpack(old+','+additions.join()).join()
    if(value===old)continue
    updated[id]={...prefs[id],kit:value}
    changes[id]=[...(history[id]||[]).slice(-29),{key:'kit',prev:old}]
   }
   set(updated);put('styles',updated);remember(changes)
  }
  const next={...briefs,[key]:{request,reason,notes,home:first.variants[v]||''}}
  assign(next)
  try{sessionStorage.setItem(storageKey,JSON.stringify(next))}
  catch{try{sessionStorage.removeItem(storageKey)}catch{}}

  interview(false)
  setApp(key);visit(a=>Array.from(new Set([...a,key])));focus(v);toggle(false);put('app',key)
  active.current=first.variants[Math.max(0,v)]
  jump('home',key)
  const u=new URL(location.href)
  u.hash=v<0?key:first.variants[v]
  u.searchParams.delete('id');u.searchParams.delete('app')
  window.history.replaceState(null,'',u.href)
 }
 const top=<header className="studiohead"><div className="studio-brand"><div className="studio-logo"><b><MousePointer2 fill="white" size={19}/></b>UI PICK</div><button className="studio-browse" data-browse onClick={menu} title="전체 앱 보기" aria-label="전체 앱 보기"><LayoutGrid size={16}/><span>전체 앱 {apps.length}</span></button><button className="intake-open" aria-label="말로 앱 찾기" title="말로 앱 찾기" onClick={()=>interview(true)}><MessageSquareText size={16}/><span>말로 앱 찾기</span></button><SceneMenu current={requests[appkey]?.id||'home'} app={app} pick={id=>jump(id)}/></div>
 <div className="ui-project"><button aria-label="이전 앱" onClick={()=>switchApp(entries[(index-1+entries.length)%entries.length].key)}><ChevronLeft/></button><label><select aria-label="앱 선택" id="project" value={appkey} onChange={e=>switchApp(e.target.value)}>{apps.map(a=><option key={a.key} value={a.key}>{a.title}</option>)}</select><ChevronDown size={15}/></label><button aria-label="다음 앱" onClick={()=>switchApp(entries[(index+1)%entries.length].key)}><ChevronRight/></button></div>
 <div className="studio-share">{location.protocol!=='file:'&&<button data-share onClick={()=>share(appkey,solo?sid:'')} title={solo?'이 시안 링크 복사':'이 앱 비교 링크 복사'} aria-label="링크 복사">{copied?<Check size={16}/>:<Link2 size={17}/>}<span>{copied?'복사 완료':'링크 복사'}</span></button>}<div className="ui-switch">{['ios','android'].map((key,i)=><button key={key} aria-pressed={os===key} onClick={()=>{device(key);put('os',key)}}>{i?'Android':'iOS'}</button>)}</div></div></header>
 return <main data-key={appkey} className={'studio'+(full?' board':'')+(small?' narrow':'')+(edit?' editing':'')}>
 {top}
 <dialog ref={gallery} onClose={()=>browse(false)} className="studio-gallery" onClick={e=>{if(e.currentTarget===e.target)gallery.current?.close()}}>
 {explore&&<div><div className="sg-head"><div><b>전체 앱</b><span>홈 시안 {screens.length}개</span></div><label><Search size={18}/><input type="search" placeholder="앱이나 기능 찾기" value={word} onChange={e=>search(e.target.value)}/></label><button aria-label="전체 앱 닫기" onClick={()=>gallery.current?.close()}><X size={20}/></button></div>
 <div className="sg-content">{apps.filter(a=>[a.title,a.prompt,...a.features].join('').replaceAll(' ','').includes(word.trim().replaceAll(' ',''))).map(a=>
 <button className="sg-card" onClick={()=>{switchApp(a.key);gallery.current?.close()}} key={a.key}>
 {previews[a.key]?<img alt="" src={previews[a.key]} loading="lazy"/>:<span className="sg-colors">{screens.filter(s=>s.appId===a.key).map(s=><i key={s.id} style={{background:s.theme.accent}}/>)}</span>}
 <span><strong>{a.title}</strong><small>{a.features.join(' · ')}</small></span></button>)}<div className="sg-no">검색된 앱이 없어요. 다른 단어를 입력해 보세요.</div></div>
 </div>}</dialog>
  <div className="ui-tools"><div className="ui-mode">{!small&&<button onClick={()=>pick(-1)} aria-pressed={!solo}><Columns3 size={15}/>세 안 비교</button>}{app.specs.map((s:any,i:number)=><button key={i} onClick={()=>pick(i)} aria-pressed={solo&&visible===i}>{'ABC'[i]}{!blind&&solo&&!small?' · '+s.title:''}</button>)}</div>
 {!small&&!solo&&<div className="studio-note">{blind?'세 화면에서 어떤 행동을 먼저 하게 되나요?':app.features.join('   ·   ')}</div>}
 <div className="ui-actions">{!small&&!solo&&<button className="open-compare" onClick={()=>launch(old=>({...old,...Object.fromEntries(app.specs.map((s:any)=>[s.id,Math.abs(old[s.id]||0)+1]))}))}><Play size={14} fill="currentColor"/>시작 화면 비교</button>}<button className="show-login" aria-label={solo?'로그인 화면 열기':'로그인 화면 비교'} onClick={()=>launch(old=>({...old,...Object.fromEntries(app.specs.map((s:any)=>[s.id,-Math.abs(old[s.id]||0)-1]))}))}><LogIn size={15}/>{solo?'로그인':'로그인 비교'}</button>{os==='android'&&<button onClick={back} title="마지막으로 누른 앱에서 뒤로"><ArrowLeft size={16}/>뒤로</button>}
 <button aria-pressed={blind} onClick={()=>hide(!blind)} aria-label={blind?"이름 보기":"이름 가리기"}><span className="ui-extra-label">이름 </span>{blind?"보기":"가리기"}</button>
 <button aria-pressed={edit} aria-label="요소 바꾸기" onClick={()=>{if(!solo)focus(Math.max(0,app.specs.findIndex((s:any)=>s.id===active.current)));toggle(!edit)}}><SlidersHorizontal size={15}/>요소<span className="ui-extra-label"> 바꾸기</span></button></div></div>
 <section className="showcase">{entries.filter(a=>visited.includes(a.key)).flatMap(a=>a.specs.map((s:any,i:number)=>
 <article key={s.id} hidden={a.key!==appkey||(solo&&i!==visible)} className="stage-wrap" onPointerDownCapture={()=>active.current=s.id} onFocusCapture={()=>active.current=s.id}>
  <div className="phone-wrap"><Phone partRef={edit&&sid===s.id?partRef:undefined} key={reset[s.id]||0} app={a} index={i} trigger={run[s.id]||0} request={requests[a.key]} scale={scale} w={w} h={h} os={os} settings={prefs[s.id]||{}}/></div>
  <div className="ui-caption"><button className="ui-title" onClick={()=>pick(solo?-1:i)}><b>{'ABC'[i]}</b>{blind?'시안 '+(i+1):s.title}</button>
  <div><button className="try-app" title="처음부터 실행" aria-label={s.title+' 처음부터 실행'} onClick={()=>{active.current=s.id;launch(l=>({...l,[s.id]:Math.abs(l[s.id]||0)+1}))}}><Play size={12} fill="currentColor"/><span>앱 시작</span></button><button title="체험 초기화" aria-label={s.title+' 체험 초기화'} onClick={()=>restart({...reset,[s.id]:(reset[s.id]||0)+1})}><RotateCcw size={15}/></button>
  {!small&&<button onClick={()=>pick(solo?-1:i)} title={solo?'전체 비교':'크게 보기'}>{solo?<Columns3 size={16}/>:<Maximize2 size={16}/>}</button>}
  <button onClick={()=>save(i)} title="내 선택 저장" aria-pressed={fav[appkey]===i}><Bookmark size={17} fill={fav[appkey]===i?'currentColor':'none'}/></button></div></div>
 </article>))}</section>
 {edit&&<EditPanel reveal={key=>partRef.current?partRef.current(key):'앱이 열리면 다시 시도해 주세요.'} key={sid} app={app} v={visible} os={os} input={briefs[appkey]?{request:briefs[appkey].request,notes:briefs[appkey].notes,reason:briefs[appkey].home===sid?briefs[appkey].reason:''}:undefined} look={look} locked={locked} change={swap} undo={undo} canUndo={canUndo} lock={lockField} close={()=>toggle(false)}/>}
 {intake&&<Interview apps={entries} previews={previews} onSelect={recommended} onClose={()=>interview(false)}/>}
 </main>
}
createRoot(document.getElementById('root')!).render(<App/>)
