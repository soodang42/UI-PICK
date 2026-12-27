import {useEffect,useId,useState} from 'react'
import {Check,Delete,Pause,Play,RotateCcw,X} from 'lucide-react'
import {PartArt} from './PartArt'
import {Title,setShared,useShared,type Props} from './PartView'
import {addEntry,sayOf,shareOf,sizeOf,type Entry} from './entries'

const won=(n:number)=>n.toLocaleString('ko-KR')+'원'
const nameOf=(s='')=>s.split('|')[0]
const last=(s:string)=>{const c=s.charCodeAt(s.length-1);return c>=0xac00&&c<=0xd7a3?(c-0xac00)%28:0}
export const toward=(s:string)=>s+(last(s)&&last(s)!==8?'으로':'로')
const Face=({name,i}:{name:string;i:number})=><i className="pt-face" data-tint={i%3} aria-hidden>{name.slice(0,1)}</i>

// ---- Money: pick someone, choose how much, check, done.
export function People({label,items,session,part,all,sums}:Props){
 const [at,pick]=useShared(session,'who'),left=part.tight||part.past?undefined:balanceOf(sums,all)
 return <div data-big={part.big||undefined}><Title side={left!=null&&'잔액 '+won(left)}>{label}</Title><div className="pt-people">{items.map((s,i)=>{const [name,note]=s.split('|');return <button type="button" key={i} aria-pressed={at===i} onClick={()=>pick(i)}><Face name={name} i={i}/><b>{name}</b>{note&&!part.tight&&<small>{note}</small>}</button>})}</div></div>
}
export const balanceOf=(sums:string[]=[],made:Entry[]=[])=>{const first=sizeOf(sums[0]?.split('|')[1]||'');return first?.unit==='원'?first.n+made.filter(e=>/^[-+][\d,]+원/.test(e.detail)).reduce((n,e)=>n+(e.detail[0]==='-'?-1:1)*sizeOf(e.detail.slice(1).split(' · ')[0])!.n,0):undefined}
export function Send(props:Props){
 const {label,items,session,part,all,sums}=props,saving=!!part.past,[n,set]=useShared(session,'won'),left=saving?undefined:balanceOf(sums,all),over=left!=null&&n>left
 return <div className="pt-send"><People {...props}/>
  <label className="pt-money" data-over={over||undefined}><span>얼마를 {saving?'모을까요':'보낼까요'}?</span><span><input inputMode="numeric" aria-label={label+' 금액'} value={n?n.toLocaleString('ko-KR'):''} placeholder="0" onChange={e=>set(Math.min(999999999,Number(e.target.value.replace(/\D/g,''))||0))}/><b>원</b></span></label>
  <div className="pt-chips" role="group" aria-label="금액 더하기">{[10000,50000,100000].map(k=><button type="button" key={k} onClick={()=>set(Math.min(999999999,n+k))}>+{k/10000}만</button>)}{left!=null&&<button type="button" onClick={()=>set(left)}>전액</button>}{n>0&&<button type="button" aria-label="금액 지우기" onClick={()=>set(0)}><X aria-hidden size={14}/></button>}</div>
  {part.page&&<div className="pt-keypad" role="group" aria-label="금액 숫자판">{['1','2','3','4','5','6','7','8','9','00','0','지우기'].map(k=><button type="button" key={k} aria-label={k==='지우기'?'한 자리 지우기':'숫자 '+k} onClick={()=>set(k==='지우기'?Math.floor(n/10):Math.min(999999999,Number(String(n)+k)))}>{k==='지우기'?<Delete aria-hidden size={22}/>:k}</button>)}</div>}{left!=null&&<p className="pt-left-won" role="status">{over?'잔액보다 많아요. ':''}쓸 수 있는 돈 {won(left)}</p>}{!items.length&&<p>받는 사람을 추가해 주세요.</p>}</div>
}
export function SendCheck({label,items,session,part,all,sums,live}:Props){
 const [at]=useShared(session,'who'),[typed]=useShared(session,'won'),n=typed||(live?0:30000),name=nameOf(items[at]||items[0]),left=balanceOf(sums,all)
 return <div><Title>{label}</Title><div className="pt-check pt-moving"><Face name={name} i={at}/><b className="pt-name">{part.past?`${name}에`:`${name}에게`}</b><strong>{won(n)}</strong><p>{part.past?'저금할게요':'보낼게요'}</p>
  <dl>{!part.past&&left!=null&&<><div><dt>지금 잔액</dt><dd>{won(left)}</dd></div><div><dt>보낸 뒤 잔액</dt><dd>{won(Math.max(0,left-n))}</dd></div></>}<div><dt>수수료</dt><dd>없음</dd></div></dl></div></div>
}
export function Sent({items,session,part,all,sums,live}:Props){
 const [who]=useShared(session,'sentWho'),[sum]=useShared(session,'sentWon'),n=sum||(live?0:30000),name=nameOf(items[who]||items[0]),left=balanceOf(sums,all)
 if(!n)return <div className="pt-empty"><b>아직 {part.past?'저금한':'보낸'} 돈이 없어요</b></div>
 return <div className="pt-placed" role="status"><i className="pt-done" aria-hidden><Check size={28}/></i><Title>{part.past?`${name}에 모았어요`:`${name}에게 보냈어요`}</Title><strong className="pt-sum-won">{won(n)}</strong>
  {!part.past&&left!=null&&<div className="pt-check"><dl><div><dt>남은 잔액</dt><dd>{won(left)}</dd></div></dl></div>}<p className="pt-hint">체험용 화면이라 실제로 돈이 움직이지는 않아요.</p></div>
}
export function sendMoney(session:string,items:string[],saving:boolean,who:number,n:number){
 const name=nameOf(items[who]||items[0]);if(!n||!name)return
 addEntry(session,{name:saving?name+'에 저금':name+'에게 보냄',detail:(saving?'+':'-')+won(n)+(saving?'':' · 보낸 돈'),state:'',day:0,past:true,...(saving?{into:name}:{})})
 setShared(session,'sentWho',who);setShared(session,'sentWon',n);setShared(session,'won',0)
}
export function Goals({label,items,part,session}:Props){
 const [at,pick]=useShared(session,'row')
 return <div data-big={part.big||undefined}><Title small>{label}</Title><div className="pt-goals">{items.map((line,i)=>{const [name,detail='']=line.split('|'),s=shareOf(detail)
  if(part.tight&&(part.fields?i!==(at<items.length?at:0):i>1))return null
  return <button type="button" key={i} aria-pressed={at===i} onClick={()=>pick(i)}><span><b>{name}</b><em>{s?Math.round(s.share*100)+'%':''}</em></span><i aria-hidden><i style={{width:(s?.share||0)*100+'%'}}/></i><small>{part.tight?detail.split(' · ')[0]:detail}</small></button>})}</div></div>
}

