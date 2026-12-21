import {useState,useRef,useLayoutEffect,type ReactNode} from 'react'
import {ArrowLeft,ArrowRight,Check,ChevronDown,Mail,Smartphone,UserRound,Clock3,X,ShieldCheck} from 'lucide-react'
import {extra} from 'studio:registry'
import {ExtraIntro} from './ExtraIntro'
import {AuthMission} from './AuthMission'
import {AuthReview} from './AuthReview'
import {AuthStage} from './AuthStage'
import googleG from './assets/login/google.png'
import naver from './assets/login/naver-icon.png'
import kakao from './assets/login/kakao-symbol.svg'
import appleCircle from './assets/login/apple-circle.svg'
import appleCircleAlt from './assets/login/apple-circle-inverse.svg'
import appleWhite from './assets/login/apple-white.svg'
import appleBlack from './assets/login/apple-black.svg'
import './login.css'

export const labels={kakao:'카카오',naver:'네이버',apple:'Apple',google:'Google',email:'이메일',phone:'휴대폰',profile:'내 프로필'}
export type Method=keyof typeof labels
type Kind='simple'|'local'|'global'|'email'|'phone'|'trial'|'return'
const modes:Record<string,[Kind,Kind,Kind]>={
 studio:['email','global','trial'],circle:['phone','local','global'],rally:['phone','simple','trial'],shelf:['local','phone','global'],
 pour:['trial','email','simple'],court:['phone','global','local'],paddle:['email','simple','trial'],bouquet:['simple','email','local'],cinema:['local','trial','global'],
 film:['trial','phone','global'],stage:['email','simple','return'],walk:['local','trial','simple'],clay:['simple','email','return'],
 campus:['local','return','email'],audio:['global','simple','trial'],book:['email','local','return'],garden:['trial','email','simple'],
 route:['return','trial','phone'],dye:['simple','email','global'],press:['email','trial','local'],orbit:['trial','global','return'],
 basket:['local','trial','phone'],sail:['phone','global','simple'],tide:['simple','local','global'],night:['return','simple','trial'],
 closet:['global','return','local'],boulder:['phone','trial','simple'],rail:['phone','return','local'],split:['simple','phone','email'],
 post:['email','global','return'],ramen:['local','phone','trial'],vinyl:['global','trial','email'],mission:['trial','simple','return']
}
export function loginKind(app:string,v:number){return modes[app]?.[v]??'simple'}
const methods:Record<Kind,Method[]>={
 simple:['kakao','apple'],local:['kakao','naver','apple'],global:['google','apple'],
 email:['email','kakao','google','apple'],phone:['phone','kakao','naver','apple'],trial:['kakao','google','apple'],return:['apple','kakao','google']
}
const available=Object.keys(labels) as Method[]
const isDark=(color:string)=>{
 const rgb=color.match(/\d+(\.\d+)?/g)?.map(Number)
 return rgb!=null&&rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722>155
}
function Provider({method,onClick,dark,recent,round=false}:{method:Method,round?:boolean,onClick:()=>void,dark:boolean,recent:boolean}){
 const titles={kakao:'카카오 로그인',naver:'네이버 로그인',apple:'Apple로 로그인',google:'Google 계정으로 로그인',phone:'휴대폰 번호로 시작하기',email:'이메일로 가입 또는 로그인',profile:'내 프로필 만들기'}
 const logo:Partial<Record<Method,ReactNode>>={
  apple:<img src={round?(dark?appleCircleAlt:appleCircle):(dark?appleBlack:appleWhite)} alt=""/>,google:<img src={googleG} alt=""/>,
  kakao:<img src={kakao} alt=""/>,naver:<img src={naver} alt=""/>,
  email:<Mail size={18}/>,phone:<Smartphone size={18}/>,profile:<UserRound size={18}/>
 }
 return <button type="button" aria-label={titles[method]} title={round?titles[method]:undefined} className={'lg-btn lg-'+method+(round?' lg-circle':'')+(dark?' lg-inverse':'')} data-provider={method} data-recent={recent||undefined} data-go={method==='profile'?'signup':method} onClick={onClick}>
  {logo[method]}{!round&&<span>{titles[method]}</span>}
 </button>
}
const host=(key:string)=>extra[key]?ExtraIntro:['film','basket','book','clay','orbit','rail','vinyl','tide'].includes(key)?AuthReview:
 ['stage','audio','route','press','sail','boulder','ramen','split'].includes(key)?AuthStage:AuthMission
