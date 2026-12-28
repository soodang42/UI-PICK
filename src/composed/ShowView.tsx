import {useEffect,useState,type CSSProperties} from 'react'
import {BookOpen,Bookmark,Check,CookingPot,ChevronLeft,ChevronRight,Minus,Pause,Play,Plus,SkipBack,SkipForward} from 'lucide-react'
import {Title,setShared,useShared,type Props} from './PartView'
import {rowsOf,type Row} from './SocialView'
import {goodsPhotos} from './goodsPhotos'

// ---- Covers: drawn from the title, the same everywhere a work appears.
const sum=(s:string)=>[...s].reduce((n,c)=>(n*31+c.charCodeAt(0))%9973,7)
const paints=[['#1d2a4d','#4b6cb7','#f6d28b'],['#40223f','#a2557a','#ffd3b0'],['#123c3c','#2f7f78','#f4e3a1'],['#5a2a1c','#c4633d','#ffe2b8'],['#2b2454','#6d5bb8','#f7c9dd'],['#1f3b2a','#4f8a5b','#f3efc2']]
const motif=(t:string)=>/밤|달|별|우주|잠/.test(t)?0:/바다|비|파도|강/.test(t)?1:/숲|산책|공원|여름|봄/.test(t)?2:/골목|정류장|도시|도심|가게|동네|집|반/.test(t)?3:sum(t)%5
export function Cover({title}:{title:string}){
 const [deep,mid,lit]=paints[sum(title)%paints.length],m=motif(title)
 return <svg className="pt-art" viewBox="0 0 160 160" preserveAspectRatio="xMidYMid slice" aria-hidden><rect width="160" height="160" fill={deep}/>
  {m===0&&<><circle cx="112" cy="46" r="22" fill={lit}/><circle cx="121" cy="40" r="19" fill={deep}/>{[[24,30],[52,54],[70,22],[140,82],[34,82],[92,78]].map(([x,y],i)=><circle key={i} cx={x} cy={y} r={i%2?1.6:2.4} fill={lit}/>)}<path d="M0 118Q40 92 82 114T160 104V160H0Z" fill={mid}/></>}
  {m===1&&<><circle cx="80" cy="66" r="28" fill={lit}/>{[88,106,124].map((y,i)=><path key={y} d={`M-10 ${y}q15-12 30 0t30 0 30 0 30 0 30 0 30 0V160H-10Z`} fill={i===1?deep:mid} opacity={1-i*.12}/>)}</>}
  {m===2&&<><circle cx="42" cy="44" r="17" fill={lit}/><path d="M0 112L44 66 84 112 118 76 160 118V160H0Z" fill={mid}/>{[26,60,102,134].map((x,i)=><path key={x} d={`M${x} ${100+i%2*8}l13 36h-26Z`} fill={lit} opacity=".82"/>)}<rect y="136" width="160" height="24" fill={deep}/></>}
  {m===3&&<><rect x="16" y="60" width="38" height="100" fill={mid}/><rect x="60" y="34" width="42" height="126" fill={mid} opacity=".75"/><rect x="108" y="74" width="38" height="86" fill={mid}/>{[[24,72],[38,72],[24,92],[70,48],[84,48],[70,70],[84,92],[116,88],[130,108],[38,112]].map(([x,y],i)=><rect key={i} x={x} y={y} width="8" height="11" rx="1.500" fill={lit} opacity={i%3?.95:.45}/>)}</>}
  {m===4&&<>{[62,44,27].map((r,i)=><circle key={r} cx="80" cy="80" r={r} fill="none" stroke={i%2?lit:mid} strokeWidth="9"/>)}<circle cx="80" cy="80" r="11" fill={lit}/></>}</svg>
}
const dishes:[RegExp,string][]=[[/찌개|국$|탕$|전골/,'foodStew'],[/김밥/,'foodGimbap'],[/떡볶이/,'foodTteok'],[/국수|면$|파스타/,'foodNoodle'],[/샐러드/,'foodSalad'],[/피자/,'foodPizza'],[/버거/,'foodBurger'],[/볶음밥|덮밥|비빔밥|밥$/,'foodRice'],[/케이크/,'breadCake'],[/쿠키/,'breadCookie'],[/빵/,'breadLoaf']]
export const ShowArt=({row}:{row:Row})=>{const key=dishes.find(([c])=>c.test(row.name))?.[1];return <span className="pt-showart">{key?<img src={goodsPhotos[key]} alt="" draggable={false}/>:<Cover title={row.name}/>}</span>}
const lineOf=(r:Row)=>r.parts.join(' · ')
const modeOf=(p:Props)=>p.part.fields?.[0]||'보기'
const verb:Record<string,string>={'듣기':'듣기','보기':'보기','읽기':'읽기','만화':'읽기','요리':'만들기'}

