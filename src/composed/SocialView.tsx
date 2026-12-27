import {useEffect,useRef,useState} from 'react'
import {Check,ChevronLeft,ChevronRight,Heart,ImagePlus,MessageCircle,Minus,PenLine,Plus,Send,Users} from 'lucide-react'
import {PartArt} from './PartArt'
import {Title,day,setShared,useShared,type Props} from './PartView'
import {goodsPhotos} from './goodsPhotos'
import {pictures} from './ShopArt'
import {addEntry,type Entry} from './entries'
import {clockOf} from './plans'
import type {Part} from './blend'
import {likes,seats,talks,timed} from './topics'
import {Deal} from './GoodsView'
import {say,saidIn,useAnySaid,useSaid} from './social'

// A row of the app or something written by the person, under one lasting key.
export type Row={key:number;name:string;parts:string[];photo?:string;own?:Entry}
export const rowsOf=(items:string[],made:Entry[]):Row[]=>[...made.map(e=>({key:1000+e.id,name:e.name,parts:e.detail.split(' · ').filter(Boolean),photo:e.state||undefined,own:e})),
 ...items.map((s,key)=>{const [name,detail='',state='']=s.split('|');return {key,name,parts:[...detail.split(' · '),state].filter(Boolean)}})]
const countOf=(r:Row,word:RegExp)=>{const p=r.parts.find(p=>word.test(p));return p?Number(p.replace(/\D/g,'')):undefined}
const plain=(r:Row)=>r.parts.filter(p=>!likes.test(p)&&!talks.test(p)&&!seats.test(p)&&!/^(?:안\s*읽음|모두\s*읽음)/.test(p))
const hue=(s:string)=>[...s].reduce((n,c)=>n+c.charCodeAt(0),0)%3
const Face=({name,on}:{name:string;on?:boolean})=><i className="pt-face" data-tint={hue(name)} data-on={on||undefined} aria-hidden>{name.slice(0,1)}</i>
const Faces=({n}:{n:number})=><span className="pt-faces" aria-hidden>{['민지','도윤','서아'].slice(0,Math.max(1,Math.min(3,n))).map(s=><Face key={s} name={s}/>)}</span>

function Like({row,session,bare}:{row:Row;session:string;bare?:boolean}){
 const [on,set]=useShared(session,'like'+row.key),n=(countOf(row,likes)??0)+on
 return <button type="button" className="pt-react" aria-pressed={!!on} aria-label={`${row.name} 좋아요 ${n}개`} onClick={()=>set(on?0:1)}><Heart aria-hidden size={bare?16:19} fill={on?'currentColor':'none'}/>{n}</button>
}
function Talks({row,session,open}:{row:Row;session:string;open?:()=>void}){
 const n=(countOf(row,talks)??0)+useSaid(session,row.key).length
 return <button type="button" className="pt-react" data-talk aria-label={`${row.name} 댓글 ${n}개 보기`} onClick={()=>{setShared(session,'row',row.key);open?.()}}><MessageCircle aria-hidden size={19}/>{n}</button>
}
const cues:[RegExp,string][]=[[/바다|해변|파도/,'staySea'],[/소금빵/,'breadSalt'],[/한옥/,'stayHanok'],[/케이크/,'breadCake'],[/쿠키/,'breadCookie'],[/샐러드/,'foodSalad'],[/국숫집|국수집|라멘집/,'placeNoodle'],[/분식집/,'placeSnack'],[/한식|밥집|식당/,'placeKorean'],[/국수|면\s*요리/,'foodNoodle'],[/캠핑|펜션|숲/,'stayPension'],[/피자/,'foodPizza'],[/신발|러닝화/,'shoeRun']]
// A photo when one fits; otherwise the words themselves become the picture.
export const hasShot=(row:Row)=>!!row.photo||cues.some(([cue])=>cue.test(row.name))||!!pictures([row.name],row.name)
export function Shot({row}:{row:Row}){
 const key=row.photo&&goodsPhotos[row.photo]?row.photo:cues.find(([cue])=>cue.test(row.name))?.[1],found=!key?pictures([row.name],row.name)?.[0]:undefined
 return <span className="pt-photo" data-words={!key&&!found||undefined}>{key?<img src={goodsPhotos[key]} alt="" draggable={false}/>:found?found.view:<em>{row.name}</em>}</span>
}

