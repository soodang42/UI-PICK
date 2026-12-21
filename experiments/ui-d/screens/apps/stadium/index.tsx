import {FlowLink} from '../../account'
import {useAppNav} from '../../AppNav'
import {useState,type CSSProperties,type ReactNode} from 'react'
import {ArrowLeft,ArrowRight,BookOpen,CalendarDays,Check,ChevronLeft,ChevronRight,House,MapPin,Ticket,Trophy} from 'lucide-react'
import {MyEntry} from '../../account'
import {clubs,colors,sections,Park,Crest,Seating} from './Ballpark'
import './stadium.css'
const font='Pretendard, sans-serif'
const palette=[
 {bg:'#F5F8F2',surface:'#FFFFFF',ink:'#122F29',muted:'#4A635C',accent:'#006658',onAccent:'#FFFFFF',line:'#D6E0D6',radius:'18px',font,gap:'17px',duration:'220ms'},
 {bg:'#101728',surface:'#1B2641',ink:'#FAFBFF',muted:'#B7C3D6',accent:'#FFAF58',onAccent:'#2D1E1F',line:'#303D5D',radius:'10px',font,gap:'16px',duration:'160ms'},
 {bg:'#F6F5FF',surface:'#FFFFFF',ink:'#251F49',muted:'#625D7A',accent:'#5B3AD3',onAccent:'#FFFFFF',line:'#DFDDF1',radius:'21px',font,gap:'16px',duration:'180ms'}
]
const steps=['좌석별 시야','이닝 기록','팀 응원','가상 체크인','직관 일기','저장·수정']
export const specs=[
 {id:'sj-stadium-01',title:'푸른 외야',action:'구장 풍경과 마지막 경기 스코어 확인',layout:'야구장 파노라마와 두 팀 맞대결, 좌석 바로가기',nav:'대표 경기와 이전 경기 전환',theme:palette[0],steps:['오늘 경기',...steps]},
 {id:'sj-stadium-02',title:'야간 전광판',action:'경기별 이닝 점수와 승부처 자세히 살펴보기',layout:'야간 구장 색감의 전광판과 경기 일정',nav:'경기별 전광판과 날짜 목록',theme:palette[1],steps:['이닝별 득점',...steps]},
 {id:'sj-stadium-03',title:'내 자리 시야',action:'구역을 골라 관중석 시야 미리보기',layout:'관중석 배치도와 관람 위치별 풍경',nav:'좌석 구역 탭과 경기 선택',theme:palette[2],steps:['관람 구역',...steps]}
]
const brands=['야구산책','나인보드','직관로그']
const games=[
 {date:'9.19 토',field:'물결 야구장',time:'14:00',teams:[0,1],runs:[[0,1,0,0,0,2,0,0,1],[1,0,0,0,1,0,0,0,0]],peak:'6회 초, 2사 2루에서 오른쪽 담장을 넘긴 두 점 홈런이 흐름을 바꿨어요.'},
 {date:'9.18 금',field:'송림 파크',time:'18:30',teams:[2,3],runs:[[1,0,0,0,1,0,0,0,1],[0,0,1,0,0,0,1,0,2]],peak:'9회 말, 한 점 차를 뒤집은 끝내기 안타에 관중석이 들썩였어요.'},
 {date:'9.17 목',field:'물결 야구장',time:'18:30',teams:[0,2],runs:[[0,0,2,1,0,0,3,0,0],[1,1,1,0,0,0,0,1,0]],peak:'팽팽한 3 대 3, 7회 초 주자 두 명을 불러들인 장타가 결승타가 됐어요.'}
]
const feelings=['짜릿해요','즐거웠어요','아쉬워요']
const tips=['타자의 뒷모습과 1루 주자를 가까이 봐요.','포수 뒤에서 경기장 전체를 내려다봐요.','3루 덕아웃과 홈 승부가 눈앞에 보여요.']
const sum=(x:number[])=>x.reduce((a,b)=>a+b,0)
const ids=[0,1,2]
type Page='홈'|'경기 기록'|'좌석 시야'|'우리 팀 응원'|'직관 체크인'|'직관 일기'|'내 일기'|'기록 보기'|'기록 삭제'
type Entry={match:number,seat:number,team:number,mood:number,text:string,claps:number}
export function Art({v}:{v:number}){
 return v===0?<Park/>:v===1?<div className="bpg-art"><Park dusk/><div><Crest i={2}/><Crest i={3}/></div></div>:<Seating active={0}/>
}
export default function Stadium({variant:v}:{variant:number,os:'ios'|'android',slot:any}){
 const [stack,move]=useState<Page[]>(['홈']),[match,setGame]=useState(v),[seat,locate]=useState(v===2?0:1),[inning,view]=useState(8)
 const [team,pick]=useState(games[v].teams[0]),[claps,cheer]=useState<Record<number,number>>({}),[mood,feel]=useState(0),[text,write]=useState('')
 const [entries,save]=useState<Entry[]>([])
 const theme=Object.fromEntries(Object.entries(palette[v]).map(([k,x])=>['--bpg-'+k,x])) as CSSProperties
 const page=stack.at(-1)!,go=(p:Page)=>move(a=>[...a,p]),back=()=>move(a=>a.length>1?a.slice(0,-1):a),home=()=>move(['홈'])
 const game=games[match],current=entries.find(e=>e.match===match)
 const tally=claps[team]??0
 function choose(i:number,target?:Page){
  setGame(i);pick(games[i].teams[0]);view(8);cheer({});feel(0);write('')
  if(target)go(target)
 }
 function read(e:Entry){
   setGame(e.match);pick(e.team);locate(e.seat);feel(e.mood);write(e.text);cheer({[e.team]:e.claps});go('기록 보기')
 }
 function persist(){
   if(!text.trim())return
   save([{match,seat,team,mood,text:text.trim(),claps:tally},...entries.filter(e=>e.match!==match)])
   move(['홈','기록 보기'])
 }
 useAppNav({
   visible:page==='홈'||page==='내 일기',
   home:['경기','점수판','직관석'][v],onHome:home,
   tabs:[
     v===2?{label:'경기 기록',icon:'list',go:()=>move(['홈','경기 기록'])}:{label:'좌석 시야',icon:'ticket',go:()=>move(['홈','좌석 시야'])},
     {label:'내 일기',record:true,icon:'book',active:page==='내 일기',go:()=>move(['홈','내 일기'])}
   ],
   search:{hint:'팀 이름, 경기장, 직관 일기',items:[
     ...games.map((g,i)=>({title:g.teams.map(j=>clubs[j]).join(' vs '),detail:g.date+' · '+g.field+' · '+g.time,go:()=>{if(i!==match)choose(i);move(['홈','경기 기록'])}})),
     ...entries.map(e=>({title:'직관 일기 · '+games[e.match].date,detail:e.text,keywords:clubs[e.team]+' '+games[e.match].field,go:()=>read(e)}))
   ]}
 })
 const nav=<div className="bpg-header"><b className="bpg-brand">{v===0?<Trophy size={21}/>:v===1?<CalendarDays size={22}/>:<Ticket size={22}/>}{brands[v]}</b><MyEntry/></div>
 const primary=(s:string,onClick:()=>void,off=false,qa=false)=><button data-qa={qa?'start':undefined} className="bpg-fill" onClick={onClick} disabled={off}>{s}<ArrowRight size={17}/></button>
 const alt=(s:string,onClick:()=>void)=><button className="bpg-alt" onClick={onClick}>{s}</button>
 const row=(s:string,x:string)=><div className="bpg-row"><span>{s}</span><b>{x}</b></div>
 const days=<div className="bpg-dates">{games.map((m,i)=><button key={i} aria-pressed={match===i} onClick={()=>choose(i)}>{m.date}</button>)}</div>
 const vs=<div className="bpg-score">
   <span><Crest i={game.teams[0]}/>{clubs[game.teams[0]]}</span><div><small>경기 종료</small><b>{sum(game.runs[0])} : {sum(game.runs[1])}</b></div>
   <span><Crest i={game.teams[1]}/>{clubs[game.teams[1]]}</span></div>
 const map=<div className="bpg-layout"><Seating active={seat}/>{sections.map((s,i)=><button key={i} aria-label={s+' 위치'} aria-pressed={i===seat} onClick={()=>locate(i)}>{['1루','중앙','3루'][i]}</button>)}</div>
 const groups=<div className="bpg-dates">{sections.map((s,i)=><button key={s} aria-pressed={seat===i} onClick={()=>locate(i)}>{s}</button>)}</div>
 const gameRow=<div className="bpg-flex"><b>{game.field}</b><small>{game.date} · {game.time}</small></div>
 const picture=<div className="bpg-land"><Park seat={seat} dusk={match!==0}/><small><MapPin size={14}/>{sections[seat]}</small></div>
 const card=<div className="bpg-box">
   <div className="bpg-innings"><b>팀</b>{game.runs[0].map((_,i)=><button key={i} aria-pressed={inning===i} onClick={()=>view(i)} aria-label={i+1+'회'}><b>{i+1}</b></button>)}<b>R</b>
   {game.teams.flatMap((club,k)=>[<b key={k+'a'}>{clubs[club].slice(0,2)}</b>,...game.runs[k].map((score,i)=><button key={k+'b'+i} aria-pressed={inning===i} onClick={()=>view(i)} aria-label={clubs[club]+' '+(i+1)+'회 득점'}>{score}</button>),<strong key={k+'c'}>{sum(game.runs[k])}</strong>])}</div>
   <p>{inning+1}회　초 {game.runs[0][inning]}점 · 말 {game.runs[1][inning]}점</p>
 </div>
 const disclaimer=<small className="bpg-note">가상 팀과 경기예요. 실제 위치는 사용하지 않아요.</small>
 let body:ReactNode,foot:ReactNode
 if(page==='홈'&&!v){
   body=<><div className="bpg-banner"><Park dusk={match!==0}/><span>{game.field} · {game.time}</span></div>
   <div className="bpg-main bpg-highlight"><div className="bpg-picker"><button aria-label="이전 경기" onClick={()=>choose((match+1)%3)}><ChevronLeft size={20}/></button><b>{game.date}</b>
   <button aria-label="다음 경기" onClick={()=>choose((match+2)%3)}><ChevronRight size={20}/></button></div>{vs}
   <button className="bpg-row" onClick={()=>go('좌석 시야')}>좌석별 시야 확인<ChevronRight size={17}/></button>{disclaimer}</div></>
   foot=primary('경기 기록 보기',()=>go('경기 기록'),false,true)
 }else if(page==='홈'&&v===1){
   body=<div className="bpg-main bpg-night">{gameRow}{vs}{card}<div className="bpg-flex"><h2>경기 다시보기</h2><small>9월 · 3경기</small></div>
    {games.map((m,i)=><button key={i} className="bpg-row" aria-pressed={match===i} onClick={()=>choose(i)}><small>{m.date}</small><span>{clubs[m.teams[0]]} · {clubs[m.teams[1]]}</span><b>{sum(m.runs[0])} : {sum(m.runs[1])}</b></button>)}</div>
   foot=primary('승부처와 관람 기록',()=>go('경기 기록'),false,true)
 }else if(page==='홈'){
   body=<div className="bpg-main bpg-seats"><h1>어느 자리가 좋을까요?</h1>{days}{map}{groups}{picture}<p>{tips[seat]}</p></div>
   foot=primary('이 자리로 경기 보기',()=>go('경기 기록'),false,true)
 }else if(page==='경기 기록'){
   body=<div className="bpg-main">{gameRow}{vs}{card}<h2>오늘의 승부처</h2><p>{game.peak}</p>
    <FlowLink to="routeType" label="구장 찾아가기" subject={game.field}/>
    <button className="bpg-row" onClick={()=>go('좌석 시야')}>시야 보기 · {sections[seat]}<ChevronRight size={16}/></button>
    {current&&<button className="bpg-row" onClick={()=>read(current)}>저장한 일기<ChevronRight size={16}/></button>}{disclaimer}</div>
   foot=primary('응원 팀 선택',()=>go('우리 팀 응원'))
 }else if(page==='좌석 시야'){
   body=<div className="bpg-main">{gameRow}{picture}{groups}<h2>{sections[seat]}</h2><p>{tips[seat]}</p>{map}</div>
   foot=primary('이 자리 선택',()=>stack.at(-2)==='홈'?go('경기 기록'):back())
 }else if(page==='우리 팀 응원'){
   body=<div className="bpg-main"><h1>누구를 응원하세요?</h1><p>한 팀을 골라 응원 횟수를 일기에 남겨요.</p>
   <div className="bpg-teams">{game.teams.map(i=><button key={i} aria-pressed={team===i} onClick={()=>pick(i)}><Crest i={i}/><b>{clubs[i]}</b></button>)}</div>
   <button className="bpg-cheer" style={{background:colors[team]}} onClick={()=>cheer({...claps,[team]:tally+1})}>응원 보내기　{tally}회</button>
   <button className="bpg-link" onClick={()=>cheer({...claps,[team]:0})}>응원 초기화</button></div>
   foot=primary('직관 체크인',()=>go('직관 체크인'))
 }else if(page==='직관 체크인'){
   body=<div className="bpg-main">{picture}{gameRow}
    <div className="bpg-info">{row('응원 팀',clubs[team])}{row('응원 횟수',tally+'회')}{row('자리',sections[seat])}</div>
    {alt('자리 변경',()=>go('좌석 시야'))}{disclaimer}</div>
   foot=primary('체크인하고 일기 쓰기',()=>go('직관 일기'))
 }else if(page==='직관 일기'){
   body=<div className="bpg-main">{gameRow}<h2 className="bpg-sub">오늘의 기분</h2>
    <div className="bpg-dates">{feelings.map((s,i)=><button key={s} aria-pressed={mood===i} onClick={()=>feel(i)}>{s}</button>)}</div>
    <label className="bpg-field">기억하고 싶은 장면<textarea value={text} onChange={e=>write(e.target.value)} placeholder="경기장에서 느낀 기분을 적어 보세요."/></label>
    {current&&<p>저장하면 이 경기의 이전 일기가 바뀌어요.</p>}</div>
   foot=primary('일기 저장',persist,!text.trim())
 }else if(page==='내 일기'){
   body=<div className="bpg-main"><h1>직관 일기 {entries.length}개</h1>{!entries.length&&<div className="bpg-center"><Ticket size={39}/><h2>첫 직관을 기록해 보세요</h2></div>}
   {entries.map(e=><button className="bpg-row" key={e.match} onClick={()=>read(e)}><div className="bpg-crest"><Crest i={e.team}/></div><span><b>{games[e.match].field} · {feelings[e.mood]}</b><small>{games[e.match].date} · {sections[e.seat]}</small></span><ChevronRight size={17}/></button>)}</div>
   foot=primary('경기 보러 가기',home)
 }else if(page==='기록 보기'&&current){
   body=<div className="bpg-main">{picture}{gameRow}{vs}<h2>{feelings[current.mood]}</h2><p className="bpg-text">{current.text}</p>
   {row(clubs[current.team],'응원 '+current.claps+'회')}<FlowLink to="compose" label="오늘의 직관 이야기 쓰기" subject={game.field+' · '+game.date}/>
    {alt('기록 삭제',()=>go('기록 삭제'))}</div>
   foot=primary('일기 수정',()=>{write(current.text);feel(current.mood);go('직관 일기')})
 }else if(page==='기록 삭제'){
   body=<div className="bpg-main"><h1>이 일기를 삭제할까요?</h1><p>{game.field} · {game.date}</p></div>
   foot=<div className="bpg-actions">{alt('기록 유지',back)}{primary('삭제 확정',()=>{save(entries.filter(e=>e.match!==match));write('');move(['홈','내 일기'])})}</div>
 }
 return <div className={'bpg-app bpg-v'+v} style={theme}>{page==='홈'?nav:<div className="bpg-bar"><button data-qa="back" aria-label="뒤로" onClick={back}><ArrowLeft size={21}/></button><b>{page}</b><button aria-label="처음으로" onClick={home}><House size={20}/></button></div>}
 <div key={page} className="bpg-scroll">{body}</div>{foot&&<div className="bpg-foot">{foot}</div>}</div>
}