function Keep({row,session,wide}:{row:Row;session:string;wide?:boolean}){
 const [on,set]=useShared(session,'keep'+row.key)
 return <button type="button" className={wide?'pt-small':'pt-keep'} data-on={on||undefined} aria-pressed={!!on} aria-label={row.name+(on?' 저장 취소하기':' 저장하기')} onClick={()=>set(on?0:1)}><Bookmark aria-hidden size={wide?16:20} fill={on?'currentColor':'none'}/>{wide&&(on?'저장했어요':'저장')}</button>
}
const usePicked=(rows:Row[],session:string)=>{const [at]=useShared(session,'row');return rows.find(r=>r.key===at)||rows[0]}
const useTopic=(rows:Row[],session:string,topics:string[]=[])=>{const [at]=useShared(session,'topic'),t=at?topics[at]:'';return t?rows.filter(r=>r.parts.includes(t)):rows}

// ---- Ways to look through the works
export function Feature(props:Props){
 const {label,items,made,session,open,part}=props,rows=rowsOf(items,made),[k,go]=useState(0),row=rows[k%Math.max(1,rows.length)],mode=modeOf(props)
 if(!row)return null
 return <div className="pt-feature" data-big={part.big||undefined}><ShowArt row={row}/><span className="pt-pill" data-edit-label="label">{label}</span><div><b className="pt-name" role="status">{row.name}</b><small>{lineOf(row)}</small><footer><button type="button" className="pt-small" data-main onClick={()=>{setShared(session,'row',row.key);open?.()}}>{mode==='요리'?<CookingPot aria-hidden size={16}/>:/읽기|만화/.test(mode)?<BookOpen aria-hidden size={16}/>:<Play aria-hidden size={14} fill="currentColor"/>}{verb[mode]}</button><Keep row={row} session={session} wide/>{rows.length>1&&<button type="button" className="pt-small" aria-label={'다음 추천 보기'} onClick={()=>go((k+1)%rows.length)}><ChevronRight aria-hidden size={17}/></button>}</footer></div></div>
}
export function Shelf({label,items,made,session,open,part}:Props){
 const rows=rowsOf(items,made)
 return <div data-big={part.big||undefined}><Title>{label}</Title><div className="pt-shelf">{rows.map((r,i)=><button type="button" key={r.key} data-wide={i===0&&rows.length%2===1||undefined} onClick={()=>{setShared(session,'row',r.key);open?.()}}><ShowArt row={r}/><b>{r.name}</b><small>{r.parts.slice(0,2).join(' · ')}</small></button>)}</div></div>
}
const Line=({row,session,open}:{row:Row;session:string;open?:()=>void})=>{
 const [read]=useShared(session,'pos'+row.key)
 return <div className="pt-room"><span className="pt-mini"><ShowArt row={row}/></span><button type="button" onClick={()=>{setShared(session,'row',row.key);open?.()}}><b>{row.name}</b><small>{lineOf(row)}</small>{read>0&&<i className="pt-readbar" role="img" aria-label={read+'% 봤어요'}><i style={{width:read+'%'}}/></i>}</button><Keep row={row} session={session}/></div>
}
export function Titles({label,items,made,session,open,topics,part}:Props){
 const all=useTopic(rowsOf(items,made),session,topics),now=usePicked(all,session),next=!!part.fields&&all.length>1,rows=next?[all[(all.indexOf(now)+1)%all.length]]:all
 return <div data-count={part.visibleRows} style={part.visibleRows?{'--visible-rows':part.visibleRows} as React.CSSProperties:undefined} data-big={part.big||undefined}><Title small side={next?undefined:rows.length+'개'}>{label}</Title><div className="pt-list">{rows.slice(0,part.big?part.tight?2:3:99).map(r=><Line key={r.key} row={r} session={session} open={open}/>)}{!rows.length&&<p className="pt-hint">여기에는 아직 없어요.</p>}</div></div>
}
const Held=({row,session,open}:{row:Row;session:string;open?:()=>void})=>{const [on]=useShared(session,'keep'+row.key);return on?<Line row={row} session={session} open={open}/>:null}
const Unheld=({row,session,open}:{row:Row;session:string;open?:()=>void})=>{const [on]=useShared(session,'keep'+row.key);return on?null:<Line row={row} session={session} open={open}/>}
export function Kept({label,items,made,session,open,part}:Props){
 return <div><Title>{label}</Title><div className="pt-list pt-joined">{rowsOf(items,made).map(r=><Held key={r.key} row={r} session={session} open={open}/>)}<div className="pt-empty"><Bookmark aria-hidden size={30}/><b>아직 저장한 것이 없어요</b><small>마음에 드는 것을 저장하면 여기에 모여요.</small></div></div>{part.page&&<div className="pt-ideas"><Title small>이런 건 어때요?</Title><div className="pt-list">{rowsOf(items,made).map(r=><Unheld key={r.key} row={r} session={session} open={open}/>)}</div></div>}</div>
}

