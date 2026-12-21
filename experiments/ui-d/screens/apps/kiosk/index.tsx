import {FlowLink} from '../../account'
import {useAppNav} from '../../AppNav'
import {useState,useId,type CSSProperties,type ReactNode} from 'react'
import {ArrowLeft,ArrowRight,Check,ChevronRight,House,Minus,Plus,Coffee,CupSoda,ReceiptText,Store} from 'lucide-react'
import {MyEntry} from '../../account'
import './kiosk.css'
export const specs=[
  {
    "id": "sj-kiosk-01",
    "title": "크림 라떼 한 잔",
    "action": "시즌 음료 바로 선택",
    "layout": "크림 라떼를 배경으로 한 시즌 화보와 음료 행",
    "nav": "추천 메뉴와 빠른 선택",
    "theme": {
      "bg": "#FCF6EC",
      "surface": "#FFFDF8",
      "ink": "#39221A",
      "muted": "#795D51",
      "accent": "#AF3319",
      "onAccent": "#FFFFFF",
      "line": "#EADCCE",
      "radius": "15px",
      "font": "Pretendard, sans-serif",
      "gap": "18px",
      "duration": "220ms"
    },
    "steps": [
      "추천 음료",
      "옵션",
      "장바구니",
      "주문표",
      "진동벨"
    ]
  },
  {
    "id": "sj-kiosk-02",
    "title": "취향에 맞는 컵",
    "action": "종류별 메뉴 비교",
    "layout": "두 열 음료 진열장과 커피 필터",
    "nav": "카테고리와 상품 카드",
    "theme": {
      "bg": "#F4F9F4",
      "surface": "#FFFFFF",
      "ink": "#193C36",
      "muted": "#536F68",
      "accent": "#005B4A",
      "onAccent": "#FFFFFF",
      "line": "#D9E6DB",
      "radius": "22px",
      "font": "Pretendard, sans-serif",
      "gap": "16px",
      "duration": "180ms"
    },
    "steps": [
      "종류 필터",
      "메뉴",
      "샷과 얼음",
      "주문",
      "수령"
    ]
  },
  {
    "id": "sj-kiosk-03",
    "title": "테이크아웃 번호표",
    "action": "번호로 음료 찾기",
    "layout": "노란 메뉴판과 단가 목록",
    "nav": "주문표와 음료별 목록",
    "theme": {
      "bg": "#F9D54F",
      "surface": "#FFFCEE",
      "ink": "#211D17",
      "muted": "#53421A",
      "accent": "#292114",
      "onAccent": "#FFFBE8",
      "line": "#D6B546",
      "radius": "7px",
      "font": "Pretendard, sans-serif",
      "gap": "17px",
      "duration": "170ms"
    },
    "steps": [
      "번호 선택",
      "품절과 대체 메뉴",
      "주문표",
      "수령"
    ]
  }
]
const brands=["모닝크림","라운드컵","한잔스탠드"]
const menu=['솔티 크림 라떼','아메리카노','바닐라 라떼','유자 에이드','말차 라떼']
const prices=[5700,3700,4900,4500,5600]
const money=(n:number)=>n.toLocaleString('ko-KR')+'원'
const size=['기본','크게']
const ice=['적게','보통','가득']
type Item={i:number,big:number,hot:number,shots:number,ice:number,n:number}
type Order={num:number,items:Item[],status:number}
type Page='홈'|'음료 옵션'|'품절'|'담은 음료'|'주문표'|'내 주문'|'취소 확인'
const plain=(i:number):Item=>({i,n:1,big:0,hot:0,shots:0,ice:1})
const cost=(a:Item)=>(prices[a.i]+a.big*600+a.shots*500)*a.n
const sum=(c:Item[])=>c.reduce((a,b)=>a+cost(b),0)
const explain=(a:Item)=>[size[a.big],a.hot?'따뜻하게':'얼음 '+ice[a.ice],a.shots?'샷 '+a.shots+'개 추가':''].filter(Boolean).join(' · ')
const status=['접수','제조 중','픽업 가능','수령 완료','취소됨']
function Cup({i,hot=false}:{i:number,hot?:boolean}){
 const k='cup'+useId().replaceAll(':',''),g=(j:number)=>'url(#'+k+j+')'
 const dark=['#8B4E2E','#331D1A','#9B502A','#F59C15','#457234'][i]
 const milk=['#FFF2D7','#A05225','#F3E0BE','#F7DC44','#DCE7B3'][i]
 return <svg width="100%" height="100%" viewBox="0 0 224 224" aria-hidden>
 <defs>
 <clipPath id={k+'cup'}><path d="M49 53H175L161 191Q113 208 63 191Z"/></clipPath>
 {[[milk,dark,dark],[dark,milk,milk],['#FFFEF6','#FFFAEB','#D9BCA3'],['#96674D','#653A27','#28170B']].map(([x,y,z],j)=><linearGradient id={k+j} key={j} x1="0" y1="0" x2=".1" y2="1"><stop stopColor={x}/><stop offset=".5" stopColor={y}/><stop offset="1" stopColor={z}/></linearGradient>)}
 <linearGradient id={k+4}><stop stopColor="white" stopOpacity=".62"/><stop offset=".17" stopColor="white" stopOpacity=".04"/><stop offset=".79" stopColor="#411500" stopOpacity="0"/><stop offset="1" stopColor="#391B0D" stopOpacity=".3"/></linearGradient>
 </defs>
 <ellipse cx="116" cy="200" rx="72" ry="11" fill="#532813" opacity=".12"/>
 <g clipPath={'url(#'+k+'cup)'}>
 <rect x={36} y={40} width={149} height={169} fill={g(1)}/>
 <path d="M25 64H178V93Q132 90 138 141Q121 153 105 111T52 128Z" fill={g(0)} opacity=".65"/>
 {Array.from({length:38},(_,n)=><circle key={n} cx={55+n*31%112} cy={63+n*43%133} r={n%3+.6} fill={i===3?'#D67E04':'#FFE5BC'} opacity=".4"/>)}
 {i===3&&<g transform="translate(135 142) rotate(-15)"><circle r="31" fill="#FFC923" stroke="#FFF4C1" strokeWidth={4}/>{[0,60,120,180,240,300].map(x=><path d="M0 0V29" key={x} stroke="#FFF9D9" strokeWidth={2.5} transform={'rotate('+x+')'}/>)}</g>}
 {hot&&<rect width={200} height={220} fill={g(3)}/>}
 <rect x={40} y={40} width={150} height={170} fill={g(4)}/>
 <path d="M63 71L74 178M160 66L153 141" stroke="white" strokeWidth={4} opacity=".4" strokeLinecap="round"/>
 </g>
 <ellipse cx={112} cy={53} rx={65} ry={19} fill={i===0?g(2):g(0)} stroke="#FFFAE8" strokeWidth={2}/>
 {hot?<><path d="M49 52L56 34Q104 18 170 35L175 52Z" fill="#4C3224"/><ellipse cx="112" cy="35" rx="57" ry="13" fill={g(3)}/></>:i===0?<g>
 <path d="M48 51Q48 36 70 33Q70 18 98 22Q123 8 141 26Q162 28 162 38Q193 53 151 61Q101 73 48 51" fill={g(2)}/>
 {Array.from({length:38},(_,n)=><circle key={n} cx={80+n*39%64} cy={25+n*71%32} r={n%3+.5} fill="#82572A" opacity=".61"/>)}
 </g>:Array.from({length:6},(_,n)=><rect key={n} x={63+n*17} y={35+n%2*10} width={22} height={16} rx={4} transform={'rotate('+((n%3-1)*24)+' '+(71+n*17)+' 44)'} fill="#FFFFFA" stroke="#FFFFFA" opacity=".55"/>)}
 <circle cx="111" cy="133" r="26" fill={['#BA3920','#18593D','#4A305C','#175E53','#CA3024'][i]}/>
 <path d="M96 137Q113 114 126 137M96 143Q113 122 126 143" fill="none" stroke="#FFF7DF" strokeLinecap="round" strokeWidth="3"/>
 </svg>
}
export function Art({v}:{v:number}){
 return <div className={'kcf-art kcf-a'+v}>{v===0?<Cup i={0}/>:v===1?<><Cup i={1}/><Cup i={3}/></>:<><i/><Cup i={2} hot/></>}</div>
}
export default function Kiosk({variant:v}:{variant:number,os:'ios'|'android',slot:any}){
 const [stack,move]=useState<Page[]>(['홈'])
 const theme=Object.fromEntries(Object.entries(specs[v].theme).map(([k,x])=>['--kcf-'+k,x])) as CSSProperties
 const page=stack.at(-1)!,go=(p:Page)=>move(a=>[...a,p]),back=()=>move(a=>a.length>1?a.slice(0,-1):a),home=()=>move(['홈'])
 const primary=(s:string,onClick:()=>void,off=false,qa=false)=><button data-qa={qa?'start':undefined} className="kcf-fill" onClick={onClick} disabled={off}>{s}<ArrowRight size={17}/></button>
 const alt=(s:string,onClick:()=>void)=><button className="kcf-alt" onClick={onClick}>{s}</button>
 const row=(s:string,x:string)=><div className="kcf-row"><span>{s}</span><b>{x}</b></div>
 const select=(names:string[],n:number,change:(i:number)=>void)=><div className="kcf-choices">{names.map((s,i)=><button key={s} aria-pressed={n===i} onClick={()=>change(i)}>{s}</button>)}</div>
 const nav=<div className="kcf-header"><b className="kcf-brand">{[<Coffee size={23}/>,<CupSoda size={22}/>,<Store size={22}/>][v]}{brands[v]}</b><button data-my-record aria-label="내 주문" onClick={()=>go('내 주문')}><ReceiptText size={18}/>내 주문</button><MyEntry/></div>
 let body:ReactNode,foot:ReactNode
 const [kind,show]=useState(0),[draft,patch]=useState<Item>(plain(0)),[bag,pack]=useState<Item[]>([]),[past,store]=useState<Order[]>([]),[id,focus]=useState(0),[edit,index]=useState(-1)
 const ticket=past.find(a=>a.num===id)
 const category=kind===1?[0,1,2]:kind===2?[3,4]:[0,1,2,3,4]
 const set=(d:Partial<Item>)=>patch({...draft,...d})
 const step=(s:string,n:number,fn:(x:number)=>void,min:number,max:number)=><div className="kcf-row"><b>{s}</b><div className="kcf-count"><button aria-label={s+' 줄이기'} disabled={n<=min} onClick={()=>fn(n-1)}><Minus size={15}/></button><b>{n}</b><button aria-label={s+' 추가'} disabled={n>=max} onClick={()=>fn(n+1)}><Plus size={15}/></button></div></div>
 const coffee=(i:number)=>{patch(plain(i));index(-1);go(i===4?'품절':'음료 옵션')}
 const billed=(a:Item,j:number)=><span><b>{menu[a.i]} × {a.n}</b><small>{explain(a)}</small></span>
 function confirm(){if(!bag.length)return;const num=past.length+31;store([{num,items:bag,status:0},...past]);focus(num);pack([]);move(['홈','주문표'])}
 const changeStatus=(s:number)=>store(past.map(t=>t.num===id?{...t,status:s}:t))
 const open=past.find(o=>o.status<3)
 useAppNav({
   visible:page==='홈'||page==='담은 음료'||page==='내 주문',
   home:['추천','메뉴','주문'][v],onHome:home,
   tabs:[
     {label:'장바구니',icon:'bag',active:page==='담은 음료',go:()=>move(['홈','담은 음료'])},
     {label:'주문 내역',icon:'receipt',active:page==='내 주문',go:()=>move(['홈','내 주문'])}
   ],
   search:{hint:'음료 이름, 종류 또는 가격',items:menu.map((title,i)=>({
     preview:()=><Cup i={i}/>,title,detail:i===4?'오늘 품절':money(prices[i]),keywords:[i<3?'커피':'논커피',i!==3?'따뜻하게 핫':'',i===3?'과일':'',String(prices[i])].join(' '),
     go:()=>coffee(i)
   }))}
 })
 if(page==='홈'){
   const brief=open&&<button className="kcf-row" onClick={()=>{focus(open.num);go('주문표')}}>대기 {open.num} · {status[open.status]}<ChevronRight size={17}/></button>
   const list=(ids:number[],qa:boolean)=><div className="kcf-drinks">{ids.map((i,j)=>
    <button key={i} className={i===4?'kcf-sold':undefined} data-qa={qa&&!j?'start':undefined} onClick={()=>coffee(i)}>
     <Cup i={i}/><span><b>{menu[i]}</b><small>{i===4?'오늘 품절':money(prices[i])}</small></span>
     {i===4?<><em>대체 메뉴</em><ChevronRight size={16}/></>:<Plus size={16}/>}
    </button>
   )}</div>
   body=v===0?<><button data-qa="start" className="kcf-hero" onClick={()=>coffee(0)}><span><small>오늘의 한 잔</small><h1>솔티 크림<br/>라떼</h1><b>5,700원　＋</b></span><Cup i={0}/></button><div className="kcf-main">{brief}<h2>바로 주문</h2>{list([1,2,3,4],false)}</div></>:v===1?<div className="kcf-main"><h1>어떤 한 잔이 좋으세요?</h1>{brief}{select(['전체','커피','논커피'],kind,show)}{list(category,true)}</div>:<div className="kcf-main"><div className="kcf-logo"><h1>커피 픽업</h1><small>연희점 · 매장 수령</small></div>{brief}<div className="kcf-tape">{[2,1,3,0,4].map((i,j)=><button key={i} data-qa={!j?'start':undefined} onClick={()=>coffee(i)}><b>0{j+1}</b><Cup i={i}/><span>{menu[i]}<small>{i===4?'품절':money(prices[i])}</small></span><ChevronRight/></button>)}</div></div>
   foot=primary(bag.length?'담은 음료 '+bag.length+'건 · '+money(sum(bag)):'담은 음료 보기',()=>go('담은 음료'))
 }else if(page==='품절'){
   body=<div className="kcf-main kcf-center"><div className="kcf-bev"><Cup i={4}/></div><h1>말차 라떼가 품절됐어요</h1><p>상큼한 유자 에이드는 어떠세요?</p></div>
   foot=<div className="kcf-actions">{alt('메뉴로 돌아가기',back)}{primary('유자 에이드 보기',()=>coffee(3))}</div>
 }else if(page==='음료 옵션'){
   body=<div className="kcf-main"><div className="kcf-focus"><Cup i={draft.i} hot={!!draft.hot}/><span><h2>{menu[draft.i]}</h2><p>{money(prices[draft.i])}부터</p></span></div>
   <h3>사이즈</h3>{select(['기본','크게 +600원'],draft.big,big=>set({big}))}
   <h3>온도</h3>{draft.i===3?<p>유자 에이드는 차갑게만 제공해요.</p>:select(['차갑게','따뜻하게'],draft.hot,hot=>set({hot}))}
   {!draft.hot&&<><h3 className="kcf-sub">얼음</h3>{select(ice,draft.ice,x=>set({ice:x}))}</>}
   {draft.i!==3&&<>{step('샷',draft.shots,shots=>set({shots}),0,3)}<small>샷 1개당 500원</small></>}
   {step('수량',draft.n,n=>set({n}),1,9)}</div>
   foot=primary(money(cost(draft))+(edit<0?' 담기':' 변경'),()=>{pack(edit<0?[...bag,draft]:bag.map((x,i)=>i===edit?draft:x));move(['홈','담은 음료'])})
 }else if(page==='담은 음료'){
   body=<div className="kcf-main"><h1>연희점 픽업</h1><p>매장에서 주문 번호를 확인하고 받아요.</p>
   {!bag.length&&<div className="kcf-center"><CupSoda size={41}/><h2>아직 담은 음료가 없어요</h2></div>}
   {bag.map((x,i)=><div className="kcf-info" key={i}><button className="kcf-row" onClick={()=>{index(i);patch(x);go('음료 옵션')}}>{billed(x,i)}<ChevronRight size={17}/></button><div className="kcf-flex"><b>{money(cost(x))}</b><button className="kcf-link" onClick={()=>pack(bag.filter((_,j)=>j!==i))}>삭제</button></div></div>)}
   {alt('메뉴 더 보기',home)}</div>
   foot=<>{primary(money(sum(bag))+' 픽업 주문',confirm,!bag.length)}<small className="kcf-note">가상 주문 · 실제 결제와 제조가 진행되지 않아요.</small></>
 }else if(page==='내 주문'){
   body=<div className="kcf-main"><h1>주문표 {past.length}개</h1>{!past.length&&<p>첫 번째 음료를 주문해 보세요.</p>}{past.map(x=><button key={x.num} className="kcf-row" onClick={()=>{focus(x.num);go('주문표')}}><span><b>{x.num}번 · {status[x.status]}</b><small>{x.items.map(i=>menu[i.i]).join(', ')}</small></span><ChevronRight size={17}/></button>)}</div>
   foot=primary('메뉴 보기',home)
 }else if(page==='주문표'&&ticket){
   const t=ticket.status
   body=<div className="kcf-main"><div className={'kcf-pager'+(t===2?' kcf-ready':'')}><span>연희점 · {status[t]}</span><strong>{ticket.num}</strong><small>{['진동벨 대기','만들고 있어요','음료를 받아 주세요','맛있게 드세요','주문 취소 완료'][t]}</small></div>
    <p className="kcf-note">데모 진동벨은 화면에서만 움직여요.</p><div className="kcf-info">{ticket.items.map((a,i)=><div className="kcf-row" key={i}>{billed(a,i)}<b>{money(cost(a))}</b></div>)}{row('합계',money(sum(ticket.items)))}</div>
    {t<3&&<FlowLink to="routeType" label="픽업 매장 길찾기" subject={brands[v]+' 연희점'}/>}
    {t===3&&<FlowLink to="stamps" label="방문 스탬프 적립" subject={brands[v]+' 연희점'}/>}
    {t!==4&&<FlowLink to="support" label="주문 문의" subject={'연희점 · '+ticket.num+'번'}/>}
    {!t&&alt('주문 취소',()=>go('취소 확인'))}</div>
   foot=t<3?primary(['제조 시작으로 진행','진동벨 울리기','음료 받았어요'][t],()=>changeStatus(t+1)):primary('메뉴로',home)
 }else if(page==='취소 확인'){
   body=<div className="kcf-main"><h1>주문을 취소할까요?</h1><p>음료를 만들기 전까지 취소할 수 있어요.</p></div>
   foot=<div className="kcf-actions">{alt('주문 유지',back)}{primary('취소 확정',()=>{changeStatus(4);back()})}</div>
 }
 return <div className={'kcf-app kcf-v'+v} style={theme}>{page==='홈'?nav:<div className="kcf-bar"><button data-qa="back" aria-label="뒤로" onClick={back}><ArrowLeft size={21}/></button><b>{page}</b><button aria-label="처음으로" onClick={home}><House size={20}/></button></div>}
 <div key={page} className="kcf-scroll">{body}</div>{foot&&<div className="kcf-foot">{foot}</div>}</div>
}