// ---- Messenger
const unread=(r:Row)=>{const p=r.parts.find(p=>/^(?:안\s*읽음|새\s*(?:글|메시지))\s*\d+/.test(p));return p?Number(p.replace(/\D/g,'')):0}
// The message may name a day itself, so the time is looked for after it.
const lastOf=(r:Row)=>plain(r)[0]||'',timeOf=(r:Row)=>r.parts.slice(1).find(p=>timed.test(p))||''
// A chat with a friend who has no room yet is kept under the friend's number.
const FRIEND=500
function useRooms({items,session,made,people=[]}:Props){
 useAnySaid(session)
 const rooms=rowsOf(items,made),started=people.map((s,i)=>({key:FRIEND+i,name:s.split('|')[0],parts:[] as string[]})).filter(f=>saidIn(session,f.key).length&&!rooms.some(r=>r.name===f.name))
 return [...started,...rooms]
}
function Room({row,session,open}:{row:Row;session:string;open?:()=>void}){
 const [seen]=useShared(session,'seen'+row.key),line=useSaid(session,row.key).at(-1),n=seen?0:unread(row)
 return <button type="button" className="pt-room" onClick={()=>{setShared(session,'row',row.key);open?.()}}><Face name={row.name}/><span><b>{row.name}</b><small>{line?(line.who==='나'?'나: ':'')+line.text:lastOf(row)}</small></span><em><small>{line?'방금':timeOf(row)}</small>{n>0&&<b aria-label={`안 읽은 메시지 ${n}개`}>{n}</b>}</em></button>
}
export function Rooms(props:Props){
 const rooms=useRooms(props)
 return <div data-big={props.part.big||undefined}><Title small={props.part.tight||props.part.big}>{props.label}</Title><div className="pt-list">{rooms.map(r=><Room key={r.key} row={r} session={props.session} open={props.open}/>)}</div>{props.part.page&&!!props.people?.length&&<div className="pt-ideas"><Friends {...props} label="친구에게 말 걸기" items={props.people} part={{view:'friends',big:true}}/></div>}</div>
}
const quick=['네, 좋아요!','조금 뒤에 볼게요','고마워요']
export function Latest(props:Props){
 const {label,session,open}=props,rooms=useRooms(props),[at,go]=useState(0),row=rooms[at%Math.max(1,rooms.length)],mine=useSaid(session,row?.key??0).filter(s=>s.who==='나').at(-1)
 if(!row)return null
 return <div className="pt-next pt-latest" data-big={props.part.big||undefined}><span className="pt-pill" data-edit-label="label">{label}</span><div><Face name={row.name}/><span><b>{row.name}</b><small>{timeOf(row)}</small></span></div>
  <p>{lastOf(row)}</p>{mine?<p className="pt-said" role="status"><Check aria-hidden size={15}/>{mine.text}</p>:<div className="pt-quick" role="group" aria-label="바로 답장하기">{quick.map(q=><button type="button" key={q} onClick={()=>{say(session,row.key,{who:'나',text:q});setShared(session,'seen'+row.key,1)}}>{q}</button>)}</div>}
  <footer><button type="button" onClick={()=>{setShared(session,'row',row.key);open?.()}}>대화 열기<ChevronRight aria-hidden size={15}/></button>{rooms.length>1&&<button type="button" onClick={()=>go((at+1)%rooms.length)}>다음 메시지<ChevronRight aria-hidden size={15}/></button>}</footer></div>
}
const group=/팀|모임|방$|반$|동아리|가족|친구들|크루|스터디|부서/
export function Talk(props:Props){
 const {label,items,session,rows=[],people=[],part,made}=props,[at]=useShared(session,'row'),all=rowsOf(rows,made),friend=people[at-FRIEND]?.split('|')[0]
 const meet=!!part.past,deal=part.fields?.[0]==='상품',room=friend?{key:at,name:friend,parts:[] as string[]}:all.find(r=>r.key===at)||all[0],key=room?.key??0,lines=useSaid(session,key+(meet?2000:0)),[text,type]=useState(''),end=useRef<HTMLDivElement>(null)
 useEffect(()=>setShared(session,'seen'+key,1),[session,key]);useEffect(()=>{const box=end.current;if(box)box.scrollTop=box.scrollHeight},[lines.length])
 const other=room&&!group.test(room.name)&&!meet&&!deal?room.name:'',told=items.map(s=>{const [who,...t]=s.split('|');return {who:who!=='나'&&other||who,text:t.join('|')}}),last=room&&!meet&&!friend&&!deal?lastOf(room):''
 const list=[...room?.own&&meet?[]:told,...(last?[{who:other||told.find(t=>t.who!=='나')?.who||'민지',text:last}]:[]),...lines]
 const send=()=>{const t=text.trim();if(!t||!room)return;const k=key+(meet?2000:0),who=other||told.find(l=>l.who!=='나')?.who||'민지',first=!lines.length;say(session,k,{who:'나',text:t});type('');if(first&&!(room.own&&meet))setTimeout(()=>say(session,k,{who,text:'네, 확인했어요!'}),900)}
 return <div className="pt-talk"><Title><span className="pt-course">{deal?label:room?.name||label}</span></Title>{deal&&<Deal {...props} lines={rows}/>}<div className="pt-said-list" ref={end} role="log" aria-label={label}>{list.map((l,i)=>l.who==='나'?<p key={i} data-me>{l.text}</p>:<div key={i}><Face name={l.who}/><span>{list[i-1]?.who!==l.who&&<small>{l.who}</small>}<p>{l.text}</p></span></div>)}{!list.length&&<p className="pt-hint">첫 메시지를 남겨 보세요.</p>}</div>
  <Say value={text} type={type} send={send} label="메시지 입력"/></div>
}
const Say=({value,type,send,label}:{value:string;type:(s:string)=>void;send:()=>void;label:string})=><form className="pt-say" onSubmit={e=>{e.preventDefault();send()}}><input aria-label={label} placeholder={label} maxLength={120} value={value} onChange={e=>type(e.target.value)}/><button type="submit" aria-label="보내기" disabled={!value.trim()}><Send aria-hidden size={18}/></button></form>
export function Friends({label,items,session,part,rows=[],open,write,made}:Props){
 const all=rowsOf(rows,made),feed=!!part.past,[at]=useShared(session,'row')
 const go=(i:number,name:string)=>{const row=all.find(r=>feed?r.parts[0]===name:r.name===name);setShared(session,'row',row?row.key:feed?at:FRIEND+i);if(!feed||part.tight)open?.()}
 const list=items.map(s=>s.split('|')),online=list.filter(r=>/접속\s*중|온라인/.test(r[1]||'')).length
 if(part.tight)return <div><Title side={list.length+'명'}>{label}</Title><div className="pt-list">{list.map(([name,note=''],i)=>{const post=all.find(r=>r.parts[0]===name);return <div className="pt-room" key={i}><Face name={name} on={/접속\s*중|온라인/.test(note)}/><span><b>{name}</b>{note&&<small>{note}</small>}</span>{(!feed||post)&&<button type="button" className="pt-small" aria-label={name+(feed?' 게시물 보기':'에게 메시지 보내기')} onClick={()=>go(i,name)}>{feed?'게시물 보기':'메시지'}</button>}</div>})}</div></div>
 const shown=feed?list.filter(([n])=>all.some(r=>r.parts[0]===n)):list
 return <div data-big={part.big||undefined}><Title small={part.big} side={!feed&&online?online+'명 접속 중':undefined}>{label}</Title><div className="pt-stories" data-feed={feed||undefined}>{feed&&write&&<button type="button" onClick={write}><i className="pt-face" data-add aria-hidden><Plus size={20}/></i><b>올리기</b></button>}
  {shown.map(([name,note=''],k)=>{const i=list.findIndex(r=>r[0]===name),row=all.find(r=>r.parts[0]===name);return <button type="button" key={k} aria-pressed={feed?row?.key===at:undefined} aria-label={feed?name+' 게시물 보기':name+'와 대화하기'} onClick={()=>go(i,name)}><Face name={name} on={!feed&&/접속\s*중|온라인/.test(note)}/><b>{name}</b></button>})}</div></div>
}