// ---- Playing: goes on while other pages are open. There is no real sound.
const lengthOf=(r?:Row)=>{for(const p of r?.parts||[]){const c=/^(\d+):(\d\d)$/.exec(p);if(c)return +c[1]*60+ +c[2];const m=/^(?:(\d+)시간)?\s*(?:(\d+)분)?$/.exec(p);if(p&&m&&(m[1]||m[2]))return (+(m[1]||0)*60+ +(m[2]||0))*60}return 225}
const clock=(s:number)=>{const h=Math.floor(s/3600),m=Math.floor(s/60)%60;return (h?h+':'+String(m).padStart(2,'0'):m)+':'+String(Math.floor(s%60)).padStart(2,'0')}
export function usePlayer(rows:Row[],session:string){
 const row=usePicked(rows,session),len=lengthOf(row),[since,run]=useShared(session,'playSince'),[held,hold]=useShared(session,'playHeld'),[of,own]=useShared(session,'playOf',-1),[,tick]=useState(0),same=of===(row?.key??0)
 const on=same&&since>0,pos=same?Math.min(len,held+(since?(Date.now()-since)/1000:0)):0
 useEffect(()=>{if(!on)return;const id=setInterval(()=>tick(n=>n+1),500);return ()=>clearInterval(id)},[on])
 const mark=(s:number)=>{if(row)setShared(session,'pos'+row.key,Math.max(1,Math.min(100,Math.round(s/len*100))))}
 const start=(key:number,at=0)=>{own(key);hold(at);run(Date.now())}
 useEffect(()=>{if(on&&pos>=len){run(0);hold(0);mark(len)}},[on,pos>=len])
 return {row,len,on,pos,
  toggle:()=>{if(!row)return;if(on){hold(pos);run(0);mark(pos)}else start(row.key,pos)},
  seek:(s:number)=>{if(!row)return;own(row.key);hold(s);run(on?Date.now():0);mark(s)},
  step:(by:number)=>{const i=rows.indexOf(row!),next=rows[(i+by+rows.length)%rows.length];if(next){setShared(session,'row',next.key);if(on)start(next.key)}}}
}
export const Seek=({p}:{p:ReturnType<typeof usePlayer>})=><div className="pt-seek"><input type="range" aria-label="재생 위치" min={0} max={p.len} value={Math.floor(p.pos)} style={{'--at':p.pos/p.len*100+'%'} as CSSProperties} onChange={e=>p.seek(+e.target.value)}/><span><small>{clock(p.pos)}</small><small>{clock(p.len)}</small></span></div>
export const PlayKey=({p,size=22}:{p:ReturnType<typeof usePlayer>;size?:number})=><button type="button" className="pt-play" aria-label={p.on?'멈추기':'재생하기'} aria-pressed={p.on} onClick={p.toggle}>{p.on?<Pause aria-hidden size={size} fill="currentColor"/>:<Play aria-hidden size={size} fill="currentColor"/>}</button>
export const listFor=(p:Props)=>rowsOf(p.rows?.length?p.rows:p.items,p.made)
export function Playing(props:Props){
 const {label,session,part,open}=props,p=usePlayer(listFor(props),session)
 if(!p.row)return null
 if(part.tight)return <div className="pt-nowbar"><button type="button" aria-label={p.row.name+' 크게 보기'} onClick={open}><span className="pt-mini"><ShowArt row={p.row}/></span><span><small data-edit-label="label">{label}</small><b>{p.row.name}</b></span></button><PlayKey p={p} size={18}/><i aria-hidden style={{width:p.pos/p.len*100+'%'}}/></div>
 return <div className="pt-now" data-big={part.big||undefined} style={{'--at':p.pos/p.len*100+'%'} as CSSProperties}>{!part.big&&<Title small>{label}</Title>}<div><ShowArt row={p.row}/><span>{part.big&&<small className="pt-over" data-edit-label="label">{label}</small>}<b className="pt-name">{p.row.name}</b><small>{p.row.parts.slice(0,2).join(' · ')}</small><span className="pt-keys"><button type="button" aria-label="이전" onClick={()=>p.step(-1)}><SkipBack aria-hidden size={20} fill="currentColor"/></button><PlayKey p={p} size={19}/><button type="button" aria-label="다음" onClick={()=>p.step(1)}><SkipForward aria-hidden size={20} fill="currentColor"/></button></span></span></div>{!part.big&&<Seek p={p}/>}</div>
}
const plots:[RegExp,string][]=[[/마지막 정류장/,'막차가 끊긴 밤, 종점에 남은 네 사람이 서로의 이야기를 듣기 시작해요.'],[/바다가 기억하는/,'열 해 만에 돌아온 바닷가 마을에서 잊고 있던 여름을 다시 만나요.'],[/달빛 아래/,'달이 뜨면 문이 열리는 작은 마을, 그곳에서 만난 두 친구의 모험이에요.']]
export function Player(props:Props){
 const {session}=props,rows=listFor(props),p=usePlayer(rows,session),video=modeOf(props)==='보기'
 if(!p.row)return <Title>{props.label}</Title>
 if(video)return <div className="pt-video"><div className="pt-showscreen"><ShowArt row={p.row}/><PlayKey p={p} size={24}/></div><Seek p={p}/><strong className="pt-title">{p.row.name}</strong><small>{lineOf(p.row)}</small><p>{plots.find(([c])=>c.test(p.row!.name))?.[1]||`${p.row.parts[0]||'이야기'}를 좋아한다면 편하게 볼 수 있는 작품이에요.`}</p><div className="pt-two"><Keep row={p.row} session={session} wide/><button type="button" className="pt-small" onClick={()=>p.step(1)}>다음 작품<ChevronRight aria-hidden size={15}/></button></div></div>
 return <div className="pt-bigplay"><ShowArt row={p.row}/><div className="pt-head"><strong className="pt-title">{p.row.name}</strong><Keep row={p.row} session={session}/></div><small>{p.row.parts.slice(0,2).join(' · ')}</small><Seek p={p}/><div className="pt-keys"><button type="button" aria-label="이전" onClick={()=>p.step(-1)}><SkipBack aria-hidden size={26} fill="currentColor"/></button><PlayKey p={p} size={26}/><button type="button" aria-label="다음" onClick={()=>p.step(1)}><SkipForward aria-hidden size={26} fill="currentColor"/></button></div></div>
}

