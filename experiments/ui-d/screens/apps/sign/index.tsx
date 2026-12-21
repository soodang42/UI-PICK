import {FlowLink} from '../../account'
import {useAppNav} from '../../AppNav'
import {useState,useId} from 'react'
import {ArrowLeft, ArrowRight, BookMarked, Check, ChevronRight, Focus, Frame, Grid3X3, RotateCcw, Scan, Sparkles, X} from 'lucide-react'
import {MyEntry} from '../../account'
import coast from '../../assets/scene3.webp'
import train from '../../assets/scene1.webp'
import desert from '../../assets/scene2.webp'
import house from '../../assets/scene0.webp'
import cup from '../../assets/clay1.webp'
import farm from '../../assets/green3.webp'
import './sign.css'

const shared={font:'Pretendard, sans-serif',duration:'210ms',gap:'16px'}
const steps=['구도 카드','프레임 연습','사진 퀴즈','정답 해설','오답 복습']
export const specs=[
 {id:'sj-sign-01',title:'여행지의 한 컷',action:'풍경에 가이드선을 그려 보기',layout:'바다와 등대 사진 위의 3분할선',nav:'추천 레슨에서 실습으로',steps:['오늘의 풍경',...steps],theme:{...shared,bg:'#F6F6ED',surface:'#FFFFFF',ink:'#15362E',muted:'#556D63',line:'#D7E1D7',accent:'#194E42',onAccent:'#FFFFFF',radius:'17px'}},
 {id:'sj-sign-02',title:'촬영 노트',action:'콘택트 시트에서 주제 고르기',layout:'암실의 필름 목록과 촬영 주제',nav:'필름 롤별 연습',steps:['주제 선택',...steps],theme:{...shared,bg:'#1B191B',surface:'#292628',ink:'#FEFBED',muted:'#C6C0BC',line:'#474147',accent:'#FFB242',onAccent:'#201B1C',radius:'8px'}},
 {id:'sj-sign-03',title:'말랑 사진관',action:'다 못 푼 문제부터 퀴즈 시작',layout:'입체 카메라와 여섯 칸 성취 스티커',nav:'바로 퀴즈와 오답 집중',steps:['오늘의 도전',...steps],theme:{...shared,bg:'#FFF1D9',surface:'#FFFCF3',ink:'#312038',muted:'#726259',line:'#E3D2BB',accent:'#6835C5',onAccent:'#FFFFFF',radius:'23px'}}
]
const shots=[
 {pic:coast,topic:'삼분할',color:'#D5F594',hint:'화면을 아홉 칸으로 나눠요. 가로선과 세로선이 만나는 지점 근처에 작은 주인공을 두면 풍경과 함께 눈에 들어와요.',q:'등대가 어느 쪽 교차점에 가장 가깝나요?',options:['왼쪽 위','오른쪽 위','왼쪽 아래'],answer:1,why:'등대가 수평선과 만나는 오른쪽 위쪽에 있어요. 왼쪽 바다가 넓게 열려 보이죠.'},
 {pic:train,topic:'시선의 방향',color:'#FFD477',hint:'달려갈 방향으로 빈 곳을 남겨 보세요. 한 장의 사진에서도 움직임을 상상할 수 있어요.',q:'오른쪽 전차가 왼쪽으로 간다면 어느 공간을 더 남길까요?',options:['전차 왼쪽','전차 오른쪽','전차 바로 위'],answer:0,why:'전차가 향하는 쪽에 공간을 남기면 어디로 갈지 시선을 자연스레 옮길 수 있어요.'},
 {pic:desert,topic:'여백',color:'#FFD5AD',hint:'작은 피사체 둘레에 단순한 공간을 남겨요. 피사체의 크기와 풍경의 넓이가 함께 느껴져요.',q:'사막의 넓이를 강조하려면 어떻게 찍을까요?',options:['신발만 크게 찍기','사람으로 가득 채우기','사람 주위 모래밭 살리기'],answer:2,why:'작은 사람 옆으로 넓게 펼쳐진 모래밭이 공간의 크기를 짐작하게 해요.'},
 {pic:house,topic:'앞쪽 풍경',color:'#FFA699',hint:'풍경 앞에 가까이 놓인 물체를 담으면 가까운 곳과 먼 곳의 거리감이 생겨요.',q:'멀리 있는 바다와 대비되는 앞쪽 소재는 무엇인가요?',options:['수평선','화면 왼쪽의 꽃','먼 산의 윤곽'],answer:1,why:'가까운 꽃, 중간의 집, 먼 바다가 차례로 눈에 들어와요.'},
 {pic:cup,topic:'중앙 배치',color:'#6BE3C6',hint:'그릇처럼 형태가 반듯한 물건이 주인공이라면 중앙선을 기준으로 양쪽 여백을 맞춰 보세요.',q:'그릇의 좌우 균형을 강조하려면 어디에 둘까요?',options:['왼쪽 모서리','맨 오른쪽','화면 가운데'],answer:2,why:'양쪽에 비슷한 여백이 생기면 그릇의 형태와 유약 색에 집중하게 돼요.'},
 {pic:farm,topic:'유도선',color:'#B2E285',hint:'길이나 울타리처럼 화면 안으로 이어지는 선을 찾아보세요. 선이 향하는 쪽으로 시선도 움직여요.',q:'화면 안쪽으로 시선을 이끄는 것은 무엇인가요?',options:['나란히 이어진 작물 사이 길','지붕의 색','화면의 가로 폭'],answer:0,why:'멀어질수록 좁아지는 길이 눈길을 온실 안쪽으로 끌어들여요.'}
]
function Camera(){
 const id='sc'+useId().replace(/\W/g,'')
 return <svg aria-hidden viewBox="0 0 320 260" width="100%" height="100%">
 <defs>
  <linearGradient id={id+'b'} x2=".15" y2="1"><stop stopColor="#ffed9b"/><stop offset=".3" stopColor="#ffcd2d"/><stop offset="1" stopColor="#ff9737"/></linearGradient>
  <radialGradient id={id+'g'} cx=".65" cy=".35"><stop stopColor="#92f3fc"/><stop offset=".32" stopColor="#5244af"/><stop offset=".76" stopColor="#201c45"/><stop offset="1" stopColor="#814bea"/></radialGradient>
 </defs>
 <ellipse cx="163" cy="222" rx="101" ry="11" fill="#bd5324" opacity=".18"/>
 <g transform="rotate(-9 160 130)">
 <rect x="60" y="51" width="39" height="25" rx="8" fill="#d43242"/><rect x="60" y="48" width="39" height="14" rx="7" fill="#ff7460"/>
 <rect x="113" y="40" width="94" height="42" rx="16" fill="#eb8424"/>
 <rect x="113" y="33" width="94" height="42" rx="16" fill="#ffa72a"/>
 <rect x="122" y="41" width="76" height="24" rx="9" fill="#fff7cf"/>
 <rect x="35" y="72" width="250" height="139" rx="30" fill="#c85831"/>
 <rect x="35" y="61" width="250" height="139" rx="30" fill={`url(#${id}b)`}/>
 <path d="M36 132H285V139H36Z" fill="#f26643"/><path d="M36 139H285V146H36Z" fill="#fffbd8"/><path d="M36 146H285V153H36Z" fill="#653cc3"/>
 <rect x="50" y="93" width="39" height="91" rx="18" fill="#e38626"/><rect x="48" y="87" width="39" height="89" rx="18" fill="#ffea7b"/>
 {[110,121,132,143].map(y=><path key={y} d={`M58 ${y}h18`} stroke="#f6b635" strokeWidth="5" strokeLinecap="round"/>)}
 <rect x="221" y="76" width="48" height="34" rx="12" fill="#fff1c4"/><rect x="227" y="81" width="36" height="23" rx="9" fill="#412969"/>
 <circle cx="253" cy="89" r="6" fill="#cca5ff"/>
 <circle cx="159" cy="145" r="65" fill="#963a43"/><circle cx="159" cy="134" r="65" fill="#46235c"/>
 <circle cx="159" cy="128" r="64" fill="#7042c5"/><circle cx="159" cy="126" r="57" fill="#fdedcc"/>
 <circle cx="159" cy="126" r="50" fill="#33295e"/><circle cx="159" cy="126" r="40" fill={`url(#${id}g)`}/>
 <circle cx="159" cy="126" r="18" fill="#191634"/><ellipse cx="182" cy="104" rx="11" ry="8" fill="#b4ffff"/><circle cx="142" cy="149" r="5" fill="#ff87c1"/>
 </g>
 <path d="M33 33L38 50L56 56L38 63L33 81L26 62L9 56L27 50ZM255 8L263 29L286 37L263 44L255 64L248 45L226 37L248 29ZM284 175L290 192L309 199L291 206L284 226L278 206L258 199L278 192Z" fill="#8446ce"/>
 </svg>
}
function Photo({i,on,zoom=0}:{i:number,on:boolean,zoom?:number}){
 return <div className="sq-photo"><img src={shots[i].pic} alt={shots[i].topic+' 구도'} style={{transform:`scale(${1+zoom/100})`}}/>
  {on&&<div className="sq-mesh">{[0,1,2,3].map(x=><i key={x}/>)}</div>}</div>
}
export function Art({v}:{v:number}){
 if(v===2)return <Camera/>
 if(v===0)return <Photo i={0} on/>
 return <div className="sq-film">{[1,3,2,5].map(i=><Photo i={i} key={i} on={false}/>)}</div>
}
type Page='home'|'card'|'quiz'|'explain'|'record'|'result'
const labels={home:'',card:'구도 연습',quiz:'한 컷 퀴즈',explain:'정답 풀이',record:'오답 노트',result:'연습 결과'}
export default function App({variant:v,os}:{variant:number,os:'ios'|'android',slot:any}){
 const [page,go]=useState<Page>('home'),[deck,D]=useState([0,1,2]),[pos,P]=useState(0),[answer,A]=useState(-1)
 const [grid,G]=useState(true),[zoom,Z]=useState(0),[scores,S]=useState<number[]>(Array(6).fill(-1)),[right,R]=useState(0)
 const [origin,O]=useState<Page>('home'),[practice,Q]=useState(true),[set,F]=useState(0)
 const done=scores.filter((a,i)=>a===shots[i].answer).length
 const wrong=shots.map((_,j)=>j).filter(j=>scores[j]!==-1&&scores[j]!==shots[j].answer)
 const remaining=shots.map((_,j)=>j).filter(j=>scores[j]!==shots[j].answer)
 const i=deck[pos],s=shots[i],ok=s.answer===answer
 const begin=(ids:number[],lesson=true)=>{O(page==='record'?'record':'home');Q(lesson);D(ids);P(0);R(0);A(-1);G(true);Z(0);go(lesson?'card':'quiz')}
 const start=()=>v===0?begin([0,2,3]):v===1?begin(set?[4,2,3]:[1,5,0]):begin((remaining.length?remaining:[0,1,2,3,4,5]).slice(0,3),false)
 useAppNav({visible:page==='home'||page==='record',home:['레슨','필름','도전'][v],onHome:()=>go('home'),
  tabs:[{label:'퀴즈',icon:'check',go:()=>begin(remaining.length?remaining:[0,1,2],false)},{label:'학습 기록',icon:'log',active:page==='record',go:()=>go('record')}],
  search:{hint:'촬영 주제와 구도',items:shots.map((x,j)=>({preview:()=><img src={x.pic} alt=""/>,title:x.topic,detail:x.q,keywords:x.hint,go:()=>begin([j])}))}})
 const submit=()=>{S(scores.map((a,j)=>j===i?answer:a));if(ok)R(right+1);go('explain')}
 const next=()=>{if(pos===deck.length-1){go('result');return}P(pos+1);G(true);Z(0);A(-1);go(practice?'card':'quiz')}
 const back=()=>go(page==='quiz'&&practice?'card':page==='record'||page==='result'?'home':origin)
 const photo=<Photo i={i} on={page==='card'?grid:page==='explain'} zoom={page==='card'?zoom:0}/>
 const home=<button className="sq-main" data-qa="home" onClick={()=>go('home')}>홈으로</button>
 return <div className={'sq-app sq-v'+v} data-system={os}><div className="sq-body" key={page+pos}>
 {page==='home'?<>
  <header><b><Scan size={22}/>{['한 컷 수업','FRAME LAB','찰칵!'][v]}</b><aside><button data-my-record="" onClick={()=>go('record')}><BookMarked size={16}/>오답 {wrong.length}</button><MyEntry/></aside></header>
  {v===0?<><div className="sq-travel"><Photo i={0} on={grid}/><button className="sq-grid" aria-pressed={grid} onClick={()=>G(!grid)}><Grid3X3 size={15}/>안내선 {grid?'켜짐':'꺼짐'}</button></div>
    <small className="sq-tag">01　 /　 여행 사진 연습</small>
    <h1>등대는 어디에 둘까요?</h1><p>삼분할선부터 여백까지, 여행 사진 세 장으로 구도를 익혀 봐요.</p>
    <div className="sq-row"><b>풍경 사진　·　3문제</b><small>약 2분</small></div>
  </>:v===1?<>
    <h1>오늘의 필름</h1><p>한 롤을 골라 촬영 감각을 키워요.</p>
    <div className="sq-rolls">{[[1,5,0],[4,2,3]].map((ids,n)=><button key={n} aria-pressed={n===set} onClick={()=>F(n)}>
     <div className="sq-row"><b>0{n+1}　{n?'비우고 채우기':'시선의 흐름'}</b>{set===n?<Check size={18}/>:<Frame size={16}/>}</div>
     <div className="sq-film">{ids.map(k=><Photo key={k} i={k} on={false}/>)}</div>
     <small>{ids.map(k=>shots[k].topic).join('　·　')}</small>
    </button>)}</div>
  </>:<>
   <div className="sq-camera"><Art v={2}/></div><div className="sq-center"><h1>사진 감각, 몇 점일까요?</h1>
    <p>사진을 보고 구도 퀴즈에 도전해요.</p></div>
   <section className="sq-panel"><div className="sq-row"><h2>나의 배지</h2><b>{done} / 6</b></div>
    <div className="sq-stamps">{shots.map((x,j)=><button key={j} aria-label={x.topic+' 연습'} onClick={()=>begin([j])}>{x.answer===scores[j]?<Sparkles size={20}/>:j+1}</button>)}</div>
    <small>숫자를 누르면 한 문제씩 연습할 수 있어요.</small>
   </section>
  </>}
  <footer><button data-qa="start" className="sq-main" onClick={start}>{['구도 연습하기','이 필름으로 시작','바로 퀴즈 풀기'][v]}<ArrowRight size={19}/></button></footer>
 </>:<>
  <header className="sq-nav"><button data-qa="back" aria-label="이전 화면" onClick={back}><ArrowLeft size={21}/></button><b>{labels[page]}</b>{['card','quiz','explain'].includes(page)&&<small>{pos+1}/{deck.length}</small>}</header>
  {page==='card'&&<>
   <h1>{s.topic}</h1><p>{s.hint}</p>
   <div className="sq-practice">{photo}</div>
   <div className="sq-row"><button className="sq-toggle" aria-pressed={grid} onClick={()=>G(!grid)}><Grid3X3 size={18}/>안내선 {grid?'켜짐':'꺼짐'}</button><button onClick={()=>{G(true);Z(0)}}><RotateCcw size={15}/>원래대로</button></div>
   <label className="sq-row">프레임 확대<input type="range" min="0" max="80" value={zoom} onChange={e=>Z(+e.target.value)}/>{100+zoom}%</label>
   <FlowLink to="camera" label="다른 장면으로 촬영 연습" subject={s.topic}/>
   <footer><button data-qa="quiz" className="sq-main" onClick={()=>go('quiz')}>퀴즈 풀기</button></footer>
  </>}
  {page==='quiz'&&<>
   <div className="sq-question">{photo}</div><h2>{s.q}</h2>
   <div className="sq-options">{s.options.map((x,j)=><button key={j} onClick={()=>A(j)} aria-pressed={answer===j}><i>{j+1}</i>{x}{answer===j&&<Check size={17}/>}</button>)}</div>
   <footer><button data-qa="check" className="sq-main" disabled={answer<0} onClick={submit}>정답 확인</button></footer>
  </>}
  {page==='explain'&&<>
   <div className="sq-question">{photo}</div><div className="sq-row"><h1>{ok?'정답이에요!':'한 번 더 볼까요?'}</h1>{ok?<Check/>:<X/>}</div>
   <section className="sq-panel">{!ok&&<small>내 답　{s.options[answer]}</small>}<h2>정답　{s.options[s.answer]}</h2><p>{s.why}</p></section>
   <footer><button data-qa="next" className="sq-main" onClick={next}>{pos===deck.length-1?'결과 보기':'다음 사진'}</button></footer>
  </>}
  {page==='result'&&<>
   <div className="sq-badge"><Focus size={39}/><strong>{right} / {deck.length}</strong><p>{right===deck.length?'모두 맞혔어요!':'헷갈린 사진을 한 번 더 볼 수 있어요.'}</p></div>
   {deck.map(k=><div className="sq-row" key={k}><b>{shots[k].topic}</b>{scores[k]===shots[k].answer?'정답':'오답 노트에 추가'}</div>)}
   <footer>{home}<button className="sq-alt" onClick={()=>go('record')}>오답 노트</button></footer>
  </>}
  {page==='record'&&<>
   <h1>맞힌 구도 {done} / 6</h1><p>다시 맞히면 오답 목록에서 빠져요.</p>
   {wrong.length?wrong.map(k=><button className="sq-review" key={k} onClick={()=>begin([k])}>
    <div><Photo i={k} on={false}/></div><span>{shots[k].topic}<small>내 답 · {shots[k].options[scores[k]]}</small></span><ChevronRight size={17}/></button>):<div className="sq-empty"><Focus size={34}/><h2>남은 오답이 없어요</h2></div>}
   <section className="sq-panel"><b>다른 구도 연습</b><div className="sq-stamps">{shots.map((x,j)=><button key={j} aria-label={x.topic+' 연습'} onClick={()=>begin([j])}>{x.answer===scores[j]?<Sparkles size={20}/>:j+1}</button>)}</div></section>
   <FlowLink to="taskNew" label="구도 연습 일정 추가" subject="사진 구도 복습"/>
   <footer>{wrong.length?<button className="sq-main" data-qa="retry" onClick={()=>begin(wrong)}>틀린 문제 다시 풀기</button>:home}</footer>
  </>}
 </>}
 </div></div>
}
