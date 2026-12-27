// Homes that open on the tool itself: seats, a vote, a timer, a camera, a photo
// being edited. The tools come from the inner pages of the team's screens, the
// colours from the homes the team liked. Nothing is recorded, taken or sent.
import {isValidElement,useState,type CSSProperties,type ReactNode} from 'react'
import {Check,ChevronsLeftRight,Clock3,Crop,Minus,Pause,Play,Plus,RotateCcw,Sun,SwitchCamera,Wand2,Zap} from 'lucide-react'
import {Paper} from '../../experiments/ui-d/screens/apps/scanner/Art'
import aurora from '../../experiments/ui-d/screens/apps/night/art0.webp'
import coast from '../../experiments/ui-d/screens/assets/scene3.webp'
import town from '../../experiments/ui-d/screens/assets/scene0.webp'
import tram from '../../experiments/ui-d/screens/assets/scene1.webp'
import dune from '../../experiments/ui-d/screens/assets/scene2.webp'
import leaves from '../../experiments/ui-d/screens/assets/green1.webp'
import garden from '../../experiments/ui-d/screens/assets/green0.webp'
import tomatoes from '../../experiments/ui-d/screens/assets/green2.webp'
import desk from '../../experiments/ui-d/screens/assets/cam1.webp'
import dog from '../../experiments/ui-d/screens/assets/dog0.webp'
import puppy from '../../experiments/ui-d/screens/assets/dog2.webp'
import {goodsPhotos} from './goodsPhotos'
import {Title,day,useShared,type Props} from './PartView'
import {useClock} from './LifeView'
import {Pic,useRows} from './HomeForm'
import {Cover} from './ShowView'
import type {HomeForm} from './homeForms'
import './tool-home.css'

const about=(p:Props)=>(p.part.fields?.[0]||'')+' '+p.label
const Tabs=({name,all,at,pick,off}:{name:string;all:string[];at:number;pick:(k:number)=>void;off?:boolean})=><div className="th-tabs" role="group" aria-label={name}>{all.map((t,k)=><button type="button" key={t} disabled={off} aria-pressed={k===at} onClick={()=>pick(k)}>{t}</button>)}</div>
const Do=({children,onClick,off,done}:{children:ReactNode;onClick:()=>void;off?:boolean;done?:boolean})=><button type="button" className="pt-go th-do" data-done={done||undefined} disabled={off} onClick={onClick}>{children}</button>

