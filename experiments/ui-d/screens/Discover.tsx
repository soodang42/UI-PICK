import {ArrowUpRight,ArrowUp,Bookmark,BookOpen,Check,Clock3,Copy,Heart,ImagePlus,MessageCircle,PenLine,Search,Share2,SlidersHorizontal,Star,X} from 'lucide-react'
import {Hero,Line,Next,Choices,Done,type PageProps} from './Journeys'
import {identity} from './identity'
import './discover.css'

// Four short reads for each community. The title and opening sentence are indexed together.
const stories:Record<string,string>={
film:'모래 위의 첫 롤|해가 낮아질 때 발자국의 긴 그림자를 담았어요.|필름 카메라 고르기|손에 쥐어 보고 셔터를 누르기 편한지 살펴요.|창가 인물 사진|얼굴 한쪽에만 빛이 닿는 순간이 좋아요.|인화지 비교|같은 바다를 무광과 유광으로 한 장씩 뽑아 봤어요.',
stage:'첫 리허설 일지|빈 객석 맨 뒤에서 첫 소절을 들었어요.|동선 정리|무대에 들어갈 때와 나올 때의 문을 따로 표시해요.|마지막 큐 사인|조명이 꺼진 뒤 다섯을 세고 움직였어요.|대기실 시간표|팀의 준비 시간과 이동 시간까지 함께 적어요.',
walk:'비 온 뒤 산책길|물웅덩이 앞에서 꼬리가 바쁘게 움직였어요.|산책 가방|물통과 봉투는 현관문 앞에 모아 뒀어요.|동네 냄새 지도|오래 머문 나무마다 작은 점을 찍었어요.|가족 교대 메모|마지막으로 걸은 시간과 길을 가족에게 남겨요.',
clay:'백자 위의 푸른빛|얇게 바른 자리에 옅은 바다색이 남았어요.|유약 시편 정리|흙의 종류와 유약 번호를 뒷면에 적어요.|가마를 연 아침|같은 색도 가마 안 자리마다 표정이 달라요.|질감 비교|빛을 옆에서 비추면 잔잔한 요철이 보여요.',
campus:'아침 공부방|첫 친구가 입장할 때 오늘 읽을 쪽수를 정했어요.|집중 시간 나누기|한 단원이 끝날 때까지 서로 소리를 꺼둬요.|책상 구도|손과 노트가 보이게 카메라를 내렸어요.|같이 쉬는 시간|각자 읽은 문장 하나씩 돌아가며 나눴어요.',
audio:'새벽 파도 채집|물이 빠져나갈 때 자갈이 부딪치는 소리를 담았어요.|구간 고르기|소리가 시작되기 직전의 고요도 조금 남겨요.|역 앞의 리듬|건널목 소리 사이로 발걸음이 섞였어요.|녹음 제목 붙이기|장소와 그날의 날씨를 함께 적어요.',
book:'밑줄이 남은 소설|이전 주인이 좋아한 문장에서 한참 멈췄어요.|책 상태 전하기|접힌 모서리와 필기한 면은 먼저 사진으로 보여줘요.|골목 책 교환|한 권씩 바꾸고 다음에 읽을 책을 골랐어요.|내 책장 지도|장르 대신 다시 읽고 싶은 순서로 꽂았어요.',
garden:'온실의 첫 새잎|밤새 접혀 있던 잎이 천천히 펼쳐졌어요.|화분 이름표|종류와 마지막으로 옮겨 심은 날을 적어요.|햇빛이 머무는 자리|오전과 오후의 그림자를 같은 위치에서 봤어요.|교대 노트|살펴볼 화분에 번호를 붙여 다음 사람에게 전해요.',
route:'계단 없는 산책|강변까지 낮은 턱이 이어지는 길을 찾았어요.|역에서 만나기|승강기 가까운 출구를 약속 장소로 정해요.|돌아가도 편한 길|큰길을 따르니 쉴 수 있는 자리가 많았어요.|내 경로 수첩|출구 번호뿐 아니라 건물 입구 방향도 남겨요.',
dye:'쪽빛 첫 물|마른 천에서 차분한 푸른빛이 올라왔어요.|색 견본 만들기|같은 폭으로 잘라 순서대로 붙여요.|양파 껍질의 색|면과 마에서 따뜻한 노랑이 다르게 남았어요.|실타래 정리|염색 날짜와 횟수를 종이에 적어 묶어요.',
press:'한 장의 포스터|큰 글자 두 개로 여백을 가득 채웠어요.|활자 맞추기|세로 줄을 먼저 맞추고 글자 간격을 봐요.|종이의 표정|거친 종이에는 잉크 사이로 작은 결이 남아요.|두 색 인쇄|첫 색이 마른 뒤 살짝 어긋나게 겹쳤어요.',
orbit:'도시의 첫 별|아파트 지붕 위로 별 하나가 먼저 나타났어요.|관측 노트|시간과 바라본 방향을 같은 줄에 적어요.|달의 가장자리|밝은 면과 그림자 사이에 작은 홈이 보였어요.|별자리 산책|익숙한 밝은 별에서 옆 별로 선을 이었어요.',
basket:'토요일 장보기|둘이 나눠 담으니 금세 바구니가 찼어요.|냉장고 점검|먼저 써야 할 재료부터 메모해요.|제철 과일 한 상자|이웃과 반씩 나눠 담았어요.|가족 장보기 목록|담당자 옆에 필요한 수량을 같이 적어요.',
sail:'섬을 지난 오후|뱃전에 길게 남은 물결이 금빛으로 변했어요.|항해 일지 쓰기|시작과 끝에 본 풍경을 나란히 그려요.|정박지의 아침|닻을 올리기 전에는 바다가 거울처럼 잔잔했어요.|항로 메모|인상 깊었던 섬마다 이름을 붙였어요.',
tide:'파도에 닳은 비취|젖었을 때만 보이는 옅은 초록빛을 담았어요.|바다 유리 도감|햇빛에 비춰 보고 밝은 순서로 늘어놓아요.|창가의 노을|주황과 파랑을 섞어 작은 창을 만들었어요.|해변 수집 노트|해변 이름과 발견 시간을 한 줄에 적어요.',
mission:'작은 첫걸음|딱 한 가지를 끝내니 다음 할 일이 보였어요.|목표 쪼개기|시작할 수 있는 가장 작은 행동으로 적어요.|일주일 기록|가장 자주 미뤘던 일을 아침으로 옮겼어요.|친구와 한 칸씩|완료한 미션에 서로 한 줄을 남겼어요.',
night:'파도 소리와 밤|창문을 닫고 낮은 파도 소리를 켰어요.|타이머 맞추기|듣다가 멈출 시간을 미리 정해요.|숲의 빗소리|빗방울 사이로 들리는 나뭇잎 소리가 좋아요.|조용한 조합|배경 소리를 낮추고 한 가지 소리만 크게 남겨요.',
closet:'오늘의 옷장|남색 셔츠에 밝은 바지를 꺼내 입었어요.|기본 옷 고르기|가장 자주 신는 신발부터 맞춰 봐요.|한 벌로 세 가지|같은 셔츠에 가방만 바꿔 봤어요.|주간 코디 수첩|약속이 있는 날부터 옷을 미리 정해요.',
boulder:'첫 완등의 순간|마지막 홀드에 두 손을 모으니 웃음이 났어요.|시도 기록법|마지막으로 닿은 홀드와 다음 동작을 적어요.|벽 앞의 친구들|서로 다른 풀이를 보며 한참 이야기했어요.|나의 루트 지도|다시 해 보고 싶은 벽에 표시를 남겼어요.',
rail:'창가로 떠난 주말|강을 건너는 순간 하늘이 환해졌어요.|좌석 고르기|풍경을 볼 때는 창가, 자주 움직일 땐 통로를 골라요.|작은 역 산책|역 앞 빵집까지 천천히 걸었어요.|여행표 모음|첫차와 막차의 풍경을 한 장씩 남겼어요.',
split:'셋이 다녀온 바다|숙소와 밥값을 나눠 적어 두니 정리가 빨랐어요.|정산 전 확인|함께 쓴 사람부터 영수증마다 확인해요.|여행의 마지막 저녁|공용 지갑에 남은 돈으로 다 같이 차를 마셨어요.|영수증 메모|결제한 사람과 함께 먹은 메뉴를 적어요.',
post:'미래로 보낸 편지|오늘 창밖으로 보이는 하늘을 먼저 적었어요.|첫 문장 찾기|최근에 가장 오래 웃었던 순간부터 떠올려요.|다시 읽은 안부|일 년 전 걱정 하나가 이미 지나갔더라고요.|편지함 정리|열어 볼 계절에 맞춰 봉투 색을 골랐어요.',
ramen:'골목의 첫 그릇|문을 열자 고소한 육수 향이 났어요.|대기 시간 보내기|호출 순서를 확인하고 근처 작은 서점에 들러요.|면의 굵기|오늘은 진한 국물에 굵은 면을 골랐어요.|단골집 기록|다음에 추가하고 싶은 고명을 적어 둬요.',
vinyl:'첫 번째 트랙|바늘이 닿고 잠깐의 정적 뒤에 베이스가 울렸어요.|음반 고르기|마음에 든 연주자의 다른 작업을 따라가요.|저녁의 재즈|오래된 재킷을 펼쳐 놓고 뒷면까지 들었어요.|수집 노트|그 음반을 처음 들은 장소를 함께 적어요.',
pour:'아침의 첫 잔|식어 갈수록 복숭아 향이 더 분명했어요.|원두 계량|저울 위에 컵을 올리고 영점을 먼저 맞춰요.|물을 붓는 리듬|세 번에 나눠 붓고 향의 차이를 적었어요.|추출 노트|물의 양과 걸린 시간을 한 줄에 기록해요.',
court:'저녁 코트|조명이 켜지고 마지막 한 게임을 더 했어요.|복식 약속 잡기|네 사람이 겹치는 시간을 먼저 확인해요.|첫 랠리|숫자를 세다가 어느새 열 번을 넘겼어요.|코트 비교|실내외 여부와 바닥 종류를 같이 표시해요.',
paddle:'아침의 물길|낮은 섬 사이를 지나니 작은 만이 나왔어요.|동행 일정|모일 장소와 예약 시간을 같이 적어 둬요.|노을빛 카약|물에 비친 노 끝이 주황색으로 물들었어요.|투어 기록|돌아와서 가장 좋았던 지점을 지도로 남겨요.',
rally:'토요일의 첫 러닝|다리 밑에서 만나 나란히 출발했어요.|코스 모으기|달린 거리와 쉬었던 장소를 같이 적어요.|노을 아래 한 바퀴|해가 지는 동안 강을 따라 달렸어요.|모임 준비|처음 만날 때 알아볼 수 있도록 옷 색을 맞춰요.',
bouquet:'제철 꽃 한 다발|햇살이 드니 봉오리가 하나씩 열렸어요.|꽃병 고르기|가장 긴 줄기를 기준으로 높이를 맞춰요.|식탁 위 작은 정원|짧은 꽃은 유리잔에 따로 꽂았어요.|계절 꽃 기록|받은 날의 색을 잊지 않게 사진으로 남겨요.',
studio:'첫 수업의 기억|손에 꼭 맞는 작은 작품을 만들었어요.|도구 정리|같이 쓰는 도구는 자리에 표시해 둬요.|작업실의 빛|오후 햇살 아래서 완성한 작품을 찍었어요.|공예 노트|다음에 바꿀 부분을 도면에 적어 둬요.',
circle:'오래된 친구들|오랜만에 안부를 나누고 모일 날을 정했어요.|대화 정리|다시 볼 약속은 따로 저장해요.|사진 한 장|같은 날의 기억이 사람마다 다르더라고요.|모임 메모|약속 장소가 바뀌면 대화 상단에 남겨요.',
cinema:'마지막 상영|엔딩 음악이 끝날 때까지 앉아 있었어요.|자리 고르기|상영관을 먼저 살펴보고 열을 정해요.|첫 장면의 색|푸른 조명이 유난히 오래 남았어요.|관람 일지|가장 좋았던 대사를 한 줄만 적어요.'
}

