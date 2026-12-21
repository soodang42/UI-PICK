import {FlowLink} from '../../account'
import {useAppNav} from '../../AppNav'
import {MyEntry} from '../../account'; import {useId, useLayoutEffect, useRef, useState} from 'react'
import type {CSSProperties, PointerEvent} from 'react'
import {ArrowLeft,ArrowRight,ArrowUpRight,Bookmark,Check,ChevronLeft,ChevronRight,ChevronsLeftRight,Flame,FlaskConical,Image as ImageIcon,Images,Minus,NotebookPen,Plus,Shapes,Thermometer,Trash2,X} from 'lucide-react'
import raw from '../../assets/clay0.webp'
import fired from '../../assets/clay1.webp'
import glaze from '../../assets/clay2.webp'
import cards from '../../assets/clay3.webp'
import './clay.css'

const font='Pretendard, sans-serif'
const themes=[
  {bg:'#FAF6ED',surface:'#FFFCF5',ink:'#332F27',muted:'#756B5D',accent:'#7E3924',onAccent:'#FFFAEF',line:'#DAD0BD',radius:'6px',font,gap:'18px',duration:'280ms'},
  {bg:'#14191E',surface:'#20272F',ink:'#F6F6F6',muted:'#A8B2BB',accent:'#FF985C',onAccent:'#241507',line:'#39424C',radius:'19px',font,gap:'14px',duration:'180ms'},
  {bg:'#F6F6F2',surface:'#FFFFFF',ink:'#16322F',muted:'#536D68',accent:'#126A5B',onAccent:'#FFFFFF',line:'#D9DFDB',radius:'13px',font,gap:'14px',duration:'220ms'}
]
export const specs=[
  {id:'sj-clay-01',title:'불의 기록',action:'청자 그릇의 소성 전후를 겹쳐 보기',layout:'화보 사진과 세로 낙관을 얹은 작품 일지',nav:'하단 기록 도구와 작품별 상세',theme:themes[0],steps:['작품 일지','전후 비교','부분 확대','유약 배합','소성 온도','일지 복귀']},
  {id:'sj-clay-02',title:'가마 관측실',action:'소성 곡선에 측정값 남기기',layout:'온도 판독기와 시간축 그래프, 재료 비율 띠',nav:'실험별 수치 패널에서 기록으로 이동',theme:themes[1],steps:['가마 그래프','온도 기록','기록 편집','배합 검증','사진 대조']},
  {id:'sj-clay-03',title:'구움색 서랍',action:'구워낸 시편에서 원하는 유약 찾기',layout:'열두 가지 실물 시편을 색으로 묶은 서랍',nav:'색 계열 탭과 시편별 실험 카드',theme:themes[2],steps:['시편 찾기','시편 기록','배합 검증','온도 기록','기준작 전후 비교']}
]
const names=['우윳빛','물비늘','모래알','녹슨 밤','먹빛','이끼 숲','비취','백차','메밀','깊은 물','쑥잎','서리꽃']
const family=[0,1,2,2,0,1,1,0,2,1,1,0]
const filterNames=['전체','청록','흙빛','무채']
const ingredients=['장석','규석','고령토','석회석']
const hues=['#70BDB0','#A9C9E6','#D8B484','#B292BF']
const base=6
type Sample={mix:number[],log:Point[],memo:string}
type Point={minutes:number,celsius:number}
type Page='home'|'sample'|'compare'|'mix'|'log'|'note'
type Props={variant:number,os:'ios'|'android',slot:any}
const num=(n:number)=>String(n).padStart(2,'0')
const hour=(minutes:number)=>num(Math.floor(minutes/60))+':'+num(minutes%60)
const display=(n:number)=>n.toLocaleString('ko-KR')
const photos=[raw,fired]
function example(i:number):Sample{
  const [m,n]=[i%5,i%3]
  const peak=[1200,1230,1210,1180,1250,1220,1245,1200,1225,1235,1215,1205][i]
  const log=[20,122,326,475,595,885,1090,peak,peak-18,815,560].map((v,k)=>({minutes:k*60,celsius:v}))
  return {mix:[42+m,25-n,17+n,16-m],log,memo:i===base?'빛이 고인 안쪽에 옅은 빙열이 보인다. 가장자리는 따뜻한 갈색으로 남았다.':''}
}
function Portion({values}:{values:number[]}){
  return <div className="cl-strip" aria-hidden>{values.map((v,i)=><span key={i} style={{background:hues[i],flex:Math.max(0,Number(v)||0)}}/>)}</div>
}
function Tile({i}:{i:number}){
  // The photo contains 4 columns and 3 rows of actual glaze tiles, each at its own source offset.
  const x=[52,185,317,450][i%4],y=[36,214,391][Math.floor(i/4)]
  return <span className="cl-tile" aria-hidden><img src={cards} alt="" draggable={false} style={{left:-x/105*100+'%',top:-y/158*100+'%'}}/></span>
}
function Vessel(){
  return <svg width="30" height="24" viewBox="0 0 30 24" fill="none" aria-hidden>
    <path d="M2 4c1 8 4 11 10 13l-2 4h10l-2-4c6-2 9-5 10-13" fill="currentColor"/>
    <ellipse cx="15" cy="4" rx="13" ry="2.6" stroke="currentColor" fill="var(--cl-bg)" strokeWidth="1.5"/>
    <path d="M6 11c2 2 5 3 9 3" stroke="var(--cl-bg)" strokeLinecap="round"/>
  </svg>
}
function Graph({log,mark,setMark}:{log:Point[],mark:number,setMark:(i:number)=>void}){
  const grad='kiln'+useId().replace(/[^a-zA-Z0-9]/g,'')
  const plot=useRef<HTMLDivElement>(null)
  const [[width,height],setSize]=useState([308,171])
  useLayoutEffect(()=>{
    const el=plot.current
    if(!el)return
    const observer=new ResizeObserver(([entry])=>{
      const {width:w,height:h}=entry.contentRect
      if(w&&h)setSize([w,h])
    })
    observer.observe(el)
    return ()=>observer.disconnect()
  },[])
  const max=Math.max(1,log.at(-1)!.minutes)
  const scale=Math.ceil(Math.max(1350,...log.map(p=>p.celsius))/300)*300
  const right=width-10,bottom=height-23,left=10
  const points=log.map(p=>({x:left+p.minutes/max*(right-left),y:bottom-p.celsius/scale*(bottom-18)}))
  const i=Math.min(log.length-1,mark)
  const line=points.map(p=>p.x+','+p.y).join(' ')
  function sample(e:PointerEvent<SVGSVGElement>){
    const box=e.currentTarget.getBoundingClientRect()
    const x=(e.clientX-box.left)/box.width*width
    const nearest=points.reduce((best,p,k)=>Math.abs(p.x-x)<Math.abs(points[best].x-x)?k:best,0)
    setMark(nearest)
  }
  return <div className="cl-plot" ref={plot}>
    <svg viewBox={'0 0 '+width+' '+height} preserveAspectRatio="none" aria-hidden="true" onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);sample(e)}} onPointerMove={e=>{if(e.buttons)sample(e)}}>
      <defs><linearGradient id={grad} x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="var(--cl-accent)" stopOpacity=".4"/><stop offset="100%" stopColor="var(--cl-accent)" stopOpacity="0"/></linearGradient></defs>
      {[0,1,2,3].map(j=><g key={j}>
        <path d={'M'+left+' '+(18+j*(bottom-18)/3)+'H'+right} stroke="var(--cl-line)" strokeDasharray="3 4"/>
        {j<3&&<text x={left} y={12+j*(bottom-18)/3} fill="var(--cl-muted)" fontSize="11">{display(scale*(3-j)/3)}°</text>}
      </g>)}
      <polygon points={left+','+bottom+' '+line+' '+points.at(-1)!.x+','+bottom} fill={'url(#'+grad+')'}/>
      <polyline points={line} stroke="var(--cl-accent)" strokeWidth="2.45" strokeLinejoin="round" strokeLinecap="round" fill="none"/>
      <line x1={points[i].x} x2={points[i].x} y1="6" y2={bottom} stroke="var(--cl-accent)" strokeDasharray="2 4" opacity=".7"/>
      {points.map((p,j)=><circle key={j} cx={p.x} cy={p.y} r={i===j?5.5:2.6} fill={i===j?'var(--cl-ink)':'var(--cl-bg)'} stroke="var(--cl-accent)" strokeWidth={i===j?3:1.6}/>)}
      {[0,.25,.5,.75,1].map(fr=><text key={fr} x={left+(right-left)*fr} y={height-3} fill="var(--cl-muted)" fontSize="11" textAnchor={fr===0?'start':fr===1?'end':'middle'}>{hour(Math.round(max*fr))}</text>)}
    </svg>
    <span role="slider" tabIndex={0} aria-label="소성 기록 선택" aria-valuemin={1} aria-valuemax={log.length} aria-valuenow={i+1} aria-valuetext={hour(log[i].minutes)+' · '+log[i].celsius+'도'}
      onKeyDown={e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();setMark(Math.min(log.length-1,Math.max(0,i+(e.key==='ArrowLeft'?-1:1))))}}}/>
  </div>
}
const validMix=(v:string)=>/^\d{1,3}(\.\d)?$/.test(v)&&Number(v)<=100
const validInteger=(v:string,max:number)=>/^\d+$/.test(v)&&Number(v)<=max
const fromMix=(xs:string[])=>xs.map(x=>Math.round((Number(x)||0)*10))
function normalize(values:number[]){
  const sum=values.reduce((a,b)=>a+b,0)
  const xs=values.map(v=>v*1000/sum)
  const r=xs.map(Math.floor)
  let n=1000-r.reduce((a,b)=>a+b,0)
  const order=xs.map((x,i)=>({i,f:x-r[i]})).sort((a,b)=>b.f-a.f)
  for(let i=0;i<n;i++)r[order[i].i]++
  return r.map(x=>String(x/10))
}

