import {FlowLink} from '../../account'
import {useAppNav} from '../../AppNav'
import {useState,type CSSProperties,type ReactNode} from 'react'
import {ArrowLeft,ArrowRight,CarFront,Check,Circle,CircleCheck,ChevronRight,Gauge as Speed,House,Plus,ReceiptText,Settings,Wrench} from 'lucide-react'
import {MyEntry} from '../../account'
import {Gauge,Part,Van} from './Objects'
import './car.css'
const font='Pretendard, sans-serif'
const palette=[
 {bg:'#F2F6FC',surface:'#FFFFFF',ink:'#12243C',muted:'#596B80',accent:'#1555C4',onAccent:'#FFFFFF',line:'#D8E2F1',radius:'19px',font,gap:'17px',duration:'220ms'},
 {bg:'#151920',surface:'#20262F',ink:'#F8FBFF',muted:'#B5C0CF',accent:'#FFAF62',onAccent:'#1E1E1E',line:'#34404A',radius:'11px',font,gap:'14px',duration:'180ms'},
 {bg:'#FAF7EC',surface:'#FFFEF8',ink:'#173C3C',muted:'#546562',accent:'#116255',onAccent:'#FFFFFF',line:'#D8DFD4',radius:'14px',font,gap:'16px',duration:'200ms'}
]
const steps=['관리 항목','주기 변경','견적 비교','정비 등록','내역 확인','기록 취소']
export const specs=[
 {id:'sj-car-01',title:'내 차의 하루',action:'정비 시점이 가까운 항목 보기',layout:'차량 일러스트와 관리 시점별 카드',nav:'차량 요약에서 필요한 항목으로',theme:palette[0],steps:['차량 상태',...steps]},
 {id:'sj-car-02',title:'거리 계기판',action:'누적 주행 거리 갱신',layout:'원형 주행 계기판과 항목별 정비 시점 막대',nav:'계기판에서 주행 거리 수정과 관리',theme:palette[1],steps:['주행 거리 입력',...steps]},
 {id:'sj-car-03',title:'정비 견적표',action:'부품을 골라 견적 담기',layout:'부품별 그림과 가격이 담긴 견적 수첩',nav:'수첩에서 여러 항목 선택과 견적 계산',theme:palette[2],steps:['부품 선택',...steps]}
]
const brands=['카노트','마일룸','바른정비']
const names=['엔진오일','실내 필터','타이어','배터리']
const parts=[46000,17000,240000,98000],labor=[18000,7000,46000,16000]
const initials=[38600,32100,25200,13200],base=[10000,15000,40000,50000]
const ids=[0,1,2,3]
const money=(a:number)=>a.toLocaleString('ko-KR')+'원'
const km=(a:number)=>a.toLocaleString('ko-KR')+' km'
const shops=['모퉁이 정비','서쪽 차고']
const item=(i:number,x:number)=>parts[i]+labor[i]+(x?[3000,-3000,-15000,4000][i]:0)
const subtotal=(a:number[],x:number)=>a.reduce((s,i)=>s+item(i,x),0)
type Phase='홈'|'거리 수정'|'소모품 관리'|'관리 주기'|'견적 비교'|'기록 확인'|'정비 내역'|'정비 상세'|'기록 취소'
type RecordItem={id:number,km:number,items:number[],shop:number,note:string}
export function Art({v}:{v:number}){
 return !v?<Van/>:v===1?<div className="crd-meter"><Gauge/></div>:<div className="crd-art">{ids.map(i=><Part key={i} i={i}/>)}</div>
}
export default function Car({variant:v}:{variant:number,os:'ios'|'android',slot:any}){
 const [stack,move]=useState<Phase[]>(['홈']),[mileage,setKm]=useState(48400),[periods,setCycles]=useState(base),[draft,write]=useState(''),[part,choose]=useState(0)
 const [chosen,pick]=useState<number[]>([]),[shop,setShop]=useState(0),[note,memo]=useState(''),[history,save]=useState<RecordItem[]>([]),[target,focus]=useState(0)
 const theme=Object.fromEntries(Object.entries(palette[v]).map(([k,x])=>['--crd-'+k,x])) as CSSProperties
 const page=stack.at(-1)!,go=(p:Phase)=>move(a=>[...a,p]),back=()=>move(a=>a.length>1?a.slice(0,-1):a),home=()=>move(['홈'])
 const r=history.find(x=>x.id===target)
 const prev=(i:number)=>history.find(t=>t.items.includes(i))?.km??initials[i]
 const delta=(i:number)=>prev(i)+periods[i]-mileage
 const desc=(i:number)=>delta(i)<=0?'설정 거리 도달':km(delta(i))+' 남음'
 const sorted=[...ids].sort((a,b)=>delta(a)-delta(b))
 const warn=sorted.filter(i=>delta(i)<=500)
 const toggle=(i:number)=>pick(chosen.includes(i)?chosen.filter(t=>t!==i):[...chosen,i])
 const summary=(x:number[])=>x.map(i=>names[i]).join(' · ')
 const numeric=Number(draft),valid=draft.trim()!==''&&Number.isInteger(numeric)&&numeric>=mileage&&numeric<=999999
 function record(){
   if(!chosen.length)return
   const id=1+(history[0]?.id??0)
   save([{id,km:mileage,items:chosen,shop,note},...history]);focus(id);pick([]);memo('');move(['홈','정비 상세'])
 }
 function edit(){write(String(mileage));go('거리 수정')}
 function cycle(i:number){choose(i);write(String(periods[i]));go('관리 주기')}
 const nav=<div className="crd-header"><b className="crd-brand">{v===0?<CarFront size={23}/>:v===1?<Speed size={23}/>:<Wrench size={22}/>}{brands[v]}</b><button data-my-record aria-label="정비 내역" onClick={()=>go('정비 내역')}><ReceiptText size={18}/>정비 내역</button><MyEntry/></div>
 const primary=(s:string,onClick:()=>void,off=false,qa=false)=><button data-qa={qa?'start':undefined} className="crd-fill" onClick={onClick} disabled={off}>{s}<ArrowRight size={17}/></button>
 const alt=(s:string,onClick:()=>void)=><button className="crd-alt" onClick={onClick}>{s}</button>
 const row=(s:string,x:string)=><div className="crd-row"><span>{s}</span><b>{x}</b></div>
 const input=(title:string)=><label className="crd-input"><b>{title}</b><div><input aria-label={title} type="text" inputMode="numeric" value={draft} onChange={e=>write(e.target.value.replace(/[^0-9]/g,''))}/>km</div></label>
 const bars=(n:number)=><div className="crd-bars">{sorted.slice(0,n).map(i=><button className="crd-row" key={i} onClick={()=>cycle(i)}>
  {v===0&&<div className="crd-part"><Part i={i}/></div>}<span><span className="crd-flex"><b>{names[i]}</b><small>{desc(i)}</small></span>
  <span className="crd-barTrack"><i style={{width:Math.min(100,100*(mileage-prev(i))/periods[i])+'%'}}/></span></span><ChevronRight size={17}/></button>)}</div>
 const notice=<p className="crd-note">주기는 가상 설정값이며 실제 차량의 정비 기준과 달라요.</p>
 const action=primary(chosen.length?chosen.length+'개 · 견적 비교':'항목을 선택해 주세요',()=>go('견적 비교'),!chosen.length)
 const service=(i:number)=><button className="crd-pick" key={i} aria-pressed={chosen.includes(i)} onClick={()=>toggle(i)}>
    <div className="crd-part"><Part i={i}/></div><span><b>{names[i]}</b><small>{desc(i)} · {money(item(i,0))}</small></span>{chosen.includes(i)?<CircleCheck size={21}/>:<Circle size={21}/>}</button>
 const receipt=(x:number[],a:number)=><div className="crd-info">{x.map(i=><div key={i}>{row(names[i],money(item(i,a)))}</div>)}{row('합계',money(subtotal(x,a)))}</div>
 useAppNav({
   visible:['홈','소모품 관리','정비 내역'].includes(page),home:['내 차','주행','견적'][v],onHome:home,
   tabs:[
     {label:'소모품',icon:'settings',active:page==='소모품 관리',go:()=>move(['홈','소모품 관리'])},
     {label:'정비 기록',icon:'history',active:page==='정비 내역',go:()=>move(['홈','정비 내역'])}
   ],
   search:{hint:'소모품, 정비소 또는 메모',items:[
     ...sorted.map(i=>({title:names[i],detail:'교환 주기 '+km(periods[i])+' · '+desc(i),keywords:String(periods[i]),go:()=>cycle(i)})),
     ...history.map(x=>({title:summary(x.items),detail:shops[x.shop]+' · '+km(x.km),keywords:x.note+' '+x.km,go:()=>{focus(x.id);go('정비 상세')}}))
   ]}
 })
 let body:ReactNode,foot:ReactNode
 if(page==='홈'&&!v){
  body=<><div className="crd-garage"><small>내 차　01</small><h1>하늘빛 SUV</h1><Van/>
   <button onClick={edit}>{km(mileage)}<ChevronRight size={15}/></button></div>
   <div className="crd-main"><div className="crd-flex"><h2>관리 시점이 가까워요</h2><b>{warn.length}개</b></div>{bars(3)}{notice}</div></>
  foot=primary('관리 항목 선택',()=>go('소모품 관리'),false,true)
 }else if(page==='홈'&&v===1){
  body=<div className="crd-main crd-dashboard"><div className="crd-flex"><b>하늘빛 SUV</b><small>누적 1만 km 단위</small></div><Gauge km={mileage}/>
  {primary('주행 거리 수정',edit,false,true)}<h2 className="crd-sub">다음 정비까지</h2>{bars(4)}{notice}</div>
  foot=alt('정비 비용 비교',()=>go('소모품 관리'))
 }else if(page==='홈'){
   body=<div className="crd-main crd-catalog"><h1>어떤 정비가 필요하세요?</h1>
   <button className="crd-row" onClick={edit}><span>하늘빛 SUV</span>{km(mileage)}<ChevronRight size={16}/></button>
   <div className="crd-parts">{ids.map(i=><button data-qa={!i?'start':undefined} key={i} onClick={()=>toggle(i)} aria-pressed={chosen.includes(i)}>
   {chosen.includes(i)?<CircleCheck size={20}/>:<Plus size={20}/>}<Part i={i}/><b>{names[i]}</b><small>{money(Math.min(item(i,0),item(i,1)))}부터</small></button>)}</div>
   <button className="crd-row" onClick={()=>go('소모품 관리')}><Settings size={20}/><span>관리 주기와 세부 견적</span><ChevronRight size={17}/></button></div>
   foot=action
 }else if(page==='거리 수정'){
  body=<div className="crd-main"><h1>계기판에 몇 km로 나오나요?</h1><p>현재 {km(mileage)}부터 999,999 km까지 입력할 수 있어요.</p>{input('누적 주행 거리')}
  <div className="crd-actions">{[100,500,1000].map(n=><button className="crd-alt" key={n} onClick={()=>write(String(Math.min(999999,(valid?numeric:mileage)+n)))}>+{n}</button>)}</div>
  {!valid&&<p>저장된 거리보다 작거나 범위를 벗어났어요.</p>}</div>
  foot=primary('거리 저장',()=>{setKm(numeric);back()},!valid)
 }else if(page==='소모품 관리'){
  body=<div className="crd-main"><h2>정비할 항목을 선택하세요</h2><p>모퉁이 정비의 공임 포함 예상가예요.</p>
  {ids.map(service)}<h2 className="crd-sub">주기 조절</h2>{ids.map(i=><button key={i} className="crd-row" onClick={()=>cycle(i)}><span>{names[i]}</span>{km(periods[i])}<ChevronRight size={15}/></button>)}{notice}</div>
  foot=action
 }else if(page==='관리 주기'){
  const ok=Number.isInteger(numeric)&&numeric>=100&&numeric<=100000
  body=<div className="crd-main"><h1>{names[part]}</h1>{input('나의 관리 간격')}<p>100~100,000 km 사이로 지정해 주세요.</p>
   <div className="crd-info">{row('최근 기록',km(prev(part)))}{row('다음 표시',ok?km(prev(part)+numeric):'간격을 입력하세요')}</div>{notice}
   <FlowLink to="taskNew" label="정비 일정 등록" subject={names[part]+' 점검'}/></div>
  foot=primary('주기 저장',()=>{setCycles(periods.map((x,i)=>i===part?numeric:x));back()},!ok)
 }else if(page==='견적 비교'){
  body=<div className="crd-main"><h1>{chosen.length}개 항목 견적</h1><p>가상 정비소의 부품과 공임을 더한 금액이에요.</p>
   {shops.map((label,i)=><button className="crd-pick" aria-pressed={shop===i} key={i} onClick={()=>setShop(i)}><span><b>{label}</b><small>{i?'1.2km · 내일 오전':'420m · 오늘 오후'}</small></span><b>{money(subtotal(chosen,i))}</b></button>)}
   <FlowLink to="routeType" label="선택한 정비소 길찾기" subject={shops[shop]}/>
   {receipt(chosen,shop)}<label className="crd-input">정비 메모<input value={note} onChange={e=>memo(e.target.value)} placeholder="남기고 싶은 내용"/></label></div>
  foot=primary('정비 기록 미리보기',()=>go('기록 확인'))
 }else if(page==='기록 확인'){
  body=<div className="crd-main"><h1>정비를 마쳤나요?</h1><p>기록 시 선택한 항목의 주기가 현재 거리부터 새로 계산돼요.</p>
  {row('정비소',shops[shop])}{row('누적 거리',km(mileage))}{receipt(chosen,shop)}
  <p>실제 정비 예약이나 결제는 진행되지 않아요.</p></div>
  foot=primary('정비 완료로 기록',record)
 }else if(page==='정비 내역'){
   body=<div className="crd-main"><h1>나의 정비 {history.length}건</h1>
   {!history.length&&<div className="crd-center"><Wrench size={32}/><h2>아직 남긴 기록이 없어요</h2></div>}
   {history.map(r=><button className="crd-row" key={r.id} onClick={()=>{focus(r.id);go('정비 상세')}}><span><b>{summary(r.items)}</b><small>{km(r.km)} · {shops[r.shop]}</small></span>{money(subtotal(r.items,r.shop))}<ChevronRight size={17}/></button>)}</div>
   foot=primary('정비 항목 보기',()=>go('소모품 관리'))
 }else if(page==='정비 상세'&&r){
  body=<div className="crd-main"><h1>{shops[r.shop]}</h1><p>정비 완료 · {km(r.km)}</p>{receipt(r.items,r.shop)}
  {r.note&&<p className="crd-memo">{r.note}</p>}
  <FlowLink to="review" label="정비소 이용 후기 작성" subject={shops[r.shop]}/>
  <h2 className="crd-sub">현재 주기로 본 다음 기록</h2>{r.items.map(i=><div key={i}>{row(names[i],km(r.km+periods[i]))}</div>)}{notice}</div>
  foot=alt('기록 취소',()=>go('기록 취소'))
 }else if(page==='기록 취소'&&r){
  body=<div className="crd-main"><h1>정비 기록을 취소할까요?</h1><p>남은 기록을 기준으로 관리 시점을 다시 계산해요.</p>{receipt(r.items,r.shop)}</div>
  foot=<div className="crd-actions">{alt('기록 유지',back)}{primary('취소 확정',()=>{save(history.filter(x=>x.id!==target));move(['홈','정비 내역'])})}</div>
 }
 return <div className={'crd-app crd-v'+v} style={theme}>{page==='홈'?nav:<div className="crd-bar"><button data-qa="back" aria-label="뒤로" onClick={back}><ArrowLeft size={21}/></button><b>{page}</b><button aria-label="처음으로" onClick={home}><House size={20}/></button></div>}
 <div key={page} className="crd-scroll">{body}</div>{foot&&<div className="crd-foot">{foot}</div>}</div>
}
