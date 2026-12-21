import React from 'react'
import {ArrowUpRight,AudioLines,Check,Flag,Headphones,MapPin,Mic2,Music2,Paperclip,Plane,Star,TrainFront,Utensils,Waves} from 'lucide-react'
import {BrandSign} from './Opening'
import {Wave,Sleeve} from './apps/audio/graphics'
import {NightMap} from './apps/route/draw'
import {Poster,prints} from './apps/press/press'
import {SailPrint,Compass} from './apps/sail/art'
import {Print} from './apps/boulder/wall'
import {Shop} from './apps/ramen/art'
import coast from './assets/scene0.webp'
import './authStage.css'

const range=(n:number)=>Array.from({length:n},(_,i)=>i)
export function AuthStage({app,v,brand,children}:{app:string,v:number,brand:string,children:React.ReactNode}){
 const code=app+v
 const logo=<BrandSign app={app} v={v}/>
 const word=<div className="authStage-brand">{logo}{brand}</div>
 const title=(s:React.ReactNode)=><h1>{s}</h1>
 const art=(content:React.ReactNode,cls:string)=><div className={'authStage-art authStage-'+cls} aria-hidden="true">{content}</div>
 const bars=<div className="authStage-code"/>
 const label=(s:string)=><small>{s}</small>
 function hero(){
 switch(code){
 case 'stage0':return <>
  {word}
  {art(<div>{range(2).map(i=><i key={i}/>)}<time>15:00</time><b><Check size={16}/> 리허설 확정</b></div>,'date')}
  {title('우리 팀 일정 불러오기')}</>
 case 'stage1':return <>
  {art(<svg viewBox="0 0 360 245" preserveAspectRatio="none">{range(55).map(i=><path key={i} d={`M0 ${i*3+13} C90 ${210-i*2}, 165 ${-68+i*4}, 232 ${142-i} S325 ${20+i*3} 360 ${55+i*1.8}`} stroke={i<32?'#FF7435':'#FFA944'} strokeWidth="1.5" fill="none"/>)}</svg>,'sound')}
  {word}{title(<>다음 무대를<br/>준비해 볼까요?</>)}</>
 case 'stage2':return <>
  {word}{title(<>연습실 문을<br/>열어 볼까요?</>)}
  {art(<>{['A','B','C'].map((x,i)=><div key={x}><b>{x}</b>{[<Music2 key={0}/>,<Mic2 key={1}/>,<Headphones key={2}/>][i]}</div>)}</>,'rooms')}</>
 case 'audio0':return <>
  {art(<><div><span>STEREO</span><b>60</b></div><section><i/><i/></section><strong>TYPE I</strong></>,'tape')}
  {word}{title('내 녹음실로 들어가기')}</>
 case 'audio1':return <>
  {word}
  {art(<><div><Wave seed={2}/></div><i><MapPin size={34}/></i></>,'pulse')}
  {title(<>발길이 닿은 곳마다<br/>남긴 소리</>)}</>
 case 'audio2':return <>
  {art(<>{[2,1,0].map(n=><div key={n}><Sleeve seed={n}/></div>)}</>,'albums')}
  {word}{title('나만의 소리 서재를 열어요.')}</>
 case 'route0':return <>
  {art(<NightMap path={2} stop={1}/>,'night')}
  {word}{title(<>즐겨 찾는 길을<br/>가까이에.</>)}</>
 case 'route1':return <>
  {word}
  {title(<>나에게 편한 길을<br/>기억해 둘게요.</>)}
  {art(<svg viewBox="0 0 360 160" preserveAspectRatio="none">{range(23).map(i=><path key={i} d={`M-2 ${74+i*3} Q57 ${7+i*2} 121 ${52+i*4} T223 ${47+i*4} T364 ${23+i*4}`} stroke={i<9?'#3866E6':'#42A77A'} strokeWidth="1.3" fill="none"/>)}<circle cx={223} cy={47} r="7" stroke="white" strokeWidth={2} fill="#2252DB"/></svg>,'paths')}</>
 case 'route2':return <>
  {art(<><TrainFront size={33}/>{brand}<ArrowUpRight size={60} strokeWidth={3}/></>,'station')}
  {title(<>내 역과 출구를<br/>한곳에.</>)}
  {art(<>{range(5).map(i=><i key={i}/>)}</>,'line')}</>
 case 'press0':return <>
  {word}
  {art(<>{[2,1,0].map(n=><div key={n}><Poster value={prints[n]}/></div>)}</>,'print')}
  {title('내 인쇄물을 모아 두세요.')}</>
 case 'press1':return <>
  {art(<><i/><i/><i/></>,'ink')}
  {word}{title(<>마음에 든 한 장,<br/>다시 꺼내 보세요.</>)}</>
 case 'press2':return <>
  {word}
  {art(<><b>가</b><b>나</b><b>다</b></>,'type')}
  {title('작업실로 들어가기')}</>
 case 'sail0':return <>
  {word}
  {art(<Compass route={2}/>,'dial')}
  {title('다음 항해를 시작해요.')}</>
 case 'sail1':return <>
  {art(<><Waves size={21}/>{brand}<span>N° 01</span></>,'atlas')}
  {title(<>내 항로를<br/>한 권의 해도로.</>)}
  {art(<svg viewBox="0 0 320 95">{range(8).map(i=><path key={i} d={`M-20 ${28+i*8}q20 -15 40 0t40 0t40 0t40 0t40 0t40 0t40 0t40 0t40 0`} stroke="#597A77" strokeWidth="1" fill="none"/>)}<path d="M0 57L47 2V57ZM51 19L83 57H51ZM0 61H88L76 77H13Z" transform="translate(110 0)" fill="#A6351F" stroke="#F9F3E1" strokeWidth="2"/></svg>,'sea')}</>
 case 'sail2':return <>
  {art(<><SailPrint/><Paperclip size={44}/></>,'stamp')}
  {word}{title('함께한 바다를 기록해요.')}</>
 case 'boulder0':return <>
  {art(<>{range(5).map(i=><i key={i}/>)}</>,'holds')}
  {word}{title(<>멈췄던 홀드부터<br/>다시 시작.</>)}</>
 case 'boulder1':return <>
  {word}
  {art(<><div><Flag size={36}/></div><div><Star fill="currentColor" size={50}/></div><div><Check size={42}/></div></>,'medals')}
  {title('내 완등 기록 이어가기')}</>
 case 'boulder2':return <>
  {art(<Print/>,'cliff')}
  {word}{title('오늘도 한 발 더.')}</>
 case 'ramen0':return <>
  {art(<>{range(5).map(i=><i key={i}>{i===2?'麺':null}</i>)}</>,'lamps')}
  {word}{title('어서 오세요!')}</>
 case 'ramen1':return <>
  {word}
  {title(<>내 대기표를<br/>바로 꺼내 보세요.</>)}
  {art(<>{[2,0,1].map(i=><Shop idx={i} key={i}/>)}</>,'street')}</>
 case 'ramen2':return <>
  {word}
  {art(<><Utensils size={30}/><div>{label('COUNTER')}<b>09</b></div>{bars}</>,'counter')}
  {title('내 차례를 확인해요.')}</>
 case 'split0':return <>
  {art(<img src={coast} alt=""/>,'trip')}
  {word}{title(<>다시 만나는<br/>우리 여행</>)}</>
 case 'split1':return <>
  {art(<><i>{logo}</i><i>₩</i><i><Plane size={38}/></i></>,'coins')}
  {word}{title('친구들과 쓴 돈을 한곳에.')}</>
 default:return <>
  {word}
  {art(<><div><span>다은</span><span>지호</span><span>하린</span><span>윤재</span></div><b>1 / 4</b>{bars}</>,'split')}
  {title('내 몫만 쏙 확인해요.')}</>
 }
 }
 return <div className={'authStage authStage-'+code}>
 <div className="authStage-hero">{hero()}</div>
 <div className="authStage-controls">{children}</div></div>
}