// ---- Lessons
const course=(items:string[],at:number)=>{const [name='',detail='']=(items[at]||items[0]||'').split('|'),s=shareOf(detail);return {name,now:s?.now||0,goal:s?.goal||0,unit:s?.unit||'강'}}
const long=(n:number)=>8+n*5%9
export function Resume({label,items,part,session,lesson}:Props){
 const [at]=useShared(session,'row'),c=course(items,at),next=Math.min(c.goal,c.now+1)
 return <div className="pt-next pt-resume" data-big={part.big||undefined}>{part.big&&<i className="pt-cover" aria-hidden><PartArt name={part.scene||'book'} tone="#E5735A"/></i>}<span className="pt-pill" data-edit-label="label">{label}</span><b className="pt-name">{c.name}</b><p>{c.goal?c.now>=c.goal?'모두 들었어요':`${next}${c.unit} · ${long(next)}분`:''}</p>
  <div><i aria-hidden><i style={{width:(c.goal?c.now/c.goal:0)*100+'%'}}/></i><small>{c.now} / {c.goal}{c.unit}</small></div>{lesson&&<button type="button" className="pt-play" aria-label={c.name+' 이어서 듣기'} onClick={lesson}><Play aria-hidden size={22} fill="currentColor"/></button>}</div>
}
export function Lessons({label,items,session}:Props){
 const [at]=useShared(session,'row'),[playing,play]=useState(false),c=course(items,at),next=Math.min(c.goal,c.now+1),done=c.goal>0&&c.now>=c.goal,from=Math.max(1,Math.min(c.now,c.goal-3))
 useEffect(()=>play(false),[at])
 return <div><div className="pt-screen" data-on={playing||undefined}><button type="button" className="pt-play" aria-label={playing?'멈추기':'재생하기'} aria-pressed={playing} onClick={()=>play(!playing)}>{playing?<Pause aria-hidden size={24} fill="currentColor"/>:<Play aria-hidden size={24} fill="currentColor"/>}</button><small>{next}{c.unit} · {long(next)}분</small></div>
  <Title side={`${c.now} / ${c.goal}${c.unit}`}><span className="pt-course">{c.name||label}</span></Title>
  <div className="pt-rows pt-lessons">{Array.from({length:Math.min(4,c.goal)},(_,k)=>from+k).map(n=><div key={n} aria-current={n===next&&!done?'step':undefined} data-done={n<=c.now||undefined}><i className="pt-mark" aria-hidden>{n<=c.now?<Check size={16}/>:n}</i><span><b>{n}{c.unit}</b><small>{long(n)}분</small></span><strong>{n<=c.now?'들었어요':n===next?'이번 강의':''}</strong></div>)}</div>
  <button type="button" className="pt-go" disabled={done||!c.goal} onClick={()=>{addEntry(session,{name:c.name,detail:'1'+c.unit,state:'',day:0,past:true,into:c.name,quiet:true});play(false)}}><Check aria-hidden size={18}/>{done?'모두 들었어요':'다 들었어요'}</button></div>
}