// ---- Photo feed
export function Posts({label,items,part,made,session,open}:Props){
 const rows=rowsOf(items,made),[at,go]=useShared(session,'row',rows[0]?.key??0),i=Math.max(0,rows.findIndex(r=>r.key===at)),row=rows[i],who=plain(row||{key:0,name:'',parts:[]})[0]||''
 if(!row)return <div className="pt-empty"><b>아직 올라온 글이 없어요</b></div>
 return <div data-big={part.big||undefined}><Title small side={`${i+1} / ${rows.length}`}>{label}</Title><article className="pt-feed"><header><Face name={who||row.name}/><b>{who}</b>{rows.length>1&&<span><button type="button" aria-label="이전 게시물" disabled={!i} onClick={()=>go(rows[i-1].key)}><ChevronLeft size={19}/></button><button type="button" aria-label="다음 게시물" disabled={i===rows.length-1} onClick={()=>go(rows[i+1].key)}><ChevronRight size={19}/></button></span>}</header>
  <Shot row={row}/><footer><Like row={row} session={session}/><Talks row={row} session={session} open={open}/></footer><b className="pt-name">{row.name}</b></article></div>
}
export function Gallery({label,items,part,made,session,open}:Props){
 const rows=rowsOf(items,made).slice(0,6)
 return <div data-big={part.big||undefined}><Title small={part.big}>{label}</Title><div className="pt-tiles">{rows.map((r,i)=><button type="button" key={r.key} data-wide={i===0||rows.length%2===0&&i===rows.length-1||undefined} aria-label={r.name+' 보기'} onClick={()=>{setShared(session,'row',r.key);open?.()}}><Shot row={r}/><span><b>{r.name}</b><small>{plain(r)[0]}</small></span></button>)}</div></div>
}

