import {FlowLink} from '../../account'
import {useAppNav} from '../../AppNav'
import {useState,type CSSProperties,type ReactNode} from 'react'
import {ArrowLeft,ArrowRight,Bookmark,BookOpen,Check,CheckCircle2,ChevronRight,ChevronLeft,Circle,CircleAlert,Flame,House,Layers,LockKeyhole,Palette,Play,ReceiptText,Sparkles,WalletCards} from 'lucide-react'
import {MyEntry} from '../../account'
import bowl from '../../assets/clay1.webp'
import pottery from '../../assets/clay0.webp'
import celadon from '../../assets/clay2.webp'
import chips from '../../assets/clay3.webp'
import glass from '../../assets/glass6.webp'
import night from '../../assets/glass7.webp'
import clear from '../../assets/glass1.webp'
import drawer from '../../assets/glass5.webp'
import print from '../../assets/book1.webp'
import blue from '../../assets/book0.webp'
import birds from '../../assets/book2.webp'
import './studio.css'
const font='Pretendard, sans-serif'
const themes=[
 {bg:'#FCF9F2',surface:'#FFFEFA',ink:'#2F211B',muted:'#705E51',accent:'#A93B1A',onAccent:'#FFFFFF',line:'#E3D9CA',radius:'8px',font,gap:'16px',duration:'200ms'},
 {bg:'#15171E',surface:'#22242D',ink:'#F7F6FC',muted:'#B7B8C5',accent:'#BFB2FF',onAccent:'#211938',line:'#383A4A',radius:'17px',font,gap:'16px',duration:'220ms'},
 {bg:'#FFFFFF',surface:'#F4F8F3',ink:'#15362A',muted:'#547065',accent:'#146549',onAccent:'#FFFFFF',line:'#DCE7E0',radius:'14px',font,gap:'15px',duration:'180ms'}]
