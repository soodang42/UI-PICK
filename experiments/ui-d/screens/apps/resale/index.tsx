import {FlowLink} from '../../account'
import {useState,useId,type CSSProperties,type ReactNode} from 'react'
import {ArrowLeft,ArrowRight,Check,ChevronRight,House,Minus,Plus,Camera,Aperture,Gavel,ReceiptText,Search,Heart,ChevronLeft,CircleCheck,Circle} from 'lucide-react'
import {MyEntry} from '../../account'
import './resale.css'
export const specs=[
  {
    "id": "sj-resale-01",
    "title": "한정판 수첩",
    "action": "수집품을 하나씩 보기",
    "layout": "크림색 단독 카메라 전시와 한정 번호",
    "nav": "전시 이동과 검색·관심·입찰 탭",
    "theme": {
      "bg": "#FCF9F0",
      "surface": "#FFFDF8",
      "ink": "#29241F",
      "muted": "#635E54",
      "accent": "#78281F",
      "onAccent": "#FFFFFF",
      "line": "#E4DCD1",
      "radius": "8px",
      "font": "Pretendard, sans-serif",
      "gap": "18px",
      "duration": "220ms"
    },
    "steps": [
      "상태 확인",
      "입찰가",
      "상한",
      "종료"
    ]
  },
  {
    "id": "sj-resale-02",
    "title": "경매 보드",
    "action": "물건 검색과 최고가 비교",
    "layout": "야간 시세 보드와 두 열 카메라 사진",
    "nav": "검색 필드·가격 정렬과 입찰 탭",
    "theme": {
      "bg": "#121416",
      "surface": "#202329",
      "ink": "#F8FAFB",
      "muted": "#BEBFC6",
      "accent": "#BDF076",
      "onAccent": "#213314",
      "line": "#34373C",
      "radius": "15px",
      "font": "Pretendard, sans-serif",
      "gap": "16px",
      "duration": "180ms"
    },
    "steps": [
      "검색",
      "입찰",
      "타인 시뮬레이션",
      "낙찰"
    ]
  },
  {
    "id": "sj-resale-03",
    "title": "예산 필터",
    "action": "희망 한도에 맞는 물건 찾기",
    "layout": "예산 슬라이더와 입찰 가능한 상품 목록",
    "nav": "예산 조절과 관심·경매 기록 탭",
    "theme": {
      "bg": "#F2F4F8",
      "surface": "#FFFFFF",
      "ink": "#18213A",
      "muted": "#566277",
      "accent": "#284BBD",
      "onAccent": "#FFFFFF",
      "line": "#D7DFE9",
      "radius": "20px",
      "font": "Pretendard, sans-serif",
      "gap": "17px",
      "duration": "170ms"
    },
    "steps": [
      "예산 선택",
      "경매",
      "최소가 확인",
      "결과"
    ]
  }
]
const brands=["포토캐비닛","리비드","프레임픽"]
import dslr from '../../assets/product0.webp'
import point from '../../assets/product1.webp'
import twin from '../../assets/product2.webp'
import yellow from '../../assets/product3.webp'
const items=[
 {pic:dslr,title:'실버 리플렉스',grade:'A',serial:'117 / 300',note:'실버 프리즘과 검은 가죽의 조합. 상판에 생활 기스가 있어요.',base:130,reserve:150},
 {pic:point,title:'샴페인 포켓',grade:'B',serial:'351 / 500',note:'손바닥에 들어오는 똑딱이. 모서리에 도색이 살짝 벗겨졌어요.',base:90,reserve:115},
 {pic:twin,title:'트윈 파인더',grade:'A',serial:'08 / 120',note:'위에서 들여다보는 이안 카메라. 원래 가죽 케이스가 포함돼요.',base:215,reserve:235},
 {pic:yellow,title:'레몬 에디션',grade:'S',serial:'39 / 210',note:'사용 흔적이 적은 노랑 한정판. 전용 손목 끈이 함께 있어요.',base:65,reserve:85}
]
const ids=[0,1,2,3],pt=(n:number)=>n+' P'
type Bid={high:number,mine:boolean,max:number,last:number,done:boolean,log:string[]}
type Page='홈'|'검색'|'관심'|'내 입찰'|'물건 상세'|'입찰하기'|'상한 조정'|'경매 종료'|'결과'
const initial=(i:number):Bid=>({high:items[i].base,mine:false,max:0,last:0,done:false,log:[]})
const status=(b:Bid,i:number)=>b.done?b.high<items[i].reserve?'유찰':b.mine?'낙찰':'다른 사람 낙찰':b.mine?'내가 최고가':b.last?'최고가 갱신':'진행 중'
export function Art({v}:{v:number}){
 return <div className={'rsl-art rsl-a'+v}>{!v?<><i/><img src={dslr} alt=""/></>:v===1?<><img src={point} alt=""/><img src={twin} alt=""/></>:<><i/><img src={yellow} alt=""/></>}</div>
}
export default function Resale({variant:v}:{variant:number,os:'ios'|'android',slot:any}){
 const [stack,move]=useState<Page[]>(['홈'])
 const theme=Object.fromEntries(Object.entries(specs[v].theme).map(([k,x])=>['--rsl-'+k,x])) as CSSProperties
 const page=stack.at(-1)!,go=(p:Page)=>move(a=>[...a,p]),back=()=>move(a=>a.length>1?a.slice(0,-1):a),home=()=>move(['홈'])
 const primary=(s:string,onClick:()=>void,off=false,qa=false)=><button data-qa={qa?'start':undefined} className="rsl-fill" onClick={onClick} disabled={off}>{s}<ArrowRight size={17}/></button>
 const alt=(s:string,onClick:()=>void)=><button className="rsl-alt" onClick={onClick}>{s}</button>
 const row=(s:string,x:string)=><div className="rsl-row"><span>{s}</span><b>{x}</b></div>
 const select=(names:string[],n:number,change:(i:number)=>void)=><div className="rsl-choices">{names.map((s,i)=><button key={s} aria-pressed={n===i} onClick={()=>change(i)}>{s}</button>)}</div>
 const nav=<div className="rsl-header"><b className="rsl-brand">{[<Aperture size={23}/>,<Gavel size={22}/>,<Camera size={22}/>][v]}{brands[v]}</b><button data-my-record aria-label="내 입찰" onClick={()=>go('내 입찰')}><ReceiptText size={18}/>내 입찰</button><MyEntry/></div>
 let body:ReactNode,foot:ReactNode
 const [all,save]=useState<Bid[]>(ids.map(initial)),[i,focus]=useState([0,2,3][v]),[liked,like]=useState<number[]>([1]),[query,find]=useState(''),[sort,rank]=useState(0)
 const [amount,write]=useState(''),[auto,enable]=useState(true),[cap,change]=useState(''),[max,budget]=useState(250)
 const item=items[i],b=all[i],start=b.high+5
 const amountOK=Number.isInteger(+amount)&&+amount%5===0&&+amount>=start&&+amount<=1000
 const maxOK=Number.isInteger(+cap)&&+cap%5===0&&+cap>=(page==='상한 조정'?b.high:+amount)&&+cap<=1000
 const scope:Page[]=['홈','검색','관심','내 입찰']
 const tabs=<nav className="rsl-tabs" aria-label="입찰 탐색">{scope.map((s,j)=>{const Icon=[House,Search,Heart,Gavel][j];return <button key={s} aria-label={s==='내 입찰'?'입찰 탭':s} aria-pressed={s===page} onClick={()=>move(!j?['홈']:['홈',s])}><Icon size={17}/>{s}</button>})}</nav>
 const searchBox=<label className="rsl-search"><Search size={18}/><input type="search" placeholder="카메라 이름이나 한정 번호 검색" aria-label="물건 검색" value={query} onChange={e=>find(e.target.value)}/></label>
 const sortBy=(j:number,k:number)=>sort===1?all[j].high-all[k].high:sort===2?all[k].log.length-all[j].log.length:0
 const match=ids.filter(k=>(items[k].title+' 카메라 '+items[k].serial).replaceAll(' ','').includes(query.trim().replaceAll(' ',''))).sort(sortBy)
 const open=(k:number)=>{focus(k);go(all[k].done?'결과':'물건 상세')}
 const fav=(k:number)=><button className="rsl-heart" aria-label={items[k].title+' 관심'} aria-pressed={liked.includes(k)} onClick={()=>like(liked.includes(k)?liked.filter(x=>x!==k):[k,...liked])}><Heart size={18} fill={liked.includes(k)?'currentColor':'none'}/></button>
 const list=(a:number[],qa=false)=>a.length?<div className="rsl-list">{a.map((k,ix)=><div key={k}><button data-qa={qa&&!ix?'start':undefined} onClick={()=>open(k)}><img alt="" src={items[k].pic}/><span><small>{status(all[k],k)} · {items[k].grade}급</small><b>{items[k].title}</b><strong>{pt(all[k].high)}</strong></span></button>{fav(k)}</div>)}</div>:<div className="rsl-center"><Camera size={37}/><h2>{page==='관심'?'관심 카메라가 없어요':page==='내 입찰'?'입찰 기록이 없어요':'조건에 맞는 물건이 없어요'}</h2>{alt('전체 보기',()=>{find('');rank(0);move(['홈','검색'])})}</div>
 function set(next:Partial<Bid>){save(all.map((x,j)=>i===j?{...x,...next}:x))}
 function enter(){
   write(String(start));enable(true);change(String(Math.min(1000,start+15)));go('입찰하기')
 }
 function submit(){
   if(!amountOK||auto&&!maxOK||b.done)return
   set({high:+amount,mine:true,last:+amount,max:auto?+cap:0,log:['내 입찰 · '+pt(+amount),...b.log]});back()
 }
 function rival(){
   if(b.high>=1000||b.done)return
   const rivalPrice=b.high+5,inc=rivalPrice+5,log=['다른 참여자 · '+pt(rivalPrice),...b.log]
   if(b.max>=inc)set({high:inc,last:inc,mine:true,log:['내 자동 입찰 · '+pt(inc),...log]})
   else set({high:rivalPrice,mine:false,max:0,log})
 }
 const field=(title:string,x:string,fn:(s:string)=>void)=><label className="rsl-field">{title}<input aria-label={title} inputMode="numeric" value={x} onChange={e=>fn(e.target.value.replace(/\D/g,''))}/></label>
 const details=<><div className="rsl-product"><img alt={item.title} src={item.pic}/>{fav(i)}</div><h1>{item.title}</h1><p>{item.grade}급 · {item.serial}　{item.note}</p></>
 const logs=<div className="rsl-info">{row('현재 최고가',pt(b.high))}{row('최소 낙찰가',pt(item.reserve))}{b.last>0&&row('내 마지막 입찰',pt(b.last))}{b.max>0&&row('자동 상한',pt(b.max))}</div>
 const demo=<small className="rsl-note">모의 경매 · 포인트는 결제하거나 환전할 수 없어요.</small>
 if(page==='홈'&&!v){
   body=<div className="rsl-main rsl-archive"><div className="rsl-flex"><small>COLLECTION　0{i+1}</small>{fav(i)}</div>
   <h1>{item.title}</h1><button className="rsl-focus" data-qa="start" onClick={()=>open(i)}><img src={item.pic} alt={item.title}/></button>
   <div className="rsl-flex"><button aria-label="이전 물건" onClick={()=>focus((i+3)%4)}><ChevronLeft/></button><b>{item.serial}</b><button aria-label="다음 물건" onClick={()=>focus((i+1)%4)}><ChevronRight/></button></div>
   {row(status(b,i),pt(b.high))}{demo}</div>
   foot=primary('물건 자세히 보기',()=>open(i))
 }else if(page==='홈'&&v===1){
   body=<div className="rsl-main rsl-live"><div className="rsl-flex"><h1>모의 경매</h1><small>{all.filter(x=>!x.done).length}건 진행 중</small></div>{searchBox}
    {select(['추천순','낮은 가격','입찰 많은 순'],sort,rank)}
    {list(match,true)}{demo}</div>
 }else if(page==='홈'){
   body=<div className="rsl-main rsl-budget"><h1>얼마까지 쓸까요?</h1>
    <div className="rsl-limit"><b>{pt(max)}</b><input aria-label="가상 예산" type="range" min={70} max={1000} step={5} value={max} onChange={e=>budget(+e.target.value)}/><small>70 P　–　1,000 P</small></div>
    <h2>예산 안에서 입찰 가능</h2>{list([3,0,1,2].filter(j=>!all[j].done&&all[j].high+5<=max),true)}{demo}</div>
 }else if(page==='검색'){
   body=<div className="rsl-main">{searchBox}{select(['추천순','낮은 가격','입찰 많은 순'],sort,rank)}{list(match)}</div>
 }else if(page==='관심'){
   body=<div className="rsl-main"><h1>관심 {liked.length}</h1>{list(liked)}<FlowLink to="prefs" label="관심 경매 알림 설정" subject="경매 알림"/></div>
 }else if(page==='내 입찰'){
   body=<div className="rsl-main"><h1>내 경매 기록</h1><p>입찰한 물건과 종료한 경매를 모았어요.</p>{list(ids.filter(x=>all[x].last||all[x].done))}</div>
 }else if(page==='물건 상세'){
  body=<div className="rsl-main">{details}{logs}
   <h2>{status(b,i)}</h2>
   <FlowLink to="talk" label="판매자에게 질문" subject={item.title+' · 판매자'}/>
   {b.mine&&<button className="rsl-row" onClick={()=>{enable(!!b.max);change(String(b.max||b.high));go('상한 조정')}}>자동 상한 조정<ChevronRight size={18}/></button>}
   <button className="rsl-row" disabled={b.high>=1000} onClick={rival}>다른 참여자 입찰 시뮬레이션<Plus size={17}/></button>
   {b.log.map((s,j)=><p key={j}>{s}</p>)}{demo}</div>
  foot=<div className="rsl-actions">{alt('경매 종료',()=>go('경매 종료'))}{primary('입찰하기',enter,b.high>=1000||b.mine)}</div>
 }else if(page==='입찰하기'||page==='상한 조정'){
  const edit=page==='상한 조정'
  body=<div className="rsl-main"><h1>{item.title}</h1>{row('최고가',pt(b.high))}
   {!edit&&field('내 입찰가',amount,write)}<button role="checkbox" className="rsl-row" onClick={()=>enable(!auto)} aria-checked={auto}>자동 입찰{auto?<CircleCheck/>:<Circle/>}</button>
   {auto&&field('자동 입찰 상한',cap,change)}
   <div className="rsl-hint">5 P 단위로 최대 1,000 P까지 가능해요. {edit?'현재 최고가 이상으로 설정하세요.':'최소 '+pt(start)+'부터 입력하세요.'} 자동 입찰은 타인의 입찰보다 5 P 높게, 상한까지만 응답해요.</div>
   {auto&&!maxOK&&<p>상한을 확인해 주세요.</p>}{!edit&&!amountOK&&<p>입찰가를 확인해 주세요.</p>}{demo}</div>
  foot=primary(edit?'상한 저장':'모의 입찰 확정',edit?()=>{set({max:auto?+cap:0});back()}:submit,(!edit&&!amountOK)||(auto&&!maxOK))
 }else if(page==='경매 종료'){
   body=<div className="rsl-main"><h1>경매를 종료할까요?</h1>{logs}<p>최소 낙찰가보다 낮으면 유찰돼요. 종료하면 추가로 입찰할 수 없어요.</p></div>
   foot=<div className="rsl-actions">{alt('계속 입찰',back)}{primary('종료 확정',()=>{set({done:true});move(['홈','결과'])})}</div>
 }else if(page==='결과'){
   body=<div className="rsl-main"><div className="rsl-focus"><img alt="" src={item.pic}/></div><h1>{status(b,i)}</h1>
    <p>{item.title} · {b.high<item.reserve?'최소 낙찰가에 닿지 못했어요.':b.mine?'내가 가장 높은 가격을 제시했어요.':'다른 참여자가 가장 높은 가격을 제시했어요.'}</p>{logs}{demo}
    <FlowLink to="support" label="낙찰 결과 문의" subject={item.title}/></div>
   foot=primary('입찰 기록 보기',()=>move(['홈','내 입찰']))
 }
 return <div className={'rsl-app rsl-v'+v} style={theme}>{page==='홈'?nav:<div className="rsl-bar"><button data-qa="back" aria-label="뒤로" onClick={back}><ArrowLeft size={21}/></button><b>{page}</b><button aria-label="처음으로" onClick={home}><House size={20}/></button></div>}
 <div key={page} className="rsl-scroll">{body}</div>{foot&&<div className="rsl-foot">{foot}</div>}{scope.includes(page)&&tabs}</div>
}