// ---- Seats
const taken={hall:[0,3,6,9,11,14,18,20,23,27],desks:[1,4,6,8,11],room:[1,6,8,13]}
// One is picked to begin with, so the home shows what a picked seat looks like.
const begun={hall:1<<15|1<<16,desks:1<<5,room:1<<11}
const bits=(mask:number,n:number)=>Array.from({length:n},(_,k)=>k).filter(k=>mask>>k&1)
function useSeats(p:Props,form:'hall'|'desks'|'room',count:number,most:number){
 const [mask,set]=useShared(p.session,'seat-'+form,begun[form]),[kept,keep]=useShared(p.session,'seatOk-'+form),busy=taken[form],mine=bits(mask,count)
 return {mine,kept:!!kept,free:count-busy.length,no:(k:number)=>busy.includes(k),
  pick:(k:number)=>{keep(0);set(mask>>k&1?mask^1<<k:most===1?1<<k:mine.length<most?mask|1<<k:mask)},done:()=>{if(kept){keep(0);set(0)}else keep(1)}}
}
const Legend=()=><p className="th-legend" aria-hidden><i/>빈자리<i data-me/>고른 자리<i data-no/>이용 중</p>
const Take=({s,name}:{s:ReturnType<typeof useSeats>;name:(k:number)=>string})=><Do off={!s.mine.length} done={s.kept} onClick={s.done}>{s.kept?<><Check aria-hidden size={18}/>{s.mine.map(name).join(' · ')} 예약했어요 · 취소</>:s.mine.length?s.mine.map(name).join(' · ')+' 예약하기':'앉을 자리를 골라 주세요'}</Do>
function Hall({p}:{p:Props}){
 const s=useSeats(p,'hall',30,2),name=(k:number)=>'ABCDE'[Math.floor(k/6)]+(k%6+1),show=/영화|공연|극장|상영|콘서트|연극|뮤지컬/.test(about(p)),d=day(0)
 return <div className="th-hall"><div className="th-still" ><img src={show?tram:/^(?:cafe|table)$/.test(p.part.scene||'')?goodsPhotos.placeRestaurant:desk} alt="" draggable={false}/><div><small>오늘 {d.month}월 {d.n}일</small><b className="pt-title" data-edit-label="label">{p.label}</b></div><em>남은 자리 {s.free}</em></div>
  <div className="th-front"><svg viewBox="0 0 340 26" aria-hidden><path d="M6 24Q170-14 334 24" fill="none" stroke="var(--co-accent)" strokeWidth="2.5"/></svg><small>{show?'화면':'앞쪽'}</small></div>
  <div className="th-seats">{Array.from({length:30},(_,k)=><button type="button" key={k} disabled={s.no(k)} aria-label={name(k)+(s.no(k)?' 이용 중':' 빈자리')} aria-pressed={s.mine.includes(k)} onClick={()=>s.pick(k)}>{name(k)}</button>)}</div><Legend/><Take s={s} name={name}/></div>
}
function Desks({p}:{p:Props}){
 const [zone,go]=useShared(p.session,'zone'),s=useSeats(p,'desks',12,1),zones=['창가','조용한 방','노트북'],name=(k:number)=>'ABC'[zone]+'-'+String(k+1).padStart(2,'0')
 return <div className="th-desks"><div className="th-pass"><small data-edit-label="label">{p.label}</small><b>지금 {s.free}자리 비었어요</b><svg viewBox="0 0 304 38" preserveAspectRatio="none" aria-hidden>{Array.from({length:62},(_,k)=><rect key={k} x={k*4.9} width={1+k*7%4*.8} height="38" fill="currentColor"/>)}</svg></div>
  <Tabs name="구역" all={zones} at={zone} pick={k=>{go(k);s.mine.forEach(s.pick)}}/>
  <div className="th-books">{Array.from({length:12},(_,k)=><button type="button" key={k} disabled={s.no(k)} aria-label={name(k)+(s.no(k)?' 이용 중':' 빈자리')} aria-pressed={s.mine.includes(k)} onClick={()=>s.pick(k)}>{name(k)}</button>)}</div><Legend/><Take s={s} name={name}/></div>
}
const tables=[[110,86],[178,51],[178,121],[246,86]],around=[[-34,-2],[0,-20],[34,-2],[0,18]]
function RoomPlan({p}:{p:Props}){
 const [hours,stay]=useShared(p.session,'hours'),s=useSeats(p,'room',16,1),mine=s.mine[0],at=mine===undefined?-1:mine>>2,free=(t:number)=>[0,1,2,3].filter(c=>!s.no(t*4+c)),name=(k:number)=>(k>>2)+1+'번 책상'
 return <div className="th-room"><Title side="2층">{p.label}</Title><div className="th-plan"><svg viewBox="6 -20 344 226" aria-hidden>
   <path d="M178 18 344 104 178 192 12 104Z" fill="#f6ecd9"/><path d="M12 104v12l166 88v-12zM344 104v12l-166 88v-12z" fill="#d9c7a8"/><path d="M12 104V50L178-34V18zM344 104V50L178-34V18z" fill="color-mix(in srgb,var(--co-accent) 18%,#fff)"/><path d="M40 78V52l44-22v26zM100 47V21l44-22v26zM212 13V-13l44 22v26zM272 43V17l44 22v26z" fill="#fdfefb"/>
   {tables.map(([x,y],t)=><g key={t} transform={`translate(${x} ${y})`}>{around.map(([a,b],c)=>{const k=t*4+c,no=s.no(k),me=mine===k;return <g key={c} transform={`translate(${a} ${b})`}><ellipse rx="11" ry="6" fill={me?'#C1441E':no?'#b6c4bd':'var(--co-accent)'}/><path d="M-11 0v-9a11 6 0 0 1 22 0v9" fill={me?'#de6a3f':no?'#cdd8d2':'color-mix(in srgb,var(--co-accent) 76%,#fff)'}/></g>})}<path d="M0-19 32-3 0 14-32-3Z" fill="#c69565"/><path d="M-32-3v5L0 19v-5zM32-3v5L0 19v-5z" fill="#9a6d42"/></g>)}</svg>
   {tables.map(([x,y],t)=><button type="button" key={t} aria-pressed={at===t} aria-label={`${t+1}번 책상, 빈자리 ${free(t).length}개`} style={{left:(x-6)/344*100+'%',top:(y+20)/226*100+'%'}} onClick={()=>s.pick(t*4+free(t).at(-1)!)}><b>{t+1}번</b></button>)}</div>
  <div className="pf-row" data-card role="status"><i aria-hidden>{at<0?'?':at+1}</i><span><b>{at<0?'책상을 눌러 주세요':name(mine)+(at%2?' · 안쪽':' · 창가')}</b><small>{at<0?`지금 ${s.free}자리 비었어요`:`빈자리 ${free(at).length}개 · 콘센트 있어요`}</small></span></div><Tabs name="이용 시간" all={['1시간','2시간','3시간']} at={hours} pick={stay}/>
  <Take s={s} name={name}/></div>
}

