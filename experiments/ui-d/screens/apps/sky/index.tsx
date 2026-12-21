import {FlowLink} from '../../account'
import {useAppNav} from '../../AppNav'
import {useState} from 'react'
import {ArrowLeft,ArrowRight,Bell,Check,Cloud,CloudRain,CloudSun,Droplets,Shirt,Sun,Wind} from 'lucide-react'
import {MyEntry} from '../../account'
import {Art,Linen} from './Art'
import './sky.css'
export {Art}
const base={font:'Pretendard, sans-serif',gap:'15px',duration:'200ms'},steps=['옷감과 날짜','시간별 날씨','건조 조건','알림 설정','알림 관리']
export const specs=[
 {id:'sj-sky-01',title:'햇살 한 장',action:'오늘 널기 좋은 시간 확인',layout:'빨랫줄과 건조 추천 시각',nav:'오늘의 추천',steps:['빨래 예보',...steps],theme:{...base,bg:'#EDF7FC',ink:'#163C53',muted:'#486A7D',surface:'#FFFFFF',line:'#D1E7EC',accent:'#145E85',onAccent:'#FFFFFF',radius:'20px'}},
 {id:'sj-sky-02',title:'건조 조건표',action:'시간별 습도와 풍속 비교',layout:'일조 곡선과 관측 시간표',nav:'시간을 먼저 선택',steps:['일조 곡선',...steps],theme:{...base,bg:'#163445',ink:'#FFFDF2',muted:'#B4D4DC',surface:'#234657',line:'#365A70',accent:'#FFDA7B',onAccent:'#182F42',radius:'13px'}},
 {id:'sj-sky-03',title:'오늘의 바구니',action:'옷감에 맞는 건조 시간 찾기',layout:'바구니 그림과 빨래 종류 카드',nav:'옷감부터 선택',steps:['빨래 분류',...steps],theme:{...base,bg:'#FEEAA9',ink:'#49261C',muted:'#745436',surface:'#FFF8DC',line:'#F1CF87',accent:'#A63522',onAccent:'#FFFFFF',radius:'19px'}}
]
const fabrics=['셔츠','수건','침구']
const days=['오늘','내일','모레']
const hours=[8,10,12,14,16,18]
const forecast=[
 [[18,76,1.4,15],[22,55,2.1,0],[25,43,2.8,0],[26,49,2.3,0],[23,60,1.3,20],[20,71,.6,30]],
 [[15,93,3.9,80],[17,89,3,70],[19,78,2.5,50],[19,69,2.4,40],[20,70,1.8,40],[18,82,1.2,50]],
 [[20,59,1.6,10],[23,51,2.2,0],[24,55,3.1,0],[25,41,2.7,0],[24,49,2.1,0],[22,56,1.5,10]]
]
type Plan={day:number,slot:number,fabric:number,before:number}
const names={home:'',pick:'빨래 예보',alarm:'알림 설정',list:'내 알림'}
const clock=(h:number)=>String(h).padStart(2,'0')+':00'
const windowName=(x:Plan)=>days[x.day]+' '+clock(hours[x.slot])+' – '+clock(hours[x.slot]+(x.fabric+1)*2)
function score(d:number,s:number,f:number){
 if(s+f>=hours.length)return 0
 const z=forecast[d].slice(s,s+f+1)
 if(z.some(([,h,w,p])=>h>=67||w<1||p>20))return 0
 return Math.round(z.reduce((sum,[temp,h,w,r])=>sum+temp+75-h+w*3-r*.4,0)/z.length)
}
const best=(d:number,f:number)=>hours.reduce((a,_,k)=>score(d,k,f)>score(d,a,f)?k:a,0)
const icon=(rain:number)=>rain>=50?CloudRain:rain>=30?Cloud:rain?CloudSun:Sun
export default function App({variant:v,os}:{variant:number,os:'ios'|'android',slot:any}){
 const [day,D]=useState(0),[slot,S]=useState(2),[fabric,F]=useState(v===2?1:0),[before,B]=useState(10)
 const [page,go]=useState<keyof typeof names>('home'),[alerts,L]=useState<Plan[]>([]),[active,A]=useState<number|null>(null)
 const choose=(d:number,f:number)=>{D(d);F(f);S(best(d,f))}
 const [temp,hum,wind,rain]=forecast[day][slot],Weather=icon(rain)
 const current={day,slot,fabric,before},valid=score(day,slot,fabric)>0,top=best(day,fabric),ok=!!score(day,top,fabric)
 const plan=windowName(current)
 const save=()=>{L([current,...alerts.filter(x=>x.day!==day||x.slot!==slot||x.fabric!==fabric)]);A(null);go('list')}
 useAppNav({visible:['home','list','pick'].includes(page),home:['날씨','예보','빨래'][v],onHome:()=>go('home'),
  tabs:[{label:'시간 찾기',icon:'clock',active:page==='pick',go:()=>go('pick')},{label:'내 알림',icon:'bell',go:()=>go('list'),active:page==='list'}]})
 const row=<div className="skx-weather"><div><Weather size={21}/><b>{temp}°</b><small>기온</small></div><div><Droplets size={21}/><b>{hum}%</b><small>습도</small></div><div><Wind size={21}/><b>{wind} m/s</b><small>풍속</small></div><div><CloudRain size={21}/><b>{rain}%</b><small>강수 확률</small></div></div>
 const pickDays=<div className="skx-pick">{days.map((d,n)=><button key={n} aria-pressed={n===day} onClick={()=>choose(n,fabric)}>{d}</button>)}</div>
 const items=<div className="skx-fabrics">{fabrics.map((s,j)=><button key={j} aria-pressed={j===fabric} onClick={()=>choose(day,j)}>
  <svg viewBox="-75 -15 164 140" width="80" height="62" aria-hidden><Linen i={j}/></svg><b>{s}</b><small>{(j+1)*2}시간</small></button>)}</div>
 const table=<div className="skx-board">{hours.map((h,j)=>{
  const [t,a,w,r]=forecast[day][j],K=icon(r)
  return <button key={j} onClick={()=>S(j)} aria-pressed={slot===j}><span>{clock(h)}</span><K size={17}/><b>{t}°</b><span>{a}%</span><span>{w} m/s</span><em>{ok&&j===top?'추천':score(day,j,fabric)?'좋음':'보류'}</em></button>
 })}</div>
 const start=<footer><button data-qa="start" className="skx-main" onClick={()=>go('pick')}>{['다른 시간도 보기','선택한 시간 살펴보기',fabrics[fabric]+' 널 시간 찾기'][v]}<ArrowRight size={19}/></button></footer>
 return <div className={'skx-app skx-v'+v} data-system={os}><div className="skx-body" key={page}>
 {page==='home'?<>
  <header><b>{v===2?<Shirt size={24}/>:<CloudSun size={23}/>}{['볕 좋은 날','건조 지수','보송보송'][v]}</b><aside><button data-my-record="" onClick={()=>go('list')}><Bell size={16}/>알림 {alerts.length}</button><MyEntry/></aside></header>
  {v===0?<><div className="skx-sun"><Art v={0}/></div>
   <h1>{valid?'빨래 널기 좋은 시간':'건조할 시간을 바꿔 보세요'}</h1>
   <div className="skx-time">{valid?plan:days[day]+' '+clock(hours[slot])+' · 보류'}</div>
   <p>{valid?fabrics[fabric]+' 말리기 좋은 햇살과 바람이에요.':'예상 구간의 습도와 강수 확률을 확인하세요.'}</p>{row}
  </>:v===1?<><div className="skx-row"><h1>{days[day]} {clock(hours[slot])}</h1><b>{fabrics[fabric]} · {(fabric+1)*2}시간</b></div>
   <div className="skx-chart"><div><Weather size={36}/><strong>{temp}°</strong><small>습도 {hum}%</small></div><div><Art v={1}/></div></div>{table}
  </>:<>
   <div className="skx-cart"><Art v={2}/></div>
   <h1>무엇을 말릴까요?</h1><p>빨래 종류에 맞게 시간을 계산해요.</p>{items}
  </>}
  <small className="skx-hint">가상 예보 · 실제 날씨와 달라요.</small>{start}
 </>:<>
  <header className="skx-nav"><button data-qa="back" aria-label="이전 화면" onClick={()=>go(page==='alarm'?'pick':'home')}><ArrowLeft size={21}/></button><b>{names[page]}</b></header>
  {page==='pick'&&<>
   <h1>{ok?'언제 널까요?':'좋은 시간이 없어요'}</h1>{pickDays}
   <div className="skx-pick">{fabrics.map((f,j)=><button key={j} aria-pressed={j===fabric} onClick={()=>choose(day,j)}>{f} {2*(j+1)}h</button>)}</div>
   {table}
   <div className="skx-row"><b>{valid?plan:'다른 시간을 골라 보세요.'}</b>{ok&&<button data-qa="best" onClick={()=>S(top)}>추천 시간</button>}</div>
   <p>선택 구간 내내 습도 67% 미만, 풍속 1 m/s 이상, 강수 확률 20% 이하면 좋아요. 20시 이후는 예보가 없어요.</p>
   <footer><button className="skx-main" data-qa="alarm" disabled={!valid} onClick={()=>go('alarm')}>좋은 시간 알림 설정</button></footer>
  </>}
  {page==='alarm'&&<>
   <h1>{fabrics[fabric]} 널 시간</h1><div className="skx-time">{plan}</div>{row}
   <h2>언제 알려드릴까요?</h2><div className="skx-pick">{[0,10,30].map(x=><button key={x} aria-pressed={before===x} onClick={()=>B(x)}>{x?x+'분 전':'정각'}</button>)}</div>
   <p>같은 옷감과 시작 시간이면 새 설정으로 바뀌어요. 이 화면에서만 확인하며 실제 알림은 발송하지 않아요.</p>
   <FlowLink to="taskNew" label="빨래 일정 추가" subject={fabrics[fabric]+' 널기 · '+plan}/>
   <footer><button data-qa="save" className="skx-main" onClick={save}><Bell size={18}/>알림 저장</button></footer>
  </>}
  {page==='list'&&<>
   <h1>저장한 알림 {alerts.length}개</h1>
   {!alerts.length&&<div className="skx-empty"><Sun size={43}/><h2>볕 좋은 시간을 골라요</h2><p>조건에 맞는 시간만 알림으로 남길 수 있어요.</p></div>}
   {alerts.map((x,j)=><article className="skx-panel" key={j}>
    <b>{windowName(x)}</b><p>{fabrics[x.fabric]}　·　{x.before?x.before+'분 전':'정각'}</p>
    <div className="skx-row"><button data-qa="preview" onClick={()=>A(active===j?null:j)}>알림 미리보기</button><button data-qa="cancel" onClick={()=>{A(null);L(alerts.filter((_,k)=>k!==j))}}>알림 취소</button></div>
    {j===active&&<div className="skx-alert"><Check size={17}/> {x.before?x.before+'분 후':'지금'} {fabrics[x.fabric]} 널기 좋은 시간이에요.</div>}
   </article>)}
   <FlowLink to="quiet" label="방해 금지 시간 설정" subject="건조 알림"/>
   <footer><button data-qa="home" className="skx-alt" onClick={()=>go('home')}>홈으로</button><button className="skx-main" onClick={()=>go('pick')}>시간 찾기</button></footer>
  </>}
 </>}
 </div></div>
}
