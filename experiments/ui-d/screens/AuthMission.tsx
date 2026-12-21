import type {ReactNode} from 'react'
import {BrandSign} from './Opening'
import {Runner,Universe,Ascent} from './apps/mission/art'
import {Garden} from './apps/garden/vectors'
import {Swatch,Spool} from './apps/dye/art'
import {Cloth} from './apps/closet/fabric'
import {Envelope,Postage} from './apps/post/art'
import {Park} from './apps/walk/map'
import {Sun,MoonStar,Wind,Waves,CloudRain,Heart,Mail} from 'lucide-react'
import d0 from './assets/dog0.webp'
import d1 from './assets/dog1.webp'
import d2 from './assets/dog2.webp'
import d3 from './assets/dog3.webp'
import study from './assets/cam1.webp'
import book from './assets/cam3.webp'
import notes from './assets/cam4.webp'
import test from './assets/cam6.webp'
import green from './assets/green1.webp'
import garden from './assets/green0.webp'
import tomatoes from './assets/green2.webp'
import forest from './apps/night/art2.webp'
import evening from './apps/night/art3.webp'
import sea from './apps/night/art1.webp'
import './authMission.css'

const cotton=['#8896ad','#243d61','#a86840','#ecb25b','#a3424d','#754b5c']
const photo=(src:string)=><img key={src} src={src} alt=""/>
export function AuthMission({app,v,brand,children}:{app:string,v:number,brand:string,children:ReactNode}){
 const key=app+v
 const logo=<BrandSign app={app} v={v}/>
 const word=<div className="authMission-brand">{logo}{brand}</div>
 const title=(s:string)=><div className="authMission-title" role="heading" aria-level={1}>{s}</div>
 function cover(){
  switch(key){
   case 'mission0':return <>{word}<div className="authMission-medal"><Ascent fraction={.32}/></div>{title('나의 등반 기록을 이어가요.')}</>
   case 'mission1':return <><div className="authMission-check"/><div className="authMission-sprint"><strong>{brand}</strong><Runner index={1}/></div>{title('레이스에 합류할까요?')}</>
   case 'mission2':return <><Universe ratio={.28}/>{word}{title('내 별자리로 돌아가기')}</>
   case 'campus0':return <><div className="authMission-grid">{[test,study,notes,book].map(photo)}</div>{word}{title('내 공부방에 들어가요.')}</>
   case 'campus1':return <><div className="authMission-time">{Array.from({length:17},(_,i)=><i key={i} style={{height:(26+Math.abs(Math.sin(.43*i)*Math.sin(.18*i))*90)+'%'}}/>)}</div>{word}{title('오늘의 집중을 시작해요.')}</>
   case 'campus2':return <>{word}<div className="authMission-friends"><div>나</div><Heart size={26} fill="#ef98b0"/><div>너</div></div>{title('짝꿍이 기다리고 있어요.')}</>
   case 'walk0':return <><div className="authMission-wideshot">{photo(d1)}</div>{word}{title('토리의 하루를 함께 남겨요.')}</>
   case 'walk1':return <>{word}<div className="authMission-location"><Park/><div>{photo(d0)}</div></div>{title('나만의 산책 지도를 열어요.')}</>
   case 'walk2':return <><div className="authMission-sky">{photo(d2)}<Sun/>{photo(d3)}<MoonStar/></div>{word}{title('우리 집 산책 일정 보기')}</>
   case 'garden0':return <><div className="authMission-bed">{photo(garden)}</div>{word}<div className="authMission-signal"><i/><i/><i/><i/>{logo}</div>{title('내 온실에 연결하기')}</>
   case 'garden1':return <>{word}<div className="authMission-leaf">{photo(green)}{photo(tomatoes)}</div>{title('식물의 오늘을 기록해요.')}</>
   case 'garden2':return <><div className="authMission-plan"><Garden selected={2}/></div>{word}{title('내가 맡은 구역으로')}</>
   case 'dye0':return <><div className="authMission-strip">{cotton.map(c=><Swatch key={c} hex={c}/>)}</div>{word}{title('내가 물들인 색을 모아요.')}</>
   case 'dye1':return <><div className="authMission-drops">{cotton.map((c,i)=><i key={c} style={{background:c,transform:'rotate('+(i*60)+'deg)'}}/>)}</div>{word}{title('나만의 색을 찾아볼까요?')}</>
   case 'dye2':return <>{word}<div className="authMission-thread"><Spool hex="#ab5444" duration={26}/><Spool hex="#1b5370" duration={15}/></div>{title('실마다 다른 이야기를 담아요.')}</>
   case 'closet0':return <><div className="authMission-look"><Cloth n={2}/></div>{word}{title('당신만의 룩북을 펼쳐요.')}</>
   case 'closet1':return <><div className="authMission-band"><Cloth n={0}/><Cloth n={1}/><Cloth n={2}/></div>{word}{title('내 스타일을 이어가요.')}</>
   case 'closet2':return <>{word}<div className="authMission-date"><span>내일</span><Cloth n={2}/><Cloth n={3}/></div>{title('내 코디를 달력에 남겨요.')}</>
   case 'post0':return <>{word}<div className="authMission-seal"><Envelope sealed/></div>{title('나만의 편지함을 열어요.')}</>
   case 'post1':return <><div className="authMission-letter">{photo(evening)}</div>{word}<div className="authMission-rise"><Mail size={36}/></div>{title('내 마음이 머무는 곳으로.')}</>
   case 'post2':return <><div className="authMission-paper"><Postage night={false}/>{word}{title('내 앞으로 온 엽서 한 장.')}</div></>
   case 'night0':return <><div className="authMission-sea">{photo(sea)}</div>{word}{title('오늘 밤도 편안히 쉬어요.')}</>
   case 'night1':return <>{word}<div className="authMission-knobs">{[<Wind/>,<Waves/>,<CloudRain/>].map((el,i)=><span key={i}>{el}<i/></span>)}</div>{title('내 주파수에 맞춰요.')}</>
   case 'night2':return <><div className="authMission-forest">{photo(forest)}</div>{word}{title('좋아하는 밤을 간직해요.')}</>
  }
 }
 return <div className={'authMission authMission-'+key}>
  <div className="authMission-cover">{cover()}</div>
  <div className="authMission-actions">{children}</div>
 </div>
}
