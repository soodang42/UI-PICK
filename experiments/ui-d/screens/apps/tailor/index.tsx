import {FlowLink} from '../../account'
import {useAppNav} from '../../AppNav'
import {useState,useId,type CSSProperties,type ReactNode} from 'react'
import {ArrowLeft,ArrowRight,Check,ChevronRight,House,Minus,Plus,Shirt,Scissors,Ruler,Clock,CalendarDays} from 'lucide-react'
import {MyEntry} from '../../account'
import './tailor.css'
export const specs=[
  {
    "id": "sj-tailor-01",
    "title": "부위별 재단",
    "action": "옷 그림을 눌러 수선 부위 선택",
    "layout": "재단 패턴과 수선점 세 곳을 표시한 의류 도면",
    "nav": "의류 종류 탭과 도면 위 버튼",
    "theme": {
      "bg": "#F7F1E7",
      "surface": "#FFFBF6",
      "ink": "#3C2D25",
      "muted": "#776859",
      "accent": "#7E4023",
      "onAccent": "#FFFFFF",
      "line": "#E1D4BE",
      "radius": "12px",
      "font": "Pretendard, sans-serif",
      "gap": "18px",
      "duration": "220ms"
    },
    "steps": [
      "수선 부위",
      "치수 입력",
      "예상 견적",
      "피팅 예약",
      "완료"
    ]
  },
  {
    "id": "sj-tailor-02",
    "title": "바지 길이 맞춤",
    "action": "줄여 입을 길이로 바로 시작",
    "layout": "청바지 도면과 눈금자로 구성한 치수 조절",
    "nav": "눈금 선택과 의류 목록",
    "theme": {
      "bg": "#EEF4F9",
      "surface": "#FEFEFF",
      "ink": "#152943",
      "muted": "#53667F",
      "accent": "#184F9A",
      "onAccent": "#FFFFFF",
      "line": "#D3E0ED",
      "radius": "9px",
      "font": "Pretendard, sans-serif",
      "gap": "16px",
      "duration": "180ms"
    },
    "steps": [
      "길이 선택",
      "치수 검토",
      "마감",
      "피팅",
      "수선"
    ]
  },
  {
    "id": "sj-tailor-03",
    "title": "수선 가격표",
    "action": "옷을 골라 최저 수선료 확인",
    "layout": "옷마다 다른 원단 색을 강조한 수선 가격표",
    "nav": "의류별 메뉴와 부위별 단가",
    "theme": {
      "bg": "#FCF4EE",
      "surface": "#FFFFFF",
      "ink": "#3F292A",
      "muted": "#745C59",
      "accent": "#884037",
      "onAccent": "#FFFFFF",
      "line": "#EAD9CC",
      "radius": "18px",
      "font": "Pretendard, sans-serif",
      "gap": "17px",
      "duration": "170ms"
    },
    "steps": [
      "품목 선택",
      "부위 선택",
      "가상 견적",
      "피팅 일정",
      "완료"
    ]
  }
]
const brands=["작은 재단소","핀스튜디오","바느질집"]
const labels=['재킷','바지','셔츠']
const targets=[['소매 길이','어깨 너비','총길이'],['허리둘레','밑단 너비','총길이'],['소매 길이','팔 너비','총길이']]
const defaults=[[62,43,70],[82,23,104],[60,20,72]]
const rates=[[13000,29000,23000],[12000,7000,8000],[9000,8000,10000]]
const spots=[[[203,153],[126,44],[130,224]],[[124,36],[177,232],[91,171]],[[210,153],[183,77],[118,224]]]
const days=['1.8 금','1.9 토','1.11 월']
const hours=['11:00','13:30','15:00','17:30']
const status=['피팅 예약','치수 확정','수선 중','수선 완료','취소됨']
const money=(n:number)=>n.toLocaleString('ko-KR')+'원'
const seq=[0,1,2]
type RecordFit={cloth:number,target:number,from:number,to:number,finish:number,day:number,time:number,id:number,state:number}
type Page='홈'|'부위 고르기'|'치수 입력'|'예상 견적'|'피팅 예약'|'예약 내역'|'수선표'|'취소 확인'
function Cloth({n}:{n:number}){
 const key='jacket'+useId().replaceAll(':','')
 const g=(i:number)=>'url(#'+key+i+')'
 const ink=['#3E2920','#1A3858','#94643A'][n]
 return <svg width="100%" height="100%" viewBox="0 0 250 270" stroke={ink} strokeLinejoin="round" strokeWidth={1.7} aria-hidden>
 <defs>
 {[[['#6F4F38','#B7926C','#987557'],['#284669','#6584A1','#23415F'],['#D3BB95','#FEFFF2','#FCF3DB']][n],['#9D734B','#DBC49C','#AC815B']].map(([a,b,c],i)=><linearGradient id={key+i} key={i} x1="0" y1="0" x2="1" y2=".24"><stop stopColor={a}/><stop offset=".5" stopColor={b}/><stop offset="1" stopColor={c}/></linearGradient>)}
 <pattern id={key+2} width={n===0?9:6} height="8" patternUnits="userSpaceOnUse"><path d="M2 0V8M5 0V8" stroke="#fff" strokeWidth=".5" opacity=".36"/>{!n&&<path d="M0 3H9" stroke="#F8E0BE" strokeWidth="1" opacity=".47"/>}</pattern>
 </defs>
 <ellipse cx="125" cy="250" rx="94" ry="8" fill="#361C14" opacity=".08" stroke="none"/>
 {n===1?<g>
 <path d="M68 25H182L192 245H134L125 98 116 245H58Z" fill={g(0)}/>
 <path d="M68 25H182L192 245H134L125 98 116 245H58Z" fill={g(2)}/>
 <path d="M70 39H181M70 44L99 44Q93 73 70 74M180 44H150Q157 69 181 74M125 40V96M110 40Q109 90 125 86M60 236H116M134 236H189" fill="none" stroke="#D3BC8F" strokeDasharray="3 2"/>
 <path d="M91 72L86 240M159 72L165 240" stroke="#102436" opacity=".22" strokeWidth="4"/>
 <circle cx="125" cy="32" r="4" fill="#E6C28E"/>
 </g>:<g>
 <path d="M91 31Q125 22 159 31L198 48Q209 50 210 67L234 222 204 227 179 128 184 235Q125 244 66 235L71 128 46 227 17 222 38 67Q40 51 53 48Z" fill={g(0)}/>
 <path d="M91 31Q125 22 159 31L198 48Q209 50 210 67L234 222 204 227 179 128 184 235Q125 244 66 235L71 128 46 227 17 222 38 67Q40 51 53 48Z" fill={g(2)}/>
 <path d="M70 127L65 61M179 127L185 61M19 206L49 210M231 206L200 210M125 49V238" fill="none"/>
 {n===0?<><path d="M91 30L125 153 159 30Q125 21 91 30" fill="#FFF1D7"/>
 <path d="M91 30L72 70 94 66 80 85 125 153 107 42ZM159 30L178 70 156 66 170 85 125 153 143 42Z" fill={g(1)}/>
 <path d="M77 169H112V178H77ZM138 169H173V178H138ZM144 106L170 101V110L144 115Z" fill={g(1)}/></>:<><path d="M89 35L98 22 153 22 161 35 143 67 125 48 107 67Z" fill="#FFFCF1"/>
 <path d="M100 25L125 48 151 25M144 93H171V127L158 132 144 127Z" fill={g(0)}/></>}
 {(n===0?[166,189]:[66,93,120,147,174,201,228]).map(y=><circle key={y} cx="131" cy={y} r={n===0?3:2.5} fill={ink}/>)}
 </g>}
 </svg>
}
export function Art({v}:{v:number}){return <div className={'tal-art tal-a'+v}><Cloth n={v}/><i/><i/></div>}
export default function Tailor({variant:v}:{variant:number,os:'ios'|'android',slot:any}){
 const [stack,move]=useState<Page[]>(['홈'])
 const theme=Object.fromEntries(Object.entries(specs[v].theme).map(([k,x])=>['--tal-'+k,x])) as CSSProperties
 const page=stack.at(-1)!,go=(p:Page)=>move(a=>[...a,p]),back=()=>move(a=>a.length>1?a.slice(0,-1):a),home=()=>move(['홈'])
 const primary=(s:string,onClick:()=>void,off=false,qa=false)=><button data-qa={qa?'start':undefined} className="tal-fill" onClick={onClick} disabled={off}>{s}<ArrowRight size={17}/></button>
 const alt=(s:string,onClick:()=>void)=><button className="tal-alt" onClick={onClick}>{s}</button>
 const row=(s:string,x:string)=><div className="tal-row"><span>{s}</span><b>{x}</b></div>
 const select=(names:string[],n:number,change:(i:number)=>void)=><div className="tal-choices">{names.map((s,i)=><button key={s} aria-pressed={n===i} onClick={()=>change(i)}>{s}</button>)}</div>
 const nav=<div className="tal-header"><b className="tal-brand">{[<Scissors size={23}/>,<Ruler size={22}/>,<Shirt size={22}/>][v]}{brands[v]}</b><button data-my-record aria-label="예약 내역" onClick={()=>go('예약 내역')}><CalendarDays size={18}/>예약 내역</button><MyEntry/></div>
 let body:ReactNode,foot:ReactNode
 const [cloth,pick]=useState(v),[target,mark]=useState(v===1?2:0),[from,setFrom]=useState(''),[to,setTo]=useState(''),[finish,setFinish]=useState(0)
 const [day,date]=useState(0),[time,clock]=useState(0),[history,save]=useState<RecordFit[]>([]),[id,focus]=useState(0)
 const record=history.find(x=>x.id===id)
 const calc=(n:number,j:number,a:number,b:number,f:number)=>rates[n][j]+(a-b>5?3000:0)+f*4000
 const schedule=(a:number,b:number)=>days[a]+' · '+hours[b]
 const lead=targets[cloth][target]
 const a=Number(from),b=Number(to),fee=calc(cloth,target,a,b,finish)
 const valid=a>0&&b>0&&a<=200&&b<a&&a-b<=20&&Number.isInteger(a*2)&&Number.isInteger(b*2)
 function measure(j:number,garment=cloth){
  mark(j);setFrom(String(defaults[garment][j]));setTo(String(defaults[garment][j]-3));setFinish(0);go('치수 입력')
 }
 const booked=(d:number,h:number)=>(d===0&&h===1)||history.some(x=>x.day===d&&x.time===h&&x.state===0)
 function choose(d:number){date(d);clock(hours.findIndex((_,i)=>!booked(d,i)))}
 function log(){
  if(time<0||booked(day,time))return
  const key=history.length+1
  save([{id:key,cloth,target,from:a,to:b,finish,day,time,state:0},...history]);focus(key);move(['홈','수선표'])
 }
 function update(state:number){save(history.map(x=>x.id===id?{...x,state}:x))}
 const buttons=<div className="tal-parts">{targets[cloth].map((s,j)=><button key={s} data-qa={page==='홈'&&v===0&&!j?'start':undefined} onClick={()=>measure(j)} className="tal-row"><b>0{j+1}</b><span>{s}</span>{money(rates[cloth][j])}<ChevronRight size={17}/></button>)}</div>
 const model=<div className="tal-model"><Cloth n={cloth}/>{spots[cloth].map(([x,y],i)=><button aria-label={targets[cloth][i]+' 선택'} key={i} onClick={()=>measure(i)} style={{left:x/2.5+'%',top:y/2.7+'%'}}>{i+1}</button>)}</div>
 const input=(s:string,val:string,fn:(v:string)=>void)=><label className="tal-field"><span>{s} · cm</span><input inputMode="decimal" value={val} onChange={e=>fn(e.target.value.replace(/[^0-9.]/g,''))}/></label>
 const summary=(g:number,h:number,x:number,y:number,f:number)=><div className="tal-info">{row('의류',labels[g]+' · '+targets[g][h])}{row('기존 → 변경',x+' → '+y+' cm')}{row('기본 수선',money(rates[g][h]))}{x-y>5&&row('5cm 초과',money(3000))}{row(f?'안감 보강':'기본 마감',money(f*4000))}{row('예상 합계',money(calc(g,h,x,y,f)))}</div>
 useAppNav({
   visible:page==='홈'||page==='예약 내역',home:['의류','수선','수선실'][v],onHome:home,
   tabs:[{label:'내 예약',icon:'calendar',active:page==='예약 내역',go:()=>move(['홈','예약 내역'])}],
   search:{hint:'의류, 수선 부위 또는 예약 일정',items:[
     ...labels.flatMap((name,i)=>targets[i].map((s,j)=>({
       title:name+' · '+s,detail:money(rates[i][j])+'부터',keywords:String(rates[i][j]),
       go:()=>{pick(i);measure(j,i)}
     }))),
     ...history.map(x=>({title:status[x.state]+' · '+labels[x.cloth],detail:schedule(x.day,x.time)+' · '+targets[x.cloth][x.target],go:()=>{focus(x.id);go('수선표')}}))
   ]}
 })
 if(page==='홈'&&!v){
  body=<div className="tal-main tal-poster"><h1>어디를 줄일까요?</h1>{select(labels,cloth,pick)}{model}{buttons}</div>
 }else if(page==='홈'&&v===1){
  body=<div className="tal-main tal-blue"><div className="tal-blueprint"><span><small>맞춤 수선 　01</small><h1>내 바지에 맞는<br/>가장 편한 길이</h1><b>밑단 수선부터</b></span><Cloth n={1}/></div>
  <h2 className="tal-sub">줄이려는 길이를 골라요</h2><div className="tal-ruler">{[1,2,3,4,5].map((x,i)=><button key={x} data-qa={i===2?'start':undefined} onClick={()=>{pick(1);mark(2);setFrom('104');setTo(String(104-x));setFinish(0);go('치수 입력')}}>{x}cm</button>)}</div>
  <h2 className="tal-sub">다른 옷 수선하기</h2>{labels.map((s,i)=><button className="tal-row" key={s} onClick={()=>{pick(i);go('부위 고르기')}}><Shirt size={18}/><span>{s}</span><ChevronRight size={16}/></button>)}</div>
 }else if(page==='홈'){
  body=<div className="tal-main tal-price"><h1>나의 수선실</h1><p>의류를 고르면 부위별 예상가를 볼 수 있어요.</p>
   {[2,0,1].map((i,j)=><button key={i} className="tal-catalog" data-qa={!j?'start':undefined} onClick={()=>{pick(i);go('부위 고르기')}}><Cloth n={i}/><span><small>0{j+1}　맞춤 수선</small><h2>{labels[i]}</h2><b>{money(Math.min(...rates[i]))}부터</b></span><ChevronRight size={18}/></button>)}</div>
 }else if(page==='부위 고르기'){
   body=<div className="tal-main"><h1>{labels[cloth]} 수선</h1><p>그림 속 번호나 아래 목록에서 고르세요.</p>{model}{buttons}</div>
 }else if(page==='치수 입력'){
  body=<div className="tal-main"><h1>{labels[cloth]} · {lead}</h1><p>옷의 실제 길이와 줄인 후의 길이를 입력해 주세요.</p>
   <div className="tal-inputs">{input('현재',from,setFrom)}{input('희망',to,setTo)}</div><div className="tal-tape"/>
   <div className="tal-hint">{valid?(a-b)+'cm 줄이기':'현재 치수는 200cm 이내, 줄이는 길이는 0.5~20cm 범위에서 0.5cm 단위로 적어요.'}</div>
   <h2>마감 방식</h2>{select(['기본 마감','안감 보강'],finish,setFinish)}<p>5cm 초과 시 3,000원, 안감 보강 시 4,000원이 추가돼요.</p></div>
  foot=primary('견적 확인',()=>go('예상 견적'),!valid)
 }else if(page==='예상 견적'){
  body=<div className="tal-main"><small>모의 견적</small><h1>{money(fee)}</h1>{summary(cloth,target,a,b,finish)}<p>입력한 값은 피팅 단계에서 확인해요. 실제 결제는 없어요.</p>
   <FlowLink to="talk" label="수선사에게 견적 문의" subject={labels[cloth]+' · '+lead+' 수선'}/></div>
  foot=primary('피팅 일정 선택',()=>{choose(0);go('피팅 예약')})
 }else if(page==='피팅 예약'){
  body=<div className="tal-main"><h1>언제 입어 보실래요?</h1><p>2027년 1월 · 가상 수선실</p>{select(days,day,choose)}
    {hours.map((x,i)=><button key={x} className="tal-pick" aria-pressed={time===i} disabled={booked(day,i)} onClick={()=>clock(i)}><Clock size={18}/><span>{x}</span>{booked(day,i)?'마감':'30분 피팅'}</button>)}<div className="tal-hint">데모 예약이에요. 실제 방문이나 결제는 없어요.</div></div>
  foot=primary('예약 확정',log,time<0)
 }else if(page==='수선표'&&record){
   const r=record,s=r.state
   body=<div className="tal-main"><h1>{status[s]}</h1><p>{schedule(r.day,r.time)} · 가상 피팅 예약</p>
    {summary(r.cloth,r.target,r.from,r.to,r.finish)}
    {s===0&&<FlowLink to="routeType" label="예약한 수선실 가는 길" subject="맞춤 수선실"/>}
    {s===3&&<FlowLink to="review" label="수선 후기 남기기" subject={labels[r.cloth]+' · '+targets[r.cloth][r.target]}/>} {!s&&alt('피팅 취소',()=>go('취소 확인'))}</div>
   foot=s<3?primary(['피팅 후 치수 확정','수선 시작으로 진행','수선 완료로 진행'][s],()=>update(s+1)):primary('내역 보기',()=>move(['홈','예약 내역']))
 }else if(page==='예약 내역'){
   body=<div className="tal-main"><h1>예약 내역 {history.length}건</h1>{!history.length&&<p>아직 맡긴 의류가 없어요.</p>}
   {history.map(r=><button className="tal-row" key={r.id} onClick={()=>{focus(r.id);go('수선표')}}><span><b>{labels[r.cloth]} · {targets[r.cloth][r.target]}</b><small>{schedule(r.day,r.time)}</small></span>{status[r.state]}<ChevronRight size={16}/></button>)}</div>
   foot=primary('수선실로',home)
 }else if(page==='취소 확인'){
  body=<div className="tal-main"><h1>피팅을 취소할까요?</h1><p>선택한 시간이 다시 예약 가능해져요.</p></div>
  foot=<div className="tal-actions">{alt('예약 유지',back)}{primary('취소 확정',()=>{update(4);back()})}</div>
 }
 return <div className={'tal-app tal-v'+v} style={theme}>{page==='홈'?nav:<div className="tal-bar"><button data-qa="back" aria-label="뒤로" onClick={back}><ArrowLeft size={21}/></button><b>{page}</b><button aria-label="처음으로" onClick={home}><House size={20}/></button></div>}
 <div key={page} className="tal-scroll">{body}</div>{foot&&<div className="tal-foot">{foot}</div>}</div>
}
