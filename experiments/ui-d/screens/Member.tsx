import {Journey} from './Journeys'
import {stages,groups} from './stories'
import {FlowContext} from './account'
import {HomeKit} from './HomeKit'
import {routes,settingLinks} from './member-routes'
import {type Memory} from './flow-memory'
import './extensions.css'
import {PayContext,type Charge,type SceneRequest} from './account'
import {SettingsPart,settings} from 'studio:registry'
import {useContext,useImperativeHandle,type Ref} from 'react'
import {Pref} from './parts'
import {useState,useEffect,useLayoutEffect,useRef,type ReactNode,type CSSProperties} from 'react'
import {UserRound,Settings2,ArrowLeft,ArrowRight,ChevronRight,Check,Bell,ShieldCheck,LifeBuoy,House,LogOut,LogIn,Pencil,Trash2,Flower2,Shell,Sparkles,Cat,Sun,Cherry,CheckCheck,BellRing} from 'lucide-react'
import {Login,labels,loginKind,type Method} from './Login'
import {Opening} from './Opening'
import {Welcome} from './Welcome'
import {AccountContext,FirstChoice,OnboardingAlt} from './account'
import {identity} from './identity'
import './member.css'
type Mode='journey'|'home'|'splash'|'intro'|'login'|'signup'|'my'|'edit'|'inbox'|'settings'|'privacy'|'help'|'clear'|'logout'
type User={method?:Method,previous?:Method,name:string,avatar:number,notify:boolean,tips:boolean,masked:boolean,read:boolean,gentle:boolean,guest:boolean}
const initial:User={name:'여름',avatar:0,notify:true,tips:false,masked:true,read:false,gentle:false,guest:true}
const avs=[Sun,Shell,Cherry,Cat,Flower2,Sparkles]
const captions=['햇살','조개','체리','고양이','꽃','별빛']
const text:Record<Mode,string>={journey:'추가 화면',home:'홈',signup:'내 프로필 만들기',splash:'시작 화면',intro:'둘러보기',login:'로그인',my:'마이페이지',edit:'프로필 편집',inbox:'알림',settings:'설정',privacy:'개인정보 관리',help:'도움말',clear:'내 정보 초기화',logout:'로그아웃'}
const validName=(n:string)=>!!n.trim()&&Array.from(n.trim()).length<=16
function read(key:string){
 try{const item=JSON.parse(localStorage.getItem(key)||'null');return item&&typeof item.name==='string'&&validName(item.name)&&avs[item.avatar]?{...initial,...item} as User:{...initial}}catch{return {...initial}}
}
function Toggle({label,checked,change}:{label:string,checked:boolean,change:()=>void}){
 return <button className="mp-toggle" role="switch" aria-label={label} aria-checked={checked} onClick={change}><span>{label}</span><i/></button>
}
function Action({icon:Icon,label,go,id,note}:{icon:typeof Sun,label:string,go:()=>void,id:string,note?:string}){
 return <button className="mp-link" data-go={id} onClick={go}><Icon size={20}/><span>{label}</span>{note&&<small>{note}</small>}<ChevronRight size={17}/></button>
}
function Mark({icon:Icon,shape}:{icon:typeof Sun,shape:number}){
 return <div className={'mp-mark mp-stamp'+shape}><span/><span/><span/><span/><i><Icon size={52} strokeWidth={1.65}/></i></div>
}
const lum=(c:string)=>{const rgb=c.slice(1).match(/.{2}/g)?.map(x=>Number.parseInt(x,16)/255)??[1,1,1];return rgb.reduce((sum,n,i)=>sum+[.2126,.7152,.0722][i]*(n<=.04045?n/12.92:((n+.055)/1.055)**2.4),0)}
function legible(a:string,b:string){return (Math.max(lum(a),lum(b))+.05)/(Math.min(lum(a),lum(b))+.05)>4.47}
export type OpenPart=(key:string)=>string|undefined
export function Member({app,v,trigger,children,request,partRef}:{partRef?:Ref<OpenPart>,app:any,v:number,trigger:number,children:ReactNode,request?:SceneRequest}){
 const spec=app.specs[v],id=spec.id,storage='uipick.member1.'+id
 const {Icon,brand,line,record,alert,guide,cover,shape}=identity(app.key,v)
 const {selected}=useContext(Pref)
 const setting=settings.find(x=>x.id===selected.notice)
 const [user,apply]=useState<User>(()=>read(storage)),[draft,edit]=useState<User>(user)
 const [trail,move]=useState<Mode[]>(()=>trigger<0?['intro','login']:trigger?['splash']:[]),at:Mode=trail.at(-1)||'home'
 const [scenario,select]=useState({id:'plans',n:0,live:false,subject:''})
 const saved=useRef<Memory>({})
 const activeProfile=useRef(false)
 const prefs=saved.current.security?.psPrefs
 useLayoutEffect(()=>{
   const el=panel.current?.closest('.device-body')??launchRef.current?.closest('.device-body')
   if(!el)return
   el.classList.toggle('less-motion',user.gentle)
   el.classList.toggle('bold-view',!!prefs?.contrast)
   el.setAttribute('data-copy-size',String(prefs?.textSize??1))
   const night=prefs?.themeMode===1
   el.classList.toggle('night-view',night)
   el.classList.toggle('day-view',prefs?.themeMode===0)
 },[at,user.gentle,prefs])
 const caller=useRef<HTMLElement|null>(null)
 const resume=useRef(0)
 const [charge,pay]=useState<Charge>()
 const open=(id:string,order?:Charge,keep=false,subject='',live=false)=>{
   if(live){
    caller.current=document.activeElement as HTMLElement
    resume.current=panel.current?.scrollTop||0
   }
   pay(order);select(prev=>({id,n:prev.n+1,live,subject}));banner('');move(t=>keep?[...t,'journey']:['journey'])
 }
 const begin=(id:string,subject='')=>{activeProfile.current=false;open(id,undefined,true,subject,true)}
 // Jump from the editor only when there is no active form or transaction to discard.
 useImperativeHandle(partRef,()=>key=>{
   if(!['home','my','settings','help'].includes(at))return '진행 중인 화면을 먼저 마치거나 뒤로 돌아가 주세요.'
   if(key==='notice'){
    if(at!=='settings')move(t=>[...t,'settings'])
    return
   }
   if(key==='sort'){
    const search=document.querySelector<HTMLButtonElement>('.phone[data-id="'+id+'"] [data-nav-key="search"]')
    if(at!=='home'||!search?.offsetWidth||search.closest('[inert]'))return '앱 홈에서 검색을 열 수 있어요. 현재 화면에서 뒤로 돌아가 주세요.'
    search.click()
    return
   }
   const target=({multi:'prefs',list:'help',week:'agenda',profile:'teamSpace'} as Record<string,string>)[key]
   if(!target||(['week','profile'].includes(key)&&!routes[app.key]?.[target]))return '이 앱에서는 열 수 없는 항목이에요.'
   begin(target)
   return
 })
 const finishFlow=()=>{
   if(activeProfile.current&&scenario.id==='terms'){move(['my']);activeProfile.current=false}else back()
   if(scenario.live)requestAnimationFrame(()=>{
     if(panel.current)panel.current.scrollTop=resume.current
     if(caller.current?.isConnected)caller.current.focus({preventScroll:true})
   })
 }
 const [choice,adjust]=useState<number|null>(null)
 const [warn,banner]=useState(''),[recordBtn,bind]=useState<HTMLButtonElement|null>(null)
 const [local,storageOk]=useState(true)
 const prev=useRef(trigger),panel=useRef<HTMLElement>(null),launchRef=useRef<HTMLElement|null>(null)
 const change=(delta:Partial<User>)=>{
  const next={...user,...delta};apply(next)
  try{localStorage.setItem(storage,JSON.stringify(next));storageOk(true)}catch{storageOk(false)}
 }
 const go=(mode:Mode)=>{banner('');if(mode==='edit')edit(user);if(mode==='signup')edit({...initial,name:''});if(mode==='inbox')change({read:true});move(x=>[...x,mode])}
 const home=()=>{move([]);banner('')}
 const back=()=>{move(t=>t.slice(0,-1));banner('')}
 const enter=(b:HTMLButtonElement)=>{ launchRef.current=b;const device=b.closest('.device-body')
  bind((device?.querySelector<HTMLButtonElement>('[data-my-record]:not(:disabled)')||null));move(['my'])}
 const openRecord=()=>{home();requestAnimationFrame(()=>recordBtn?.click())}
 useEffect(()=>{if(prev.current!==trigger){prev.current=trigger;move(trigger<0?['intro','login']:['splash']);banner('')}},[trigger])
 useLayoutEffect(()=>{
  if(!request)return
  if(stages[request.id])open(request.id)
  else if(request.id==='login')move(['intro','login'])
  else if(request.id==='edit'||request.id==='signup'){edit(user);move([request.id==='edit'?'my':'login',request.id])}
  else if(request.id==='settings'||request.id==='privacy'||request.id==='clear'||request.id==='logout')move(['my',request.id])
  else move(request.id==='home'?[]:[request.id as Mode])
  banner('')
 },[request])
 useEffect(()=>{if(at!=='splash')return;if(app.key==='tide')adjust(v===1?1:v===2?73:null);const t=setTimeout(()=>move(['intro']),950);return()=>clearTimeout(t)},[at])
 useLayoutEffect(()=>{
  const el=panel.current
  if(el){el.scrollTop=0;if(!el.closest('[hidden]'))el.focus({preventScroll:true})}
  else if(launchRef.current){launchRef.current.focus?.({preventScroll:true});launchRef.current=null}
 },[at])
 const Avatar=avs[user.avatar],signed=!user.guest
 const guest=()=>{change({guest:true});home()}
 const signIn=(method:Method)=>{
  change({guest:false,method,previous:method})
  home()
 }
 const requireChoice=!signed&&loginKind(app.key,v)!=='trial'
 const welcomeEnter=()=>requireChoice?go('login'):home()
 const email=user.method==='phone'?'010 •••• 0420':user.masked?'su••••@example.com':'summer@example.com'
 const methodName=signed&&user.method&&Object.hasOwn(labels,user.method)?labels[user.method]:''
 useEffect(()=>{
  if(at!=='intro')return
  const el=panel.current
  el?.addEventListener('skipIntro',home)
  return ()=>el?.removeEventListener('skipIntro',home)
 },[at])
 const erase=()=>{saved.current={};try{localStorage.removeItem(storage)}catch{}apply({...initial});edit({...initial});banner('');move(['intro'])}
 const coded=!!(window as any).detailArt?.[app.key+v]
 const t=spec.theme
 const bg=legible(t.ink,t.bg)?t.bg:t.surface
 const ink=legible(t.ink,bg)?t.ink:lum(bg)>.2?'#111111':'#ffffff'
 const active=legible(t.accent,bg)&&legible(t.accent,t.surface)?t.accent:ink
 const style={'--mbg':bg,'--mink':ink,'--mactive':active,'--mton':legible(t.accent,t.onAccent)?t.onAccent:lum(t.accent)>.179?'#121212':'#fff'} as CSSProperties
 const avatar=(big=false)=> <span className={'mp-avatar'+(big?' mp-large':'')}><Avatar strokeWidth={1.45}/></span>
 const profile=<button className="mp-prof" data-go="edit" onClick={()=>go('edit')}>
 {avatar()}<span><b>{signed?user.name:'게스트'}</b><small>{signed?((methodName?methodName+' · ':'')+email):'이 기기에서만 체험 중'}</small></span><i><Pencil size={15}/></i></button>
 const activity=<button className="mp-pass" data-go="record" onClick={openRecord}><span><Icon size={23}/>{record}</span><span>열기 <ArrowRight size={17}/></span></button>
 const title=<header className="mp-head"><button data-qa="back" aria-label="이전 화면" onClick={back}><ArrowLeft size={22}/></button><b>{at==='my'?brand:text[at]}</b>{at==='my'?<button onClick={()=>go('settings')} data-go="settings" aria-label="설정"><Settings2 size={21}/></button>:<button onClick={home} data-go="home" aria-label="홈으로"><House size={19}/></button>}</header>
 const inApp=at!=='home'
 useLayoutEffect(()=>{const el=panel.current?.previousElementSibling as HTMLElement|null
 if(!el)return
 el.inert=true
 return()=>{el.inert=false}
 },[inApp,at])
 const splash=at==='splash', intro=at==='intro', login=at==='login'
 const alias=signed?user.name:'게스트'
 const skin=(app.key.length+v+2)%3
 const hasNew=user.notify&&!user.read
 const links=(list:Record<string,string>,quick=false)=><div className={quick?'mp-tools':'mp-bucket'}>{Object.entries(list).map(([id,label])=>{
  const source=stages[id],F=groups[source.section].Icon
  return quick?<button key={id} type="button" data-flow={id} onClick={()=>begin(id)}><i><F size={20} strokeWidth={1.85}/></i><span>{label}</span></button>:<Action key={id} id={'flow-'+id} label={label} icon={F} go={()=>begin(id)}/>
 })}</div>
 return <AccountContext.Provider value={enter}>
 <FlowContext.Provider value={begin}><PayContext.Provider value={job=>open('checkout',job,true,'',true)}><FirstChoice.Provider value={choice}>{children}<HomeKit app={app} v={v} home={at==='home'}/></FirstChoice.Provider></PayContext.Provider></FlowContext.Provider>
 {at==='journey'&&<div className="journey-host" style={style}>
 <Journey key={scenario.n} start={scenario.id} app={app.key} v={v} name={user.name} avatar={user.avatar} save={(name,avatar)=>{if(validName(name)&&avs[avatar]){activeProfile.current=true;change({name:name.trim(),avatar,guest:false,...(scenario.id==='terms'?{method:'phone',previous:'phone'}:{})})}}} close={finishFlow} charge={charge} memory={scenario.live?saved.current:undefined} subject={scenario.subject}/>
 </div>}
 {splash&&<Opening app={app.key} v={v} brand={brand} skip={()=>move(['intro'])}/>}
 {intro&&<section tabIndex={-1} ref={panel} className={'start-view'+(app.key==='tide'&&v===0?' start-full':'')} data-view="intro" aria-label="첫 화면">
 <OnboardingAlt.Provider value={requireChoice}><FirstChoice.Provider value={choice}>
  <Welcome app={app.key} brand={brand} v={v} enter={welcomeEnter} join={()=>requireChoice?home():go('login')} adjust={adjust}/>
 </FirstChoice.Provider></OnboardingAlt.Provider>
 </section>}
 {login&&<section tabIndex={-1} ref={panel} className="auth-page" data-view="login" aria-label={brand+' 로그인'} style={style}>
  <Login key={trigger} app={app.key} v={v} brand={brand} previous={user.previous} back={back} signup={()=>go('signup')} guest={guest} finish={signIn} forget={()=>change({previous:undefined})}/>
 </section>}
 {inApp&&at!=='journey'&&!login&&!intro&&!splash&&<section tabIndex={-1} role="region" ref={panel} aria-label={text[at]} className={'mp-root mp-skin'+skin+' mp-v'+v+(coded?' mp-coded':'')+' mp-mode-'+at+(user.gentle?' mp-static':'')} data-view={at} style={style}>
 {!splash&&!intro&&<>{title}
 <div key={at} className="mp-body">
 {warn&&<p role="status" className="mp-toast"><Check size={17}/>{warn}</p>}
 {!local&&<small>이 창에서만 변경 내용이 유지돼요.</small>}
 {at==='my'&&<>
 {skin===0&&<div className="mp-mast">{cover?<img alt="" src={cover}/>:<Mark icon={Icon} shape={shape}/>}</div>}
 {skin===2&&<div className="mp-hi"><Icon size={27}/><h1>{alias}님의<br/>마이페이지</h1></div>}
 {profile}
 {!signed&&<button className="mp-primary" data-go="login" onClick={()=>go('login')}><LogIn size={18}/>로그인 · 회원가입</button>}
 {recordBtn&&activity}
 {links(routes[app.key],true)}
  <div className="mp-bucket">
 <Action icon={Bell} id="inbox" label="알림함" note={hasNew?'새 알림 1':''} go={()=>go('inbox')}/>
 <Action icon={ShieldCheck} id="privacy" label="개인정보 관리" go={()=>go('privacy')}/>
 <Action icon={Settings2} id="prefs" label="알림 및 화면 설정" go={()=>go('settings')}/>
 <Action icon={LifeBuoy} id="help" label="도움말" go={()=>go('help')}/>
 </div>
 <button className="mp-quiet" data-go="home" onClick={home}><House size={16}/>홈으로 돌아가기</button>
 </>}
 {(at==='edit'||at==='signup')&&<form onSubmit={e=>{e.preventDefault();if(validName(draft.name)){if(at==='signup'){change({...initial,avatar:draft.avatar,name:draft.name.trim(),guest:false,method:'profile',previous:undefined});move(['my']);return}change({avatar:draft.avatar,name:draft.name.trim()});back();banner('프로필을 저장했어요.')}}}>
 {at==='signup'&&<><h2>어떻게 불러 드릴까요?</h2><p>회원가입을 체험해 보세요. 이 시안의 기존 프로필은 새 별명과 아이콘으로 바뀌어요. 본명이나 연락처는 적지 마세요.</p></>}
 <div className="mp-icons">{avs.map((A,i)=><button type="button" key={i} aria-label={captions[i]} aria-pressed={draft.avatar===i} onClick={()=>edit({...draft,avatar:i})}><A/></button>)}</div>
 {(signed||at==='signup')?<><label>닉네임<input data-mp-input value={draft.name} placeholder="나를 부를 이름" autoComplete="off" onChange={e=>edit({...draft,name:e.target.value})}/></label>
 <p>{validName(draft.name)?'체험용 별명을 입력하세요. 이 브라우저에만 저장돼요.':'공백을 제외하고 1~16자로 적어 주세요.'}</p>
 {at==='edit'&&<label>{user.method==='phone'?'휴대폰':'이메일'} <small>· 체험 계정</small><input readOnly value={email}/></label>}</>:<p>게스트로 사용할 아이콘을 선택해 보세요. 로그인하면 별명을 바꿀 수 있어요.</p>}
 <button className="mp-primary" data-go="save" disabled={!validName(draft.name)}><Check size={18}/>{at==='signup'?'프로필 만들기':'변경 내용 저장'}</button></form>}
 {at==='settings'&&<>
 <h2>알림</h2><div className="mp-bucket">{SettingsPart&&setting?<div data-slot="notice" data-part={setting.id} className="uid-parts up-ext notice-part">
  <SettingsPart key={setting.id} label={alert} items={[{id:'notice',label:alert}]} variant={Number(setting.id.slice(-2))} value={user.notify?'on':'off'} onAction={(_:string,state:string)=>{if(state==='on'||state==='off')change({notify:state==='on',read:state==='off'})}}/>
 </div>:<Toggle label={alert} checked={user.notify} change={()=>change({notify:!user.notify,read:user.notify})}/>}<Toggle label="활용 팁" checked={user.tips} change={()=>change({tips:!user.tips})}/></div>
 <p>앱 안의 알림함에서 확인할 수 있어요. 기기로 푸시 알림을 보내지 않아요.</p>
 <h2>화면</h2><div className="mp-bucket"><Toggle label="전환 효과 줄이기" checked={user.gentle} change={()=>change({gentle:!user.gentle})}/></div>
 {links(settingLinks.settings)}
 <h2>계정</h2><div className="mp-bucket">
 {!signed&&<Action icon={LogIn} id="phone-signup" label="휴대폰 인증으로 가입" go={()=>begin('terms')}/>}
 <Action icon={UserRound} id="edit" label="프로필 편집" go={()=>go('edit')}/>
 <Action icon={ShieldCheck} id="privacy" label="개인정보 관리" go={()=>go('privacy')}/>
 {signed?<Action icon={LogOut} id="logout" label="로그아웃" go={()=>go('logout')}/>:<Action icon={LogIn} id="login" label="로그인" go={()=>go('login')}/>}</div>
 </>}
 {at==='privacy'&&<>
 <div className="mp-tip"><ShieldCheck/><h2>내 정보는 이 기기에</h2><p>이 시안의 별명, 아이콘, 설정, 최근 로그인 방식은 이 브라우저에만 저장돼요. 실제 계정은 연결하지 않아요.</p></div>
 <div className="mp-bucket">{signed&&user.method!=='phone'&&<Toggle label="이메일 일부 가리기" checked={user.masked} change={()=>change({masked:!user.masked})}/>}
  {user.previous&&<Action icon={LogIn} label="최근 로그인 표시 지우기" id="forget" go={()=>{change({previous:undefined});banner('최근 로그인 표시를 지웠어요.')}}/>}
 <Action icon={Trash2} id="clear"  label="내 정보 초기화" go={()=>go('clear')}/></div>
 {links(signed?settingLinks.privacy:Object.fromEntries(Object.entries(settingLinks.privacy).filter(([k])=>k!=='deleteMe')))}
 {signed&&<p>체험용 {user.method==='phone'?'휴대폰':'이메일'}　{email}</p>}</>}
 {at==='inbox'&&<>
 {user.notify&&<div className="mp-tip"><BellRing/><h2>{alert}</h2><p>{alias}님, 알림을 받을 준비가 됐어요. 설정에서 언제든 변경할 수 있어요.</p></div>}
 {user.tips&&<div className="mp-tip"><Sparkles/><h2>처음이라면</h2><p>{guide}</p></div>}
 {!user.notify&&!user.tips&&<div className="mp-tip"><CheckCheck/><h2>새로운 알림이 없어요</h2><p>알림을 켜면 필요한 소식만 여기에 모여요.</p></div>}
 {links(settingLinks.inbox)}
 <Action icon={Settings2} id="prefs" label="알림 설정" go={()=>go('settings')}/></>}
 {at==='help'&&<>
 <div className="mp-tip"><Icon/><h2>{brand} 이용 방법</h2><p>{guide}</p></div>
 {links(settingLinks.help)}
 <details><summary>기록은 어디에서 보나요?</summary><p>홈의 사람 아이콘을 눌러 마이페이지를 열고 ‘{record}’ 항목을 확인해 보세요. 체험 중 만든 활동은 새로고침하면 초기화될 수 있어요.</p></details>
 <details><summary>로그인이 꼭 필요한가요?</summary><p>게스트로도 모든 주요 기능을 체험할 수 있어요. 로그인은 예시 계정으로만 진행돼요.</p></details>
 <details><summary>새로 시작하려면 어떻게 하나요?</summary><p>앱 아래의 시작 버튼으로 첫 화면을 다시 볼 수 있어요. 개인정보 관리에서는 프로필과 설정을 초기화할 수 있어요.</p></details>
 </>}
 {(at==='clear'||at==='logout')&&<div className="mp-end">{at==='clear'?<Trash2/>:<LogOut/>}<h2>{at==='clear'?'내 정보를 초기화할까요?':'체험 계정에서 로그아웃할까요?'}</h2>
 <p>{at==='clear'?'이 시안의 별명과 아이콘, 설정만 처음 상태로 돌아가요. 다른 시안은 유지돼요.':'홈으로 돌아가 게스트로 이용해요. 이 기기에 저장한 별명은 다시 로그인하면 보여요.'}</p>
 <button className="mp-primary" data-go="confirm" onClick={()=>at==='clear'?erase():guest()}>{text[at]}</button><button className="mp-quiet" data-go="cancel" onClick={back}>취소</button></div>}
 </div></>}
 </section>}
 </AccountContext.Provider>
}
