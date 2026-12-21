import {JoinLabel} from './account'
import React from 'react'
import {ArrowRight,ArrowUpRight,Layers,AudioLines,Navigation,MapPin,ShipWheel,Anchor,Mountain,Plane,Stamp,Clock as ClockIcon,Globe,ArrowUpRight as NE,Users,ChevronRight,CalendarClock,Flag,Star,Soup,Footprints,Compass as CompassIcon,SwatchBook} from 'lucide-react'
import {Floor} from './apps/stage/floor'
import {Atlas,Levels,Sleeve,Wave} from './apps/audio/graphics'
import {NightMap,Profile,Station} from './apps/route/draw'
import {Poster,prints} from './apps/press/press'
import {Compass,Chart,SailPrint} from './apps/sail/art'
import {Print,Wall} from './apps/boulder/wall'
import {Bowl,Shop} from './apps/ramen/art'
import coast from './assets/scene0.webp'
import './welcomeStage.css'

export function WelcomeStage({app,v,brand,enter,join}:{app:string,v:number,brand:string,enter:()=>void,join:()=>void}){
 const key=app+v
 const mark=(Icon:any)=><div className="wsz-brand"><Icon size={21}/>{brand}</div>
 const light=(label:string)=><small className="wsz-tag">{label}</small>
 const art=(children:React.ReactNode,style='')=><div className={'wsz-art '+style} inert aria-hidden="true">{children}</div>
 const heading=(title:React.ReactNode,line?:string)=><div className="wsz-words"><h1>{title}</h1>{line&&<p>{line}</p>}</div>
 const actions=(text:string,Icon:any=ArrowRight)=><div className="wsz-actions">
 <button data-go="signin" onClick={enter}>{text}<Icon size={20}/></button>
 <button data-go="alternative" onClick={join}><JoinLabel/></button></div>
 function scene(){
 switch(key){
 case 'stage0':return <>
 {mark(CalendarClock)}
 {heading(<>오늘의 리허설,<br/>한눈에.</>,'시간이 겹친 팀을 찾아 일정을 조정해요.')}
 {art(<>{['14:00','15:00','16:00','17:00'].map(t=><span key={t}>{t}</span>)}<b>오프비트</b><b>새벽열차</b><b>파랑새</b><i>15:00</i></>,'wsz-calendar')}
 {actions('오늘 일정 열기')}</>
 case 'stage1':return <>
 <b className="wsz-word"><AudioLines size={28}/>soundcheck</b>
 {art(<><span>ADMIT ONE</span><strong>PASS</strong><svg viewBox="0 0 300 190">{Array.from({length:62},(_,i)=><ellipse key={i} cx="150" cy="95" rx="130" ry="31" transform={`rotate(${i*3} 150 95) scale(1 .76) translate(0 30)`} stroke="#161514" fill="none" strokeWidth="1.2"/>)}</svg><i/></>,'wsz-ticket')}
 {heading('무대를 기다리는 팀들','먼저 도착한 리허설 신청부터 살펴봐요.')}
 {actions('신청함 보기',ArrowUpRight)}</>
 case 'stage2':return <>
 {mark(Layers)}
 <div className="wsz-space">{light('A  /  B  /  C')}{heading(<>어느 방이<br/>비어 있을까?</>)}</div>
 {art(<Floor room={2} occupied={[true,true,false]} select={()=>{}}/>)}
 {actions('연습실 둘러보기',Layers)}</>
 case 'audio0':return <>
 <b className="wsz-word"><AudioLines/>PULSE</b>
 {art(<><div className="wsz-meters"><Levels/><Levels right/></div><div className="wsz-deck"><small>●　STANDBY　　　48 kHz</small><Wave seed={3}/><b>00:00.00</b></div></>)}
 {heading('귀에 남는 순간','소리를 담고, 좋아하는 구간만 남겨요.')}
 {actions('녹음기 열기',AudioLines)}</>
 case 'audio1':return <>
 {art(<><Atlas selected={1} choose={()=>{}}/><i><AudioLines/></i></>,'wsz-city')}
 <div className="wsz-sheet">{mark(MapPin)}{heading(<>이 길은 어떤<br/>소리가 날까요?</>)}
 {actions('소리 지도 펼치기',Navigation)}</div></>
 case 'audio2':return <>
 {mark(AudioLines)}
 {heading(<>당신의 하루를<br/>한 장의 음반으로</>)}
 {art(<><i/><div><Sleeve seed={0}/></div></>,'wsz-record')}
 {actions('소리 모으기')}</>
 case 'route0':return <>
 {art(<NightMap path={1} stop={0}/>,'wsz-map')}
 {mark(Navigation)}
 <div className="wsz-space"/>{heading(<>계단 앞에서<br/>돌아가지 않도록.</>,'승강기와 경사로를 잇는 길을 찾아요.')}
 {actions('우회 경로 살펴보기',Navigation)}</>
 case 'route1':return <>
 {mark(Footprints)}
 {heading(<>내 보폭에 맞는<br/>완만한 길</>)}
 {art(<>{[0,1].map(i=><div key={i}><b>{i?'공원 산책길':'북문 우회로'}</b><strong>{i?'2%':'4%'}</strong><Profile i={i+1}/></div>)}</>,'wsz-heights')}
 {actions('경사도 비교하기')}</>
 case 'route2':return <>
 <div className="wsz-sign"><span>B</span><b>{brand}<br/>ELEVATOR</b><NE size={65} strokeWidth={3}/></div>
 {art(<Station way={1}/>)}
 {heading(<>승강기까지<br/>어떻게 가죠?</>)}
 {actions('출구 찾아보기',ArrowUpRight)}</>
 case 'press0':return <>
 {mark(Stamp)}
 {art(<><Poster value={prints[0]}/><i/></>,'wsz-hanging')}
 {heading('첫 장을 찍어 볼까요?')}
 {actions('포스터 만들기',ArrowUpRight)}</>
 case 'press1':return <>
 {heading(<>색을 섞고,<br/>활자를 얹고.</>)}
 {art(<><Poster value={prints[1]}/><span>{['#FF7545','#C1ACF9','#F3CE79','#60D4B8'].map(x=><i key={x} style={{background:x}}/>)}</span></>,'wsz-inks')}
 {actions('잉크 고르기',SwatchBook)}</>
 case 'press2':return <>
 <div className="wsz-pressline"><b>TYPE</b><span>조판실　/　01</span></div>
 {art(<div>글자<br/>한장</div>,'wsz-type')}
 {heading('글자가 곧 포스터.','한 줄로 시작하는 활자 디자인')}
 {actions('내 문구 쓰기')}</>
 case 'sail0':return <>
 {mark(ShipWheel)}
 {art(<Compass route={0}/>)}
 {light('046°　/　NORTH EAST')}{heading('어느 섬으로 갈까요?','가상의 바다에서 항해를 시작해요.')}
 {actions('항로 잡기',Navigation)}</>
 case 'sail1':return <>
 <div className="wsz-pressline"><Anchor/><b>COASTAL ATLAS</b>{light('NO. 01')}</div>
 {heading('섬과 섬 사이','나만의 항로를 그려요.')}
 {art(<Chart route={1} progress={.48}/>)}
 {actions('해도 펼치기',CompassIcon)}</>
 case 'sail2':return <>
 {art(<><SailPrint/><i><Anchor/></i><span>Bon voyage!</span></>,'wsz-stamp')}
 {mark(Anchor)}
 {heading(<>오늘의 바다를<br/>수첩에 담아요.</>)}
 {actions('항해 일지 열기')}</>
 case 'boulder0':return <>
 {mark(Mountain)}
 {art(<Wall index={1}/>)}
 {heading('오늘의 첫 홀드','오를 루트를 고르고, 닿은 곳까지 기록해요.')}
 {actions('루트 찾기',ArrowUpRight)}</>
 case 'boulder1':return <>
 {art(<><span><Star fill="currentColor" size={50}/>TOP</span><i/><i/></>,'wsz-badge')}
 {heading(<>첫 완등 도장을<br/>모아 볼까요?</>,'오늘의 등반권에 한 칸씩 채워요.')}
 {actions('등반권 열기',Flag)}</>
 case 'boulder2':return <>
 {light('SEONGSU　 /　 BOULDERING')}
 <strong className="wsz-grip">GRIP CLUB.</strong>
 {art(<Print/>)}
 {heading('시도도 기록이 되니까.')}
 {actions('오늘의 벽 보기',Mountain)}</>
 case 'ramen0':return <>
 <div className="wsz-kanji">麺</div>
 {heading(<>따끈한 한 그릇,<br/>지금 몇 팀일까요?</>)}
 {art(<Bowl idx={0}/>)}
 {actions('대기 시간 보기',ClockIcon)}</>
 case 'ramen1':return <>
 {mark(Soup)}
 {art(<>{[0,2,1].map(i=><Shop key={i} idx={i}/>)}</>,'wsz-town')}
 {heading(<>어느 골목이<br/>가장 한가할까요?</>,'가게마다 다른 줄 길이를 한눈에.')}
 {actions('매장 둘러보기')}</>
 case 'ramen2':return <>
 <b className="wsz-number">{brand}</b>
 {art(<><b>QUEUE TICKET</b><strong>09</strong><small>한 그릇 대기표</small><i/></>,'wsz-ticket')}
 {heading('몇 분이 오셨나요?')}
 {actions('인원 선택하기',Users)}</>
 case 'split0':return <>
 {art(<img src={coast} alt=""/>)}{mark(Plane)}
 <div className="wsz-space"/>
 {heading(<>계산은 가볍게,<br/>추억은 오래.</>,'여행에서 함께 쓴 돈을 정리해요.')}
 {actions('여행 기록 열기')}</>
 case 'split1':return <>
 {mark(Globe)}
 {heading(<>누가 냈지?<br/>얼마씩 나눌까?</>)}
 {art(<><div/><div/><div><Plane size={38}/><b>TRAVEL</b><span>다　 지　 하　 윤</span></div></>,'wsz-wallet')}
 {actions('여행 지갑 열기',ChevronRight)}</>
 default:return <>
 {art(<><span>ITALIA</span><strong>4명</strong><small>함께 쓴 금액</small><b>532,500원</b><i/></>,'wsz-ticket')}
 {heading(<>우리 여행,<br/>한 장으로 정산.</>)}
 {actions('영수증 확인하기')}</>
 }
 }
 return <div className={'wsz wsz-'+key}><div className="wsz-inner">{scene()}</div></div>
}