// ---- Board
export function Hot({label,items,part,made,session,open}:Props){
 const rows=rowsOf(items,made).slice().sort((a,b)=>(countOf(b,likes)??0)-(countOf(a,likes)??0)).slice(0,3)
 return <div data-big={part.big||undefined}><Title small={part.big}>{label}</Title><div className="pt-hot">{rows.map((r,i)=><button type="button" key={r.key} data-first={!i||undefined} onClick={()=>{setShared(session,'row',r.key);open?.()}}><strong>{i+1}</strong><span><b>{r.name}</b><small>{r.parts.join(' · ')}</small></span></button>)}</div></div>
}
export function Topics({label,items,session,part,browse}:Props){
 const [at,pick]=useShared(session,'topic')
 if(!part.tight)return <div data-big={part.big||undefined}>{label&&<Title>{label}</Title>}<div className="pt-chips" role="group" aria-label={label}>{items.map((t,i)=><button type="button" key={i} aria-pressed={i===at} onClick={()=>pick(i)}>{t}</button>)}</div></div>
 return <div data-big={part.big||undefined}><Title small>{label}</Title><div className="pt-topics">{items.map((t,i)=><button type="button" key={i} onClick={()=>{pick(i);browse?.()}}><b>{t}</b><ChevronRight aria-hidden size={16}/></button>)}</div></div>
}
const useTopic=(rows:Row[],session:string,topics:string[]=[])=>{const [at]=useShared(session,'topic'),t=at?topics[at]:'';return t?rows.filter(r=>r.parts.includes(t)):rows}
export function Threads({label,items,part,made,session,open,topics}:Props){
 const rows=useTopic(rowsOf(items,made),session,topics)
 return <div data-big={part.big||undefined}><Title small side={rows.length+'개'}>{label}</Title><div className="pt-list">{rows.slice(0,part.big?3:99).map(r=><div className="pt-thread" key={r.key}><button type="button" onClick={()=>{setShared(session,'row',r.key);open?.()}}><small>{plain(r).join(' · ')||'새 글'}</small><b>{r.name}</b></button><div><Like row={r} session={session} bare/><Talks row={r} session={session} open={open}/></div></div>)}{!rows.length&&<p className="pt-hint">이 주제에는 아직 글이 없어요.</p>}</div></div>
}
export function Comments({label,items,rows=[],made,session}:Props){
 const all=rowsOf(rows,made),[at]=useShared(session,'row'),row=all.find(r=>r.key===at)||all[0],lines=useSaid(session,row?.key??0),[text,type]=useState('')
 if(!row)return null
 const list=[...(row.own?[]:items.map(s=>{const [who,...t]=s.split('|');return {who,text:t.join('|')}})),...lines]
 const photo=rows.some(s=>talks.test(s.split(' · ').at(-1)||''))&&(row.photo||cues.some(([c])=>c.test(row.name)))
 return <div className="pt-reading">{photo&&<Shot row={row}/>}<small>{plain(row).join(' · ')}</small><strong className="pt-title">{row.name}</strong>{!photo&&(b=>b&&<p className="pt-body">{b}</p>)(bodies.get(session+'/'+row.key)||!row.own&&told.find(([c])=>c.test(row.name))?.[1])}<div className="pt-foot"><Like row={row} session={session}/><span><MessageCircle aria-hidden size={18}/>{(countOf(row,talks)??0)+lines.length}</span></div>
  <Title small>{label}</Title><div className="pt-said-list" data-plain>{list.map((l,i)=><div key={i}><Face name={l.who}/><span><small>{l.who}</small><p>{l.text}</p></span></div>)}{!list.length&&<p className="pt-hint">첫 댓글을 남겨 보세요.</p>}</div>
  <Say value={text} type={type} label="댓글 입력" send={()=>{const t=text.trim();if(t){say(session,row.key,{who:'나',text:t});type('')}}}/></div>
}

