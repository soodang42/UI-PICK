import {extra} from 'studio:registry'
import {ExtraIntro} from './ExtraIntro'
import {useContext} from 'react'
import {FirstChoice,JoinLabel} from './account'
import {useState,type CSSProperties} from 'react'
import {ArrowRight,ArrowUpRight,Sun,Moon,Aperture,Check} from 'lucide-react'
import {Mark,WindowArt} from './apps/tide/glass'
import {BrandSign} from './Opening'
import {WelcomeReview} from './WelcomeReview'
import {WelcomeStage} from './WelcomeStage'
import {WelcomeMission} from './WelcomeMission'
import sea from './assets/glass0.webp'
import blue from './assets/glass2.webp'
import amber from './assets/glass3.webp'
import trip from './assets/scene0.webp'
import train from './assets/scene1.webp'
import desert from './assets/scene2.webp'
import gearA from './assets/product0.webp'
import gearB from './assets/product1.webp'
import gearC from './assets/product2.webp'
import './welcome.css'
type Props={app:string,v:number,brand:string,enter:()=>void,join:()=>void,adjust:(n:number)=>void}
const samples=[['바다 비취',sea,'#408776','협재'],['코발트 블루',blue,'#153bbb','금능'],['황금 호박',amber,'#d76928','함덕']]
function SeaGlass({v,brand,enter,join,adjust}:Props){
 const prev=useContext(FirstChoice)
 const [color,setColor]=useState(prev===0?0:prev===4?2:1),[light,bright]=useState(prev??73)
 const primary=(title:string)=><button data-go="signin" className="oa-enter" onClick={enter}>{title}<ArrowRight size={20}/></button>
 const more=<button data-go="alternative" className="oa-join" onClick={join}><JoinLabel/></button>
 const [name,pic,ink,place]=samples[color]
 if(v===0)return <div className="oa-view oa-sea">
  <img className="oa-scenic" src={sea} alt="바다 옆의 비취빛 유리 조각"/>
  <div className="oa-insignia"><Mark/>{brand}</div>
  <section><h1>오늘의 바다를<br/>한 조각씩.</h1><p>주운 곳과 색을 담아 나만의 수집첩을 만들어요.</p>
  {primary('첫 조각 만나기')}{more}</section>
 </div>
 if(v===1)return <div className="oa-view oa-specimen" style={{'--oa':ink} as CSSProperties}>
 <div className="oa-insignia"><BrandSign app="tide" v={1}/>{brand}</div>
 <h1>어떤 색부터<br/>모아 볼까요?</h1>
 <figure><img src={pic} key={pic} alt={name}/><figcaption><b>0{color+1}</b> / 03</figcaption></figure>
 <div className="oa-desc"><div><b>{name}</b><small>제주 {place}해변</small></div><div>{samples.map(([title,src,tint],i)=><button key={i} style={{'--oa':tint} as CSSProperties} aria-label={title} aria-pressed={color===i} onClick={()=>{setColor(i);adjust([0,1,4][i])}}>{color===i&&<Check size={18}/>}</button>)}</div></div>
 <footer>{more}{primary('도감 열기')}</footer>
 </div>
 return <div className="oa-view oa-window" style={{'--warm':light/100} as CSSProperties}>
 <div className="oa-streak"/><div className="oa-insignia">{brand}</div>
 <h1>바다 유리에<br/>햇살을 더하면</h1>
 <div className="oa-art"><WindowArt work={0} pieces={[]} links={[]} brightness={light}/></div>
 <div className="oa-tone"><Moon size={17}/><input type="range" min={0} max={100} aria-label="작품에 비추는 빛" value={light} onChange={e=>{bright(+e.target.value);adjust(+e.target.value)}}/><Sun size={22}/></div>
 <p>빛을 움직여 유리의 색을 바꿔 보세요.</p>
 {primary('내 창 만들기')}{more}
 </div>
}
function Film({v,enter,join,brand}:Props){
 const signup=<button className="oa-join" data-go="alternative" onClick={join}><JoinLabel/></button>
 if(v===0)return <div className="oa-view oa-grain"><div className="oa-logo">grain<span>.</span></div>
 <div className="oa-printset">{[train,desert,trip].map((pic,i)=><img key={i} src={pic} alt=""/>)}</div>
 <h1>찍고 싶은 장면부터<br/>골라 볼까요?</h1>
 <footer>{signup}<button className="oa-enter" data-go="signin" onClick={enter}>사진 둘러보기 <ArrowUpRight size={18}/></button></footer></div>
 if(v===1)return <div className="oa-view oa-borrow"><div className="oa-insignia"><Aperture/>{brand}</div>
 <h1>여행하는 날에만<br/>가볍게 빌려요.</h1><p>날짜를 고르면 대여 가능한 카메라가 보여요.</p>
 <div className="oa-inventory"><b>6월</b><div>{['금','토','일','월','화'].map((d,i)=><span key={d}>{d}<strong>{12+i}</strong></span>)}</div><img src={gearB} alt="필름 카메라"/></div>
 <button data-go="signin" onClick={enter} className="oa-enter">대여 일정 고르기 <ArrowRight size={18}/></button>{signup}</div>
 return <div className="oa-view oa-pair"><div className="oa-insignia"><BrandSign app="film" v={2}/>{brand}</div>
 <div className="oa-pairs">{[gearA,gearC].map((src,i)=><div key={i}><b>{i?'02':'01'}</b><img src={src} alt=""/><span>{i?'Square 6':'Atlas 50'}</span></div>)}</div>
 <h1>두 대를 나란히.<br/>한 대를 확실하게.</h1><button data-go="signin" onClick={enter} className="oa-enter">카메라 비교 시작 <ArrowRight size={19}/></button>{signup}</div>
}
export function Welcome(p:Props){
 if(extra[p.app])return <ExtraIntro {...p}/>
 if(p.app==='tide')return <SeaGlass {...p}/>
 if(p.app==='film')return <Film {...p}/>
 if(['basket','book','clay','orbit','rail','vinyl'].includes(p.app))return <WelcomeReview {...p}/>
 if(['stage','audio','route','press','sail','boulder','ramen','split'].includes(p.app))return <WelcomeStage {...p}/>
 return <WelcomeMission {...p}/>
}
