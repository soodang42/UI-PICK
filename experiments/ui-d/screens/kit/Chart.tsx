import {useId,useState,useEffect} from 'react'
import {createPortal} from 'react-dom'
import {ChartColumn,ChartLine,ChartPie,ChevronRight,Plus,RotateCcw,Undo2,X} from 'lucide-react'
import './chart.css'

type Props={app:any,v:number,slot:HTMLDivElement|null,defaultView?:string}
const modes=[
 {id:'line',label:'선',icon:ChartLine},
 {id:'bar',label:'막대',icon:ChartColumn},
 {id:'donut',label:'도넛',icon:ChartPie}
] as const
type Mode=typeof modes[number]['id']
type Series='month'|'feature'
type Entry={key:number,label:string,value:string}
type SeriesData={rows:Entry[],index:number,edited?:boolean}
const activity:Record<string,string>={
 audio:'현장 녹음',basket:'장바구니 추가',book:'도서 교환',boulder:'루트 도전',bouquet:'꽃다발 배송',
 campus:'스터디 참여',car:'차량 점검',cardcase:'여행 준비',choir:'파트 연습',cinema:'영화 예매',
 circle:'새 대화',clay:'소성 실험',closet:'코디 저장',court:'코트 예약',crew:'교대 요청',cue:'공연 큐 기록',
 dye:'염색 실험',ferry:'자전거 대여',film:'카메라 대여',garage:'주차장 이용',garden:'온실 점검',
 keycaps:'키캡 세트 조회',kiosk:'음료 주문',laundry:'세탁물 수거',lens:'새 관찰',locker:'택배 수령',
 loop:'리듬 연습',lost:'분실물 접수',mission:'미션 완료',night:'취침 소리 재생',orbit:'천체 관측',
 paddle:'카약 체험',perks:'식권 사용',petcam:'카메라 확인',podcast:'방송 재생',post:'편지 봉인',
 pour:'커피 추출',press:'활판 인쇄',rail:'열차 예매',rally:'러닝 참여',ramen:'대기 등록',resale:'경매 입찰',
 rip:'음원 변환',route:'경로 조회',sail:'항해 기록',scanner:'문서 스캔',shelf:'가구 조회',shelter:'좌석 이용',
 sign:'사진 구도 연습',sky:'건조 시간 조회',sortit:'분리배출 확인',split:'지출 기록',stadium:'경기 관람',
 stage:'리허설 신청',stay:'숙소 예약',stitch:'도안 열람',studio:'수업 수강',tailor:'수선 예약',
 tide:'바다 유리 수집',vinyl:'음반 감상',volunteer:'봉사 신청',walk:'산책 기록',ward:'돌봄 완료'
}
function seed(app:any,series:Series):SeriesData{
 const months=series==='month'
 const labels:string[]=months?['1월','2월','3월','4월','5월','6월']:
  (app.features?.length>=2?app.features.slice(0,6):['상세 보기','저장','검색'])
 const counts=months?[12,28,19,33,25,38]:[36,22,27,15,18,11]
 return {rows:labels.map((label,key)=>({key,label,value:String(counts[key])})),index:months?labels.length-1:0}
}
const number=(n:number)=>n.toLocaleString('ko-KR')
const name=(row:Entry,i:number)=>row.label.trim()||'항목 '+(i+1)
const colors=['var(--cg-signal)','#459fa4','#ed9962','#9483dd','#89af54','#d67098']
const share=(n:number,total:number)=>total?(n/total*100).toLocaleString('ko-KR',{maximumFractionDigits:1})+'%':'—'
const limit=(rows:Entry[])=>Math.max(4,Math.ceil(Math.max(...rows.map(r=>Number(r.value)))/4)*4)
type PlotProps={mode:Mode,series:SeriesData,mini?:boolean,pick?:(i:number)=>void}

function Ring({series:{rows,index},mini,pick}:PlotProps){
 const sum=rows.reduce((acc,r)=>acc+Number(r.value),0)
 let offset=0
 return <span className="cg-ring">
  <svg viewBox="0 0 100 100" aria-hidden="true">
   <g transform="rotate(-90 50 50)" fill="none">
    <circle cx="50" cy="50" r="39" stroke="var(--hk-soft)" strokeWidth="13"/>
    {rows.map((row,i)=>{
     if(!sum||!Number(row.value))return null
     const size=Number(row.value)/sum*100,start=offset
     offset+=size
     return <circle key={row.key} cx="50" cy="50" r="39" pathLength={100}
      stroke={colors[i]} strokeWidth={i===index?18:13} strokeDasharray={size+' '+(100-size)}
      strokeDashoffset={-start} opacity={i===index?1:.74} onClick={pick?()=>pick(i):undefined}/>
    })}
   </g>
  </svg>
  {!mini&&<strong>{share(Number(rows[index].value),sum)}</strong>}
 </span>
}