// ---- Words: look, remember, turn the card.
export function Flip({label,items,part,session,all,made}:Props){
 const own=made.map(e=>[e.name,e.detail].join('|')),rows=[...items,...own],[at,pick]=useShared(session,'row'),[open,turn]=useState(false),i=at<rows.length?at:0,[name,meaning='']=(rows[i]||'').split('|')
 const known=(n:string)=>all.some(e=>e.quiet&&e.name===n),count=rows.filter(r=>known(nameOf(r))).length
 const next=()=>{turn(false);pick((i+1)%rows.length)}
 return <div className="pt-flip" data-big={part.big||undefined}><Title side={`${rows.length}개 중 ${count}개 외움`}>{label}</Title>
  <button type="button" className="pt-card" data-open={open||undefined} aria-label={open?name+' 단어 보기':name+' 뜻 보기'} onClick={()=>turn(!open)}><small>{i+1} / {rows.length}{known(name)?' · 외웠어요':''}</small><strong aria-live="polite">{open?meaning.split(' · ')[0]||'뜻을 적어 주세요':name}</strong><small>{open?name:'눌러서 뜻 보기'}</small></button>
  <div className="pt-two"><button type="button" onClick={next}>다시 볼래요</button><button type="button" data-main onClick={()=>{if(!known(name))addEntry(session,{name,detail:'1개',state:'',day:0,past:true,quiet:true});next()}}><Check aria-hidden size={16}/>외웠어요</button></div></div>
}