// ---- Reading
const texts:[RegExp,string[]][]=[
 [/도심 공원/,['시민들이 자주 찾는 도심 공원이 다음 달부터 밤 10시까지 문을 엽니다.','퇴근한 뒤에도 산책하고 싶다는 의견이 많았기 때문입니다. 산책로에는 낮은 조명을 새로 달았습니다.','운영 시간은 계절에 따라 조금씩 달라질 수 있습니다.']],
 [/동네 책방/,['작은 책방이 골목마다 다시 문을 열고 있습니다.','책만 파는 대신 읽기 모임과 작은 전시를 함께 여는 곳이 많습니다.','단골들은 “주인이 골라 주는 책을 만나는 재미가 크다”고 말합니다.']],
 [/비 소식/,['토요일 아침부터 전국에 비가 내리겠습니다.','비는 일요일 낮에 서쪽부터 차차 그치겠습니다.','바람이 불어 쌀쌀하니 겉옷을 챙기는 것이 좋겠습니다.']],
 [/여름 숲/,['편지는 숲 입구의 우체통에 들어 있었다.','봉투에는 이름 대신 나뭇잎 한 장이 붙어 있었고, 잎은 아직 초록이었다.','나는 그 자리에 앉아 첫 줄을 천천히 읽었다.']],
 [/느린 산책/,['오늘은 일부러 먼 길로 돌아왔다.','늘 지나치던 담장에 작은 꽃이 피어 있었다. 언제부터 있었을까.','천천히 걸으니 하루가 조금 길어졌다.']],
 [/밤의 도서관/,['도서관은 사람이 떠난 뒤에야 이야기를 시작한다.','오래된 책들은 저마다 다른 냄새로 자신이 지나온 시간을 말해 준다.','우리는 그 사이를 걸으며 질문 하나를 고른다.']]]