// ---- Votes
const colours=['#FF9D6E','#F3CF6B','#82DDBE','#BCB6FF','#F6A5C0','#8FC7F5']
function useVotes(p:Props,start=-1){
 const m=useRows(p),[mine,vote]=useShared(p.session,'vote',-1),[at,look]=useShared(p.session,'voteAt',start),n=m.rows.length,counts=m.rows.map((_,k)=>([4,3,2,1,1,0][k]??0)+(mine===k?1:0)),sum=counts.reduce((a,b)=>a+b,0)
 const picked=at>=0&&at<n?at:-1,voted=mine>=0&&mine<n,first=counts.indexOf(Math.max(...counts))
 // A name without a picture of its own stands for itself.
 const pic=(k:number)=>{const own=m.pic(k);return isValidElement(own.view)&&own.view.type===Cover?{photo:'scene',view:<span className="th-letter" style={{'--c':colours[k%6]} as CSSProperties}>{[...m.rows[k].name][0]}</span>}:own}
 return {...m,pic,counts,sum,voted,mine,first,picked,look,share:(k:number)=>sum?Math.round(counts[k]/sum*100):0,cast:(k:number)=>{if(voted){vote(-1);look(-1)}else{vote(k);look(k)}}}
}
type Votes=ReturnType<typeof useVotes>
const Cast=({v,at=v.picked}:{v:Votes;at?:number})=><Do off={!v.voted&&at<0} done={v.voted} onClick={()=>v.cast(at)}>{v.voted?<><Check aria-hidden size={18}/>투표했어요 · 다시 고르기</>:at<0?'하나를 골라 주세요':'이걸로 투표하기'}</Do>
const joined=(v:Votes)=>v.sum+'명 참여'
function Ballot({p}:{p:Props}){
 const v=useVotes(p,1),on=v.voted?v.mine:v.picked
 return <div className="th-ballot"><Title side={joined(v)}>{p.label}</Title><svg className="th-wave" viewBox="0 0 340 96" preserveAspectRatio="none" aria-hidden>{colours.slice(0,4).flatMap((c,k)=>[0,1,2,3].map(j=><path key={k+'-'+j} d={`M0 ${48+k*2+j*2}C70 ${8+k*13+j*3} 110 ${86-k*15-j*3} 175 ${48+j*2}S280 ${78-k*16+j*3} 340 ${44+k*3+j*2}`} fill="none" stroke={c} strokeWidth="1.6" opacity={.9-j*.18}/>))}</svg>
  <div className="th-parts">{v.rows.slice(0,6).map((r,k)=><button type="button" key={r.key} disabled={v.voted&&k!==on} aria-pressed={k===on} style={{'--c':colours[k],'--p':v.share(k)+'%'} as CSSProperties} onClick={()=>{if(!v.voted)v.look(k)}}><i aria-hidden>{[...r.name][0]}</i><span><b>{r.name}</b>{r.parts.length>0&&<small>{r.parts.join(' · ')}</small>}<u aria-hidden/></span><strong>{v.counts[k]}표</strong></button>)}</div><Cast v={v}/></div>
}
function Leader({p}:{p:Props}){
 const v=useVotes(p),at=v.picked<0?v.first:v.picked,r=v.rows[at]
 return r?<div className="th-leader"><Title side={joined(v)}>{p.label}</Title><div className="th-dish"><Pic pic={v.pic(at)}/><div className="pf-line"><span><b className="pt-name" aria-live="polite">{r.name}</b><small>{at===v.first?'지금 1등이에요':r.parts.join(' · ')||v.share(at)+'%가 골랐어요'}</small></span><strong>{v.counts[at]}표</strong></div><u aria-hidden style={{'--p':v.share(at)+'%'} as CSSProperties}/></div>
  <div className="th-next">{v.rows.map((x,k)=>k===at||v.rows.length>4&&k>4?null:<button type="button" key={x.key} disabled={v.voted} onClick={()=>v.look(k)}><Pic pic={v.pic(k)}/><span><b>{x.name}</b><small>{v.counts[k]}표</small></span></button>)}</div><Cast v={v} at={at}/></div>:null
}
function Versus({p}:{p:Props}){
 const v=useVotes(p,0),on=v.voted?v.mine:v.picked,pair=v.rows.slice(0,2),all=pair.length,left=v.counts[0]||0,right=v.counts[1]||0,more=v.rows.slice(2,5)
 return <div className="th-versus"><Title side={joined(v)}>{p.label}</Title><div className="th-duel">{pair.map((r,k)=><button type="button" key={r.key} disabled={v.voted&&k!==on} aria-pressed={k===on} onClick={()=>{if(!v.voted)v.look(k)}}><Pic pic={v.pic(k)}/><span><b>{r.name}</b><strong>{v.share(k)}%</strong></span>{k===on&&<em aria-hidden><Check size={20}/></em>}</button>)}{all>1&&<i aria-hidden>또는</i>}</div>
  <div className="th-split" aria-hidden><u style={{flex:left+.6}}>{left}명</u><u style={{flex:right+.6}}>{right}명</u></div>
  {more.length>0&&<div className="th-more">{more.map((r,k)=><button type="button" key={r.key} disabled={v.voted&&k+2!==on} aria-pressed={k+2===on} onClick={()=>{if(!v.voted)v.look(k+2)}}><b>{r.name}</b><small>{v.counts[k+2]}표</small></button>)}</div>}<Cast v={v}/></div>
}

