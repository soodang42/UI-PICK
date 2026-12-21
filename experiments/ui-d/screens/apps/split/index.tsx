import {FlowLink} from '../../account'
import {useAppNav} from '../../AppNav'
import React,{useState,useRef} from 'react'
import {MyEntry} from '../../account'
import coast from '../../assets/scene0.webp'
import {ArrowRight,ArrowLeft,ArrowUpRight,Plus,Check,ReceiptText,Wallet,ChevronRight,Utensils,Ship,Hotel,ShoppingBag,History,Undo2,Trash2,Plane,Globe,MapPin} from 'lucide-react'
import {friends,sample,shares,settle,total,money,type Bill} from './math'
import './style.css'
const common={font:'Pretendard, sans-serif',gap:'14px',duration:'200ms'}
const flow=['지출 기록','결제자 지정','함께 쓴 사람 선택','원 단위 분담액 확인','정산 미리보기','내역 저장과 취소']
export const specs=[
 {id:'sj-split-01',title:'여행 사진첩',action:'여행 기록을 보며 방금 쓴 금액 추가',layout:'해안가 전경과 지출 일지',nav:'최근 지출과 전체 목록',
 theme:{...common,bg:'#FFFCF6',surface:'#F1EEE7',ink:'#192B31',muted:'#58696A',accent:'#126057',onAccent:'#FFFFFF',line:'#E4E7E1',radius:'17px'},steps:['최근 지출 살펴보기',...flow]},
 {id:'sj-split-02',title:'함께 쓰는 지갑',action:'결제한 친구를 먼저 선택해 지출 기록',layout:'여행 카드와 개인별 결제액 막대',nav:'결제자별 바로가기',
 theme:{...common,bg:'#111421',surface:'#202538',ink:'#F6F6FF',muted:'#B7BED8',accent:'#B5F58E',onAccent:'#182907',line:'#31354A',radius:'22px'},steps:['결제자별 금액',...flow]},
 {id:'sj-split-03',title:'영수증 한 장',action:'전체 영수증을 확인하고 바로 정산',layout:'절취선과 바코드가 있는 인쇄 영수증',nav:'품목 선택과 하단 도구',
 theme:{...common,bg:'#E4EBE3',surface:'#FFFFFF',ink:'#1E312D',muted:'#526763',accent:'#BC3919',onAccent:'#FFFFFF',line:'#C4D3C8',radius:'7px'},steps:['영수증 품목 확인',...flow]},
]
const icons=[Utensils,Ship,Hotel,ShoppingBag]
const categories=['식비','교통','숙박','기타']
const pale=['#FFE4C4','#CEE1FF','#F4DCEB','#D1EDC1']
const pages={home:'',form:'지출 추가',list:'지출 목록',preview:'정산 미리보기',records:'정산 내역',paid:'정산 상세',remove:'지출 삭제',restore:'정산 취소'}
type Page=keyof typeof pages
type Batch={id:number;items:Bill[]}
function Avatar({i}:{i:number}){return <i className="xp-face" style={{background:pale[i]}}>{friends[i][0]}</i>}
export default function App({variant:v,os}:{variant:number;os:'ios'|'android';slot:any}){
 const [bills,save]=useState(sample),[archive,put]=useState<Batch[]>([]),[past,see]=useState<Batch>()
 const [stack,move]=useState<Page[]>([])
 const page=stack.at(-1)||'home', [item,edit]=useState<Bill>(sample[0])
 const next=useRef(sample.length+1)
 const existing=bills.some(x=>x.id===item.id)
 const amount=total(bills)
 const {paid}=settle(bills)
 const shown=page==='paid'&&past?past.items:bills
 const {balance,tx,spent}=settle(shown)
 const valid=item.value>0&&item.value<=999999999&&item.who.length>0
 const t=specs[v].theme
 const style=Object.fromEntries(Object.entries(t).map(([k,val])=>['--ui-'+(k==='onAccent'?'on-accent':k),val]))
 const go=(p:Page)=>move([...stack,p])
 const back=()=>move(stack.slice(0,-1))
 const form=(by=0,bill?:Bill)=>{edit(bill||{id:next.current,name:'',value:0,by,who:[0,1,2,3],cat:0});go('form')}
 const update=(change:Partial<Bill>)=>edit({...item,...change})
 function add(){
   if(!valid)return
   const bill={...item,name:item.name.trim()||categories[item.cat]}
   if(!existing)next.current++
   save(existing?bills.map(b=>b.id===bill.id?bill:b):[bill,...bills])
   back()
 }
 function done(){
   if(!bills.length)return
   const batch={id:next.current++,items:bills}
   put([batch,...archive]);see(batch);save([]);move(['records','paid'])
 }
 function revert(){
   if(!past)return
   put(archive.filter(a=>a.id!==past.id))
   save([...bills,...past.items].sort((a,b)=>b.id-a.id));see(undefined);move([])
 }
 const my=<aside><button data-my-record="" aria-label="정산 내역" onClick={()=>go('records')}><History size={18}/>{v===0?'내역':''}</button><MyEntry style={{minHeight:34}}/></aside>
 const addBtn=<button className="xp-add" data-qa={v===0?'start':'add'} onClick={()=>form()}><Plus size={18}/>지출 추가</button>
 const split=<button className="xp-action" data-qa={v===2&&bills.length&&page==='home'?'start':'split'} disabled={!bills.length} onClick={()=>go('preview')}>정산하기 <ArrowRight size={18}/></button>
 const empty=<button className="xp-empty" data-qa={v===2?'start':undefined} onClick={()=>form()}>새 지출 기록하기 <Plus size={17}/></button>
 const line=(x:Bill)=>{
  const I=icons[x.cat]
  return <button key={x.id} className="xp-expense" onClick={()=>form(x.by,x)}><i style={{background:pale[x.cat]}}><I size={18}/></i><span><b>{x.name}</b><small>{friends[x.by]} 결제 · {x.who.length}명</small></span><strong>{money(x.value)}</strong></button>
 }
 const keywords=(x:Bill)=>[categories[x.cat],friends[x.by],x.value,...x.who.map(id=>friends[id])].join(' ')
 useAppNav({
   visible:['home','records','list'].includes(page),home:['여행','지갑','영수증'][v],onHome:()=>move([]),
   tabs:[
     {label:'지출',icon:'wallet',active:page==='list',go:()=>move(['list'])},
     {label:'정산 기록',icon:'receipt',active:page==='records',go:()=>move(['records'])}
   ],
   search:{hint:'지출, 금액, 참여한 친구 이름',items:[
     ...bills.map(x=>({title:x.name,detail:friends[x.by]+' 결제 · '+money(x.value),keywords:keywords(x),go:()=>form(x.by,x)})),
     ...archive.map(x=>({title:'정산 완료 · '+money(total(x.items)),detail:x.items.map(i=>i.name).join(', '),keywords:x.items.map(keywords).join(' '),go:()=>{see(x);go('paid')}}))
   ]}
 })
 return <div className={'xp-app xp-v'+v} data-os={os} style={style}>
 <div className={'xp-body xp-'+page} key={page}>
 {page==='home'&&v===0&&<>
   <section className="xp-post" style={{backgroundImage:'linear-gradient(#08171D77,transparent 38%,#091C22B8),url('+coast+')'}}>
    <header><b>같이 쓴 돈</b>{my}</header>
    <div><span><MapPin size={15}/> CINQUE TERRE</span><h1>우리의 이탈리아</h1><small>6.12 – 6.16　·　친구 4명</small></div>
   </section>
   <div className="xp-total"><span>함께 쓴 금액 <b>{money(amount)}</b></span><button aria-label="정산하기" data-qa="split" disabled={!bills.length} onClick={()=>go('preview')}>정산하기 <ArrowUpRight size={17}/></button></div>
   <div className="xp-row"><h2>최근 지출</h2><button onClick={()=>go('list')}>전체 보기 <ChevronRight size={15}/></button></div>
   {bills.length?bills.slice(0,3).map(line):<p>정산 내역에 이전 지출을 모아 뒀어요.</p>}
   <footer>{addBtn}</footer>
 </>}
 {page==='home'&&v===1&&<>
   <header><b><Wallet size={21}/> 여행 지갑</b>{my}</header>
   <section className="xp-card">
     <svg viewBox="0 0 360 244" aria-hidden="true">{Array.from({length:66},(_,j)=><path key={j} d={`M-5 ${184+j*2} C70 ${277+j*2} ${145+j*2} 21 ${200+j*2} ${114+j} S351 ${201-j*3} 423 30`} fill="none" stroke="white" opacity={.1+j*.008} strokeWidth=".9"/>)}</svg>
     <div><b>친퀘테레 · 4명</b><Globe size={26}/></div>
     <small>총 결제액</small><strong>{money(amount)}</strong>
     <button onClick={()=>go('list')}>지출 {bills.length}건 보기 <ChevronRight size={16}/></button><Plane className="xp-plane" size={34}/>
   </section>
   <div className="xp-row"><h2>누가 결제했나요?</h2><span>지출 기록</span></div>
   {friends.map((name,i)=><button key={i} className="xp-by" data-qa={i===0?'start':undefined} onClick={()=>form(i)}><Avatar i={i}/><span><b>{name}</b><i><i style={{width:(amount?100*paid[i]/amount:0)+'%',background:pale[i]}}/></i></span><b>{money(paid[i])}</b><Plus size={16}/></button>)}
   <footer>{split}</footer>
 </>}
 {page==='home'&&v===2&&<>
   <header><b><ReceiptText size={22}/>영수증</b>{my}</header>
   <section className="xp-slip"><div className="xp-marks"><b>ITALIA</b><i>0612<br/>0616</i></div>
    <h1>친퀘테레 여행</h1><small>다은 · 지호 · 하린 · 윤재</small>
    <div className="xp-row"><span>항목 / 결제자</span><span>금액 (KRW)</span></div>
    {bills.length?bills.slice(0,4).map(x=><button key={x.id} className="xp-printed" onClick={()=>form(x.by,x)}><span>{x.name}</span><small>{friends[x.by]}</small><b>{x.value.toLocaleString('ko-KR')}</b></button>):empty}
    <button className="xp-more" onClick={()=>go('list')}>전체 {bills.length}건 확인 <ArrowUpRight size={14}/></button>
    <div className="xp-row xp-sum">합계 <b>{money(amount)}</b></div>
    <div className="xp-barcode"/><small>TRIP　N° 0612　·　4 PEOPLE</small>
   </section>
   <footer>{addBtn}{split}</footer>
 </>}
 {page!=='home'&&<header className="xp-nav"><button aria-label="뒤로" data-qa="back" onClick={back}><ArrowLeft size={21}/></button><b>{page==='form'&&existing?'지출 수정':pages[page]}</b>{page==='form'&&existing?<button aria-label="지출 삭제" onClick={()=>go('remove')}><Trash2 size={19}/></button>:<span/>}</header>}
 {page==='list'&&<><h1>{money(amount)}</h1><p>정산 전 지출 {bills.length}건</p>{bills.map(line)}<FlowLink to="teamInvite" label="여행 멤버 초대" subject="우리 여행 정산"/><footer>{addBtn}</footer></>}
 {page==='form'&&<>
  <label>지출 내용<input placeholder="어디에 썼나요?" value={item.name} onChange={e=>update({name:e.target.value})}/></label>
  <div className="xp-choices">{categories.map((a,i)=><button key={i} aria-pressed={item.cat===i} onClick={()=>update({cat:i})}>{a}</button>)}</div>
  <label>결제 금액 (원)<input inputMode="numeric" placeholder="0" aria-label="금액" value={item.value||''} onChange={e=>{const digits=e.target.value.replaceAll(',','');if(/^\d{0,10}$/.test(digits))update({value:Number(digits)})}}/></label>
  {item.value>999999999&&<p>한 건에 999,999,999원까지 기록할 수 있어요.</p>}
  <h2>결제한 사람</h2>
  <div className="xp-choices xp-payer">{friends.map((a,i)=><button key={i} aria-pressed={item.by===i} onClick={()=>update({by:i})}>{a}</button>)}</div>
  <div className="xp-row"><h2>함께 쓴 사람</h2><button onClick={()=>update({who:item.who.length===4?[]:[0,1,2,3]})}>{item.who.length===4?'전체 해제':'전체 선택'}</button></div>
  <div className="xp-choices xp-who">{friends.map((a,i)=><button key={i} aria-pressed={item.who.includes(i)} onClick={()=>update({who:item.who.includes(i)?item.who.filter(n=>n!==i):[...item.who,i]})}>{item.who.includes(i)&&<Check size={14}/>}{a}</button>)}</div>
  {valid?<><div className="xp-split">{shares(item).map(s=><div key={s.i}>{friends[s.i]}<b>{money(s.value)}</b></div>)}</div>{item.value%item.who.length!==0&&<p>남은 금액은 명단 순서대로 1원씩 더해요.</p>}</>:<p>{!item.who.length?'함께 쓴 사람을 한 명 이상 골라 주세요.':'결제 금액을 입력해 주세요.'}</p>}
  <footer><button className="xp-action" disabled={!valid} data-qa="save" onClick={add}>{existing?'수정 완료':'지출 기록하기'} <Check size={18}/></button></footer>
 </>}
 {(page==='preview'||page==='paid')&&<>
   <span className="xp-kicker">{page==='paid'?'정산 기록 완료':'정산할 지출 '+shown.length+'건'}</span><h1>{money(total(shown))}</h1><p>원 단위로 나누어 계산했어요. 실제 이체는 없어요.</p>
   <h2>송금할 금액</h2>
   <section className="xp-panel">{tx.length?tx.map((x,i)=><div className="xp-send" key={i}>{friends[x.from]} <ArrowRight size={16}/> {friends[x.to]}<b>{money(x.value)}</b></div>):<p>친구끼리 주고받을 금액이 없어요.</p>}</section>
   <FlowLink to="talk" label="친구들과 금액 확인" subject="우리 여행 정산"/>
   <h2>개인별 계산</h2>
   {friends.map((x,i)=><div key={i} className="xp-friend"><Avatar i={i}/><span><b>{x}</b><small>분담 {money(spent[i])}</small></span><b>{balance[i]>0?'받을 돈 ':balance[i]<0?'보낼 돈 ':''}{money(Math.abs(balance[i]))}</b></div>)}
   <details><summary>포함된 지출 {shown.length}건</summary>{shown.map(x=><p key={x.id}>{x.name} · {friends[x.by]} 결제 · {money(x.value)}<br/>{shares(x).map(a=>friends[a.i]+' '+money(a.value)).join(' / ')}</p>)}</details>
   <footer>{page==='preview'?<button className="xp-action" data-qa="confirm" onClick={done}>정산 내역 저장 <Check size={18}/></button>:<button className="xp-add" data-qa="undo" onClick={()=>go('restore')}><Undo2 size={18}/>정산 취소</button>}</footer>
 </>}
 {page==='records'&&<><h1>정산 {archive.length}건</h1><p>이 체험에서 기록한 모의 정산 내역이에요.</p>{archive.map(x=><button key={x.id} className="xp-record" onClick={()=>{see(x);go('paid')}}><ReceiptText size={19}/>지출 {x.items.length}건<b>{money(total(x.items))}</b><ChevronRight size={16}/></button>)}
  {bills.length>0&&<footer>{split}</footer>}
 </>}
 {page==='restore'&&<><h1>정산을 취소할까요?</h1><p>정산 내역을 지우고 지출 {past?.items.length}건을 다시 지출 목록에 넣어요.</p><button className="xp-action" data-qa="restore" onClick={revert}>정산 취소하기</button><button className="xp-quiet" onClick={back}>그대로 두기</button></>}
 {page==='remove'&&<><h1>지출을 삭제할까요?</h1><p>{item.name} · {money(item.value)}</p><button className="xp-action" data-qa="remove" onClick={()=>{save(bills.filter(x=>x.id!==item.id));move(stack.slice(0,-2))}}>지출 삭제</button><button className="xp-quiet" onClick={back}>취소</button></>}
 </div></div>
}