const scenes:[RegExp,string[]][]=[[/고양이 탐정/,['어젯밤, 생선 가게에서 무슨 일이 있었지?','발자국은 골목 쪽으로 나 있어.','좋아, 나비 탐정이 나설 차례군!']],[/우주인/,['새로 온 친구를 소개할게요.','저는… 조금 먼 곳에서 왔어요.','그날 밤, 운동장에 빛이 내려앉았다.']],[/분식집/,['달이 뜨면 문을 여는 분식집이 있대.','어서 와요. 오늘은 뭐가 힘들었어요?','떡볶이 한 접시에 마음이 풀렸다.']]]
export function Reader(props:Props){
 const {session,items,made}=props,rows=rowsOf(items,made),row=usePicked(rows,session),comic=modeOf(props)==='만화',[size,grow]=useShared(session,'letters',16),[at]=useShared(session,'pos'+(row?.key??0))
 useEffect(()=>{if(row&&!at)setShared(session,'pos'+row.key,10)},[row?.key])
 if(!row)return <Title>{props.label}</Title>
 const i=rows.indexOf(row),lines=(comic?scenes:texts).find(([c])=>c.test(row.name))?.[1]||(comic?['이야기가 시작돼요.','무슨 일이 일어난 걸까?','다음 이야기에서 이어져요.']:[`‘${row.name}’ 이야기를 전해 드려요.`,'이곳에 본문이 들어가요. 글자 크기를 바꾸며 편하게 읽어 보세요.','끝까지 읽으면 아래 버튼으로 표시해 두세요.'])
 return <div className="pt-reader"><small>{lineOf(row)}</small><strong className="pt-title">{row.name}</strong><div className="pt-foot"><Keep row={row} session={session} wide/>{!comic&&<span className="pt-step"><button type="button" aria-label="글자 작게" disabled={size<=14} onClick={()=>grow(size-2)}><Minus size={16}/></button><b>글자 크기</b><button type="button" aria-label="글자 크게" disabled={size>=22} onClick={()=>grow(size+2)}><Plus size={16}/></button></span>}</div>
  {comic?<div className="pt-comic">{lines.map((l,k)=><figure key={k}><Cover title={row.name+['','밤','골목'][k%3]}/><figcaption>{l}</figcaption></figure>)}</div>:<div className="pt-text" style={{fontSize:size}}><ShowArt row={row}/>{lines.map((l,k)=><p key={k}>{l}</p>)}</div>}
  <button type="button" className="pt-go" data-on={at>=100||undefined} aria-pressed={at>=100} onClick={()=>setShared(session,'pos'+row.key,at>=100?10:100)}><Check aria-hidden size={18}/>{at>=100?'다 읽었어요':'다 읽음으로 표시'}</button>
  {rows.length>1&&<div className="pt-turn"><button type="button" className="pt-more" disabled={!i} onClick={()=>setShared(session,'row',rows[i-1].key)}><ChevronLeft aria-hidden size={15}/>이전</button><button type="button" className="pt-more" disabled={i===rows.length-1} onClick={()=>setShared(session,'row',rows[i+1].key)}>다음<ChevronRight aria-hidden size={15}/></button></div>}</div>
}