// ---- Timers. They run on the clock the other timer parts use.
function useDial(p:Props){const c=useClock(p);const list=[...new Set(c.options)].sort((a,b)=>a-b);return {...c,options:list,pick:(k:number)=>{c.choose(list[k]);c.keep(-1)},names:list.map(n=>n+'분'),at:list.indexOf(c.minutes),share:1-c.spent/(c.minutes*60),today:c.total?`오늘 ${c.total}분 했어요`:c.minutes+'분 맞춤'}}
type Dial=ReturnType<typeof useDial>
const Lengths=({c}:{c:Dial})=><Tabs name="시간 고르기" all={c.names} at={c.at} off={!!c.end} pick={c.pick}/>
const Stop=({c}:{c:Dial})=>c.spent>0?<button type="button" className="th-soft" onClick={()=>c.save(0)}><RotateCcw aria-hidden size={17}/>처음부터</button>:null
function Ring({p}:{p:Props}){
 const c=useDial(p)
 return <div className="th-ring"><div className="th-mid"><small>{c.today}</small><b className="pt-title" data-edit-label="label">{p.label}</b></div><div className="th-round"><svg viewBox="0 0 280 280" aria-hidden>{Array.from({length:60},(_,k)=><line key={k} x1="140" x2="140" y1={k%5?9:5} y2="17" stroke="var(--co-accent)" strokeWidth={k%5?1.2:2} opacity=".55" transform={`rotate(${k*6} 140 140)`}/>)}<circle cx="140" cy="140" r="109" fill="none" stroke="var(--co-line)" strokeWidth="10"/><circle cx="140" cy="140" r="109" fill="none" stroke="var(--co-accent)" strokeWidth="10" strokeDasharray={c.share*684.9+' 800'} strokeLinecap="round" transform="rotate(-90 140 140)"/></svg><div><small>남은 시간</small><strong role="timer">{c.time}</strong><small>{c.minutes}분 가운데</small></div></div>
  <Lengths c={c}/><div className="th-two"><Stop c={c}/><Do onClick={c.toggle}>{c.end?<Pause aria-hidden size={18} fill="currentColor"/>:<Play aria-hidden size={18} fill="currentColor"/>}{c.end?'잠시 멈추기':c.spent?'이어서 하기':'시작하기'}</Do></div></div>
}
function Nightfall({p}:{p:Props}){
 const c=useDial(p),sleep=/수면|잠|낮잠|밤|명상|휴식/.test(about(p))
 const step=(n:number)=>c.pick(c.at+n)
 return <div className="th-night"><img src={sleep?aurora:coast} alt="" draggable={false}/><div><small data-edit-label="label">{p.label}</small><strong role="timer">{c.time}</strong><small>{sleep?'천천히 숨을 쉬어 보세요':c.today}</small><i aria-hidden><i style={{width:(1-c.share)*100+'%'}}/></i>
  <div className="th-keys"><button type="button" aria-label="시간 줄이기" disabled={!!c.end||c.at<1} onClick={()=>step(-1)}><Minus aria-hidden size={24}/></button><button type="button" className="th-play" aria-label={c.end?'잠시 멈추기':'시작하기'} onClick={c.toggle}>{c.end?<Pause aria-hidden size={28} fill="currentColor"/>:<Play aria-hidden size={28} fill="currentColor"/>}</button><button type="button" aria-label="시간 늘리기" disabled={!!c.end||c.at>=c.options.length-1} onClick={()=>step(1)}><Plus aria-hidden size={24}/></button></div><Lengths c={c}/></div></div>
}
function Console({p}:{p:Props}){
 const c=useDial(p),lit=Math.ceil(c.share*44),turn=()=>c.pick((c.at+1)%c.options.length)
 return <div className="th-console"><div className="th-lcd"><p><small data-edit-label="label">{p.label}</small><small>{c.minutes}분 맞춤</small></p><strong role="timer">{c.time}</strong><div aria-hidden>{Array.from({length:44},(_,k)=><i key={k} data-on={k<lit||undefined}/>)}</div></div>
  <div className="th-dials"><span><button type="button" className="th-knob" disabled={!!c.end} aria-label="돌려서 시간 맞추기" onClick={turn}><svg viewBox="0 0 120 120" aria-hidden>{Array.from({length:24},(_,k)=><line key={k} x1="60" x2="60" y1="3" y2={k%6?9:13} stroke="var(--co-muted)" strokeWidth="1.6" transform={`rotate(${k*15} 60 60)`}/>)}<circle cx="60" cy="60" r="43" fill="#f7f6f1" stroke="#c1c2bd"/><circle cx="60" cy="60" r="35" fill="#ecebe5" stroke="#dcdbd4"/><path d="M60 28v15" stroke="var(--co-accent)" strokeWidth="4" strokeLinecap="round" transform={`rotate(${Math.min(330,c.minutes*2.6)} 60 60)`}/></svg></button><small>돌려서 시간 맞추기</small></span><span><button type="button" className="th-red" aria-label={c.end?'잠시 멈추기':'시작하기'} onClick={c.toggle}>{c.end?<Pause aria-hidden size={34} fill="currentColor"/>:<Play aria-hidden size={34} fill="currentColor"/>}</button><small>눌러서 {c.end?'멈춤':'시작'}</small></span></div>
  <Lengths c={c}/><div className="pf-row" data-card><i aria-hidden><Clock3 size={19}/></i><span><b>{c.total?`오늘 ${c.total}분 했어요`:'오늘 첫 번째 시간이에요'}</b><small>{c.spent?'지금까지 '+Math.max(1,Math.round(c.spent/60))+'분':'버튼을 누르면 시작해요'}</small></span>{c.spent>0&&<button type="button" className="th-soft" onClick={()=>c.save(0)}><RotateCcw aria-hidden size={16}/>처음부터</button>}</div></div>
}