// ---- Groups that meet
const roomFor=(r:Row,joined:number)=>{const m=seats.exec(r.parts.find(p=>seats.test(p))||'');return m?{n:+m[1]+joined,max:+m[2]}:undefined}
const whenOf=(r:Row)=>r.parts.find(p=>timed.test(p))||''
function Join({row,session,wide}:{row:Row;session:string;wide?:boolean}){
 const [on,set]=useShared(session,'join'+row.key),room=roomFor(row,on),full=!on&&!!room&&room.n>=room.max
 if(row.own)return <span className="pt-tag">내가 만든 모임</span>
 return <button type="button" className={wide?'pt-go':'pt-small'} data-on={on||undefined} aria-pressed={!!on} disabled={full} aria-label={row.name+(on?' 참여 취소하기':' 참여하기')} onClick={()=>set(on?0:1)}>{on?<><Check aria-hidden size={16}/>{wide?'참여했어요 · 취소하기':'참여 중'}</>:full?'마감':wide?'참여하기':'참여'}</button>
}
const scenesOf:[RegExp,Part['scene']][]=[[/달리기|러닝|마라톤|걷기|산책/,'run'],[/책|소설|독서|글쓰기/,'book'],[/등산|캠핑|숲/,'camp'],[/요가|명상/,'yoga'],[/사진|출사/,'studio'],[/그림|공예|뜨개|도자기/,'craft'],[/축구|풋살/,'futsal'],[/배드민턴/,'badminton'],[/테니스/,'tennis'],[/헬스|운동/,'gym'],[/요리|맛집|식사/,'table'],[/공연|영화|음악/,'stage'],[/여행/,'suitcase']]
export function Gather({label,items,part,made,session,open}:Props){
 const rows=rowsOf(items,made),[k,go]=useState(0),row=rows[k%Math.max(1,rows.length)],[on]=useShared(session,'join'+(row?.key??0))
 if(!row)return null
 const room=roomFor(row,on),kind=plain(row).filter(p=>p!==whenOf(row)).join(' · ')
 return <div className="pt-next pt-gather" data-big={part.big||undefined}>{part.big&&<i className="pt-cover" aria-hidden><PartArt name={scenesOf.find(([cue])=>cue.test(row.name))?.[1]||'cafe'} tone="#E5735A"/></i>}<span className="pt-pill" data-edit-label="label">{label}</span><b className="pt-name">{row.name}</b><p>{[whenOf(row),kind].filter(Boolean).join(' · ')}</p>{room&&<div><Faces n={room.n}/><small aria-live="polite">{room.n} / {room.max}명 참여</small></div>}
  <footer><Join row={row} session={session}/><button type="button" onClick={()=>{setShared(session,'row',row.key);open?.()}}>자세히 보기</button>{rows.length>1&&<button type="button" aria-label="다른 모임 보기" onClick={()=>go((k+1)%rows.length)}><ChevronRight aria-hidden size={19}/></button>}</footer></div>
}
function Meet({row,session,open,big}:{row:Row;session:string;open?:()=>void;big?:boolean}){
 const [on]=useShared(session,'join'+row.key),room=roomFor(row,on),when=whenOf(row)||'',date=big&&/([월화수목금토일])요일/.exec(when)
 return <div className="pt-room">{date?<i className="pt-date" aria-hidden><b>{date[1]}</b>{clockOf(when)?.replace(/^\S+\s/,'')}</i>:<Face name={row.name}/>}<button type="button" onClick={()=>{setShared(session,'row',row.key);open?.()}}><b>{row.name}</b><small>{[whenOf(row),room&&`${room.n}/${room.max}명`].filter(Boolean).join(' · ')||row.parts.join(' · ')}</small></button>{!row.own&&<Join row={row} session={session}/>}</div>
}
export function Meets({label,items,part,made,session,open,topics}:Props){
 const rows=useTopic(rowsOf(items,made),session,topics)
 return <div data-big={part.big||undefined}><Title small side={rows.length+'개'}>{label}</Title><div className="pt-list">{rows.slice(0,part.big?3:99).map(r=><Meet key={r.key} row={r} session={session} open={open} big={part.big}/>)}{!rows.length&&<p className="pt-hint">이 종류의 모임은 아직 없어요.</p>}</div></div>
}
const Mine=({row,session,open}:{row:Row;session:string;open?:()=>void})=>{const [on]=useShared(session,'join'+row.key);return on||row.own?<Meet row={row} session={session} open={open}/>:null}
const Free=({row,session,open}:{row:Row;session:string;open?:()=>void})=>{const [on]=useShared(session,'join'+row.key);return on||row.own?null:<Meet row={row} session={session} open={open}/>}
export function Joined({label,items,made,session,open,part}:Props){
 return <div><Title>{label}</Title><div className="pt-list pt-joined">{rowsOf(items,made).map(r=><Mine key={r.key} row={r} session={session} open={open}/>)}<div className="pt-empty"><Users aria-hidden size={30}/><b>아직 참여한 모임이 없어요</b><small>마음에 드는 모임에 참여하면 여기에 모여요.</small></div></div>{part.page&&<div className="pt-ideas"><Title small>이런 모임은 어때요?</Title><div className="pt-list">{rowsOf(items,made).map(r=><Free key={r.key} row={r} session={session} open={open}/>)}</div></div>}</div>
}
export function Meetup({label,items,made,session,talk,part}:Props){
 const rows=rowsOf(items,made),[at,pick]=useShared(session,'row'),row=rows.find(r=>r.key===at)||rows[0],[on]=useShared(session,'join'+(row?.key??0))
 if(!row)return <Title>{label}</Title>
 const room=roomFor(row,on),kind=plain(row).filter(p=>p!==whenOf(row))
 return <div className="pt-meetup">{kind[0]&&<span className="pt-tag">{kind[0]}</span>}<strong className="pt-title">{row.name}</strong><div className="pt-check"><dl>{whenOf(row)&&<div><dt>언제</dt><dd>{whenOf(row)}</dd></div>}{kind.slice(1).map(k=><div key={k}><dt>정보</dt><dd>{k}</dd></div>)}{room&&<div><dt>인원</dt><dd aria-live="polite">{room.n} / {room.max}명</dd></div>}</dl></div>
  {room&&<div className="pt-fill"><Faces n={room.n}/><i aria-hidden><i style={{width:Math.min(100,room.n/room.max*100)+'%'}}/></i><small>{room.max>room.n?room.max-room.n+'자리 남음':'자리가 모두 찼어요'}</small></div>}
  <Join row={row} session={session} wide/>{talk&&(on||row.own?<button type="button" className="pt-more" data-wide onClick={talk}>모임 대화방 열기<ChevronRight aria-hidden size={15}/></button>:<p className="pt-hint">참여하면 모임 대화방을 볼 수 있어요.</p>)}{part.page&&rows.length>1&&<div className="pt-ideas"><Title small>다른 모임</Title><div className="pt-list">{rows.filter(r=>r!==row).slice(0,2).map(r=><Meet key={r.key} row={r} session={session} open={()=>pick(r.key)}/>)}</div></div>}</div>
}