export default function App({variant}:Props){
  const [records,setRecords]=useState(()=>names.map((_,i)=>example(i)))
  const [page,setPage]=useState<Page>('home'),[sample,setSample]=useState(base)
  const [mark,setMark]=useState(7),[filter,setFilter]=useState(0)
  const [saved,setSaved]=useState<number[]>([]),[only,setOnly]=useState(false)
  const [slider,move]=useState(47),[zoom,zoomTo]=useState(false)
  const [draft,setDraft]=useState<string[]>([]),[memo,setMemo]=useState('')
  const [mins,setMins]=useState(''),[degree,setDegree]=useState('')
  const [editing,setEditing]=useState<number|null>(null)
  const [warning,warn]=useState<'discard'|'delete'|null>(null)
  const container=useRef<HTMLDivElement>(null),homeOffset=useRef(0)
  const [message,setMessage]=useState('')
  const rec=records[sample],name=names[sample],log=rec.log,peak=Math.max(...log.map(p=>p.celsius))
  const chosen=log[Math.min(mark,log.length-1)]
  const setRec=(update:Partial<Sample>)=>setRecords(list=>list.map((r,i)=>i===sample?{...r,...update}:r))
  const valid=draft.every(validMix)
  const tenths=fromMix(draft),total=tenths.reduce((a,b)=>a+b,0)/10
  const dirty=(page==='mix'&&draft.some((v,i)=>v!==String(rec.mix[i])))||(page==='note'&&memo!==rec.memo)||
      (page==='log'&&(editing===null?degree!==''||mins!==String(log.at(-1)!.minutes+30):mins!==String(log[editing]?.minutes)||degree!==String(log[editing]?.celsius)))
  const minuteOk=validInteger(mins,9999),temperatureOk=validInteger(degree,2000)
  const collision=log.some((p,i)=>i!==editing&&p.minutes===Number(mins))
  const error=!minuteOk?'경과 시간은 0~9,999분 사이의 정수로 적어 주세요.':collision?'이미 기록한 시간이에요. 아래 목록에서 해당 수치를 수정할 수 있어요.':degree!==''&&!temperatureOk?'온도는 0~2,000 사이의 숫자로 적어 주세요.':''
  const canLog=minuteOk&&temperatureOk&&!collision
  function nextPoint(arr:Point[]){
    setMins(String(arr.at(-1)!.minutes+30));setDegree('');setEditing(null)
  }
  useLayoutEffect(()=>{
    const el=container.current
    if(el)el.scrollTop=page==='home'?homeOffset.current:0
  },[page])
  function go(p:Page){
    if(page==='home')homeOffset.current=container.current?.scrollTop||0
    setMessage('');warn(null)
    if(p==='mix')setDraft(rec.mix.map(String))
    if(p==='note')setMemo(rec.memo)
    if(p==='log')nextPoint(log)
    setPage(p)
  }
  function leave(){
    if(page==='sample'&&variant!==2&&sample!==base){
      setSample(base);setMark(records[base].log.findIndex(p=>p.celsius===Math.max(...records[base].log.map(pt=>pt.celsius))))
    }
    go(page!=='sample'&&(variant===2||sample!==base)?'sample':'home')
  }
  function back(){
    if(warning){warn(null);return}
    if(dirty)warn('discard')
    else leave()
  }
  function savePoint(){
    if(!canLog)return
    const point={minutes:Number(mins),celsius:Number(degree)}
    const next=log.filter((_,i)=>i!==editing).concat(point).sort((a,b)=>a.minutes-b.minutes)
    setRec({log:next});setMark(next.indexOf(point));nextPoint(next)
    setMessage(hour(point.minutes)+' · '+point.celsius+'°C 기록을 저장했어요.')
    if(container.current)container.current.scrollTop=0
  }
  function remove(){
    if(editing===null||log.length<2)return
    const next=log.filter((_,i)=>i!==editing)
    setRec({log:next});nextPoint(next);setMark(Math.max(0,editing-1));warn(null)
    setMessage('선택한 기록을 삭제했어요.')
  }
  function like(i:number){
    const is=saved.includes(i)
    return <button className="cl-icon" aria-label={is?'표본 보관 해제':'표본 보관'} aria-pressed={is} onClick={()=>setSaved(xs=>is?xs.filter(x=>x!==i):[...xs,i])}><Bookmark size={21} fill={is?'currentColor':'none'}/></button>
  }
  function adjust(i:number,v:string){setDraft(xs=>xs.map((x,k)=>k===i?v:x))}
  const tools=<nav className="cl-tools" aria-label="실험 기록">
    <button onClick={()=>go('mix')}><FlaskConical size={19}/>유약 배합</button>
    <button onClick={()=>go('log')}><Thermometer size={19}/>온도 기록</button>
    <button onClick={()=>go('compare')}><Images size={19}/>전후 비교</button>
  </nav>
  const album=<div className="cl-scroll cl-journal" ref={container}>
    <header className="cl-title"><strong><Vessel/>유약일지</strong><div style={{display:'flex',alignItems:'center',gap:14}}><button aria-label="관찰 메모" data-my-record className="cl-icon" onClick={()=>go('note')}><NotebookPen size={21}/></button><MyEntry/></div></header>
    <div className="cl-caption"><span>제 07 기록</span><i/>12월 21일</div>
    <h1>모래 위의 비취</h1>
    <button className="cl-photo" onClick={()=>go('compare')} data-qa="start" aria-label="그릇의 전후 사진 비교">
      <img src={fired} alt="비취색으로 구워낸 그릇"/>
      <span className="cl-seal">靑<br/>瓷</span>
      <span className="cl-compare-btn"><ChevronsLeftRight size={17}/>굽기 전과 비교</span>
    </button>
    <div className="cl-meta"><span>백토 소완</span><i/>비취유<i/>최고 {display(peak)}°C</div>
    <button className="cl-note" onClick={()=>go('note')}><img src={glaze} alt="유약 확대"/><span><b>표면 관찰</b><small>{rec.memo||'관찰한 점을 기록해 두세요.'}</small></span><ChevronRight size={15}/></button>
    {tools}
  </div>
  const graph=<Graph log={log} mark={mark} setMark={setMark}/>
  const controls=<div className="cl-scroll cl-lab" ref={container}>
    <header className="cl-title"><strong><span className="cl-hot"><Flame size={21} fill="currentColor"/></span>가마 02</strong><span className="cl-status"><i/>소성 기록 완료<MyEntry style={{marginLeft:6}}/></span></header>
    <div className="cl-labtag"><span>비취유 실험</span><i/> 12월 21일</div>
    <div className="cl-readout"><b>{display(chosen.celsius)}<small>°C</small></b><div>경과 시간<strong>{hour(chosen.minutes)}</strong></div></div>
    <div className="cl-graph">{graph}</div>
    <div className="cl-points"><button className="cl-icon" aria-label="이전 값" disabled={mark===0} onClick={()=>setMark(m=>m-1)}><ChevronLeft size={18}/></button><span>측정 {mark+1} / {log.length}</span><button className="cl-icon" aria-label="다음 값" disabled={mark>=log.length-1} onClick={()=>setMark(m=>m+1)}><ChevronRight size={18}/></button>
      <button data-my-record className="cl-plus" onClick={()=>go('log')} data-qa="start"><Plus size={18}/>기록 추가</button>
    </div>
    <button className="cl-formula" onClick={()=>go('mix')}><span><b>유약 배합</b><small>합계 100%</small><ArrowUpRight size={17}/></span><Portion values={rec.mix}/>
      <span className="cl-numbers">{rec.mix.map((v,i)=><span key={i}>{ingredients[i]}<b>{v}%</b></span>)}</span>
    </button>
    <button className="cl-proof" onClick={()=>go('compare')}><span>{photos.map(p=><img key={p} src={p} alt=""/>)}</span><span><b>전후 사진 비교</b><small>백토 소완 · 2장</small></span><ArrowRight size={19}/></button>
  </div>
  const visible=names.map((_,i)=>i).filter(i=>(filter===0||family[i]===filter%3)&&(!only||saved.includes(i)))
  const archive=<div className="cl-scroll cl-library" ref={container}>
    <header className="cl-title"><strong>유약 서랍 <sup>{visible.length}</sup></strong>
      <div style={{display:'flex',alignItems:'center',gap:14}}><button className="cl-icon" data-my-record aria-label="보관한 시편만 보기" aria-pressed={only} onClick={()=>setOnly(v=>!v)}><Bookmark size={21} fill={only?'currentColor':'none'}/></button><MyEntry/></div>
    </header>
    <div className="cl-filters">{filterNames.map((label,i)=><button key={label} aria-pressed={filter===i} onClick={()=>setFilter(i)}>{label}</button>)}</div>
    {visible.length?<div className="cl-swatches">{visible.map(i=><button key={i} onClick={()=>{setSample(i);setMark(Math.max(0,records[i].log.findIndex(p=>p.celsius===Math.max(...records[i].log.map(q=>q.celsius)))));go('sample')}} data-qa={i===base?'start':undefined}>
        <Tile i={i}/>
        <span><em>{num(i+1)}</em>{names[i]}</span>
        {saved.includes(i)&&<Bookmark size={15} fill="#fff"/>}
      </button>)}</div>:<div className="cl-empty"><Bookmark/><b>보관한 시편이 없어요</b><p>시편을 열고 책갈피를 눌러 보세요.</p><button className="cl-soft" onClick={()=>{setOnly(false);setFilter(0)}}>모두 보기</button></div>}
    <button className="cl-archive-link" onClick={()=>{setSample(base);setMark(Math.max(0,records[base].log.length-4));go('sample')}}><img src={glaze} alt=""/><span><small>작품에 바른 유약</small><b>07 비취 · 백토 소완</b></span><ArrowUpRight size={20}/></button>
  </div>
  const details=<>
    <div className="cl-scroll cl-sample" ref={container}>
      <div className="cl-sample-art"><Tile i={sample}/></div>
      <h2>{name}</h2>
      <p>시편 {num(sample+1)} · 12월 21일 기록</p>
      <button className="cl-data" onClick={()=>go('mix')}><Shapes size={17}/><span>유약 배합</span><b>{rec.mix.length}종 · 100%</b><ChevronRight size={17}/></button>
      <button className="cl-data" onClick={()=>go('log')}><Flame size={17}/><span>소성 기록</span><b>최고 {display(peak)}°C</b><ChevronRight size={17}/></button>
      <button className="cl-data" onClick={()=>go('note')}><NotebookPen size={17}/><span>관찰 메모</span><b>{rec.memo?'읽기':'새로 쓰기'}</b><ChevronRight size={17}/></button>
      <FlowLink to="compose" label="실험 결과 나누기" subject={name+' · 최고 '+display(peak)+'°C'}/>
    </div>
    <footer className="cl-bar"><button className="cl-primary" onClick={()=>go('compare')}><Images size={18}/>{sample===base?'소성 전후 비교':'기준작 07 전후 참고'}</button></footer>
  </>
  const compare=<div className="cl-scroll cl-inset" ref={container}>
    <h2>{sample===base?'모래 위의 비취':'기준작 · 비취'}</h2><p>백토 소완 · 시편 07 · 최고 {display(Math.max(...records[base].log.map(p=>p.celsius)))}°C</p>
    <div className={'cl-pair'+(zoom?' cl-zoom':'')}>
      <img src={fired} alt="소성 후 비취색 그릇"/>
      <div className="cl-raw" style={{clipPath:'inset(0 '+(100-slider)+'% 0 0)'}}><img src={raw} alt="소성 전 무광 그릇"/></div>
      <i style={{left:slider+'%'}}><ChevronsLeftRight size={21}/></i>
      <input type="range" aria-label="전후 사진 경계" aria-valuetext={'소성 전 '+slider+'%'} min={0} max={100} value={slider} onChange={e=>move(+e.target.value)}/>
    </div>
    <div className="cl-picture-controls">
      <button onClick={()=>move(100)} aria-pressed={slider===100}>소성 전</button>
      <button onClick={()=>move(50)} aria-pressed={slider>0&&slider<100}>겹쳐 보기</button>
      <button onClick={()=>move(0)} aria-pressed={slider===0}>소성 후</button>
    </div>
    <button className="cl-data" onClick={()=>zoomTo(v=>!v)} aria-pressed={zoom}><ImageIcon size={18}/>{zoom?'전체 사진 보기':'그릇 가장자리 확대'}{zoom?<Minus size={17}/>:<Plus size={17}/>}</button>
    <button className="cl-data" onClick={()=>{if(sample===base)go('note');else leave()}}><NotebookPen size={18}/>{sample===base?'관찰 메모':'내 시편으로 돌아가기'}<ChevronRight size={18}/></button>
    <FlowLink to="teamSpace" label="공방 공동 작업실" subject="모래 위의 비취 · 실험 기록"/>
  </div>
  const mix=page==='mix'&&<>
    <div className="cl-scroll cl-inset" ref={container}>
      <h2>{name} 배합</h2><p>재료별 비율을 바꾸고 합계를 확인하세요.</p>
      <div className="cl-sum">
        <div><span>배합 합계</span><b>{valid?total+'%':'확인 필요'}</b></div>
        <Portion values={tenths}/>
        <small role="status">{!valid?'0~100 사이 숫자를 소수 첫째 자리까지 입력해 주세요.':total===100?'100%로 맞췄어요.':total===0?'한 가지 이상 입력해 주세요.':total>100?(total-100).toFixed(1)+'%p 초과했어요.':(100-total).toFixed(1)+'%p 부족해요.'}</small>
      </div>
      {ingredients.map((k,i)=><div className="cl-mat" key={k}><i style={{background:hues[i]}}/><b>{k}</b>
        <button className="cl-icon" disabled={!(+draft[i]>0)} onClick={()=>adjust(i,String(Math.max(0,tenths[i]-10)/10))} aria-label={k+' 줄이기'}><Minus size={16}/></button>
        <label><input inputMode="decimal" aria-label={k+' 비율'} value={draft[i]} onChange={e=>adjust(i,e.target.value)}/>%</label>
        <button className="cl-icon" disabled={!(+draft[i]<100)} onClick={()=>adjust(i,String(Math.min(100,tenths[i]+10)/10))} aria-label={k+' 늘리기'}><Plus size={16}/></button>
      </div>)}
      <button className="cl-soft" disabled={total===0||!valid||total===100} onClick={()=>setDraft(normalize(tenths))}>같은 비율로 100% 맞추기</button>
    </div>
    <footer className="cl-bar"><button className="cl-primary" disabled={!valid||total!==100} onClick={()=>{setRec({mix:draft.map(Number)});leave()}}>배합 저장<Check size={18}/></button></footer>
  </>
  const timeline=page==='log'&&<div className="cl-scroll cl-inset cl-timeline" ref={container}>
    <div className="cl-row"><h2>{name}</h2><b>{hour(chosen.minutes)} · {display(chosen.celsius)}°C</b></div>
    {graph}
    <form onSubmit={e=>{e.preventDefault();savePoint()}}>
      <div className="cl-fields">
        <label>경과 시간<span><input aria-label="경과 분" inputMode="numeric" value={mins} onChange={e=>{setMessage('');setMins(e.target.value)}}/>분</span></label>
        <label>온도<span><input aria-label="온도" placeholder="측정값" inputMode="numeric" value={degree} onChange={e=>{setMessage('');setDegree(e.target.value)}}/>°C</span></label>
      </div>
      {(error||message)&&<p role="status">{error||message}</p>}
      <div className="cl-row">
        {editing!==null&&<button type="button" className="cl-icon" aria-label="기록 삭제" disabled={log.length===1} onClick={()=>warn('delete')}><Trash2 size={18}/></button>}
        <button className="cl-primary" disabled={!canLog} type="submit">{editing===null?'온도 기록 추가':'기록 수정 저장'}</button>
        {editing!==null&&<button type="button" className="cl-icon" aria-label="수정 취소" onClick={()=>nextPoint(log)}><X size={20}/></button>}
      </div>
    </form>
    <h3>온도 기록 {log.length}개</h3>
    {[...log].reverse().map((p,k)=>{const i=log.length-1-k;return <button className="cl-data" key={p.minutes} onClick={()=>{
      if(dirty&&editing!==i){setMessage('입력 중인 값을 먼저 저장하거나 비워 주세요.');container.current?.scrollTo({top:0});return}
      setEditing(i);setMark(i);setMins(String(p.minutes));setDegree(String(p.celsius));setMessage('');container.current?.scrollTo({top:0})
    }}><span>{hour(p.minutes)}</span><b>{display(p.celsius)}°C</b><NotebookPen size={15}/></button>})}
  </div>
  const note=page==='note'&&<>
    <div className="cl-scroll cl-inset" ref={container}>
      <h2>{name}의 표면</h2>
      {sample===base?<img className="cl-macro" src={glaze} alt="유약의 빙열 확대"/>:<div className="cl-sample-art"><Tile i={sample}/></div>}
      <textarea aria-label="관찰 메모" placeholder="색감이나 표면에서 발견한 차이를 적어 보세요." value={memo} onChange={e=>setMemo(e.target.value)}/>
    </div>
    <footer className="cl-bar"><button className="cl-primary" onClick={()=>{setRec({memo:memo.trim()});leave()}}>메모 저장</button></footer>
  </>
  useAppNav({
    visible:page==='home'&&!warning,home:['일지','가마','시편집'][variant],
    onHome:()=>{setOnly(false);setFilter(0);container.current?.scrollTo(0,0)},
    tabs:[
      variant===2?{label:'보관한 시편',icon:'bookmark',go:()=>{setOnly(true);setFilter(0);container.current?.scrollTo(0,0)},active:only}
        :{label:'시편 기록',icon:'palette',go:()=>go('sample')},
      {label:'기준작 비교',icon:'compare',go:()=>go('compare')}
    ],
    search:{hint:'시편 이름, 색, 최고 온도, 메모',items:records.map((r,i)=>{
      const high=Math.max(...r.log.map(pt=>pt.celsius))
      return {preview:()=><Tile i={i}/>,title:names[i],detail:'시편 '+num(i+1)+' · '+filterNames[family[i]||3]+' · '+display(high)+'°C',keywords:high+' '+r.memo,
        go:()=>{setSample(i);setMark(r.log.findIndex(pt=>pt.celsius===high));go('sample')}}
    })}
  })
  const theme=Object.fromEntries(Object.entries(themes[variant]).map(([k,v])=>['--cl-'+k,v])) as CSSProperties
  return <div className={'cl-root cl-app'+variant} style={theme}>
    {page==='home'?[album,controls,archive][variant]:<div className="cl-sub" inert={!!warning}>
      <header className="cl-nav"><button className="cl-icon" aria-label="뒤로" data-qa="back" onClick={back}><ArrowLeft size={21}/></button>
        <b>{{sample:'시편 기록',mix:'유약 배합',log:'온도 기록',compare:'소성 전후',note:'관찰 메모'}[page]}</b>
        {page==='sample'?like(sample):<span/>}
      </header>
      {({sample:details,compare,mix,log:timeline,note})[page]}
    </div>}
    {warning&&<div className="cl-shadow" onKeyDown={e=>{if(e.key==='Escape')warn(null)}}>
      <div role="alertdialog" aria-modal="true" aria-label="수정 확인"><h2>{warning==='delete'?'측정값을 삭제할까요?':'수정한 내용을 버릴까요?'}</h2>
       <p>{warning==='delete'?'이 온도 값은 그래프에서도 사라져요.':'이전 기록은 그대로 남아요.'}</p>
       <button className="cl-primary" onClick={warning==='delete'?remove:leave}>{warning==='delete'?'삭제하기':'저장하지 않고 나가기'}</button>
       <button className="cl-soft" autoFocus onClick={()=>warn(null)}>계속 편집</button>
      </div>
    </div>}
  </div>
}