type Props={app:string,v:number,brand:string,previous?:Method,back:()=>void,signup:()=>void,guest:()=>void,finish:(method:Method)=>void,forget:()=>void}
export function Login({app,v,brand,previous,back,signup,guest,finish,forget}:Props){
 const Layout=host(app),kind=loginKind(app,v)
 const [more,expand]=useState(false),[dark,night]=useState(false),[step,setStep]=useState<Method|null>(null),[code,showCode]=useState(false)
 const pane=useRef<HTMLDivElement>(null),buttons=useRef<HTMLDivElement>(null),from=useRef<HTMLElement|null>(null)
 const recent=previous&&available.includes(previous)?previous:undefined
 const primary=methods[kind]
 const main=recent?[recent,...primary.filter(x=>x!==recent)].slice(0,primary.length):primary
 const rest=available.filter(x=>!main.includes(x))
 useLayoutEffect(()=>{if(buttons.current)night(isDark(getComputedStyle(buttons.current).color))},[app,v])
 useLayoutEffect(()=>{
  if(step){pane.current?.focus({preventScroll:true})}
  else if(from.current){from.current.focus({preventScroll:true});from.current=null}
 },[step])
 const dismiss=()=>{if(code){showCode(false);return}if(step){setStep(null);return}if(more){toggle();return}back()}
 function toggle(){
  expand(!more)
  requestAnimationFrame(()=>{const e=buttons.current?.closest('.auth-scroll');if(e)e.scrollTop=more?0:e.scrollHeight})
 }
 function pick(method:Method){
  if(method==='profile'){signup();return}
  from.current=document.activeElement as HTMLElement
  setStep(method)
 }
 const button=(method:Method,round=false)=><Provider key={method} round={round} method={method} dark={dark} recent={recent===method} onClick={()=>pick(method)}/>
 const trial=kind==='trial'
 const field=kind==='email'||kind==='phone'
 const fieldType=kind==='email'?'email':'phone'
 const circles=trial||field
 const icons=primary.filter(x=>x!=='phone'&&x!=='email')
 const compact=circles?icons:main
 const other=circles?available.filter(x=>!primary.includes(x)):rest
 const showExtra=!!(circles&&recent&&other.includes(recent))
 const controls=<div className="lg-actions" ref={buttons} data-layout={kind}>
  {recent&&<div className="lg-last"><Clock3 size={14}/>최근 로그인 · {labels[recent]}<button aria-label="최근 로그인 표시 지우기" onClick={forget}><X size={15}/></button></div>}
  {trial&&<button className="lg-explore" data-go="guest" onClick={guest}>로그인 없이 둘러보기 <ArrowRight size={18}/></button>}
  {field&&<button type="button" className="lg-entry" data-go={fieldType} data-provider={fieldType} data-recent={recent===fieldType||undefined} onClick={()=>pick(fieldType)}>
   {kind==='email'?<Mail size={19}/>:<><Smartphone size={18}/><span>+82</span></>}
   <b>{kind==='email'?'이메일로 가입 또는 로그인':'휴대폰 번호로 시작'}</b><i><ArrowRight size={18}/></i>
  </button>}
  {circles&&<div className="lg-rule">{trial?'또는 계정으로 시작':'또는'}</div>}
  <div className={circles?'lg-rounds':'lg-choices'}>
   {compact.map(method=>button(method,circles))}
  </div>
  {showExtra&&!more&&<button className="lg-repeat" data-recent data-provider={recent} onClick={()=>pick(recent!)}>{labels[recent!]}로 다시 시작 <ArrowRight size={15}/></button>}
  {more&&<div className="lg-choices lg-expanded">{other.map(method=>button(method))}</div>}
  <div className="lg-links">
   {!trial&&<button data-go="guest" onClick={guest}>둘러보기</button>}
   {!trial&&<i/>}
   <button data-go="more" aria-expanded={more} onClick={toggle}>{more?'접기':'다른 방법'}<ChevronDown size={14}/></button>
   {trial&&!more&&!main.includes('profile')&&<><i/><button data-go="custom" onClick={signup}>프로필 만들기</button></>}
  </div>
  <small className="lg-info">로그인 체험용 · 실제 계정에 연결되지 않아요</small>
 </div>
 const verify=step==='phone'||step==='email'
 const phone=step==='phone'
 return <>
  <div className="auth-scroll" ref={e=>{if(e)e.inert=!!step}}>
   <Layout app={app} brand={brand} v={v}>{controls}</Layout>
   <button type="button" className="lg-back" data-qa="back" aria-label="뒤로 가기" onClick={dismiss}><ArrowLeft size={20}/></button>
  </div>
  {step&&<div className="lg-overlay" onClick={e=>{if(e.target===e.currentTarget)dismiss()}}>
   <div className="lg-sheet" role="dialog" aria-modal="true" aria-label={labels[step]+' 로그인 체험'} tabIndex={-1} ref={pane}
    onKeyDown={e=>{if(e.key==='Tab'){const list=e.currentTarget.querySelectorAll('button'),a=list[0],z=list[list.length-1];if(e.shiftKey&&(e.target===a||e.target===pane.current)){e.preventDefault();z.focus()}else if(!e.shiftKey&&e.target===z){e.preventDefault();a.focus()}}}}>
    <button data-qa="back" className="lg-close" aria-label={code?'이전 단계':'취소'} onClick={dismiss}>{code?<ArrowLeft size={20}/>:<X size={20}/>}</button>
    <div className="lg-preview"><ShieldCheck size={16}/>로그인 체험</div>
    <h2>{verify?(code?(phone?'인증번호 확인':'이메일 확인'):phone?'휴대폰으로 시작하기':'이메일로 시작하기') :labels[step]+' 계정으로 계속할까요?'}</h2>
    <p>{verify?(phone?'예시 번호를 사용해요. 문자는 발송되지 않아요.':'예시 주소로 가입 과정을 체험해요. 메일은 발송되지 않아요.'):'실제 '+labels[step]+' 계정에 접속하지 않고 이 시안에만 예시 프로필을 사용해요.'}</p>
    {code?<div className="lg-code" role="status">{phone?'725610'.split('').map((x,i)=><b key={i}>{x}</b>):<><Check size={20}/> 예시 메일 인증 완료</>}</div>:
    <div className="lg-account">{phone?<Smartphone/>:verify?<Mail/>:<UserRound/>}<div><b>{phone?'010 •••• 0420':verify?'summer@example.com':'여름'}</b><small>{phone?'체험용 휴대폰 번호':verify?'체험용 이메일':brand+' · 체험 프로필'}</small></div></div>}
    <button className="lg-next" data-go="continue" onClick={()=>verify&&!code?showCode(true):finish(step)}>{verify&&!code?(phone?'인증번호 확인하기':'인증 메일 확인하기'):'계속하기'}<ArrowRight size={18}/></button>
    <button className="lg-other" onClick={()=>{setStep(null);showCode(false)}}>다른 방법 선택</button>
   </div>
  </div>}
 </>
}