function Plot({mode,series,mini=false,pick}:PlotProps){
 const fillId='cg'+useId().replace(/[^a-z0-9]/gi,'')
 const {rows,index}=series
 if(mode==='donut')return <div className="cg-donut">
  <Ring mode={mode} series={series} mini={mini} pick={pick}/>
  {!mini&&<div className="cg-key">{rows.map((row,i)=><button key={row.key} type="button" data-chart-point={i}
    aria-label={name(row,i)+' '+number(Number(row.value))+'회'} aria-pressed={index===i} onClick={()=>pick?.(i)}>
   <i style={{background:colors[i]}}/><span>{name(row,i)}</span><b>{number(Number(row.value))}</b>
  </button>)}</div>}
 </div>
 const max=limit(rows),width=300/rows.length,bar=mode==='bar'
 const points=rows.map((r,i)=>({x:width*(i+.5),y:148-138*Number(r.value)/max}))
 const line=points.map(({x,y},i)=>(i?'L':'M')+x+' '+y).join(' ')
 return <div className="cg-axis">
  {!mini&&<div className="cg-scale"><span>{number(max)}</span><span>{number(max/2)}</span><span>0</span></div>}
  <div className="cg-field">
   <svg viewBox="0 0 300 160" preserveAspectRatio="none" aria-hidden="true">
    <defs><linearGradient id={fillId} x2="0" y2="1">
      <stop stopColor="var(--cg-signal)" stopOpacity=".28"/><stop offset="1" stopColor="var(--cg-signal)" stopOpacity=".02"/>
    </linearGradient></defs>
    {!mini&&[10,44.5,79,113.5,148].map(y=><path key={y} d={'M0 '+y+'H300'} stroke="var(--hk-line)" strokeDasharray={y===148?'':'3 4'}/>)}
    {bar?points.map(({x,y},i)=><rect key={i} x={x-width*.32} y={y} width={width*.64} height={148-y}
     fill="var(--cg-signal)" rx="6" opacity={i===index?1:.36}/>):<>
     <path d={line+'V148H'+points[0].x+'Z'} fill={'url(#'+fillId+')'}/>
     {!mini&&<path d={'M'+points[index].x+' 148V'+points[index].y} stroke="var(--cg-signal)" strokeDasharray="3 4"/>}
     <path d={line} stroke="var(--cg-signal)" strokeWidth={mini?7:3.5} strokeLinejoin="round" strokeLinecap="round" fill="none"/>
     {points.map(({x,y},i)=><circle key={i} cx={x} cy={y} r={i===index?(mini?11:7):4}
       stroke="var(--cg-signal)" strokeWidth={mini?4:2.5} fill={i===index?'var(--cg-signal)':'var(--ui-surface)'}/>)}
    </>}
   </svg>
   {!mini&&<div className="cg-hit">{rows.map((row,i)=><button key={row.key} type="button" data-chart-point={i}
    aria-label={name(row,i)+' '+number(Number(row.value))+'회'} aria-pressed={index===i} onClick={()=>pick?.(i)}>
    <span>{name(row,i)}</span>
   </button>)}</div>}
  </div>
 </div>
}

