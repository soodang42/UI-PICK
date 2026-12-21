import {Check,ChevronRight,Cloud,Compass,Bookmark,History,Lightbulb,MousePointerClick,NotebookPen,RefreshCw,Smartphone,Sparkles,Star,Users,WifiOff} from 'lucide-react'
import {extra} from 'studio:registry'
import {Hero,Line,Next,Done,type PageProps} from './Journeys'
import {identity} from './identity'
import './onboard.css'

const tags:Record<string,string>={
 film:'필름 감도|주말 대여|여행 사진',stage:'리허설|팀 동선|무대 일정',walk:'동네 산책|가족 교대|산책 메모',clay:'유약 배합|가마 온도|흙의 질감',campus:'집중 시간|공부 모임|책상 정리',audio:'현장 녹음|소리 지도|산책',book:'중고 도서|책 교환|독서 모임',garden:'식물 관리|온실 환경|성장 일지',route:'보행 경로|승강기|동네 소식',dye:'염색 재료|색 비교|천연 염료',press:'인쇄물|종이 종류|활자 조합',orbit:'관측 장소|행성|별자리',basket:'장보기|제철 음식|가족 목록',sail:'연안 항해|항로|항해 일지',tide:'해변 산책|바다 유리|창문 장식',mission:'아침 습관|공부|운동',night:'숲의 소리|빗소리|수면 타이머',closet:'데일리 룩|옷장 정리|계절별 코디',boulder:'루트 풀이|클라이밍|완등 일지',rail:'주말 기차|좌석 선택|근교 여행',split:'영수증|여행 경비|친구 모임',post:'편지 쓰기|계절 인사|기념일',ramen:'면 요리|골목 가게|대기 시간',vinyl:'음반|재즈|감상 노트',
 pour:'핸드드립|원두|추출 도구',court:'주말 코트|복식 경기|실내 레슨',paddle:'바다 카약|노을 투어|물길',podcast:'음악|토크|여행 이야기',ferry:'자전거길|근처 대여소|출퇴근',sign:'여행 사진|구도|촬영 연습',choir:'성부별 연습|합창곡|단체 일정'
}
const purposes=[
 {title:'새롭게 알아가기',note:'처음 접하는 주제와 입문 과정',Icon:Compass,route:'tour'},
 {title:'기록을 모아 보기',note:'지난 활동과 나만의 모음',Icon:NotebookPen,route:'collections'},
 {title:'같이 이야기하기',note:'관심사가 비슷한 사람들의 소식',Icon:Users,route:'feed'}
]
const experiences=['처음이에요','가끔 해 봤어요','익숙해요']
const mentors=['소담','민하','주원','단','유리']
const toggle=(a:number[],n:number)=>a.includes(n)?a.filter(i=>i!==n):[...a,n]
const modes=['필요한 기능 찾기','기록 관리','소식 받기']
const restored={obWhy:1,obTags:[0,2],obFollow:[1,2],obLevel:1}
export function Onboard({page,app,v,brand,Icon,data:d,set,go,root,notify,close}:PageProps){
 const id=identity(app,v),meta=extra[app],Art=meta?.Art
 const topics:string[]=tags[app]?.split('|')||meta?.features||modes
 const list=[...topics.slice(0,3),'처음 쓰는 팁','작은 모임','인기 글']
 const goal:number=d.obWhy??0,chosen:number[]=d.obTags??[0],following:number[]=d.obFollow??[],level:number=d.obLevel??0
 const step=['why','interests','follow','level'].indexOf(page)
 const progress=<div className="ob-progress" aria-label={`설정 ${step+1}단계`}><span>{step+1} / 4</span>{purposes.concat([purposes[0]]).map((_,i)=><i key={i} data-on={i<=step}/>)}</div>
 function visual(mode=0){
  const photo=id.cover||[0,1,2].map(i=>identity(app,i).cover).find(Boolean)
  return <div className={'ob-image ob-m'+mode} aria-hidden>{Art?<Art v={v}/>:photo?<img src={photo} alt=""/>:<>
   <svg viewBox="0 0 320 190" width="100%" height="100%" preserveAspectRatio="xMidYMid slice">
    {v===0?Array.from({length:10},(_,k)=><circle key={k} cx={129+k*5} cy="103" r={55+k*15} stroke="currentColor" strokeWidth="2" fill="none"/>):
     v===1?Array.from({length:14},(_,k)=><path key={k} d={`M-8 ${11+12*k}Q84 ${24*k} 149 ${74+3*k}T333 ${188-12*k}`} fill="none" stroke="currentColor" strokeWidth="2"/>):
     Array.from({length:16},(_,k)=><ellipse key={k} transform={`rotate(${k*11.25} 160 95)`} cx="160" cy="95" rx="146" ry="44" fill="none" stroke="currentColor" strokeWidth="1.9"/>)}
   </svg>
   <i><Icon size={48} strokeWidth={1.5}/></i></>}
  </div>
 }
 const context=<div className="ob-header"><Icon size={18}/>{brand}</div>
 const sub=(n:number)=>{
  const yes=following.includes(n)
  return <button key={n} className="ob-person" aria-pressed={yes} onClick={()=>set({obFollow:toggle(following,n)})}>
   <i className={'ob-face ob-h'+n}>{mentors[n].slice(0,1)}</i><span><b>{mentors[n]}</b><small>{list[n]} · {['매주 화요일','주말마다','매일 아침','매달 첫날','격주 금요일'][n]}</small></span>
   <strong>{yes?'팔로잉':'팔로우'}</strong>
  </button>
 }
 const summary=<div className="j-card"><Line label="이용 목적" value={purposes[goal].title} go={()=>go('why')}/><Line label="관심 분야" value={chosen.length?chosen.map(n=>list[n]).join(', '):'모두 보기'} go={()=>go('interests')}/><Line label="팔로우" value={following.length?following.map(n=>mentors[n]).join(' · '):'선택 안 함'} go={()=>go('follow')}/><Line label="경험" value={experiences[level]} go={()=>go('level')}/></div>
 if(page==='firstUse'){
  const head=<div className="ob-welcome">{context}<h1>반가워요{d.alias?' '+d.alias+'님':''}!</h1><p>{id.line}</p></div>
  return <>{v===1&&head}{visual()}{v!==1&&head}
   <div className="ob-checks"><span><Compass size={17}/> 관심 분야</span><span><Users size={17}/> 팔로우</span><span><Star size={17}/> 경험</span></div>
   <div className="j-foot"><Next go={()=>go('why')}>나에게 맞게 시작</Next><Next muted go={()=>go('restore')}><History size={16}/> 이전 설정 가져오기</Next><Next muted go={()=>go('tour')}>먼저 둘러보기</Next></div></>
 }
 if(page==='why')return <>{progress}<Hero label={brand}>어떻게 쓰고 싶으세요?</Hero>
  <div className="ob-choices">{purposes.map(({title,note,Icon:I},i)=><button key={title} aria-pressed={goal===i} onClick={()=>set({obWhy:i})}>
   <i><I size={23}/></i><span><b>{title}</b><small>{note}</small></span>{goal===i&&<Check size={19}/>}
  </button>)}</div>
  <div className="j-foot"><Next go={()=>go('interests')}>관심 분야 고르기</Next></div></>
 if(page==='interests')return <>{progress}<Hero caption="여러 개를 고를 수 있어요.">어떤 주제가 끌리세요?</Hero>
  <div className="ob-tags">{list.map((x,i)=><button key={x} aria-pressed={chosen.includes(i)} onClick={()=>set({obTags:toggle(chosen,i)})}>
   {chosen.includes(i)?<Check size={18}/>:<Bookmark size={18}/>}{x}</button>)}</div>
  <div className="j-foot"><Next go={()=>go('follow')}>{chosen.length?chosen.length+'개 주제로 추천받기':'전체 주제로 추천받기'}</Next>
   <Next muted go={()=>set({obTags:chosen.length===list.length?[]:list.map((_,i)=>i)})}>{chosen.length===list.length?'모두 해제':'모두 선택'}</Next></div></>
 if(page==='follow')return <>{progress}<Hero caption="관심 분야가 비슷한 사람부터 살펴보세요.">누구의 소식을 볼까요?</Hero>
  <div className="ob-directory">{[0,1,2,3,4].sort((a,b)=>+chosen.includes(b)-+chosen.includes(a)).map(sub)}</div>
  <div className="j-foot"><Next go={()=>go('level')}>{following.length?following.length+'명 선택 완료':'다음에 고를게요'}</Next></div></>
 if(page==='level')return <>{progress}<Hero caption="설명과 추천 순서를 맞춰 드려요.">{chosen.length?list[chosen[0]]:'이 주제'}, 얼마나 익숙하세요?</Hero>
  <div className="ob-level">{experiences.map((x,i)=><button key={x} aria-pressed={i===level} onClick={()=>set({obLevel:i})}>
   <span><i/>{i>0&&<i/>}{i>1&&<i/>}</span>{x}{i===level&&<Check size={18}/>}
  </button>)}</div>
  <div className="j-foot"><Next go={()=>go('suggested')}>내 추천 보기</Next></div></>
 if(page==='suggested'){
  const route=goal===0?['tour','search','results'][level]:purposes[goal].route
  const target=goal===0?['사용법 둘러보기','관심 글 찾기','최근 글 바로 보기'][level]:goal===1?'내 폴더 열기':'소식 피드 열기'
  return <>{visual(1)}<Hero label={purposes[goal].title} caption={level===0?id.guide:level===1?list[chosen[0]??0]+' 주제부터 살펴보세요.':'필요한 곳으로 바로 이동해 보세요.'}>{target}</Hero>
   {summary}
   <div className="j-foot"><Next go={()=>{if(route==='search')set({dsQuery:''});go(route)}}>{target}</Next><Next muted go={()=>go('newRelease')}>새 기능 보기</Next></div></>
 }
 if(page==='tour'){
  const i=d.obStep??0
  const cards=[{title:id.line,copy:id.guide},{title:'지난 활동이 궁금할 때',copy:'홈에서 내 프로필을 열고 ‘'+id.record+'’ 메뉴를 찾아보세요.'},{title:'원하는 소식만 골라요',copy:'관심 분야를 바꾸면 추천하는 계정의 순서가 달라져요.'}]
  return <>{visual(i+1)}
   <div className="ob-carousel">{cards.map((x,j)=><button key={j} aria-pressed={i===j} aria-label={(j+1)+'번째 안내'} onClick={()=>set({obStep:j})}><i/></button>)}</div>
   <Hero label={`${i+1} / 3`} caption={cards[i].copy}>{cards[i].title}</Hero>
   <div className="j-foot"><Next go={()=>i<2?set({obStep:i+1}):go('coach')}>{i<2?'다음':'직접 눌러 보기'}</Next><Next muted go={i?()=>set({obStep:i-1}):close}>{i?'이전':'홈으로'}</Next></div></>
 }
 if(page==='coach'){
  const tapped=!!d.obTapped
  return <><Hero Icon={MousePointerClick} label={brand} caption={tapped?'저장한 항목을 모아 볼 수 있어요.':'아래의 테두리가 있는 책갈피를 눌러 보세요.'}>{tapped?'저장했어요':'다시 보고 싶을 때'}</Hero>
   <div className="ob-coach">{visual(1)}<div><b>{list[chosen[0]??0]}</b><button aria-label="책갈피" aria-pressed={tapped} onClick={()=>{set({obTapped:!tapped});notify(tapped?'책갈피를 뺐어요.':'책갈피를 표시했어요.')}}><Bookmark size={21} fill={tapped?'currentColor':'none'}/></button></div></div>
   <div className="j-foot"><Next disabled={!tapped} go={()=>go('welcomeBack')}>안내 마치기</Next><Next muted go={close}>홈으로</Next></div></>
 }
 if(page==='restore'){
  const device=d.obDevice??0
  return <><Hero Icon={Cloud} caption="이 화면에 저장된 가상 백업으로 취향 설정을 가져와요. 기기 파일은 바뀌지 않아요.">어느 설정을 가져올까요?</Hero>
   <div className="j-card"><Line label="이전 휴대폰" Icon={Smartphone} desc="어제 오후 8:30 · 관심 분야 2개" selected={device===0} go={()=>set({obDevice:0})}/>
    <Line label="태블릿" Icon={WifiOff} desc="지난주 · 연결 끊김" selected={device===1} go={()=>set({obDevice:1})}/></div>
   <p className="j-note">지금 고른 이용 목적, 관심 분야, 팔로우와 경험이 이전 설정으로 바뀌어요.</p>
   <div className="j-foot"><Next go={()=>{if(device===1){go('restoreFail');return}set({...restored,obRestored:true});root('welcomeBack')}}>선택한 설정 복원</Next><Next muted go={()=>root('why')}>새로 시작</Next></div></>
 }
 if(page==='restoreFail')return <Done Icon={WifiOff} title="태블릿에 연결하지 못했어요" caption="지금 설정은 그대로예요. 휴대폰의 백업을 이용하거나 태블릿에 다시 연결하세요.">
  <Next go={()=>{set({...restored,obDevice:1,obRestored:true});notify('태블릿에 다시 연결했어요.');root('welcomeBack')}}><RefreshCw size={18}/>다시 연결하고 복원</Next>
  <Next muted go={()=>{set({obDevice:0});go('restore')}}>다른 백업 선택</Next><Next muted go={()=>root('why')}>새로 시작</Next></Done>
 if(page==='welcomeBack')return <>{visual(1)}<Hero Icon={Sparkles} caption={d.obRestored?'백업에서 관심 분야와 계정 설정을 가져왔어요.':'필요한 항목만 눌러 다시 고를 수 있어요.'}>{d.obTapped?'준비를 마쳤어요':'다시 만나 반가워요'}</Hero>{summary}
  <div className="j-foot"><Next go={close}>홈으로</Next><Next muted go={()=>go('newRelease')}>새 기능 보기</Next></div></>
 return <>{visual(1)}<Hero label="새로운 기능" Icon={Lightbulb} caption="마음에 든 글은 모아두고, 자주 쓰는 조건으로 찾아보세요.">더 쉬워진 탐색</Hero>
  <div className="j-card"><Line label="저장한 글 모아 보기" Icon={Bookmark} desc="책갈피를 누른 글을 다시 펼쳐요." go={()=>go('bookmarks')}/>
   <Line label="검색 필터" Icon={Compass} desc="글 종류, 정렬, 저장 여부를 골라요." go={()=>go('filter')}/></div>
  <div className="j-foot"><Next go={()=>go('tour')}>사용법 둘러보기</Next><Next muted go={close}>홈으로 <ChevronRight size={16}/></Next></div></>
}