// ---- Cooking: amounts follow the number of people. Sample amounts are for two.
type Recipe={needs:[string,number,string][];steps:string[]}
const recipes:[RegExp,Recipe][]=[
 [/김치찌개/,{needs:[['익은 김치',200,'g'],['돼지고기',150,'g'],['두부',.5,'모'],['물',500,'ml']],steps:['냄비에 돼지고기를 넣고 겉이 익을 때까지 볶아요.','김치를 넣고 5분 더 볶아요.','물을 붓고 15분 동안 끓여요.','두부를 넣고 3분 더 끓이면 완성이에요.']}],
 [/김밥/,{needs:[['밥',2,'공기'],['김',2,'장'],['참치',100,'g'],['단무지',2,'줄']],steps:['밥에 참기름과 소금을 넣고 섞어요.','참치는 기름을 빼고 마요네즈와 섞어요.','김 위에 밥을 얇게 펴고 재료를 올려요.','돌돌 말아 한입 크기로 썰어요.']}],
 [/떡볶이/,{needs:[['떡',300,'g'],['어묵',2,'장'],['간장',3,'큰술'],['물',300,'ml']],steps:['떡을 물에 10분 동안 담가 둬요.','물에 간장과 설탕을 넣고 끓여요.','떡과 어묵을 넣고 7분 동안 졸여요.','국물이 걸쭉해지면 불을 꺼요.']}]]
const plainRecipe:Recipe={needs:[['주재료',300,'g'],['채소',150,'g'],['양념',2,'큰술']],steps:['재료를 씻고 먹기 좋게 썰어요.','불을 켜고 주재료부터 익혀요.','채소와 양념을 넣고 골고루 섞어요.','맛을 보고 그릇에 담아요.']}
export function RecipeView({label,items,made,session}:Props){
 const row=usePicked(rowsOf(items,made),session),[people,serve]=useShared(session,'serve',2),key=row?.key??0,[step,go]=useShared(session,'pos'+key),[ready,check]=useState<string[]>([])
 useEffect(()=>check([]),[key])
 if(!row)return <Title>{label}</Title>
 const {needs,steps}=recipes.find(([c])=>c.test(row.name))?.[1]||plainRecipe,now=Math.round(step/100*steps.length),done=now>=steps.length
 return <div className="pt-reader pt-recipe"><ShowArt row={row}/><div className="pt-head"><strong className="pt-title">{row.name}</strong><Keep row={row} session={session}/></div><small>{lineOf(row)}</small>
  <div className="pt-head pt-gap"><strong className="pt-sub">재료</strong><span className="pt-step"><button type="button" aria-label="인원 줄이기" disabled={people<2} onClick={()=>serve(people-1)}><Minus size={16}/></button><b aria-live="polite">{people}명</b><button type="button" aria-label="인원 늘리기" disabled={people>9} onClick={()=>serve(people+1)}><Plus size={16}/></button></span></div>
  <div className="pt-needs">{needs.map(([n,a,u])=><button type="button" key={n} aria-pressed={ready.includes(n)} onClick={()=>check(ready.includes(n)?ready.filter(x=>x!==n):[...ready,n])}><i aria-hidden>{ready.includes(n)&&<Check size={13}/>}</i><b>{n}</b><span>{(Math.round(a*people/2*100)/100).toLocaleString('ko-KR')}{u}</span></button>)}</div>
  <Title small side={done?'완성':`${now} / ${steps.length}`}>만드는 순서</Title><ol className="pt-guide">{steps.map((s,i)=><li key={i} aria-current={i===now?'step':undefined} data-done={i<now||undefined}><i aria-hidden>{i<now?<Check size={14}/>:i+1}</i><b>{s}</b></li>)}</ol>
  <button type="button" className="pt-go" onClick={()=>go(done?0:Math.round((now+1)/steps.length*100))}>{done?'처음부터 다시 만들기':now?'다음 순서':'요리 시작하기'}</button></div>
}