const curriculum=['강좌 선택','강좌 상세','무료 맛보기','구독 비교','주문 확인','결제·재시도','수업 이어보기','구독 관리·영수증']
export const specs=[
 {id:'sj-studio-01',title:'흙과 손',action:'공예 화보에서 강좌를 골라 자세히 보기',nav:'화보 넘기기와 아래 추천 강좌',layout:'작업실 화보와 편집자의 추천',theme:themes[0],steps:curriculum},
 {id:'sj-studio-02',title:'공방 극장',action:'빛과 소리의 공방에서 무료 첫 강의 시작',nav:'하단 탐색·찜·내 수업 전환',layout:'야간 전면 포스터와 미리 보기 버튼',theme:themes[1],steps:['무료 첫 강의','강좌 상세',...curriculum.slice(3)]},
 {id:'sj-studio-03',title:'하루 한 장',action:'재료와 단계별로 원하는 레슨 확인',nav:'분야 필터와 단계별 수업 목록',layout:'강좌별 작은 포스터와 순서가 있는 실습 목차',theme:themes[2],steps:['분야 선택','레슨 선택',...curriculum.slice(1)]}
]
const lessons=[
 {cat:'도예',name:'손끝에서 피어나는 비취',by:'한이든',cover:bowl,intro:'한 줌의 흙으로 작은 그릇을 빚고, 비취색 유약이 자리 잡는 과정을 관찰해요.',tools:'도자기용 흙, 스펀지, 작업판',frames:[pottery,celadon,bowl],titles:['흙으로 그릇 빚기','유약의 빛 관찰하기','완성한 그릇 살펴보기'],tips:['엄지로 흙 가운데를 누르고 손바닥으로 그릇을 돌려요. 가장자리는 손끝으로 살살 다듬어요.','표면의 미세한 선을 따라가 보세요. 빛이 고이는 깊은 곳에는 짙은 초록이 남아요.','옆에서 그릇의 기울기를 살펴보고, 가장자리와 안쪽의 빛 차이를 기록해요.']},
 {cat:'유리',name:'빛을 엮는 유리공예',by:'도유라',cover:night,intro:'파도가 남긴 유리 조각에서 출발해 밤바다를 담은 작은 창을 디자인해요.',tools:'둥근 바다 유리, 투명 필름, 종이',frames:[clear,glass,night],titles:['빛을 통과시키는 조각','곡선으로 나누는 바다','별이 뜨는 창'],tips:['밝은 바탕에 유리를 늘어놓고 맑은 색과 짙은 색을 나눠요. 첫 번째로 빛을 넣을 곳을 골라요.','종이에 그린 원을 수평선으로 나눈 뒤 아래쪽에 세 가닥의 물결선을 그려요.','짙은 파란 조각 사이에 투명한 조각을 놓고, 창가에 비춰 별빛을 표현해요.']},
 {cat:'판화',name:'계절을 찍는 종이 판화',by:'유정서',cover:print,intro:'한 장의 종이 위에 서로 다른 색을 겹쳐 작은 풍경을 담아요.',tools:'색지, 수성 잉크, 얇은 종이',frames:[print,birds,blue],titles:['귤 한 알로 시작하기','색면 겹치기','여백으로 물결 만들기'],tips:['색지에서 동그란 모양을 두 장 떼어 내세요. 귤을 위아래로 겹쳐 놓고 잎을 얹어요.','밝은 잉크부터 눌러 찍어요. 먼저 찍은 면이 마르면 색을 달리해 두 번째 판을 살짝 옮겨요.','푸른 잉크를 바른 판 사이에 종이의 흰색을 가늘게 남겨 잔물결을 만들어요.']}
]
const brands=['공예의 결','밤공방','손수 클래스']
const plans=[{name:'월간 이용권',amount:'19,000원',term:'1개월',date:'2027.01.21'},{name:'연간 이용권',amount:'171,000원',term:'12개월',date:'2027.12.21'}]
const methods=['간편결제','카드 •• 8124','승인 거절 카드']
const navs=['강좌 상세','수업 보기','구독 플랜','주문 확인','결제 완료','결제 실패','내 수업','구독 관리','영수증','해지 확인','찜한 강좌'] as const
type View='홈'|typeof navs[number]
type Bill={tier:number,method:number,paused:boolean}
type Lesson=typeof lessons[number]
export function Art({v}:{v:number}){
 return <div className={'stc-art stc-a'+v} aria-hidden>{v===0?<><img src={chips} alt=""/><img src={bowl} alt=""/></>:v===1?<><img src={night} alt=""/><Sparkles size={22}/></>:<>{[blue,birds,print].map(x=><img src={x} alt="" key={x}/>)}</>}</div>
}
export default function Studio({variant:v}:{variant:number,os:'ios'|'android',slot:any}){
 const [stack,move]=useState<View[]>(['홈']),[key,pick]=useState(v),[chapter,turn]=useState(0),[liked,like]=useState<number[]>([]),[stage,save]=useState([0,0,0])
 const [tier,plan]=useState(0),[method,pay]=useState(0),[agree,accept]=useState(false),[bill,issue]=useState<Bill|null>(null),[note,say]=useState('')
 const theme=Object.fromEntries(Object.entries(themes[v]).map(([k,x])=>['--stc-'+k,x])) as CSSProperties
 const page=stack.at(-1)!,course=lessons[key],member=bill!==null,bought=plans[bill?.tier??tier]
 const go=(q:View)=>{say('');move(a=>[...a,q])}
 const home=()=>{say('');move(['홈'])}
 const back=()=>{say('');move(a=>a.length>1?a.slice(0,-1):a)}
 const detail=(i:number)=>{pick(i);go('강좌 상세')}
 const subscription=()=>{if(member)go('구독 관리');else{accept(false);pay(0);go('구독 플랜')}}
 function play(i:number,c=member?stage[i]%3:0){pick(i);turn(c);if(c&&!member)subscription();else go('수업 보기')}
 function grade(){
  const n=chapter+1
  save(s=>s.map((x,i)=>i===key?Math.max(x,n):x))
  if(!member)subscription()
  else if(n<3)turn(n)
  else{move(['홈','내 수업']);say('한 강좌를 모두 마쳤어요.')}
 }
 function purchase(){
  if(!agree||bill)return
  if(method===2){go('결제 실패');return}
  issue({tier,method,paused:false});move(['홈','결제 완료'])
 }
 const action=(label:string,cb:()=>void,alt=false,disabled=false)=><button className={'stc-'+(alt?'alt':'fill')} onClick={cb} disabled={disabled}>{label}</button>
 const link=(s:string,cb:()=>void)=><button className="stc-link" onClick={cb}>{s}<ChevronRight size={15}/></button>
 const item=(s:string,value:string)=><div className="stc-row"><span>{s}</span><b>{value}</b></div>
 const flag=(s:boolean)=>s?<CheckCircle2 size={21}/>:<Circle size={21}/>
 const fav=(i:number)=><button className="stc-fav" aria-label="찜하기" aria-pressed={liked.includes(i)} onClick={()=>like(ids=>ids.includes(i)?ids.filter(x=>x!==i):[...ids,i])}><Bookmark size={20} fill={liked.includes(i)?'currentColor':'none'}/></button>
 const mini=(l:Lesson,i:number)=><div className="stc-mini" key={l.cat}><button onClick={()=>detail(i)}><img src={l.cover} alt=""/><span><small>{l.cat} · {l.by}</small><b>{l.name}</b></span></button>{fav(i)}</div>
 const chapters=(start=false)=><div className="stc-chapters">{course.titles.map((t,i)=><button key={t} className="stc-row" data-qa={i===0&&start?'start':undefined} onClick={()=>play(key,i)}>
    <i>{stage[key]>i?<Check size={15}/>:i+1}</i><span>{t}</span>{!i&&!member?<b>무료</b>:member?<Play size={15}/>:<LockKeyhole size={16}/>}
   </button>)}</div>
 const banner=<div className="stc-header"><b className="stc-brand">{v===0?<Palette size={21}/>:v===1?<Flame size={21}/>:<Layers size={21}/>}{brands[v]}</b>
  <button data-my-record aria-label="내 수업" onClick={()=>go('내 수업')}><BookOpen size={17}/>내 수업</button><MyEntry/></div>
 const demo='결제 데모 · 실제 청구되지 않아요.'
 let body:ReactNode,footer:ReactNode
 if(page==='홈'){
  if(v===0)body=<>
   <div className="stc-main stc-cover"><div className="stc-flex"><small>이달의 공방</small><div>{lessons.map((l,i)=><button key={i} aria-pressed={i===key} onClick={()=>pick(i)}>{l.cat}</button>)}</div></div>
    <button data-qa="start" onClick={()=>detail(key)}><img src={course.cover} alt=""/><span>0{key+1} / 03</span></button>
    <h1>{course.name}</h1><p>{course.by} 작가와 함께 · 입문</p>
    <button className="stc-fill" onClick={()=>detail(key)}>강좌 살펴보기<ArrowRight size={18}/></button>
    <div className="stc-flex stc-sub"><h2>다른 공방 수업</h2>{link('찜한 강좌',()=>go('찜한 강좌'))}</div>
    {lessons.map((l,i)=>i!==key&&mini(l,i))}{link(member?'구독 관리':'이용권 비교',subscription)}</div></>
  if(v===1){
    body=<div className="stc-showcase"><div className="stc-poster">
     <img src={course.cover} alt=""/><span>오늘 밤의 수업</span><h1>{course.name}</h1><p>{course.by} 작가 · 레슨 3개</p>
     <div className="stc-actions"><button className="stc-fill" data-qa="start" onClick={()=>play(key)}><Play size={18} fill="currentColor"/>{member?'수업 이어보기':'무료 맛보기'}</button>{fav(key)}<button aria-label="강좌 상세" onClick={()=>detail(key)}><ChevronRight size={24}/></button></div>
    </div><h2>작가별 클래스</h2><div className="stc-gallery">{lessons.map((l,i)=><button key={l.cat} aria-pressed={i===key} onClick={()=>pick(i)}><img src={l.cover} alt=""/><b>{l.cat}</b><small>{l.by}</small></button>)}</div></div>
  }
  if(v===2)body=<div className="stc-main stc-guide">
    <h1>무얼 만들어 볼까요?</h1><div className="stc-filters">{lessons.map((l,i)=><button key={i} aria-pressed={key===i} onClick={()=>pick(i)}>{l.cat}</button>)}</div>
    <div className="stc-overview"><button onClick={()=>detail(key)}><img src={course.cover} alt=""/><span><small>{course.by} 작가</small><b>{course.name}</b>강좌 소개 <ArrowRight size={13}/></span></button>{fav(key)}</div>
    <h2 className="stc-sub">오늘의 순서</h2>{chapters(true)}
    <div className="stc-flex">{link('찜한 강좌',()=>go('찜한 강좌'))}{link(member?'구독 관리':'전체 수업 구독',subscription)}</div></div>
 }else if(page==='강좌 상세'){
   body=<><img className="stc-scene" src={course.cover} alt=""/><div className="stc-main">
    <div className="stc-flex"><small>{course.by} 작가 · {course.cat} 입문</small>{fav(key)}</div>
    <h1>{course.name}</h1><p>{course.intro}</p><div className="stc-info"><b>준비물</b><p>{course.tools}</p></div><h2>수업 순서</h2>{chapters()}
    <FlowLink to="reviews" label="수강생 후기" subject={course.name}/></div></>
   footer=<div className="stc-actions">{member?action('수업 이어보기',()=>play(key)):<>{action('무료 맛보기',()=>play(key),true)}{action('구독하기',subscription)}</>}</div>
 }else if(page==='수업 보기'){
   body=<><img className="stc-scene stc-full" src={course.frames[chapter]} alt={course.titles[chapter]}/><div className="stc-main">
    <div className="stc-flex"><small>{member?'수강 중':'무료 맛보기'} · {chapter+1} / 3</small>{fav(key)}</div>
    <h1>{course.titles[chapter]}</h1><p className="stc-lesson">{course.tips[chapter]}</p>
    {chapter>0&&<button className="stc-link" onClick={()=>turn(chapter-1)}><ChevronLeft size={17}/>이전 레슨</button>}
    <FlowLink to="talk" label="작가에게 질문" subject={course.by+' 작가 · '+course.name}/>
    {chapter===2&&member&&<FlowLink to="review" label="수강 후기 남기기" subject={course.name}/>}
    {link('강좌 상세',()=>detail(key))}</div></>
   footer=action(!member?'다음 레슨 구독하기':chapter===2?'수강 완료':'다음 레슨',grade)
 }else if(page==='구독 플랜'){
   body=<div className="stc-main"><h1>모든 공방을 자유롭게</h1><p>세 강좌의 레슨 9개와 이어보기를 이용해요.</p>
    <h2 className="stc-sub">결제 주기</h2>{plans.map((p,i)=><button className="stc-pick" key={p.name} aria-pressed={i===tier} onClick={()=>{plan(i);accept(false)}}>{flag(i===tier)}<span><b>{p.name}</b><small>{i?'월 14,250원 · 25% 절약':'매달 결제'}</small></span><b>{p.amount}</b></button>)}
    <div className="stc-info">{item('이용 기간',bought.term)}{item('다음 결제일',bought.date)}{item('오늘 결제',bought.amount)}</div>
    <p>준비물은 별도예요. 구독 관리에서 다음 갱신을 중지할 수 있어요.</p></div>
   footer=action('주문 확인하기',()=>go('주문 확인'))
 }else if(page==='주문 확인'){
   body=<div className="stc-main"><h2>전체 수업 · {bought.name}</h2><div className="stc-info">{item('시작일','2026.12.21')}{item('갱신일',bought.date)}{item('결제 금액',bought.amount)}</div>
   <h2>결제 수단</h2>{methods.map((m,i)=><button key={i} className="stc-pick" aria-pressed={method===i} onClick={()=>pay(i)}>{flag(method===i)}<span>{m}{i===2&&<small>실패 후 재시도해 볼 수 있어요.</small>}</span></button>)}
    <button className="stc-pick" role="checkbox" aria-checked={agree} onClick={()=>accept(!agree)}>{flag(agree)}<span>이용 조건과 정기 결제에 동의합니다.<small>{bought.term}마다 {bought.amount} 자동 갱신 · 해지 가능</small></span></button></div>
   footer=action(bought.amount+' 결제하기',purchase,false,!agree)
 }else if(page==='결제 실패'){
   body=<div className="stc-main"><div className="stc-center"><CircleAlert size={50}/><h1>카드 승인이 거절됐어요.</h1><p>청구된 금액이 없어요. 다른 결제 수단으로 다시 시도하세요.</p></div>
   {action('결제 수단 바꾸기',()=>{pay(0);back()})}</div>
 }else if(bill&&(page==='결제 완료'||page==='영수증')){
   body=<div className="stc-main"><div className="stc-center">{page==='영수증'?<ReceiptText size={42}/>:<CheckCircle2 size={46}/>}<h1>{page==='영수증'?'구독 결제 내역':'수업이 열렸어요.'}</h1></div>
    <div className="stc-info">{item('거래 번호','DEMO-1207')}{item('결제일','2026.12.21')}{item('주문 상품',bought.name)}{item('결제 수단',methods[bill.method])}{item('승인 금액',bought.amount)}</div>
    {page==='결제 완료'&&link('영수증 보기',()=>go('영수증'))}</div>
   if(page==='결제 완료')footer=action('수업 이어보기',()=>play(key))
 }else if(page==='내 수업'){
  body=<div className="stc-main">
   {note&&<p role="status">{note}</p>}
   <button className="stc-row" onClick={subscription}><WalletCards/><span><b>{bill?bought.name:'무료 회원'}</b><small>{bill?bought.date+(bill.paused?' 종료 예정':' 갱신 예정'):'첫 레슨을 먼저 만나 보세요.'}</small></span>{bill?'구독 관리':'플랜 비교'}<ChevronRight size={19}/></button>
   {bill&&link('영수증 보기',()=>go('영수증'))}<h2 className="stc-sub">수강 기록</h2>
   {!stage.some(Boolean)&&<p>완료한 레슨이 없어요. 첫 강의를 열어 보세요.</p>}
   {lessons.map((l,i)=>stage[i]>0&&<button className="stc-row" key={i} onClick={()=>play(i)}><img src={l.cover} alt="" width={58} height={58}/><span>{l.name}<small>{stage[i]} / 3 완료</small></span>{stage[i]===3?'다시 보기':'이어보기'}</button>)}
   {link('찜한 강좌',()=>go('찜한 강좌'))}</div>
 }else if(page==='찜한 강좌'){
   body=<div className="stc-main">{liked.length?liked.map(i=>mini(lessons[i],i)):<p>북마크를 누르면 다시 보고 싶은 수업이 모여요.</p>}{link('강좌 찾아보기',home)}</div>
 }else if(page==='구독 관리'&&bill){
   body=<div className="stc-main"><h1>{bought.name}</h1><p>{bill.paused?'해지 예약됨 · 종료일까지 이용할 수 있어요.':'구독 이용 중'}</p><div className="stc-info">{item(bill.paused?'이용 종료일':'다음 갱신일',bought.date)}{item('결제 금액',bought.amount)}{item('수단',methods[bill.method])}</div>{link('영수증 보기',()=>go('영수증'))}{action(bill.paused?'해지 예약 철회':'구독 해지',()=>{if(!bill.paused){go('해지 확인');return}issue({...bill,paused:false});say('다음 결제가 유지돼요.')},true)}{note&&<p role="status">{note}</p>}</div>
 }else if(page==='해지 확인'&&bill){
  body=<div className="stc-main"><h1>자동 갱신을 멈출까요?</h1><p>{bought.date}부터 결제가 중단돼요. 그전까지 남은 수업을 들을 수 있습니다.</p></div>
  footer=<div className="stc-actions">{action('구독 유지',back,true)}{action('해지 예약',()=>{issue({...bill,paused:true});back()})}</div>
 }
 useAppNav({
   visible:['홈','내 수업','찜한 강좌'].includes(page),
   home:['탐색','밤공방','강좌'][v],onHome:home,
   tabs:[
     {label:'찜',icon:'bookmark',active:page==='찜한 강좌',go:()=>{say('');move(['홈','찜한 강좌'])}},
     v===1?{label:member?'구독 관리':'이용권',icon:'wallet',go:subscription}
       :{label:'내 강의실',icon:'book',active:page==='내 수업',go:()=>{say('');move(['홈','내 수업'])}}
   ],
   search:{hint:'강좌, 작가, 준비물',items:lessons.map((l,i)=>({title:l.name,detail:l.cat+' · '+l.by,keywords:[l.tools,l.intro,...l.titles].join(' '),go:()=>detail(i)}))}
 })
 const paid=['주문 확인','결제 완료','결제 실패','영수증','구독 관리','해지 확인','구독 플랜'].includes(page)
 return <div className={'stc-app stc-v'+v} style={theme}>{page==='홈'?banner:<div className="stc-bar"><button data-qa="back" aria-label="뒤로" onClick={back}><ArrowLeft size={21}/></button><b>{page}</b><button aria-label="처음으로" onClick={home}><House size={20}/></button></div>}
  <div className="stc-scroll" key={page+key+chapter}>{body}</div>
  {(footer||paid)&&<div className="stc-foot">{footer}{paid&&<small className="stc-note">{demo}</small>}</div>}
 </div>
}