// ---- A camera. The scene is a sample picture; no camera is switched on.
const scenes:[RegExp,string[]][]=[[/강아지|반려|펫|애견|동물/,[dog,puppy]],[/음식|맛집|요리|식단|카페/,[goodsPhotos.foodStew,goodsPhotos.foodSalad]],[/식물|꽃|정원|텃밭|나무/,[tomatoes,leaves,garden]],[/여행|풍경|바다/,[coast,town,tram]]]
const scenesOf=(p:Props,first:string)=>{const mine=scenes.find(([c])=>c.test(about(p)))?.[1]||[];return [...new Set([...mine,first,town,coast,tram,garden])]}
const papers=(p:Props)=>/문서|서류|스캔|영수증|명함/.test(about(p))
function useShoot(p:Props,first:string){
 const all=scenesOf(p,first),[shots,shoot]=useShared(p.session,'shots'),[turned,turn]=useShared(p.session,'lens'),at=(shots+turned)%all.length
 return {all,shots,now:all[at],last:all[(at+all.length-1)%all.length],shoot:()=>shoot(shots+1),turn:()=>turn(turned+1)}
}
type Shoot=ReturnType<typeof useShoot>
const Shutter=({c,left,right}:{c:Shoot;left:ReactNode;right:ReactNode})=><div className="th-shoot">{left}<button type="button" className="th-shutter" aria-label="사진 찍기" onClick={c.shoot}/>{right}</div>
const TurnLens=({c}:{c:Shoot})=><button type="button" className="th-dot" aria-label="카메라 돌리기" onClick={c.turn}><SwitchCamera aria-hidden size={22}/></button>
const Scene=({p,src}:{p:Props;src:string})=>papers(p)?<span className="th-paper"><Paper n={0}/></span>:<img src={src} alt="" draggable={false}/>
function Finder({p}:{p:Props}){
 const c=useShoot(p,town),[mode,set]=useState(papers(p)?2:0)
 return <div className="th-finder"><Title side={c.shots?c.shots+'장 찍었어요':undefined}>{p.label}</Title><div className="th-view" key={c.shots}><Scene p={p} src={c.now}/><i/><i/><i/><i/><u aria-hidden/><small><Crop aria-hidden size={14}/>자동으로 맞춰요</small></div><Tabs name="촬영 방식" all={['사진','인물','문서']} at={mode} pick={set}/><Shutter c={c} left={<span className="th-last"><Scene p={p} src={c.last}/></span>} right={<TurnLens c={c}/>}/></div>
}
function Reel({p}:{p:Props}){
 const c=useShoot(p,town),[flash,set]=useState(true),n=c.all.length
 return <div className="th-reel"><Title side={`${24+c.shots%12} / 36`}>{p.label}</Title><div className="th-view" key={c.shots}><Scene p={p} src={c.now}/><u aria-hidden/><button type="button" aria-pressed={flash} onClick={()=>set(!flash)}><Zap aria-hidden size={14}/>{flash?'자동':'끔'}</button></div>
  <div className="th-film" aria-hidden>{[0,1,2,3].map(k=><i key={k} data-on={!k||undefined}><Scene p={p} src={c.all[(c.all.indexOf(c.now)+k+1)%n]}/><small>{String(24+c.shots%12-k).padStart(2,'0')}</small></i>)}</div><Shutter c={c} left={<TurnLens c={c}/>} right={<button type="button" className="th-dot" aria-label="플래시 바꾸기" onClick={()=>set(!flash)}><Zap aria-hidden size={21} fill={flash?'currentColor':'none'}/></button>}/></div>
}
// A sheet comes out of an instant camera: the last picture, ready to be named.
function Instant({p}:{p:Props}){
 const c=useShoot(p,coast),d=day(0),[tone,set]=useState(0)
 return <div className="th-instant"><Title side={c.shots?c.shots+'장 찍었어요':undefined}>{p.label}</Title><div className="th-sheet"><i aria-hidden/><figure key={c.shots} data-tone={tone}><Scene p={p} src={c.now}/><figcaption><b>{d.month}월 {d.n}일의 한 장</b><small>{d.name}요일</small></figcaption></figure></div>
  <Tabs name="인화지" all={['기본','따뜻하게','흑백']} at={tone} pick={set}/><Shutter c={c} left={<span className="th-last"><Scene p={p} src={c.last}/></span>} right={<TurnLens c={c}/>}/></div>
}

