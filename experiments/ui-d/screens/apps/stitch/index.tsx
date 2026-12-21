import {FlowLink} from '../../account'
import {useAppNav} from '../../AppNav'
import {useState} from 'react'
import {ArrowLeft,ArrowRight,BookHeart,ChevronRight,Flower2,Minus,Plus,Search,X} from 'lucide-react'
import {MyEntry} from '../../account'
import {Art,Motif} from './Art'
import './stitch.css'
export {Art}
const shared={font:'Pretendard, sans-serif',gap:'14px',duration:'200ms'}
const steps=['도안 선택','단별 설명','단수 올리기와 취소','실 사용량','내 작업 이어뜨기']
export const specs=[
 {id:'sj-stitch-01',title:'뜨개 꽃밭',action:'도안 그림에서 새 작품 선택',layout:'크로셰 모티프와 도안 메뉴',nav:'도안별 선택',steps:['추천 도안',...steps],theme:{...shared,bg:'#FFF7EB',ink:'#412822',muted:'#755C4D',surface:'#FFFFFF',line:'#E9D9C9',accent:'#A13721',onAccent:'#FFFFFF',radius:'16px'}},
 {id:'sj-stitch-02',title:'한 단씩',action:'직전 작업의 마지막 단 불러오기',layout:'활성 단 중심의 원형 카운터',nav:'단수와 프로젝트 전환',steps:['직전 단수',...steps],theme:{...shared,bg:'#183D32',ink:'#FFF8E3',muted:'#B4CCB9',surface:'#295144',line:'#476F5C',accent:'#D0E598',onAccent:'#15352B',radius:'22px'}},
 {id:'sj-stitch-03',title:'실과 바늘',action:'남은 실에 맞는 패턴 검색',layout:'작은 도안 목록과 실 가늠자',nav:'실 길이와 패턴 검색',steps:['도안 검색',...steps],theme:{...shared,bg:'#F1EDFE',ink:'#291E49',muted:'#62547A',surface:'#FFFFFF',line:'#DCD5F4',accent:'#6940B5',onAccent:'#FFFFFF',radius:'19px'}}
]
const patterns=[
 {name:'달리아 컵받침',total:8,m:2,yarn:'면사',hook:'4호',hint:['중앙에 작은 원을 만들어요.','둘레를 따라 코를 고르게 늘려요.','실 색을 바꾸고 꽃잎을 둘러요.']},
 {name:'초록 산책 가방',total:24,m:6,yarn:'종이실',hook:'7호',hint:['바닥을 타원형으로 떠요.','가방 옆면을 돌려 떠요.','가장자리를 정리하고 손잡이를 달아요.']},
 {name:'꿀빛 방울 모자',total:18,m:5,yarn:'울 혼방',hook:'6호',hint:['모자 윗부분을 동그랗게 떠요.','머리둘레에 맞춰 내려와요.','접어 올릴 부분을 배색하고 방울을 달아요.']}
]
const names={home:'',work:'단수 카운터',library:'도안 찾기',history:'내 작업',reset:'작업 초기화',yarn:'실 사용량'}
type Page=keyof typeof names
export default function App({variant:v,os}:{variant:number,os:'ios'|'android',slot:any}){
 const [page,go]=useState<Page>('home'),[id,I]=useState(v===2?0:v),[rows,R]=useState([0,8,0]),[qty,Q]=useState([2,6,5]),[word,W]=useState(''),[limited,L]=useState(false),[length,M]=useState(100),[draft,Y]=useState(''),[active,A]=useState([1])
 const p=patterns[id],n=rows[id],current=n>=p.total?'완성했어요!':p.hint[n/p.total<.26?0:n/p.total<.76?1:2]
 const count=(a:number)=>R(rows.map((x,k)=>k===id?Math.min(p.total,Math.max(0,a)):x))
 const open=(i:number)=>{I(i);A([i,...active.filter(k=>k!==i)]);go('work')}
 const back=()=>go(page==='reset'||page==='yarn'?'work':'home')
 const config=()=>{Y(String(qty[id]));go('yarn')}
 const row=(k:number)=><button key={k} className="stt-item" onClick={()=>open(k)}>
  <div><Motif v={k}/></div><span><b>{patterns[k].name}</b><small>{patterns[k].yarn} · {Number((qty[k]*patterns[k].total).toFixed(1))}m · {rows[k]}/{patterns[k].total}단</small></span><ChevronRight size={17}/></button>
 const available=[0,1,2].filter(k=>(patterns[k].name+patterns[k].yarn).replaceAll(' ','').includes(word.replaceAll(' ',''))&&(!limited||qty[k]*patterns[k].total<=length))
 const search=<><label className="stt-search"><Search size={18}/><input aria-label="도안 검색" placeholder="도안이나 실 종류 검색" value={word} onChange={e=>W(e.target.value)}/>{word&&<button aria-label="검색 지우기" onClick={()=>W('')}><X size={16}/></button>}</label>
  <div className="stt-row"><button aria-pressed={limited} onClick={()=>L(!limited)}>{limited?'✓ ':''}가진 실로 뜰 수 있는 도안</button><b>{length}m</b></div>
  <input type="range" aria-label="가진 실" min="10" max="180" step="5" value={length} onChange={e=>{M(+e.target.value);L(true)}}/>
  {available.length?available.map(row):<div className="stt-empty"><p>맞는 도안이 없어요.</p><button className="stt-alt" onClick={()=>{L(false);W('')}}>조건 초기화</button></div>}</>
 const dial=<div className="stt-dial" style={{background:`conic-gradient(var(--ui-accent) ${n/p.total*360}deg,var(--ui-line) 0)`}}><div><small>완료한 단</small><strong>{n}</strong><b>총 {p.total}단</b></div></div>
 const stats=<div className="stt-stats"><span><small>사용한 실</small>{Number((qty[id]*n).toFixed(1))}m</span><span><small>남은 필요량</small>{Number((qty[id]*(p.total-n)).toFixed(1))}m</span><span><small>굵기</small>{p.hook}</span></div>
 useAppNav({
   visible:['home','history','library'].includes(page),home:['뜨개정원','단수','도안 검색'][v],onHome:()=>go('home'),
   tabs:[
     v===2?{label:'이어뜨기',icon:'play',go:()=>open(id)}:{label:'도안 검색',icon:'search',active:page==='library',go:()=>go('library')},
     {label:'작업함',icon:'folder',active:page==='history',go:()=>go('history')}
   ]
 })
 const start=()=>{if(v===2){L(false);W('');go('library')}else open(id)}
 return <div className={'stt-app stt-v'+v} data-system={os}><div className="stt-body" key={page}>
 {page==='home'?<>
  <header><b><Flower2 size={24}/>{['뜨개정원','한 단씩','실과 바늘'][v]}</b><aside><button data-my-record="" onClick={()=>go('history')}><BookHeart size={16}/>내 작업</button><MyEntry/></aside></header>
  {v===0?<><div className="stt-hero"><Art v={id}/></div>
   <div className="stt-row"><h1>{p.name}</h1><small>{p.total}단 · {p.yarn}</small></div>
   <p>{p.hint[0]}</p>
   <div className="stt-palette">{patterns.map((x,k)=><button key={k} aria-pressed={id===k} onClick={()=>I(k)}><div><Motif v={k}/></div>{x.name.split(' ').at(-1)}</button>)}</div>
  </>:v===1?<>
   <div className="stt-row"><h1>{p.name}</h1><button onClick={()=>go('library')}>도안 변경<ChevronRight size={16}/></button></div>
   {dial}<p className="stt-tip">{current}</p>{stats}
  </>:<><h1>어떤 실이 남았나요?</h1>{search}</>}
  <footer><button className="stt-main" data-qa="start" onClick={start}>{v===2?'모든 도안 다시 보기':active.includes(id)?'이어서 뜨기':'이 도안으로 시작'}<ArrowRight size={18}/></button></footer>
 </>:<>
  <header className="stt-nav"><button data-qa="back" aria-label="이전 화면" onClick={back}><ArrowLeft size={21}/></button><b>{names[page]}</b></header>
  {page==='library'&&<>{search}<footer><button className="stt-main" onClick={back}>홈으로</button></footer></>}
  {page==='work'&&<>
   <div className="stt-row"><h1>{p.name}</h1><button data-qa="reset" onClick={()=>go('reset')}>초기화</button></div>
   <p>{p.yarn} · {p.hook} 코바늘</p>
   <div className="stt-work"><div><Motif v={id}/></div><div><b>{n===p.total?'완성':(n+1)+'단 뜨는 중'}</b><p>{current}</p></div></div>
   <div className="stt-counter"><button aria-label="한 단 취소" disabled={!n} onClick={()=>count(n-1)}><Minus/></button><strong>{n} / {p.total}단</strong><button data-qa="plus" aria-label="한 단 완료" disabled={n===p.total} onClick={()=>count(n+1)}><Plus/></button></div>
   {stats}
   <button className="stt-row" data-qa="yarn" onClick={config}>실 사용량 조정<span>한 단당 {qty[id]}m <ChevronRight size={15}/></span></button>
   <small>단수는 화면을 옮겨도 남아요. 실 길이는 예상치예요.</small>
   <FlowLink to="taskNew" label="다음 작업 일정 추가" subject={p.name+' '+Math.min(p.total,rows[id]+1)+'단 뜨기'}/>
   <footer><button className="stt-main" data-qa="save" onClick={()=>go('history')}>내 작업 보기</button></footer>
  </>}
  {page==='yarn'&&<>
   <h1>한 단에 쓰는 실 길이</h1><p>직접 잰 길이로 예상 사용량을 맞춰요.</p>
   <label>한 단당 길이(m)<input type="number" min=".1" step=".1" value={draft} onChange={e=>Y(e.target.value)}/></label>
   <footer><button className="stt-main" data-qa="apply" disabled={!(+draft>=.1&&+draft<=100)} onClick={()=>{Q(qty.map((q,k)=>k===id?Math.round(+draft*10)/10:q));back()}}>적용하기</button></footer>
  </>}
  {page==='history'&&<>
   <h1>내 도안 {active.length}개</h1><p>최근에 손댄 작업부터 보여요.</p>{active.map(row)}
   <FlowLink to="compose" label="작업 과정 나누기" subject={p.name}/>
   <footer><button className="stt-alt" data-qa="home" onClick={()=>go('home')}>홈으로</button><button className="stt-main" onClick={()=>go('library')}>새 도안</button></footer>
  </>}
  {page==='reset'&&<>
   <h1>0단으로 되돌릴까요?</h1><p>{p.name}의 {n}단 기록을 지워요. 실 사용량 설정은 그대로 남아요.</p>
   <footer><button className="stt-alt" onClick={back}>유지하기</button><button className="stt-main" onClick={()=>{count(0);back()}}>처음부터</button></footer>
  </>}
 </>}
 </div></div>
}
