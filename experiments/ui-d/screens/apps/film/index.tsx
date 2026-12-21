import {FlowLink} from '../../account'
import {useAppNav} from '../../AppNav'
import {useState,type ReactNode} from 'react'
import {ArrowLeft,ArrowRight,ArrowUpRight,Aperture,CalendarDays,CalendarCheck2,Check,ChevronRight,ChevronDown,ChevronLeft,GalleryHorizontalEnd,Clock4,Ticket,Plus,SlidersHorizontal,MapPin,ScanLine,Repeat2,Camera,Sun,View,Ellipsis} from 'lucide-react'
import {MyEntry,usePayment} from '../../account'
import p0 from '../../assets/product0.webp'
import p1 from '../../assets/product1.webp'
import p2 from '../../assets/product2.webp'
import p3 from '../../assets/product3.webp'
import s0 from '../../assets/scene0.webp'
import s1 from '../../assets/scene1.webp'
import s2 from '../../assets/scene2.webp'
import s3 from '../../assets/scene3.webp'
import './film.css'
const shared={font:'Pretendard, sans-serif',surface:'#ffffff',duration:'220ms',gap:'16px'}
const steps=['기종 탐색','대여 기간','기종 비교','픽업 예약','내 예약','예약 취소']
export const specs=[
 {id:'sj-app-01',title:'햇빛 수집가',action:'사진에서 기종 발견',layout:'장소와 사진을 묶은 필름 롤',nav:'필름 탐색 · 예약 티켓',theme:{...shared,bg:'#FCF8EF',accent:'#BE381F',ink:'#24231F',muted:'#6B645A',line:'#DFDAD0',onAccent:'#FFFFFF',radius:'8px'},steps,tradeoff:'결과물부터 보고 싶은 초보에게 좋아요. 재고를 한눈에 보려면 한 번 더 눌러요.'},
 {id:'sj-app-02',title:'빌리는 날',action:'날짜로 재고 확인',layout:'주간 캘린더와 실시간 재고 목록',nav:'날짜 스트립 · 재고 필터',theme:{...shared,bg:'#FFFFFF',accent:'#234AED',ink:'#122042',muted:'#647087',line:'#E4E9F3',onAccent:'#FFFFFF',radius:'16px'},steps,tradeoff:'출발일이 정해진 여행자에게 좋아요. 사진은 기종을 눌러야 볼 수 있어요.'},
 {id:'sj-app-03',title:'페어 매치',action:'두 카메라 골라 비교',layout:'듀얼 뷰파인더와 수평 사양 비교',nav:'두 개의 기종 선택기 · 하단 액션',theme:{...shared,bg:'#191A1B',surface:'#262829',accent:'#FF6A38',ink:'#F6F5F0',muted:'#BABBBE',line:'#3D3F40',onAccent:'#201B17',radius:'12px'},steps,tradeoff:'가볍게 들고 다닐 기종을 비교하기 좋아요. 필름 용어를 모르면 사양이 낯설 수 있어요.'}
]
const gear=[
 {name:'Atlas 50',photo:p0,pic:s0,fee:18000,weight:510,format:'35 mm',lens:'50 mm',tag:'수동 SLR',place:'아말피',story:'한낮의 지중해',roll:'COLOR 200'},
 {name:'Mio 28',photo:p1,pic:s1,fee:14000,weight:175,format:'35 mm',lens:'28 mm',tag:'자동 초점',place:'가마쿠라',story:'저녁의 바다 열차',roll:'GOLD 400'},
 {name:'Square 6',photo:p2,pic:s2,fee:32000,weight:860,format:'120',lens:'80 mm',tag:'중형 카메라',place:'메르주가',story:'모래의 등고선',roll:'B & W 400'},
 {name:'Duo 18',photo:p3,pic:s3,fee:10000,weight:125,format:'35 mm',lens:'32 mm',tag:'하프 프레임',place:'제주',story:'바람의 등대',roll:'COLOR 100'}
]
const amount=(p:number)=>p.toLocaleString('ko-KR')+'원'
const times=['10:30','13:00','15:30','18:00']
const pretty=(d:number)=>'6월 '+d+'일'
const stay=(d:number,duration:number)=>pretty(d)+' – '+(d+duration)+'일'
const avail=(i:number,d:number,n:number)=>[2,3,1,2][i] - Math.min([2,3,1,2][i],Array.from({length:n},(_,k)=>(d+k+[1,3,5,7][i])%9).some(x=>x===0)?3:(d+i+n)%2)
type Route='period'|'pair'|'pick'|'compare'|'detail'|'checkout'|'ticket'
const names={period:'대여 일정',pair:'비교할 기종',pick:'기종 선택',compare:'기종 비교',detail:'카메라 정보',checkout:'픽업 예약',ticket:'내 예약'}
export default function Film({variant:v,slot:Part}:{variant:number,os:string,slot:any}){
 const pay=usePayment()
 const [nav,setNav]=useState<Route[]>([]),[d,date]=useState(12),[n,days]=useState(2),[hold,setHold]=useState([12,2]),[current,select]=useState(0),[pair,choose]=useState([0,1]),[side,setSide]=useState(0),[time,setTime]=useState(1),[all,filter]=useState('all'),[cancelling,cancel]=useState(false),[booking,book]=useState<{i:number,d:number,n:number,t:number}|null>(null)
 const page=nav.at(-1),cam=gear[current],to=(r:Route)=>setNav([...nav,r]),back=()=>setNav(nav.slice(0,-1)),available=(i:number)=>avail(i,d,n),now=gear.filter((_,i)=>available(i)).length
 const period=()=>{setHold([d,n]);to('period')}
 function swap(k:number){setSide(k);to('pick')}
 function compare(i:number){select(i);if(!pair.includes(i))choose([i,pair[0]]);to('compare')}
 function checkout(i:number){select(i);to(booking?'ticket':'checkout')}
 function detail(i:number){select(i);to('detail')}
 useAppNav({
   visible:!cancelling&&(!page||page==='ticket'||page==='compare'),
   home:['사진','기종','두 대'][v],onHome:()=>setNav([]),
   tabs:[
     {label:'기종 비교',icon:'compare',active:page==='compare',go:()=>{if(!pair.includes(current))select(pair[0]);setNav(['compare'])}},
     {label:'내 예약',icon:'ticket',active:page==='ticket',go:()=>setNav(['ticket'])}
   ],
   search:{hint:'카메라 이름, 렌즈, 필름 규격',items:gear.map((g,i)=>({
     preview:()=><img src={g.photo} alt=""/>,title:g.name,detail:g.tag+' · '+g.format+' · '+(available(i)?amount(g.fee)+'/일':'대여 마감'),
     keywords:[g.lens,g.roll,g.story,g.place].join(' '),go:()=>detail(i)
   }))}
 })
 const choice=(i:number)=><button className="fi-gear" key={i} data-gear={i} onClick={()=>detail(i)}>
  <span className="fi-thumb"><img src={gear[i].photo} alt=""/></span><span><small>{gear[i].tag} · {gear[i].weight} g</small><b>{gear[i].name}</b><em>{amount(gear[i].fee)} <small>/ 일</small></em></span><span className={'fi-av'+(!available(i)?' off':'')}>{available(i)?available(i)+'대 남음':'마감'}</span><ChevronRight size={16}/></button>
 const schedule=<button className="fi-when" data-fi="period" onClick={period}><CalendarDays size={17}/>{stay(d,n)}<span>{n}일 대여</span><ChevronDown size={14}/></button>
 const mine=<span style={{display:'flex',alignItems:'center',gap:8}}><button data-my-record className="fi-mine" data-fi="mine" onClick={()=>to('ticket')}><Ticket size={17}/>{booking?'예약 1':'내 예약'}</button><MyEntry/></span>
 const pickPair=(home=false)=><div className="fi-pair">{pair.map((i,k)=><button key={k} data-qa={home&&k===0?'start':undefined} onClick={()=>swap(k)}>
 <span className="fi-figure"><img src={gear[i].photo} alt=""/><span>{k?'B':'A'}</span><Repeat2 size={15}/></span>
 <span>{gear[i].name}<ChevronDown size={16}/></span><small>{gear[i].tag}</small>
 </button>)}</div>
 const months=(selected:number,change:(d:number)=>void,len:number)=> <div className="fi-week">{Array.from({length:7},(_,i)=>i+9).map((a,k)=>
 <button key={a} data-date={a} aria-pressed={a===selected} className={a>selected&&a<selected+len?'stay':''} onClick={()=>change(a)}><small>{'화수목금토일월'[k]}</small><b>{a}</b><i/></button>)}</div>
 const lengths=(len:number,fn:(n:number)=>void)=><div className="fi-days">{[1,2,3,5].map(x=><button key={x} data-days={x} aria-pressed={len===x} onClick={()=>fn(x)}>{x}일</button>)}</div>
 const rentBtn=<Part family="button" summary={cam.name} detail={n+'일 · '+amount(cam.fee*n)} label={booking?'내 예약 확인':available(current)?'픽업 시간 선택':'날짜 변경하기'} onAction={()=>booking?to('ticket'):available(current)?checkout(current):period()}/>
 const home=()=>{
 if(v===0)return <div className="fi-edit">
 <div className="fi-row fi-word"><strong>grain<span>.</span></strong>{mine}</div>
 <button className="fi-hero" data-qa="start" onClick={()=>detail(current)}><img key={current} src={cam.pic} alt={cam.story}/><span><MapPin size={13}/>{cam.place}</span>
 <div><small>FILM NOTES　 /　0{current+1}</small><b>{cam.story}</b></div><i><ArrowUpRight/></i></button>
 <div className="fi-roll">{gear.map((g,i)=><button key={i} aria-pressed={current===i} aria-label={g.story} onClick={()=>select(i)}><img src={g.pic} alt=""/><span>0{i+1}</span></button>)}</div>
 <div className="fi-mark"><span>이 장면을 담은 카메라</span><em>✳　{cam.roll}</em></div>
 <button className="fi-credit" onClick={()=>detail(current)}><img src={cam.photo} alt=""/><div><b>{cam.name}</b><small>{cam.lens} · {cam.tag}</small></div><em>{amount(cam.fee)}<small>/ 일</small></em></button>
 <div className="fi-actions"><button data-fi="compare" onClick={()=>compare(current)}>기종 비교</button><button className="fi-main" data-fi="period" onClick={period}>대여일 선택<ArrowRight size={18}/></button></div>
 </div>
 if(v===1)return <div className="fi-list"><div className="fi-row"><strong><Aperture/>빌림</strong>{mine}</div>
 <div className="fi-row"><h2>언제 빌릴까요?</h2><button data-qa="start" data-fi="period" onClick={period}>6월 <CalendarDays size={16}/></button></div>
 {months(d,date,n)}<div className="fi-dur"><b>{d}일 – {d+n}일</b>{lengths(n,days)}</div>
 <div className="fi-row fi-count"><b>예약 가능 <span>{now}</span></b><button onClick={()=>filter(all==='all'?'yes':'all')} aria-pressed={all==='yes'}><SlidersHorizontal size={14}/>{all==='all'?'마감 숨기기':'전체 보기'}</button></div>
 <div className="fi-stock">{gear.map((g,i)=>all==='all'||available(i)?choice(i):null)}{!now&&all==='yes'&&<button onClick={period}>날짜 바꾸기</button>}</div><button className="fi-main" data-fi="compare" onClick={()=>compare(current)}><GalleryHorizontalEnd size={19}/>두 기종 비교하기</button></div>
 return <div className="fi-dark"><div className="fi-row"><span className="fi-brand"><ScanLine size={23}/>DUPLEX</span>{mine}</div>
 <div className="fi-row"><h2>카메라 비교</h2><small>02 / 04</small></div>
 {pickPair(true)}
 <div className="fi-meter">{['하루 대여료','무게','필름','렌즈'].map((k,i)=><div key={k}><div>
 {pair.map((j,idx)=><b key={j}>{[amount(gear[j].fee),gear[j].weight+' g',gear[j].format,gear[j].lens][i]}</b>)}<span>{k}</span></div>
 {i<2&&<div className="fi-line">{pair.map(j=><i key={j}><b style={{width:(i===0?gear[j].fee/320:gear[j].weight/9)+'%'}}/></i>)}</div>}</div>)}</div>
 {schedule}
 <div className="fi-choose">{pair.map(i=><button key={i} onClick={()=>select(i)} aria-pressed={i===current}>{i===current&&<Check size={16}/>}{gear[i].name} · {available(i)?'가능':'마감'}</button>)}</div>
 <button className="fi-main" data-fi="compare" onClick={()=>compare(current)}>선택한 기종으로 계속<ArrowRight size={18}/></button>
 </div>
 }
 const inner=():ReactNode=>{
 if(page==='period')return <><h2>빌리고 싶은 날</h2><p>6월 · 픽업일과 대여 기간을 골라 주세요.</p>
 {months(hold[0],x=>setHold([x,hold[1]]),hold[1])}{lengths(hold[1],x=>setHold([hold[0],x]))}
 <div className="fi-sum"><CalendarCheck2 size={22}/><b>{stay(hold[0],hold[1])}</b><span>{hold[1]}일</span></div>
 {gear.map((g,i)=>{const left=avail(i,hold[0],hold[1]);return <div key={i} className="fi-row fi-inv"><img src={g.photo} alt=""/><b>{g.name}</b><em>{left?left+'대 남음':'예약 마감'}</em></div>})}
 <button className="fi-main" data-fi="apply" onClick={()=>{date(hold[0]);days(hold[1]);if(nav.length===1&&v===0)setNav(['detail']);else back()}}>이 일정으로 보기</button></>
 if(page==='pick')return <><h2>{side?'B':'A'} 기종 고르기</h2>{gear.map((g,i)=><button className="fi-gear" key={i} data-pick={i} aria-pressed={pair[side]===i} disabled={pair[1-side]===i} onClick={()=>{choose(pair.map((m,k)=>k===side?i:m));select(i);back()}}><span className="fi-thumb"><img src={g.photo} alt=""/></span><span><small>{g.tag} · {g.format}</small><b>{g.name}</b><em>{amount(g.fee)}</em></span>{pair[side]===i?<Check/>:pair[1-side]===i?'비교 중':<Plus size={18}/>}</button>)}</>
 if(page==='detail')return <><img src={cam.pic} alt={cam.story} className="fi-scene"/><div className="fi-row fi-title"><h2>{cam.name}</h2><b>{amount(cam.fee)} / 일</b></div>
 <p>{cam.tag}　·　{cam.weight} g　·　{cam.format}　·　{cam.lens} 렌즈</p>{schedule}
 <div className="fi-row fi-inv"><b>{available(current)?available(current)+'대 남음':'현재 일정 마감'}</b><strong>{amount(cam.fee*n)}</strong></div>
 <button data-fi="compare" className="fi-linebtn" onClick={()=>compare(current)}>다른 기종과 비교 <ChevronRight size={16}/></button>{rentBtn}<FlowLink to="reviews" label="대여 후기 읽기" subject={cam.name}/></>
 if(page==='compare')return <>{schedule}{pickPair()}
 <p>대여할 기종을 골라 주세요.</p>
 <Part family="table" columns={['기종','하루 요금','무게','필름']} rows={pair.map(i=>({id:String(i),cells:[gear[i].name,amount(gear[i].fee),gear[i].weight+' g',gear[i].format]}))} value={String(current)} label="기종 비교" onAction={(e:string,key:string)=>{if(e==='select'&&key!=null)select(Number(key))}}/>
 <div className="fi-sum"><div><b data-fi="choice">{cam.name}</b><small>{available(current)?available(current)+'대 남음':'예약 마감'}</small></div><span>{n}일 합계</span><strong>{amount(cam.fee*n)}</strong></div>{rentBtn}</>
 if(page==='checkout')return <><h2>언제 찾으러 오세요?</h2>{schedule}
 <div className="fi-sum"><img src={cam.photo} alt=""/><div><b>{cam.name}</b><small>{n}일 대여</small></div><strong>{amount(cam.fee*n)}</strong></div>
 <h3>픽업 시간</h3><div className="fi-times">{times.map((t,i)=><button key={t} aria-pressed={i===time} onClick={()=>setTime(i)}>{t}</button>)}</div>
 <div className="fi-place"><MapPin size={18}/>연남점 · 1층 대여 데스크</div><p>반납은 {pretty(d+n)} {times[time]}까지예요.<br/>실제 결제 없이 이 화면에서만 예약돼요.</p>
 <Part family="button" summary={cam.name} detail={amount(cam.fee*n)} label={available(current)?'예약 확정':'예약 마감 · 날짜 변경'} onAction={()=>{if(available(current)){pay({label:cam.name+' · '+n+'일 대여',amount:cam.fee*n,complete:()=>{book({i:current,d,n,t:time});setNav(['ticket'])}})}else period()}}/></>
 if(page==='ticket')return !booking?<div className="fi-empty"><Ticket size={52}/><h2>예약이 없어요</h2><button className="fi-main" onClick={()=>setNav([])}>카메라 보러 가기</button></div>:<><div className="fi-pass"><span>FILM　/　PICK UP</span><img src={gear[booking.i].photo} alt=""/><h2>{gear[booking.i].name}</h2><strong>{stay(booking.d,booking.n)}</strong><p>{times[booking.t]} 픽업 · 연남점<br/>{booking.n}일 대여　{amount(gear[booking.i].fee*booking.n)}</p><i/></div>
 <button className="fi-main" onClick={()=>setNav([])}>홈으로</button><FlowLink to="support" label="픽업·반납 문의" subject={gear[booking.i].name+' · 연남점 픽업'}/><button className="fi-linebtn" data-fi="cancel" onClick={()=>cancel(true)}>예약 취소</button></>
 }
 return <div className={'fi fi-'+v}>
 {!page?home():<div className="fi-detail" key={page} inert={cancelling}>
 <div className="fi-top"><button data-qa="back" aria-label="뒤로 가기" onClick={back}><ArrowLeft size={20}/></button><b>{names[page]}</b>{page!=='ticket'&&<button aria-label="내 예약" onClick={()=>to('ticket')}><Ticket size={20}/></button>}</div>
 {page==='compare'&&<Part family="nav" items={[{id:'compare',label:'사양 비교'},{id:'pick',label:'다른 기종'}]} value="compare" label="비교 메뉴" onAction={(_:string,k:string)=>{if(k==='pick')swap(pair.indexOf(current))}}/>}
 {inner()}</div>}
 {cancelling&&<Part family="dialog" open confirmText="예약 취소" label="이 예약을 취소할까요?" onAction={(a:string)=>{cancel(false);if(a==='confirm')book(null)}}/>}
 </div>
}