// ---- Writing something others will see
const bodies=new Map<string,string>()
const told:[RegExp,string][]=[[/곰팡이/,'환기를 하루 두 번 하고, 벽과 가구 사이를 조금 띄웠더니 확실히 줄었어요. 젖은 수건은 바로 말리는 게 가장 중요했어요.'],[/취미/,'집에 오면 누워만 있게 되네요. 준비물이 많지 않고 혼자서도 할 수 있는 취미를 찾고 있어요.'],[/붕어빵/,'시장 입구와 도서관 앞, 두 곳을 찾았어요. 또 아는 곳이 있다면 댓글로 알려 주세요!']]
const shots=['staySea','breadSalt','stayPension','foodSalad']
const weekdays=(n:number)=>day(n).name+'요일'
export function PostForm({label,items,rows=[],topics=[],session,part,home}:Props){
 const names=part.fields||[],feed=names.includes('사진'),meet=names.includes('인원'),[title,call]=useState(''),[topic,pick]=useState(0),[photo,choose]=useState(0),[on,move]=useState(1),[time,clock]=useState('19:00'),[max,limit]=useState(6),[saved,tell]=useState(''),[words,write]=useState('')
 const options=topics.filter(t=>t!=='전체'),[h,m]=time.split(':').map(Number)
 const store=()=>{
  const name=title.replaceAll('|',' ').trim();if(!name)return
  const detail=meet?[options[topic],`${weekdays(on)} ${h<12?'오전':'오후'} ${h%12||12}:${String(m||0).padStart(2,'0')}`,`1/${max}명`]:[feed?'나':options[topic],'좋아요 0','댓글 0']
  const id=addEntry(session,{name,detail:detail.filter(Boolean).join(' · '),state:feed?shots[photo]:'',day:0,past:true});setShared(session,'row',1000+id);setShared(session,'topic',0);if(words.trim())bodies.set(session+'/'+(1000+id),words.trim());tell(name);call('');write('')
 }
 return <div className="pt-write"><Title>{label}</Title><form onSubmit={e=>{e.preventDefault();store()}}>
  {feed&&<div className="pt-ask">{part.page&&<img className="pt-chosen" src={goodsPhotos[shots[photo]]} alt="고른 사진" draggable={false}/>}<span>사진 고르기</span><div className="pt-pickshot" role="group" aria-label="사진 고르기">{shots.map((s,i)=><button type="button" key={s} aria-label={`사진 ${i+1}`} aria-pressed={i===photo} onClick={()=>choose(i)}><img src={goodsPhotos[s]} alt="" draggable={false}/></button>)}</div></div>}
  <label className="pt-ask"><span>{meet?'어떤 모임인가요?':feed?'한마디':'제목'}</span><input value={title} maxLength={28} placeholder={items[0]||'예: '+(rows[0]?.split('|')[0]||'')} onChange={e=>{call(e.target.value);tell('')}}/></label>
  {!feed&&options.length>0&&<div className="pt-ask"><span>{names[0]||'주제'}</span><div className="pt-chips" role="group" aria-label={names[0]||'주제'}>{options.map((t,i)=><button type="button" key={t} aria-pressed={i===topic} onClick={()=>pick(i)}>{t}</button>)}</div></div>}
  {meet&&<><div className="pt-ask"><span>요일</span><div className="pt-chips" role="group" aria-label="요일">{[0,1,2,3,4,5,6].map(n=><button type="button" key={n} aria-pressed={n===on} onClick={()=>move(n)}>{n?day(n).name:'오늘'}</button>)}</div></div>
   <div className="pt-ask" data-row><span>시간</span><input type="time" aria-label="시간" value={time} onChange={e=>e.target.value&&clock(e.target.value)}/></div>
   <div className="pt-ask" data-row><span>모집 인원</span><span className="pt-step"><button type="button" aria-label="인원 줄이기" disabled={max<3} onClick={()=>limit(max-1)}><Minus size={16}/></button><b aria-live="polite">{max}명</b><button type="button" aria-label="인원 늘리기" disabled={max>29} onClick={()=>limit(max+1)}><Plus size={16}/></button></span></div></>}
  {!feed&&!meet&&part.page&&<label className="pt-ask"><span>내용</span><textarea value={words} maxLength={400} rows={6} placeholder="나누고 싶은 이야기를 적어 보세요." onChange={e=>write(e.target.value)}/></label>}
  <button type="submit" className="pt-go" disabled={!title.trim()}>{feed?<ImagePlus aria-hidden size={18}/>:<PenLine aria-hidden size={18}/>}{meet?'모임 만들기':'올리기'}</button></form>
  {saved&&<p className="pt-saved" role="status"><span>‘{saved}’ {meet?'모임을 만들었어요.':'올렸어요.'}</span>{home&&<button type="button" className="pt-more" onClick={home}>홈에서 보기<ChevronRight aria-hidden size={14}/></button>}</p>}</div>
}