// ---- Editing a photo. Sliders change the sample picture on the screen.
const Slide=({name,icon,value,set,min=-50,max=50,unit=''}:{name:string;icon?:ReactNode;value:number;set:(n:number)=>void;min?:number;max?:number;unit?:string})=><label className="th-slide"><span>{icon}{name}<b>{value>0&&min<0?'+':''}{value}{unit}</b></span><input type="range" aria-label={name} min={min} max={max} value={value} style={{'--p':(value-min)/(max-min)*100+'%'} as CSSProperties} onChange={e=>set(+e.target.value)}/></label>
const Keep=({done,set}:{done:boolean;set:(b:boolean)=>void})=><Do done={done} onClick={()=>set(!done)}>{done?<><Check aria-hidden size={18}/>저장했어요 · 더 고치기</>:'이대로 저장하기'}</Do>
const looks:[string,string][]=[['원본',''],['햇살','sepia(.35) saturate(1.4) brightness(1.08)'],['새벽','hue-rotate(18deg) saturate(.8) brightness(.95)'],['흑백','grayscale(1)']]
const Filters=({src,at,pick,list=looks}:{src:string;at:number;pick:(k:number)=>void;list?:[string,string][]})=><div className="th-looks" role="group" aria-label="필터">{list.map(([n,f],k)=><button type="button" key={n} aria-pressed={k===at} onClick={()=>pick(k)}><img src={src} alt="" draggable={false} style={{filter:f||undefined}}/>{n}</button>)}</div>
function CropPhoto({p}:{p:Props}){
 const [src]=scenesOf(p,town),[turn,set]=useState(2),[ratio,fit]=useState(0),[done,save]=useState(false),change=<T,>(f:(v:T)=>void)=>(v:T)=>{save(false);f(v)}
 return <div className="th-crop"><Title>{p.label}</Title><div className="th-view"><img src={src} alt="" draggable={false} style={{transform:`rotate(${turn}deg) scale(1.04)`}}/><div data-ratio={ratio}><i/><i/><i/><i/></div></div><Slide name="기울기" icon={<Crop aria-hidden size={16}/>} min={-15} max={15} unit="°" value={turn} set={change(set)}/><Tabs name="자를 비율" all={['자유','1:1','4:5','16:9']} at={ratio} pick={change(fit)}/><Keep done={done} set={save}/></div>
}
function Compare({p}:{p:Props}){
 const [src]=scenesOf(p,coast),[cut,move]=useState(50),[light,shine]=useState(18),[colour,tint]=useState(30),[look,wear]=useState(1),[done,save]=useState(false),change=<T,>(f:(v:T)=>void)=>(v:T)=>{save(false);f(v)}
 return <div className="th-compare"><Title>{p.label}</Title><div className="th-view"><img src={src} alt="" draggable={false}/><img src={src} alt="" draggable={false} style={{clipPath:`inset(0 0 0 ${cut}%)`,filter:`${looks[look][1]} brightness(${1+light/200}) saturate(${1+colour/100})`}}/><i aria-hidden style={{left:cut+'%'}}><ChevronsLeftRight size={18}/></i><small>전</small><small>후</small><input type="range" aria-label="전과 후 비교하기" min="8" max="92" value={cut} onChange={e=>move(+e.target.value)}/></div>
  <div className="th-slides"><Slide name="밝기" icon={<Sun aria-hidden size={16}/>} value={light} set={change(shine)}/><Slide name="색감" icon={<Wand2 aria-hidden size={16}/>} value={colour} set={change(tint)}/></div><Filters src={src} at={look} pick={change(wear)}/><Keep done={done} set={save}/></div>
}
const films:[string,string][]=[['원본',''],['필름','sepia(.45) contrast(1.1)'],['맑음','saturate(1.5) brightness(1.08)'],['잔잔','saturate(.6) contrast(.92)'],['흑백','grayscale(1)']]
function Darkroom({p}:{p:Props}){
 const [src]=scenesOf(p,leaves),[look,wear]=useState(1),[depth,set]=useState(45),[done,save]=useState(false),change=<T,>(f:(v:T)=>void)=>(v:T)=>{save(false);f(v)}
 return <div className="th-dark"><div className="th-view"><img src={src} alt="" draggable={false}/><img src={src} alt="" draggable={false} style={{filter:films[look][1]||undefined,opacity:depth/100}}/><div><small>지금 고른 필터 · {films[look][0]}</small><b className="pt-title" data-edit-label="label">{p.label}</b></div></div><Filters src={src} at={look} pick={change(wear)} list={films}/><Slide name="필터 세기" min={0} max={100} value={depth} set={change(set)}/><Keep done={done} set={save}/></div>
}

const drawn={hall:Hall,desks:Desks,roomplan:RoomPlan,ballot:Ballot,leader:Leader,versus:Versus,dial:Ring,nightfall:Nightfall,console:Console,finder:Finder,reel:Reel,instant:Instant,crop:CropPhoto,compare:Compare,darkroom:Darkroom} as Partial<Record<HomeForm,(q:{p:Props})=>ReactNode>>
export function ToolHome({p,form}:{p:Props;form:HomeForm}){const Tool=drawn[form];return Tool?<Tool p={p}/>:null}