// ---- A timer that runs on while other pages are open.
export function useClock({label,items,session,part,all}:Props){
 const doing=/운동|요가|필라테스|명상|독서|공부|요리|수면|휴식/.exec(label)?.[0]||'집중',spentOn=doing+'한 시간'
 const options=items.map(s=>parseInt(s,10)).filter(n=>n>0),[picked,choose]=useShared(session,'clockMin'),minutes=picked||options[0]||25
 const [end,run]=useShared(session,'clockEnd'),[rest,keep]=useShared(session,'clockRest',-1),[,tick]=useState(0)
 const left=end?Math.max(0,Math.ceil((end-Date.now())/1000)):rest>=0?rest:minutes*60,spent=minutes*60-left,total=all.filter(e=>e.name===spentOn).reduce((n,e)=>n+(sizeOf(e.detail)?.n||0),0)
 const save=(seconds:number)=>{setShared(session,'clockEnd',0);setShared(session,'clockRest',-1);if(seconds>0)addEntry(session,{name:spentOn,detail:Math.max(1,Math.round(seconds/60))+'분',state:'',day:0,past:true})}
 useEffect(()=>{if(!end)return;const id=setInterval(()=>tick(n=>n+1),250);return ()=>clearInterval(id)},[end])
 useEffect(()=>{if(end&&!left)save(minutes*60)},[end,left])
 const time=String(Math.floor(left/60)).padStart(2,'0')+':'+String(left%60).padStart(2,'0'),toggle=()=>{if(end){keep(left);run(0)}else run(Date.now()+left*1000)}
 return {doing,options,minutes,choose,keep,end,spent,total,save,time,toggle}
}
export function Clock(props:Props){
 const {label,part}=props,{doing,options,minutes,choose,keep,end,spent,total,save,time,toggle}=useClock(props)
 const go=<button type="button" className="pt-play" aria-label={end?'잠시 멈추기':doing+' 시작하기'} onClick={toggle}>{end?<Pause aria-hidden size={part.tight?18:22} fill="currentColor"/>:<Play aria-hidden size={part.tight?18:22} fill="currentColor"/>}</button>
 const stop=spent>0&&<button type="button" className="pt-more" onClick={()=>save(spent)}>여기까지 기록하기</button>
 if(part.tight)return <div className="pt-clock" data-tight data-big={part.big||undefined}><span><small data-edit-label="label">{label}</small><strong role="timer">{time}</strong>{stop||<small>{total?`오늘 ${sayOf(total,'분',total>=60)} ${doing}했어요`:minutes+`분 ${doing}하기`}</small>}</span>{go}</div>
 const share=spent/(minutes*60)
 return <div className="pt-clock" data-big={part.big||undefined}><Title small side={total?`오늘 ${sayOf(total,'분',total>=60)} ${doing}`:undefined}>{label}</Title><div className="pt-dial"><svg viewBox="0 0 200 200" aria-hidden>{Array.from({length:60},(_,k)=><path key={k} d="M100 8V20" stroke="var(--co-accent)" strokeWidth="3" strokeLinecap="round" opacity={k/60<share?.2:.95} transform={`rotate(${k*6} 100 100)`}/>)}</svg><strong role="timer">{time}</strong>{go}</div>
  <div className="pt-foot-row">{stop||<div className="pt-pick" role="group" aria-label={doing+'할 시간'}>{options.map(n=><button type="button" key={n} disabled={!!end} aria-pressed={n===minutes} onClick={()=>{choose(n);keep(-1)}}>{n}분</button>)}</div>}{spent>0&&<button type="button" className="pt-drop" aria-label="처음부터" onClick={()=>save(0)}><RotateCcw aria-hidden size={16}/></button>}</div></div>
}
// The timer inside the ring of stars of the liked letter home (sj-post-02).
const chance=(i:number)=>{const x=Math.sin(823.43*i+1294.6)*43566;return x-Math.floor(x)}
const stars=Array.from({length:260},(_,k)=>{const a=chance(k)*Math.PI*2,r=125+chance(34*k)**3*46;return {x:+(178+Math.cos(a)*r).toFixed(1),y:+(178+Math.sin(a)*r).toFixed(1),r:+(chance(27*k)**3*1.7+.35).toFixed(2),o:+(chance(72*k)*.7+.2).toFixed(2)}})
export function Orbit(props:Props){
 const {label}=props,{doing,options,minutes,choose,keep,end,spent,total,save,time,toggle}=useClock(props),glow='pt'+useId().replace(/\W/g,'')
 return <div className="pt-orbit" data-big><div className="pt-ringed"><svg viewBox="0 0 356 356" aria-hidden><defs><radialGradient id={glow}><stop stopColor="var(--co-accent)" stopOpacity=".7"/><stop offset=".25" stopColor="var(--co-accent)" stopOpacity=".38"/><stop offset="1" stopColor="var(--co-accent)" stopOpacity="0"/></radialGradient></defs>
   {stars.map((s,k)=><circle key={k} cx={s.x} cy={s.y} r={s.r} fill="var(--co-accent)" opacity={s.o}/>)}
   <circle cx="178" cy="178" r="128" fill="none" stroke="var(--co-accent)" strokeWidth="2" opacity=".75"/><circle cx="178" cy="178" r="114" fill="none" stroke="var(--co-accent)" strokeDasharray="1 6" opacity=".6"/>
   <g transform={`rotate(${40+spent/(minutes*60)*360} 178 178)`}><circle cx="178" cy="50" r="50" fill={`url(#${glow})`}/><path d="M158 50Q178 52 178 27Q178 48 198 50Q178 48 178 73Q178 50 158 50" fill="#fff6dc" stroke="var(--co-accent)" strokeWidth="1.2"/></g></svg>
  <p><small data-edit-label="label">{label}</small><strong role="timer">{time}</strong><small>{total?`오늘 ${sayOf(total,'분',total>=60)} ${doing}`:'오늘도 같이 해요'}</small></p></div>
  <div className="pt-pick" role="group" aria-label={doing+'할 시간'}>{options.map(n=><button type="button" key={n} disabled={!!end} aria-pressed={n===minutes} onClick={()=>{choose(n);keep(-1)}}>{n}분</button>)}</div>
  <div className="pt-orbit-go"><button type="button" className="pt-go" onClick={toggle}>{end?<Pause aria-hidden size={17} fill="currentColor"/>:<Play aria-hidden size={17} fill="currentColor"/>}{end?'잠시 멈추기':spent?'이어서 하기':`${minutes}분 집중 시작하기`}</button>{spent>0&&<button type="button" className="pt-more" onClick={()=>save(spent)}>여기까지 기록하기</button>}</div></div>
}