type Entry={id:number,name:string,title:string,body:string,cover:number,likes:number,time:string,kind:number}
type Review={name:string,stars:number,text:string,subject?:string}
const letters=['윤슬','단우','하람','은재']
const cats=['전체','이야기','노하우']
const times=['15분 전','2시간 전','어제','5일 전']
const toggle=(list:number[],id:number)=>list.includes(id)?list.filter(i=>i!==id):[id,...list]
const clean=(s:string)=>s.replace(/\s/g,'').toLowerCase()
export function Discover(p:PageProps){
 const {app,brand,Icon,v,page,go,root,set,data:d,notify}=p
 const identitySet=[0,1,2].map(x=>identity(app,x)),ident=identitySet[v]
 const source=stories[app]||`${brand}의 첫날|${ident.line}.|나만의 순서|${ident.guide}|다시 보는 기록|${ident.record}에서 지난번 선택을 다시 살펴봤어요.|소식 정리|${ident.alert}을 받을 시간을 정해요.`
 const chunks=source.split('|'),me=d.alias||'나'
 const original=letters.map((name,i)=>({id:i,name,title:chunks[i*2],body:chunks[i*2+1],time:times[i],cover:i,likes:[38,16,52,9][i],kind:1+i%2}))
 const posts:Entry[]=[...(d.dsPosts||[]),...original],saved:number[]=d.dsSaved??[0,3],liked:number[]=d.dsLiked||[]
 const item=posts.find(x=>x.id===(d.dsItem??0))||original[0],marked=saved.includes(item.id)
 const recent:string[]=d.dsRecent??[original[1].title.split(' ')[0],original[2].title]
 const query:string=d.dsQuery??(page==='suggest'?original[0].title.slice(0,1):page==='emptySearch'?'봄밤':'')
 const pick=(x:Entry,to='detail')=>{set({dsItem:x.id});go(to)}
 const mark=(x:Entry)=>saved.includes(x.id)?pick(x,'removeSave'):(set({dsSaved:[x.id,...saved]}),notify('저장 목록에 담았어요.'))
 const find=(q:string,cat=0,sort=0,only=false)=>posts.filter(x=>(!cat||x.kind===cat)&&(!only||saved.includes(x.id))&&clean([brand,cats[x.kind],x.title,x.body,x.name].join(' ')).includes(clean(q))).sort((a,b)=>sort?b.likes+Number(liked.includes(b.id))-a.likes-Number(liked.includes(a.id)):0)
 const cat=d.dsCat||0,sort=d.dsSort||0,only=!!d.dsOnly,filtered=find(query,cat,sort,only)
 const search=(q:string,c=0,s=0,o=false)=>{
  const term=q.trim()
  set({dsQuery:term,dsCat:c,dsSort:s,dsOnly:o,dsRecent:term?[term,...recent.filter(x=>x!==term)].slice(0,5):recent})
  go(find(term,c,s,o).length?'results':'emptySearch')
 }
 const openFilter=()=>{set({dsFC:cat,dsFS:sort,dsFO:only});go('filter')}
 function art(i:number,big=false){
  const photo=i===0?(ident.cover||identitySet.find(a=>a.cover)?.cover):i===2?identitySet.find(a=>a.cover&&a.cover!==ident.cover)?.cover:null
  return <div className={'ds-cover ds-c'+i+(big?' ds-big':'')} aria-hidden="true">
   {photo?<img src={photo} alt=""/>:<><svg viewBox="0 0 240 150" preserveAspectRatio="xMidYMid slice">
    {i===0?<>{Array.from({length:13},(_,k)=><ellipse key={k} cx={185-7*k} cy={18+8*k} rx="86" ry="35" fill="none" stroke="currentColor" strokeWidth="1.7" transform="rotate(-29 120 75)"/>)}</>:i===1?<>{Array.from({length:10},(_,k)=><rect key={k} x={112-k*13} y={k*5} width="90" height="123" rx="36" transform={`rotate(${k*7-28} 120 75)`} stroke="currentColor" fill="none" strokeWidth="1.5"/>)}</>:i===2?<>{Array.from({length:6},(_,k)=><path key={k} d={`M-20 ${58+k*14} Q 60 ${125-k*15} 133 ${53+k*16} T 260 ${60+k*12} V180 H-20Z`} fill="currentColor" opacity=".35"/>)}</>:<>{Array.from({length:18},(_,k)=><ellipse key={k} cx="120" cy="121" rx="30" ry="80" stroke="currentColor" fill="none" transform={`rotate(${k*10} 120 80)`}/>)}</>}
    </svg><i><Icon strokeWidth={1.65}/></i></>}
   </div>
 }
 const box=<form className="ds-search" onSubmit={e=>{e.preventDefault();search(query)}}>
  <Search size={19}/><input type="search" aria-label="검색어" placeholder="제목, 내용, 글쓴이 검색" value={query} onChange={e=>set({dsQuery:e.target.value})}/>
  {query&&<button type="button" aria-label="검색어 지우기" onClick={()=>set({dsQuery:''})}><X size={16}/></button>}
  <button type="submit">검색</button>
 </form>
 const filter=<button className="ds-tool" onClick={openFilter}><SlidersHorizontal size={16}/> 필터{(cat||sort||only)?' 적용 중':''}</button>
 const tools=<div className="ds-tools"><button onClick={()=>go('bookmarks')}><Bookmark size={16}/>저장 {saved.length}</button><button onClick={()=>go('feed')}><MessageCircle size={16}/>새 소식</button></div>
 function list(rows:Entry[]){
  return <div className="ds-list">{rows.map(x=><article key={x.id} className="ds-item">
   <button className="ds-open" onClick={()=>pick(x)}>{art(x.cover)}<div className="ds-caption"><small>{cats[x.kind]} · {x.name}</small><h3>{x.title}</h3><span>{x.time}　♡ {x.likes+Number(liked.includes(x.id))}</span></div></button>
   <button className="ds-mark" aria-label={x.title+(saved.includes(x.id)?' 저장 취소':' 저장')} aria-pressed={saved.includes(x.id)} onClick={()=>mark(x)}><Bookmark size={17} fill={saved.includes(x.id)?'currentColor':'none'}/></button>
  </article>)}</div>
 }
 if(page==='search'||page==='suggest'){
  const match=find(query).slice(0,5)
  return <>{box}{query||page==='suggest'?<>
   <div className="j-row"><h3>{query?'추천 검색어':'많이 찾는 글'}</h3><button className="ds-tool" onClick={()=>search(query)}>결과 보기 <ArrowUpRight size={15}/></button></div>
   {match.length?<div className="j-card">{match.map(x=><Line key={x.id} Icon={Search} label={x.title} go={()=>search(x.title)}/>)}</div>:<Line Icon={Search} label={`‘${query}’ 검색하기`} go={()=>search(query)}/>}
  </>:<>
   <div className="j-row"><h3>최근 검색어</h3>{recent.length>0&&<button className="ds-tool" onClick={()=>set({dsRecent:[]})}>모두 지우기</button>}</div>
   <div>{recent.length?recent.map(term=><div className="ds-recent" key={term}><button onClick={()=>search(term)}><Clock3 size={16}/>{term}</button><button aria-label={term+' 삭제'} onClick={()=>set({dsRecent:recent.filter(i=>i!==term)})}><X size={16}/></button></div>):<p className="j-sub">최근 검색한 단어가 없어요.</p>}</div>
   <div className="j-row"><h3>오늘 읽을거리</h3><button className="ds-tool" onClick={()=>{set({dsQuery:original[0].title.slice(0,1)});go('suggest')}}>추천 검색어 <ArrowUpRight size={15}/></button></div>
   {list(original.slice(0,2))}</>}{tools}<Next muted go={()=>search('')}>전체 글 보기</Next></>
 }
 if(page==='results'&&filtered.length)return <>{box}<div className="j-row"><h2>{cats[cat]} {filtered.length}건</h2>{filter}</div>{list(filtered)}{tools}</>
 if(page==='filter'){
  const c=d.dsFC||0,s=d.dsFS||0,o=!!d.dsFO,count=find(query,c,s,o).length
  return <><div className="j-row"><h2>글 종류</h2><button className="ds-tool" onClick={()=>set({dsFC:0,dsFS:0,dsFO:false})}>초기화</button></div>
   <Choices items={cats} selected={c} change={dsFC=>set({dsFC})}/><h3>정렬 기준</h3>
   <div className="j-card">{['최근에 쓴 순','좋아요가 많은 순'].map((x,i)=><Line label={x} selected={i===s} key={x} go={()=>set({dsFS:i})}/>)}</div>
   <Line label="저장한 글만 보기" selected={o} go={()=>set({dsFO:!o})} Icon={Bookmark}/>
   <div className="j-foot"><Next go={()=>search(query,c,s,o)}>{count}건 보기</Next></div></>
 }
 if(page==='emptySearch'||page==='results')return <>{box}<Hero Icon={Search} caption="검색어를 짧게 바꾸거나 필터를 다시 골라 보세요.">찾는 글이 없어요</Hero>
  {filter}<Next go={()=>search('')}>모든 조건 지우고 보기</Next><h3>이런 글은 어때요?</h3>{list(original.slice(0,2))}</>
 if(page==='bookmarks')return <><Hero label={brand} Icon={Bookmark}>저장한 글 {saved.length}개</Hero>
  {saved.length?list(saved.map(id=>posts.find(x=>x.id===id)!)):<p className="j-note">글의 책갈피를 누르면 여기서 다시 볼 수 있어요.</p>}
  <Next muted go={()=>search('')}>다른 글 둘러보기</Next></>
 if(page==='removeSave')return <>{art(item.cover,true)}<Hero label={item.title} caption="원본 글은 그대로 남아요.">{marked?'저장 목록에서 뺄까요?':'저장이 취소됐어요'}</Hero>
  <div className="j-foot">{marked&&<Next warn go={()=>{set({dsSaved:saved.filter(x=>x!==item.id)});root('bookmarks');notify('목록에서 뺐어요.')}}>저장 취소</Next>}<Next muted go={()=>root('bookmarks')}>{marked?'그대로 두기':'저장 목록 보기'}</Next></div></>
 if(page==='share'){
  const text=d.flowSubject?'['+brand+'] '+d.flowSubject:`[${brand}] ${item.title}\n${item.body}\n— ${item.name}`
  return <>{art(item.cover,true)}<Hero Icon={Share2} caption="글을 복사해 원하는 대화방에 붙여 넣으세요.">친구와 나누기</Hero>
   <label className="j-field">공유할 내용<textarea readOnly rows={5} value={text} onFocus={e=>e.currentTarget.select()}/></label>
   <div className="j-foot"><Next go={async()=>{try{await navigator.clipboard.writeText(text);notify('글을 복사했어요.')}catch{notify('위 문장을 길게 눌러 복사해 주세요.')}}}><Copy size={18}/> 글 복사하기</Next><Next muted go={p.back}>닫기</Next></div></>
 }
 const comments=(x:Entry):string[]=>d.dsComments?.[x.id]||[]
 function byline(x:Entry){return <div className="ds-by"><i>{x.name.slice(0,1)}</i><b>{x.name}</b><small>{x.time}</small></div>}
 function bar(x:Entry){
  const heart=liked.includes(x.id),count=comments(x).length+(x.id<4?2:0)
  return <div className="ds-tools">
   <button aria-label={'좋아요 '+x.title} aria-pressed={heart} onClick={()=>set({dsLiked:toggle(liked,x.id)})}><Heart size={18} fill={heart?'currentColor':'none'}/>{x.likes+Number(heart)}</button>
   <button aria-label={'댓글 '+x.title} onClick={()=>pick(x,'comments')}><MessageCircle size={18}/>{count}</button>
   <button aria-label="공유" onClick={()=>pick(x,'share')}><Share2 size={18}/></button>
   <button aria-label={saved.includes(x.id)?'저장 취소':'저장'} aria-pressed={saved.includes(x.id)} onClick={()=>mark(x)}><Bookmark size={18} fill={saved.includes(x.id)?'currentColor':'none'}/></button>
  </div>
 }
 if(page==='feed'){
  const current=d.dsTab||0,shown=posts.filter(x=>current===1?liked.includes(x.id):current===2?x.id>=4:true)
  return <><div className="j-row"><h1>우리 이야기</h1><button className="ds-tool" onClick={()=>go('compose')}><PenLine size={16}/>{d.dsDraft?'이어 쓰기':'글쓰기'}</button></div>
   <Choices items={['전체','좋아요','내 글']} selected={current} change={dsTab=>set({dsTab})}/>
   {shown.length?shown.map(x=><article className="j-card ds-story" key={x.id}>
    <button onClick={()=>pick(x,'postDetail')}>{byline(x)}{art(x.cover)}<div><h3>{x.title}</h3><p>{x.body}</p></div></button>{bar(x)}</article>):<div className="j-note">{current===1?'좋아요를 누른 글이 이곳에 모여요.':'아직 쓴 글이 없어요.'}</div>}
   <Next muted go={()=>go('reviews')}>사용 후기 읽기</Next></>
 }
 if(page==='detail'||page==='postDetail')return <><article className="ds-article">{art(item.cover,true)}{byline(item)}<h1>{item.title}</h1><p>{item.body}</p>
  {item.id<4&&<p className="j-sub">{original[item.id^1].body}</p>}{bar(item)}</article>
  <div className="j-card"><Line label="사용 후기" Icon={Star} go={()=>go('reviews')}/><Line label="저장 목록" Icon={Bookmark} value={saved.length+'개'} go={()=>go('bookmarks')}/></div>
  <Next muted go={()=>root('feed')}>소식 피드 보기</Next></>
 if(page==='comments'){
  const user=comments(item),msg=String(d.dsMsg?.[item.id]||''),update=(s:string)=>({dsMsg:{...d.dsMsg,[item.id]:s}})
  return <><Line Icon={BookOpen} label={item.title} desc={item.name} go={()=>go('postDetail')}/>
   <div className="ds-discussion">
   {item.id<4&&<><p><b>나무</b>다음 이야기도 기다릴게요!</p><p><b>은우</b>나중에 다시 보려고 저장했어요.</p></>}
   {user.map((m,i)=><p key={i}><b>{me} <button className="ds-tool" onClick={()=>set({dsComments:{...d.dsComments,[item.id]:user.filter((_,j)=>i!==j)}})}>삭제</button></b>{m}</p>)}
   {item.id>=4&&!user.length&&<p>첫 댓글을 남겨 보세요.</p>}</div>
   <form className="ds-search ds-comment" onSubmit={e=>{e.preventDefault();if(msg.trim()){set({...update(''),dsComments:{...d.dsComments,[item.id]:[...user,msg.trim()]}});notify('댓글을 남겼어요.')}}}>
    <input aria-label="댓글" placeholder="댓글을 입력하세요" value={msg} onChange={e=>set(update(e.target.value))}/><button aria-label="댓글 등록" disabled={!msg.trim()}><ArrowUp size={18}/></button></form></>
 }
 const title=String(d.dsTitle??(page==='draft'?original[0].title:'')),body=String(d.dsBody??(page==='draft'?original[0].body:'')),cover=d.dsCover??0,clear={dsDraft:false,dsTitle:'',dsBody:'',dsCover:0}
 if(page==='compose')return <><label className="j-field">제목<input value={title} placeholder="한 줄로 소개해 주세요" onChange={e=>set({dsTitle:e.target.value})}/></label>
  <label className="j-field">내용<textarea rows={5} value={body} placeholder="어떤 순간을 나누고 싶나요?" onChange={e=>set({dsBody:e.target.value})}/></label>
  <h3><ImagePlus size={17}/> 표지 선택</h3><div className="ds-pick">{[0,1,2,3].map(i=><button key={i} aria-label={`표지 ${i+1}`} aria-pressed={i===cover} onClick={()=>set({dsCover:i})}>{art(i)}{cover===i&&<Check size={16}/>}</button>)}</div>
  <div className="j-foot"><Next disabled={!title.trim()||!body.trim()} go={()=>{
    const post={id:posts.length,name:me,title:title.trim(),body:body.trim(),time:'방금',likes:0,cover,kind:1}
    set({...clear,dsPosts:[post,...(d.dsPosts||[])],dsItem:post.id,dsTab:0});root('feed');notify('피드에 글을 올렸어요.')
   }}>글 올리기</Next><Next muted go={()=>{set({dsTitle:title,dsBody:body});go('draft')}}>작성 중 나가기</Next></div></>
 if(page==='draft')return <>{art(cover,true)}<Hero label={title||'제목 없는 글'} caption="임시 저장한 글은 이 피드의 글쓰기에서 이어 쓸 수 있어요.">이어서 쓸까요?</Hero>
  <div className="j-foot"><Next go={()=>{set({dsDraft:true,dsTitle:title,dsBody:body});root('feed');notify('임시 저장했어요.')}}>임시 저장 후 나가기</Next>
  <Next muted go={()=>{set({dsTitle:title,dsBody:body});go('compose')}}>계속 쓰기</Next><Next muted go={()=>{set(clear);root('feed')}}>지우고 나가기</Next></div></>
 const reviews:Review[]=d.flowApp?(d.flowSubject?(d.dsReview?[d.dsReview]:[]):[...(d.dsReview&&!d.dsReview.subject?[d.dsReview]:[]),...Object.values<Review>(d.bySubject||{})]):[...(d.dsReview?[d.dsReview]:[]),{name:'윤슬',stars:5,text:ident.record+' 메뉴에서 지난 내용을 금방 찾았어요.'},{name:'하람',stars:4,text:'처음에도 원하는 항목이 잘 보였어요. 검색 조건을 저장할 수 있으면 더 좋겠어요.'},{name:'나무',stars:5,text:'자주 쓰는 기능을 한 손으로 누르기 편해요.'}]
 const stars=Number(d.dsStars??0),text=String(d.dsReviewBody||'')
 if(page==='reviews'&&!reviews.length)return <Done Icon={Star} title="첫 후기를 기다리고 있어요" caption={d.flowSubject||brand}><Next go={()=>go('review')}>첫 후기 쓰기</Next><Next muted go={p.close}>돌아가기</Next></Done>
 if(page==='reviews')return <><div className="ds-rating"><span>{d.flowSubject||brand} · 후기 {reviews.length}개</span><strong>{(reviews.reduce((a,x)=>a+x.stars,0)/reviews.length).toFixed(1)}<Star size={24} fill="currentColor"/></strong>
  {[5,4,3,2,1].map(i=><div key={i}><small>{i}점</small><i><b style={{width:reviews.filter(x=>x.stars===i).length/reviews.length*100+'%'}}/></i></div>)}</div>
  <Next go={()=>go('review')}>{d.dsReview?'내 후기 수정':'후기 쓰기'}</Next>
  <div className="ds-discussion">{reviews.map((r,i)=><p key={i}><b>{r.subject||r.name}<span>{'★'.repeat(r.stars)}</span></b>{r.text}</p>)}</div></>
 if(page==='review')return <><Hero label={d.flowSubject||brand} Icon={Icon}>어땠나요?</Hero>
  <div className="ds-stars">{[1,2,3,4,5].map(x=><button key={x} aria-label={x+'점'} aria-pressed={stars===x} onClick={()=>set({dsStars:x})}><Star size={36} fill={stars>=x?'currentColor':'none'}/></button>)}</div>
  <label className="j-field">{['별점을 먼저 골라 주세요','아쉬웠어요','조금 불편했어요','보통이에요','좋았어요','아주 좋았어요'][stars]}<textarea rows={5} placeholder="좋았던 점이나 아쉬운 점을 적어 주세요" value={text} onChange={e=>set({dsReviewBody:e.target.value})}/></label>
  <div className="j-foot"><Next disabled={!stars||!text.trim()} go={()=>{set({dsReview:{name:me,subject:d.flowSubject,stars,text:text.trim()}});root('reviewDone')}}>후기 등록</Next></div></>
 return <Done title="후기를 남겼어요" caption="소중한 의견을 들려주셔서 감사해요."><div className="ds-review"><span>{'★'.repeat(d.dsReview?.stars||5)}</span><p>{d.dsReview?.text||reviews[0]?.text}</p></div><Next go={()=>root('reviews')}>전체 후기 보기</Next><Next muted go={p.close}>닫기</Next></Done>
}