export function Chart({app,v,slot,defaultView}:Props){
 const initial=modes.find(m=>m.id===defaultView)?.id??modes[v].id
 const [mode,design]=useState<Mode>(initial)
 useEffect(()=>design(initial),[initial,defaultView])
 const [invalid,warn]=useState<number>()
 const [set,choose]=useState<Series>(v===2?'feature':'month')
 const [data,store]=useState(()=>({month:seed(app,'month'),feature:seed(app,'feature')}))
 const [undo,remember]=useState<{set:Series,series:SeriesData}>()
 const series=data[set],{rows,index}=series,row=rows[index]
 const total=rows.reduce((sum,r)=>sum+Number(r.value),0)
 const title=set==='feature'?'기능별 이용':(activity[app.key]||'앱 이용')
 const next=modes[(modes.findIndex(m=>m.id===mode)+1)%modes.length]
 function update(s:SeriesData){store(d=>({...d,[set]:s}))}
 function pick(i:number){update({...series,index:i})}
 function edit(i:number,change:Partial<Entry>){
  if(change.value!==undefined&&!/^\d{0,5}$/.test(change.value)){warn(i);return}
  warn(undefined)
  if(change.value===rows[i].value||change.label===rows[i].label)return
  if(undo?.set===set)remember(undefined)
  update({index:i,edited:true,rows:rows.map((item,k)=>k===i?{...item,...change}:item)})
 }
 function replace(next:SeriesData){
  remember({set,series})
  update(next)
 }
 function add(){
  const key=Math.max(...rows.map(item=>item.key))+1
  replace({rows:[...rows,{key,label:'항목 '+(key+1),value:'0'}],index:rows.length,edited:true})
 }
 function remove(i:number){
  const left=rows.filter((_,k)=>k!==i)
  replace({rows:left,index:Math.min(index-(i<index?1:0),left.length-1),edited:true})
 }
 const picked=name(row,index)
 return <div className="cg-chart" data-qa="chart" data-chart-type={mode}>
  {slot&&createPortal(<div className="cg-mini" data-qa="chart-mini" data-chart-type={mode}>
   <button type="button" data-chart-next="" onClick={()=>pick((index+1)%rows.length)} aria-label={'홈 차트 다음 항목 · '+picked+' '+number(Number(row.value))+'회'}>
    <Plot mode={mode} series={series} mini/>
    <span><small>{series.edited?'편집':'예시'} · {picked}</small><b>{number(Number(row.value))}회 <ChevronRight size={14}/></b></span>
   </button>
   <button type="button" data-chart-switch="" aria-label={'홈 차트 '+next.label+' 그래프로 전환'} onClick={()=>design(next.id)}>
    <next.icon size={20}/>
   </button>
  </div>,slot)}
  <div className="cg-modes" role="group" aria-label="차트 모양">
   {modes.map(({id,label,icon:Icon})=><button key={id} type="button" data-chart-mode={id} aria-pressed={mode===id} onClick={()=>design(id)}>
    <Icon size={17}/>{label}
   </button>)}
  </div>
  <div className="cg-paper">
   <div className="cg-heading">
    <strong>{title}</strong>
    <span role="group" aria-label="표시할 자료">
     {(['month','feature'] as const).map(key=><button type="button" key={key} data-chart-set={key}
      aria-pressed={set===key} onClick={()=>choose(key)}>{key==='month'?'월별':'기능별'}</button>)}
    </span>
   </div>
   <div className="cg-current" aria-live="polite">
    <span><small>{picked}</small><strong>{number(Number(row.value))}<small>회</small></strong></span>
    <span><small>전체 합계</small><b>{number(total)}회</b></span>
   </div>
   <Plot mode={mode} series={series} pick={pick}/>
   <p>{total===0?'값을 입력하면 차트가 채워져요.':series.edited?'편집한 값은 이 체험에서만 유지돼요.':'예시 자료 · 항목을 눌러 값을 확인하세요.'}</p>
  </div>
  <div className="cg-heading">
   <strong>데이터 편집</strong>
   <span>
    {undo?.set===set&&<button type="button" aria-label="항목 변경 되돌리기" onClick={()=>{update(undo.series);remember(undefined)}}><Undo2 size={17}/></button>}
    <button type="button" onClick={()=>replace(seed(app,set))}><RotateCcw size={14}/>예시 복원</button>
   </span>
  </div>
  {rows.map((item,i)=><div className="cg-entry" key={set+item.key} data-active={index===i}>
   <i style={{background:mode==='donut'?colors[i]:'var(--cg-signal)'}}/>
   <input autoComplete="off" aria-label={(i+1)+'번째 항목 이름'} data-chart-name={i} maxLength={48} placeholder={'항목 '+(i+1)} value={item.label}
    onFocus={()=>pick(i)} onChange={e=>edit(i,{label:e.currentTarget.value})}/>
   <input autoComplete="off" inputMode="numeric" aria-label={name(item,i)+' 횟수'} data-chart-value={i} placeholder="0" value={item.value} aria-invalid={invalid===i}
    onFocus={e=>{pick(i);e.currentTarget.select()}} onChange={e=>edit(i,{value:e.currentTarget.value})}
    onBlur={()=>edit(i,{value:String(Number(item.value))})}/>
   <span>회</span>
   <button type="button" aria-label={name(item,i)+' 삭제'} disabled={rows.length<=2} onClick={()=>remove(i)}><X size={16}/></button>
   {invalid===i&&<small role="alert">0부터 99,999까지 정수로 입력하세요.</small>}
  </div>)}
  <div className="cg-foot">
   <small>0~99,999회 · 2~6개 항목</small>
   <button type="button" disabled={rows.length>=6} onClick={add}><Plus size={16}/>항목 추가</button>
  </div>
 </div>
}
