// Draws a part in the shape of one of the team's liked homes (homeForms.ts).
// The pictures and maps are those homes' own drawings.
import {useEffect,useState,type CSSProperties,type ReactNode} from 'react'
import {ArrowRight,ArrowUpRight,Bike,Camera,Check,ChevronLeft,ChevronRight,Clock3,FolderOpen,Footprints,Heart,Lock,MapPin,Navigation,Package,Pause,Play,Plus,Search,SkipBack,SkipForward,Trees,Wrench} from 'lucide-react'
import {Atlas,Levels,Sleeve,Wave} from '../../experiments/ui-d/screens/apps/audio/graphics'
import {Art as Song,Staff} from '../../experiments/ui-d/screens/apps/choir/Art'
import {City} from '../../experiments/ui-d/screens/apps/ferry/Art'
import {Plan} from '../../experiments/ui-d/screens/apps/garage/Illustrations'
import {Garden} from '../../experiments/ui-d/screens/apps/garden/vectors'
import {Clothes,Machine} from '../../experiments/ui-d/screens/apps/laundry/Objects'
import {Art as Box} from '../../experiments/ui-d/screens/apps/locker/Art'
import {Item} from '../../experiments/ui-d/screens/apps/lost/Art'
import {Art as Sky} from '../../experiments/ui-d/screens/apps/orbit/sky'
import {Art as Lake} from '../../experiments/ui-d/screens/apps/paddle/Art'
import {Art as Radio} from '../../experiments/ui-d/screens/apps/podcast/Art'
import {Art as Drip} from '../../experiments/ui-d/screens/apps/pour/Art'
import {NightMap} from '../../experiments/ui-d/screens/apps/route/draw'
import {Art as Papers,Paper} from '../../experiments/ui-d/screens/apps/scanner/Art'
import {Sample} from '../../experiments/ui-d/screens/apps/sortit/Art'
import {Floor} from '../../experiments/ui-d/screens/apps/stage/floor'
import {Motif} from '../../experiments/ui-d/screens/apps/stitch/Art'
import {Park} from '../../experiments/ui-d/screens/apps/walk/map'
import aurora from '../../experiments/ui-d/screens/apps/night/art0.webp'
import greenhouse from '../../experiments/ui-d/screens/assets/green0.webp'
import leaves from '../../experiments/ui-d/screens/assets/green1.webp'
import tomatoes from '../../experiments/ui-d/screens/assets/green2.webp'
import glass from '../../experiments/ui-d/screens/assets/glass0.webp'
import bowl from '../../experiments/ui-d/screens/assets/clay1.webp'
import dog from '../../experiments/ui-d/screens/assets/dog1.webp'
import coast from '../../experiments/ui-d/screens/assets/scene3.webp'
import {Amount,Title,Week,day,drawn,marks,setBag,useBag,useShared,useTicket,type Props} from './PartView'
import {Shot,hasShot,rowsOf,type Row} from './SocialView'
import {ShowArt,Cover,PlayKey,Seek,listFor,usePlayer} from './ShowView'
import {placesOf,useWord} from './PlaceView'
import {useLikes} from './GoodsView'
import {addEntry} from './entries'
import {goodsPictures} from './ShopArt'
import {PartArt} from './PartArt'
import {goodsPhotos} from './goodsPhotos'
import {ToolHome} from './ToolHome'
import type {HomeForm} from './homeForms'
import './home-form.css'

type Pic={view:ReactNode;photo?:string}
const photo=(src:string):Pic=>({photo:'scene',view:<img src={src} alt="" draggable={false}/>})
const Scarf=()=><svg viewBox="0 0 220 220" width="100%" height="100%" preserveAspectRatio="xMidYMid slice" aria-hidden><rect width="220" height="220" fill="#f0dcc4"/><g transform="rotate(-9 110 110)"><path d="M62 62Q110 22 158 62Q166 104 110 108Q54 104 62 62Z" fill="#c4553f"/><path d="M80 66Q110 44 140 66Q142 84 110 86Q78 84 80 66Z" fill="#8f3527"/><path d="M92 96H134V188H92Z" fill="#d0644c"/><path d="M92 112H134M92 128H134M92 144H134M92 160H134M92 176H134" stroke="#f5d9b8" strokeWidth="5"/><path d="M96 188V202M106 188V204M116 188V202M126 188V204" stroke="#c4553f" strokeWidth="5" strokeLinecap="round"/></g></svg>
const Person=({n}:{n:number})=>{const [ground,hair,shirt]=[['#dbe6ff','#3b2f2f','#4d6fd6'],['#ffe3d3','#7a4a33','#d9694a'],['#d9f0e4','#26313d','#3f9470']][n%3]
 return <svg viewBox="0 0 220 220" width="100%" height="100%" preserveAspectRatio="xMidYMid slice" aria-hidden><rect width="220" height="220" fill={ground}/><path d="M34 220Q38 158 110 158T186 220Z" fill={shirt}/><path d="M92 132H128V166Q110 182 92 166Z" fill="#e8b795"/>{n%3===2&&<path d="M62 96Q62 44 110 44T158 96V160H62Z" fill={hair}/>}<ellipse cx="110" cy="104" rx="38" ry="44" fill="#f6cfb2"/><path d={n%3?'M70 104Q66 48 112 48T152 104Q142 74 116 72Q88 78 70 104Z':'M70 98Q64 50 110 48T152 98Q148 78 134 72Q104 82 82 74Q72 82 70 98Z'} fill={hair}/><circle cx="96" cy="108" r="4" fill="#3a2d2a"/><circle cx="124" cy="108" r="4" fill="#3a2d2a"/><path d="M98 126Q110 136 122 126" fill="none" stroke="#b56b52" strokeWidth="4" strokeLinecap="round"/></svg>}
const Lot=()=><svg viewBox="0 0 220 220" width="100%" height="100%" preserveAspectRatio="xMidYMid slice" aria-hidden><rect width="220" height="220" fill="#cfe3ee"/><path d="M0 132H220V220H0Z" fill="#5f6b78"/><path d="M28 220L52 140M88 220L94 140M150 220L138 140M206 220L180 140" stroke="#fff" strokeWidth="5"/><rect x="146" y="30" width="52" height="52" rx="12" fill="#2f6fe4"/><path d="M172 82V136" stroke="#76828f" strokeWidth="7"/><path d="M164 70V43H174Q184 43 184 52T174 61H165" fill="none" stroke="#fff" strokeWidth="7" strokeLinejoin="round"/><path d="M58 158Q58 142 70 138L80 112Q84 104 94 104H128Q138 104 142 112L152 138Q164 142 164 158V178H58Z" fill="#ef8f4a"/><path d="M82 136L90 116H132L140 136Z" fill="#dff1f8"/><rect x="64" y="172" width="22" height="16" rx="5" fill="#2c343d"/><rect x="136" y="172" width="22" height="16" rx="5" fill="#2c343d"/><circle cx="74" cy="154" r="6" fill="#fff3c4"/><circle cx="148" cy="154" r="6" fill="#fff3c4"/></svg>
const planets=['토성','목성','화성','달','시리우스','베가']
const own:[RegExp,(name:string)=>Pic][]=[
 [/토성|목성|화성|시리우스|베가|^달(?:$|\s)/,n=>({photo:'world',view:<Sky id={Math.max(0,planets.findIndex(p=>n.includes(p)))} large/>})],
 [/자리$|별자리|은하|성운|유성/,()=>({photo:'scene',view:<Sky rich/>})],
 [/헤드폰|이어폰/,()=>({view:<Item n={0}/>})],[/지갑/,()=>({view:<Item n={1}/>})],[/열쇠|키링/,()=>({view:<Item n={2}/>})],[/우산/,()=>({view:<Item n={3}/>})],
 [/생수병|페트/,()=>({view:<Sample n={0}/>})],[/음료\s*캔|^캔|알루미늄/,()=>({view:<Sample n={1}/>})],[/우유\s*팩|종이\s*팩/,()=>({view:<Sample n={2}/>})],[/유리병|주스병/,()=>({view:<Sample n={3}/>})],
 [/^김하늘$/,()=>({photo:'scene',view:<Person n={0}/>})],[/^이준서$/,()=>({photo:'scene',view:<Person n={1}/>})],[/^박서연$/,()=>({photo:'scene',view:<Person n={2}/>})],[/주차(?:장|타워)/,()=>({photo:'scene',view:<Lot/>})],
 [/코\s*꽃무늬|(?:조각|뜨개)\s*(?:이불|담요)|컵받침|코스터/,()=>({view:<Motif v={0}/>})],[/목도리|머플러/,()=>({photo:'scene',view:<Scarf/>})],[/뜨개\s*가방|손가방/,()=>({view:<Motif v={1}/>})],[/털모자|비니|뜨개\s*모자/,()=>({view:<Motif v={2}/>})],
 [/영수증/,()=>({view:<Paper n={0}/>})],[/포스터|안내문|전시/,()=>({view:<Paper n={1}/>})],[/계약서|기획|회의록|노트|서류/,()=>({view:<Paper n={2}/>})],
 [/텃밭|온실|수목원|식물원|정원|화단|숲/,()=>photo(greenhouse)],[/몬스테라|아레카|잎|화분|선반|새싹/,()=>photo(leaves)],[/토마토|모종|열매/,()=>photo(tomatoes)],[/보호견|유기견|강아지/,()=>photo(dog)],[/파도|바다|해변|해안|섬/,()=>photo(coast)],[/유리\s*조각|비취/,()=>photo(glass)],[/도자기|그릇|유약|도예/,()=>photo(bowl)],[/덮밥|비빔밥/,()=>photo(goodsPhotos.foodRice)],
 [/카약|물길|보트|호수/,()=>({photo:'scene',view:<Lake v={0}/>})],[/드립|원두|에티오피아|콜롬비아|과테말라|블렌드/,()=>({view:<Drip v={0}/>})],
]
const ownOf=(name:string)=>own.find(([c])=>c.test(name))?.[1](name)
const goods=/^(?:hero|grid|market)$/,booked=/^(?:choices|ticket|dates)$/,shown=/^(?:feature|shelf|titles|playing|resume)$/,ground=/^(?:spot|places|mapview)$/

export function useRows(p:Props){
 const {part,session,label}=p,view=part.view,sold=goods.test(view)
 const rows:Row[]=ground.test(view)?placesOf(view==='mapview'?p.rows||[]:p.items,p.made):rowsOf(p.items,sold||booked.test(view)?[]:p.made),names=rows.map(r=>r.name)
 const art:(Pic|undefined)[]=sold?goodsPictures(names,part.fields?.[0]):booked.test(view)?drawn(rows.map(r=>({name:r.name,detail:'',state:''})),label,part.scene)||[]:[]
 const [at,set]=useShared(session,'row'),i=Math.max(0,rows.findIndex(r=>r.key===at)),row=rows[i]
 const pick=(k:number)=>{const n=rows.length,r=rows[(k%n+n)%n];if(r)set(r.key)}
 const act=p.detail||p.open||p.lesson||p.every||p.book
 const pic=(k:number):Pic=>{const r=rows[k];if(!r)return {view:null};const mine=art[k]||!sold&&(!shown.test(view)||view==='resume')&&ownOf(r.name);if(mine)return mine
  if(shown.test(view)&&view!=='resume')return {photo:'scene',view:<ShowArt row={r}/>}
  if(hasShot(r)||ground.test(view)&&r.photo)return {photo:'scene',view:<Shot row={r}/>}
  return part.scene&&view!=='browse'&&view!=='gather'?{view:<PartArt name={part.scene} tone="#E5735A"/>}:{photo:'scene',view:<Cover title={r.name}/>}}
 return {p,label,rows,i,row,pic,pick,act,go:act?(k:number)=>{pick(k);act()}:undefined,names}
}
type Model=ReturnType<typeof useRows>
const sumOf=(r?:Row)=>r?.parts.find(d=>/\d원/.test(d))
const rest=(r?:Row)=>r?.parts.filter(d=>d!==sumOf(r))||[]
const said=(r?:Row,n=9)=>r?.parts.slice(0,n).join(' · ')||''
export const Pic=({pic,className=''}:{pic:Pic;className?:string})=><span className={'pf-pic '+className} data-photo={pic.photo} aria-hidden>{pic.view}</span>
const Label=({m,className='pf-over'}:{m:Model;className?:string})=><small className={className} data-edit-label="label">{m.label}</small>
const Name=({m}:{m:Model})=><b className="pt-name" aria-live="polite">{m.row?.name}</b>
const turn=(i:number,n:number)=>`${String(i+1).padStart(2,'0')} / ${String(n).padStart(2,'0')}`
const More=({m,label='자세히 보기'}:{m:Model;label?:string})=>m.go?<button type="button" className="pf-round" aria-label={(m.row?.name||'')+' '+label} onClick={()=>m.go!(m.i)}><ArrowUpRight aria-hidden size={19}/></button>:null
const Arrows=({m,children}:{m:Model;children:ReactNode})=><div className="pf-turn"><button type="button" aria-label="이전" disabled={m.rows.length<2} onClick={()=>m.pick(m.i-1)}><ChevronLeft aria-hidden size={20}/></button><span>{children}</span><button type="button" aria-label="다음" disabled={m.rows.length<2} onClick={()=>m.pick(m.i+1)}><ChevronRight aria-hidden size={20}/></button></div>
function Save({m}:{m:Model}){
 const [liked,like]=useLikes(m.p.session),key=m.row?.key??0,[kept,keep]=useShared(m.p.session,'keep'+key),sold=goods.test(m.p.part.view),on=sold?liked(m.i):!!kept
 return <button type="button" className="pf-round" data-soft aria-label={(m.row?.name||'')+(sold?' 찜':' 저장하기')} aria-pressed={on} onClick={()=>sold?like(m.i):keep(kept?0:1)}><Heart aria-hidden size={18} fill={on?'currentColor':'none'}/></button>
}
// Up to three figures of a row: a time, a distance, a price.
const Facts=({parts,names}:{parts:string[];names?:string[]})=>!parts.some(Boolean)?null:<div className="pf-facts">{parts.slice(0,3).filter(Boolean).map((s,k)=><span key={k}>{names?.[k]&&<small>{names[k]}</small>}<b>{s}</b></span>)}</div>
const factName=(s:string)=>/\d원/.test(s)?'가격':/\d\s*(?:km|m)$/.test(s)?'거리':/\d:\d\d|시(?:$|\s)/.test(s)?'시각':/\d+\s*(?:분|시간)/.test(s)?'걸리는 시간':/점$/.test(s)?'별점':/요일|일$/.test(s)?'날짜':'정보'
const Boxes=({m,n=3}:{m:Model;n?:number})=><div className="pf-boxes" role="group" aria-label={m.label}>{m.rows.slice(0,n).map((r,k)=><button type="button" key={r.key} aria-pressed={k===m.i} onClick={()=>m.pick(k)}><Pic pic={m.pic(k)}/><b>{r.name}</b>{k===m.i&&<i aria-hidden><Check size={12}/></i>}</button>)}</div>
const Chips=({list,at,pick,label='나누어 보기'}:{list:string[];at:number;pick:(i:number)=>void;label?:string})=><div className="pt-chips" role="group" aria-label={label}>{list.map((s,i)=><button type="button" key={s} aria-pressed={i===at} onClick={()=>pick(i)}>{s}</button>)}</div>
// Shelves can be looked through by the last word of a row, when words repeat.
function useKinds(m:Model){
 const last=m.rows.map(r=>rest(r).at(-1)||''),kinds=[...new Set(last.filter(s=>s&&s.length<8&&!/\d/.test(s)))],[at,pick]=useState(0),ok=kinds.length>1
 const list=m.rows.map((r,k)=>({r,k})).filter((_,k)=>!ok||!at||last[k]===kinds[at-1])
 return {list,chips:ok?<Chips list={['전체',...kinds.slice(0,3)]} at={at} pick={pick}/>:null}
}

const Film=(m:Model)=><div className="pf-film"><div className="pf-shot"><Pic pic={m.pic(m.i)}/><div><Label m={m}/><Name m={m}/></div><More m={m}/></div>
 <div className="pf-strip" role="group" aria-label={m.label}>{m.rows.slice(0,4).map((r,k)=><button type="button" key={r.key} aria-label={r.name} aria-pressed={k===m.i} onClick={()=>m.pick(k)}><Pic pic={m.pic(k)}/><em aria-hidden>{'0'+(k+1)}</em></button>)}</div>
 <div className="pf-line"><span><b>{rest(m.row)[0]||m.row?.name}</b><small>{rest(m.row).slice(1).join(' · ')||m.label}</small></span><strong>{sumOf(m.row)}</strong></div></div>
const Page=(m:Model)=>{const d=new Date();return <div className="pf-page"><p><em>제 {String(m.i+1).padStart(2,'0')} 장</em><i aria-hidden/><span>{d.getMonth()+1}월 {d.getDate()}일</span></p><b className="pt-name" aria-live="polite">{m.row?.name}</b><div className="pf-shot"><Pic pic={m.pic(m.i)}/><button type="button" className="pf-tag" onClick={()=>m.pick(m.i+1)}>다음 장<ChevronRight aria-hidden size={14}/></button></div><footer><span data-edit-label="label">{m.label}</span><small>{said(m.row)}</small></footer></div>}
const Covers=(m:Model)=>{const n=m.rows.length,at=(k:number)=>(m.i+k+n)%n;return <div className="pf-covers"><Title small side={turn(m.i,n)}>{m.label}</Title><div className="pf-fan">{n>1&&<button type="button" aria-label={'이전, '+m.rows[at(-1)].name} onClick={()=>m.pick(m.i-1)}><Pic pic={m.pic(at(-1))}/></button>}<Pic pic={m.pic(m.i)}/>{n>1&&<button type="button" aria-label={'다음, '+m.rows[at(1)].name} onClick={()=>m.pick(m.i+1)}><Pic pic={m.pic(at(1))}/></button>}</div>
 <div className="pf-dots" aria-hidden>{m.rows.map((r,k)=><i key={r.key} data-on={k===m.i||undefined}/>)}</div><div className="pf-line"><span><Name m={m}/><small>{said(m.row)}</small></span><Save m={m}/></div></div>}
const Bento=(m:Model)=><div className="pf-bento"><Title side={m.rows.length+'개'}>{m.label}</Title><div data-n={Math.min(4,m.rows.length)}>{m.rows.slice(0,4).map((r,k)=><button type="button" key={r.key} onClick={()=>m.go?m.go(k):m.pick(k)}><Pic pic={m.pic(k)}/>{(sumOf(r)||r.parts[0])&&<em>{sumOf(r)||r.parts[0]}</em>}<span><b>{r.name}</b>{!k&&rest(r)[1]&&<small>{rest(r)[1]}</small>}</span></button>)}</div></div>
const Planet=(m:Model)=><div className="pf-planet"><div className="pf-head"><span><Label m={m}/><Name m={m}/></span><small>{turn(m.i,m.rows.length)}</small></div><div className="pf-orbit"><svg viewBox="0 0 330 190" aria-hidden><g fill="none" stroke="var(--co-accent)" opacity=".4"><ellipse cx="165" cy="98" rx="176" ry="58" transform="rotate(-17 165 98)"/><ellipse cx="165" cy="98" rx="208" ry="86" transform="rotate(-17 165 98)" opacity=".6"/></g>{[[44,30],[290,40],[30,150],[256,168],[180,14]].map(([x,y],k)=><circle key={k} cx={x} cy={y} r={k%2?1.4:2.2} fill="var(--co-accent)"/>)}</svg><Pic pic={m.pic(m.i)}/></div>
 <p>{said(m.row)}{m.go&&<button type="button" className="pt-more" onClick={()=>m.go!(m.i)}>자세히 보기<ChevronRight aria-hidden size={14}/></button>}</p><div className="pf-balls" role="group" aria-label={m.label}>{m.rows.map((r,k)=><button type="button" key={r.key} aria-pressed={k===m.i} onClick={()=>m.pick(k)}><Pic pic={m.pic(k)}/><small>{r.name}</small></button>)}</div></div>
const stars:[number,number][]=[[74,72],[226,54],[258,150],[116,176],[176,112],[48,140]]
const lines=[[[74,72],[118,58],[150,88],[128,120],[86,112],[74,72]],[[226,54],[254,82],[292,66],[270,36],[226,54]],[[258,150],[300,132],[320,170],[282,190],[258,150]],[[116,176],[84,206],[134,222],[162,196],[116,176]]]
const Stars=(m:Model)=><div className="pf-stars"><Pic pic={{view:<Sky rich/>,photo:'scene'}}/><svg viewBox="0 0 340 236" preserveAspectRatio="xMidYMid slice" aria-hidden><circle cx="176" cy="112" r="92" fill="none" stroke="#a9c5f0" opacity=".3"/>{lines.map((l,k)=><g key={k}><path d={'M'+l.map(p=>p.join(' ')).join('L')} fill="none" stroke="#b9d2f7" opacity=".55"/>{l.map(([x,y],j)=><circle key={j} cx={x} cy={y} r={j%2?1.7:2.5} fill="#eef5ff"/>)}</g>)}<path d="M0 236V206L48 180 92 204 150 172 214 206 262 184 340 212V236Z" fill="#0b1530"/></svg><span className="pf-tag"><MapPin aria-hidden size={13}/><span data-edit-label="label">{m.label}</span></span>
 {m.rows.slice(0,5).map((r,k)=><button type="button" key={r.key} className="pf-star" style={{left:stars[k][0]/3.4+'%',top:stars[k][1]/2.36+'%'}} aria-pressed={k===m.i} onClick={()=>m.pick(k)}><i aria-hidden/><b>{r.name}</b></button>)}<div className="pf-line"><span><Name m={m}/><small>{said(m.row)}</small></span><More m={m}/></div></div>
const Snap=(m:Model)=>{const next=m.rows.length>1?(m.i+1)%m.rows.length:-1;return <div className="pf-snap"><div className="pf-shot"><Pic pic={m.pic(m.i)}/>{m.row?.parts[0]&&<span className="pf-tag">{m.row.parts[0]}</span>}<div><Label m={m}/><Name m={m}/>{m.row&&m.row.parts.length>1&&<small>{m.row.parts.slice(1).join(' · ')}</small>}</div>{m.p.write?<button type="button" className="pf-round" aria-label="새로 올리기" onClick={m.p.write}><Camera aria-hidden size={18}/></button>:<More m={m}/>}</div>
 {next>=0&&<button type="button" className="pf-row" onClick={()=>m.pick(next)}><Pic pic={m.pic(next)}/><span><b>{m.rows[next].name}</b><small>{said(m.rows[next])}</small></span><ChevronRight aria-hidden size={18}/></button>}</div>}
const Outfit=(m:Model)=><div className="pf-outfit"><div><span><Label m={m}/><Name m={m}/><small>{rest(m.row).slice(0,2).join(' · ')}</small>{sumOf(m.row)&&<strong>{sumOf(m.row)}</strong>}{m.go&&<button type="button" className="pt-small" onClick={()=>m.go!(m.i)}>자세히 보기</button>}</span><Pic pic={m.pic(m.i)}/></div><Boxes m={m}/></div>
function Sleeves(m:Model){const {list,chips}=useKinds(m);return <div className="pf-sleeves"><Title>{m.label}</Title>{chips}<div>{list.slice(0,4).map(({r,k},j,l)=><button type="button" key={r.key} data-wide={l.length%2===1&&j===l.length-1||undefined} onClick={()=>m.go?m.go(k):m.pick(k)}><Pic pic={m.pic(k)}/><span><b>{r.name}</b><small>{sumOf(r)||r.parts[0]}</small></span></button>)}</div></div>}
const Score=(m:Model)=>{const n=(m.row?.name.length||3)%4;return <div className="pf-score"><div className="pf-shot"><Pic pic={{view:<Song v={0}/>,photo:'scene'}}/><div><small data-edit-label="label">{m.label}</small><Name m={m}/></div>{m.go&&<button type="button" className="pf-round" data-main aria-label={m.row?.name+' 시작하기'} onClick={()=>m.go!(m.i)}><Play aria-hidden size={18} fill="currentColor"/></button>}</div><div className="pf-staff" aria-hidden><Staff notes={[2,4,6,8,5,4,2,3].map((x,k)=>(x+n*(k%3))%9)}/></div>{m.rows.length>1&&<button type="button" className="pf-row" data-card onClick={()=>m.pick(m.i+1)}><i aria-hidden><Clock3 size={18}/></i><span><b>{m.rows[(m.i+1)%m.rows.length].name}</b><small>{said(m.rows[(m.i+1)%m.rows.length])}</small></span><ChevronRight aria-hidden size={18}/></button>}</div>}
function Banner(m:Model){
 const bag=useBag(m.p.session)
 return <div className="pf-banner"><div className="pf-flag"><span><Label m={m}/><Name m={m}/><button type="button" className="pt-small" onClick={()=>m.go?.(m.i)}>{sumOf(m.row)||'자세히 보기'}<ChevronRight aria-hidden size={14}/></button></span><Pic pic={m.pic(m.i)}/></div><div className="pf-quick">{m.rows.slice(0,3).map((r,k)=><div key={r.key}><button type="button" aria-pressed={k===m.i} onClick={()=>m.pick(k)}><Pic pic={m.pic(k)}/><span><b>{r.name}</b><small>{sumOf(r)||r.parts[0]}</small></span></button><button type="button" aria-label={r.name+' 담기'} onClick={()=>setBag(m.p.session,k,(bag[k]||0)+1)}>{bag[k]?<b>{bag[k]}</b>:<Plus aria-hidden size={18}/>}</button></div>)}</div></div>
}
function Menu(m:Model){
 const bag=useBag(m.p.session),odd=m.rows.length%2===1
 return <div className="pf-menu"><Title>{m.label}</Title><div>{m.rows.slice(0,odd?m.rows.length:4).map((r,k)=>{const wide=odd&&k===m.rows.length-1;return <div key={r.key} data-wide={wide||undefined}><button type="button" onClick={()=>m.go?m.go(k):m.pick(k)}><Pic pic={m.pic(k)}/><span><b>{r.name}</b><small>{sumOf(r)||r.parts[0]}</small></span></button><button type="button" aria-label={r.name+' 담기'} onClick={()=>setBag(m.p.session,k,(bag[k]||0)+1)}>{bag[k]?<b>{bag[k]}</b>:<Plus aria-hidden size={18}/>}</button></div>})}</div></div>
}
function Tally(m:Model){
 const bag=useBag(m.p.session)
 return <div className="pf-tally"><header><span><small>하나씩 담아요</small><b className="pt-title" data-edit-label="label">{m.label}</b></span><Pic pic={m.pic(m.i)}/></header>{m.rows.slice(0,5).map((r,k)=><div key={r.key}><button type="button" onClick={()=>m.go?m.go(k):m.pick(k)}><Pic pic={m.pic(k)}/><span><b>{r.name}</b><small>{sumOf(r)||r.parts[0]}</small></span></button><Amount n={bag[k]||0} least={0} name={r.name} set={v=>setBag(m.p.session,k,v)}/></div>)}</div>
}
const Bubble=(m:Model)=>{const wash=/세탁|빨래|크리닝|클리닝|수거/.test(m.label+m.names.join());return <div className="pf-bubble"><div><b className="pt-title" data-edit-label="label">{m.label}</b><span className="pf-pic" aria-hidden>{wash?<Machine/>:<PartArt name="broom" tone="#E5735A"/>}</span></div><div className="pf-boxes" role="group" aria-label={m.label}>{m.rows.slice(0,3).map((r,k)=><button type="button" key={r.key} aria-pressed={k===m.i} onClick={()=>m.pick(k)}><Pic pic={wash?{view:<Clothes index={/이불|침구/.test(r.name)?3:/신발|운동화/.test(r.name)?4:/재킷|코트|정장|드라이|패딩/.test(r.name)?2:/바지/.test(r.name)?1:0}/>}:m.pic(k)}/><b>{r.name}</b><small>{sumOf(r)||r.parts[0]}</small></button>)}</div></div>}
function Asking(m:Model){
 const [q,type]=useState(''),tags=[...new Set(m.rows.map(r=>r.name.split(' ')[0]))].slice(0,4),t=q.trim(),list=m.rows.map((r,k)=>({r,k})).filter(({r})=>!t||[r.name,...r.parts].join(' ').includes(t))
 return <div className="pf-seek"><b className="pf-ask">무엇을<br/>찾고 있나요?</b><label className="pf-input"><input type="search" aria-label={m.label+' 검색'} placeholder="이름이나 특징으로 찾기" value={q} onChange={e=>type(e.target.value)}/><i aria-hidden><Search size={18}/></i></label><div className="pt-chips" role="group" aria-label="자주 찾는 말">{tags.map(s=><button type="button" key={s} aria-pressed={t===s} onClick={()=>type(t===s?'':s)}>{s}</button>)}</div>
  <Title small side={list.length+'개'}>{m.label}</Title><div className="pf-tiles">{list.slice(0,4).map(({r,k},j,l)=><button type="button" key={r.key} data-tint={k%3} data-wide={l.length%2===1&&j===l.length-1||undefined} onClick={()=>m.go?m.go(k):m.pick(k)}><Pic pic={m.pic(k)}/><span><b>{r.name}</b><small>{said(r,2)}</small></span></button>)}{!list.length&&<p role="status">찾는 것이 없어요.</p>}</div></div>
}
const Board=(m:Model)=>{const put=m.p.write||m.p.every||m.p.find;return <div className="pf-board"><div className="pf-flag"><span><small>다음 번호 #{471+m.rows.length}</small><b className="pt-name">직접 올려서<br/>나눠 보세요</b>{put&&<button type="button" className="pf-round" aria-label="새로 올리기" onClick={put}><Plus aria-hidden size={19}/></button>}</span><Pic pic={m.pic(m.i)}/></div><Title small side={m.rows.length+'개'}>{m.label}</Title>{m.rows.slice(0,4).map((r,k)=><button type="button" className="pf-row" key={r.key} onClick={()=>m.go?m.go(k):m.pick(k)}><Pic pic={m.pic(k)}/><span><b>{r.name}</b><small>{said(r)}</small></span><em>#{470+m.rows.length-k}</em></button>)}</div>}
const Course=(m:Model)=>{const pic=m.pic(m.i);return <div className="pf-course"><div className="pf-shot"><Pic pic={pic.photo?pic:{view:<Lake v={0}/>,photo:'scene'}}/>{m.row?.parts.at(-1)&&<span className="pf-tag"><MapPin aria-hidden size={13}/>{m.row.parts.at(-1)}</span>}</div><div className="pf-tabs" role="group" aria-label={m.label}>{m.rows.slice(0,3).map((r,k)=><button type="button" key={r.key} aria-pressed={k===m.i} onClick={()=>m.pick(k)}>{r.name.split(' ')[0]}</button>)}</div><div className="pf-line"><span><Name m={m}/><small data-edit-label="label">{m.label}</small></span><More m={m}/></div><Facts parts={m.row?.parts||[]} names={m.row?.parts.map(factName)}/></div>}
const Dish=(m:Model)=>{const next=m.rows.length>1?(m.i+1)%m.rows.length:-1;return <div className="pf-dish"><Title side={m.rows.length>1&&turn(m.i,m.rows.length)}>{m.label}</Title><div><Pic pic={m.pic(m.i)}/><div className="pf-line"><span><Name m={m}/><small>{rest(m.row).join(' · ')}</small></span><strong>{sumOf(m.row)}</strong></div>{m.go&&<button type="button" className="pt-go" onClick={()=>m.go!(m.i)}>자세히 보기<ArrowRight aria-hidden size={16}/></button>}</div>{next>=0&&!goods.test(m.p.part.view)&&<button type="button" className="pf-row" data-card onClick={()=>m.pick(next)}><Pic pic={m.pic(next)}/><span><b>{m.rows[next].name}</b><small>{said(m.rows[next])}</small></span><ChevronRight aria-hidden size={18}/></button>}</div>}
const Brew=(m:Model)=><div className="pf-brew"><Label m={m} className="pf-mid"/><Name m={m}/><div className="pf-niche"><Pic pic={m.pic(m.i)}/></div><Arrows m={m}><b>{rest(m.row)[0]||m.row?.name}</b><small>{turn(m.i,m.rows.length)}</small></Arrows><Facts parts={m.row?.parts||[]} names={m.row?.parts.map(factName)}/></div>
const Index=(m:Model)=><div className="pf-index"><b className="pt-title" data-edit-label="label">{m.label}</b>{m.rows.slice(0,3).map((r,k)=><button type="button" key={r.key} onClick={()=>m.go?m.go(k):m.pick(k)}><Pic pic={m.pic(k)}/><span><small>{'0'+(k+1)}{r.parts.length>1?' · '+r.parts.at(-1):''}</small><b>{r.name}</b><small>{r.parts.slice(0,r.parts.length>1?-1:1).join(' · ')}</small></span><ChevronRight aria-hidden size={18}/></button>)}</div>
const Folder=(m:Model)=><div className="pf-folder"><Title side={'모두 '+m.rows.length+'개'}>{m.label}</Title><span className="pf-pic" aria-hidden><Papers v={1}/></span>{m.rows.slice(0,2).map((r,k)=><button type="button" className="pf-row" data-card key={r.key} onClick={()=>m.go?m.go(k):m.pick(k)}><span className="pf-pic" aria-hidden>{ownOf(r.name)?.view||<Paper n={k%3}/>}</span><span><b>{r.name}</b><small>{said(r)}</small></span><ChevronRight aria-hidden size={18}/></button>)}</div>
const tones=['#c9efdd','#fddcb4','#d5e0fb','#efeab0','#f6d5dc','#dfd7f7']
const Tints=(m:Model)=><div className="pf-tints"><Title side={m.rows.length+'개'}>{m.label}</Title><div>{m.rows.slice(0,4).map((r,k)=><button type="button" key={r.key} data-wide={m.rows.length===3&&k===2||undefined} aria-pressed={!m.go?k===m.i:undefined} style={{background:tones[k%6]}} onClick={()=>m.go?m.go(k):m.pick(k)}><b>{r.name}</b><ArrowUpRight aria-hidden size={16}/><Pic pic={m.pic(k)}/><small>{said(r,2)}</small></button>)}</div></div>
const Arch=(m:Model)=><div className="pf-arch"><div className="pf-niche"><Pic pic={m.pic(m.i)}/></div><div className="pf-line"><span><Name m={m}/><Label m={m} className=""/></span><small>{said(m.row,2)}</small></div><Boxes m={m}/></div>
const Tabs=(m:Model)=><div className="pf-page" data-tabs><div className="pf-tabs"><Label m={m}/><span role="group" aria-label={m.label}>{m.rows.slice(0,3).map((r,k)=><button type="button" key={r.key} aria-label={r.name} aria-pressed={k===m.i} onClick={()=>m.pick(k)}>{r.name.split(' ')[0].slice(0,5)}</button>)}</span></div><div className="pf-shot"><Pic pic={m.pic(m.i)}/><em className="pf-count">{turn(m.i,m.rows.length)}</em></div><b className="pt-name" aria-live="polite">{m.row?.name}</b><footer><small>{said(m.row)}</small>{m.go&&<button type="button" className="pt-more" onClick={()=>m.go!(m.i)}>자세히 보기<ChevronRight aria-hidden size={14}/></button>}</footer></div>
const Night=(m:Model)=><div className="pf-night"><div className="pf-shot"><Pic pic={m.pic(m.i)}/><div><Label m={m}/><Name m={m}/><small>{said(m.row)}</small><footer>{m.go&&<button type="button" className="pt-go" onClick={()=>m.go!(m.i)}>{goods.test(m.p.part.view)?null:<Play aria-hidden size={15} fill="currentColor"/>}{goods.test(m.p.part.view)?'자세히 보기':'바로 보기'}</button>}<Save m={m}/><button type="button" className="pf-round" data-soft aria-label="다음" onClick={()=>m.pick(m.i+1)}><ChevronRight aria-hidden size={18}/></button></footer></div></div><div className="pf-boxes" data-bare role="group" aria-label={m.label}>{m.rows.slice(0,3).map((r,k)=><button type="button" key={r.key} aria-pressed={k===m.i} onClick={()=>m.pick(k)}><Pic pic={m.pic(k)}/><b>{r.name}</b></button>)}</div></div>
const Lesson=(m:Model)=><div className="pf-lesson"><Title>{m.label}</Title><button type="button" onClick={()=>m.go?.(m.i)}><Pic pic={m.pic(m.i)}/><span><small>{rest(m.row).at(-1)}</small><b>{m.row?.name}</b><em>바로 보기<ArrowRight aria-hidden size={14}/></em></span></button><Title small>오늘의 순서</Title><ol>{m.rows.slice(0,3).map((r,k)=><li key={r.key}><button type="button" aria-current={k===m.i||undefined} onClick={()=>m.pick(k)}><i aria-hidden>{k+1}</i><b>{r.name}</b><small>{r.parts[0]}</small></button></li>)}</ol></div>
const Cause=(m:Model)=>{const next=m.rows.length>1?(m.i+1)%m.rows.length:-1,badge=m.row?.parts.find(s=>/모집|대기|마감|\d+\/\d+|\d명/.test(s))||m.row?.parts.at(-1);return <div className="pf-cause"><Title side={m.rows.length>1&&turn(m.i,m.rows.length)}>{m.label}</Title><div className="pf-shot"><Pic pic={m.pic(m.i)}/><Save m={m}/><div>{badge&&<em>{badge}</em>}<Name m={m}/><small>{m.row?.parts.filter(s=>s!==badge).join(' · ')}</small></div><More m={m}/></div>{next>=0&&<button type="button" className="pf-row" data-card onClick={()=>m.pick(next)}><Pic pic={m.pic(next)}/><span><b>{m.rows[next].name}</b><small>{said(m.rows[next])}</small></span><ChevronRight aria-hidden size={18}/></button>}</div>}
const Browse=({draw,p}:{draw:(m:Model)=>ReactNode;p:Props})=><>{draw(useRows(p))}</>

// ---- Rooms, lockers and greenhouses: a picture to pick a place in
function FloorPlan({p}:{p:Props}){
 const m=useRows(p),rows=m.rows.slice(0,3),[on]=useShared(p.session,'day',1),d=day(on),busy=(k:number)=>(on+k)%4===3,free=(rows.length?rows:[0,1,2]).filter((_,k)=>!busy(k)).length
 return <div className="pf-floor"><Title side="2층">{p.part.view==='dates'?<>빈 곳 <em>{free}곳</em></>:m.label}</Title><div className="st-floor-wrap"><Floor room={Math.min(2,m.i)} occupied={[busy(0),busy(1),busy(2)]} select={m.pick}/></div>{p.part.view==='dates'&&<Week session={p.session} round/>}
  {p.part.view!=='dates'&&(rows.length>0?<div className="pf-line" data-card><span><small data-edit-label="label">{m.label}</small><b>{m.row?.name}</b></span><em data-busy={busy(m.i)||undefined}>{busy(m.i)?'사용 중':'이용 가능'}</em></div>:<div className="pf-line" data-card><span><small data-edit-label="label">{m.label}</small><b>{d.month}월 {d.n}일 ({d.name})</b></span><em>이용 가능</em></div>)}</div>
}
function Lockers({p}:{p:Props}){
 const m=useRows(p),cells=p.part.view==='dates'?12:16,[at,pick]=useShared(p.session,'locker',11),busy=(k:number)=>[1,4,6,9,14].includes(k),no=(k:number)=>'ABCD'[Math.floor(k/4)]+'-'+String(k+1).padStart(2,'0')
 return <div className="pf-lockers"><div className="pf-head"><span><small data-edit-label="label">{m.label}</small><b aria-live="polite">{no(at)}</b></span><em>{p.part.view==='dates'?'쓸 수 있어요':'열 수 있어요'}</em></div><div className="pf-cells" role="group" aria-label="보관함 칸">{Array.from({length:cells},(_,k)=><button type="button" key={k} disabled={busy(k)} aria-pressed={k===at} aria-label={no(k)+(busy(k)?' 사용 중':'')} onClick={()=>pick(k)}><span>{k===at?no(k):String(k+1).padStart(2,'0')}</span>{k===at&&<Package aria-hidden size={18}/>}</button>)}</div>{p.part.view==='dates'?<Week session={p.session} round/>:<div className="pf-pair">{m.rows.slice(0,2).map((r,k)=><button type="button" key={r.key} onClick={()=>m.go?m.go(k):m.pick(k)}>{k?<Wrench aria-hidden size={16}/>:<Package aria-hidden size={16}/>}<b>{r.name}</b><small>{r.parts.at(-1)}</small></button>)}</div>}</div>
}
function Zones({p}:{p:Props}){
 const m=useRows(p),[at,set]=useState(2),stats=/^(?:big|ring)$/.test(p.part.view),zones=['A','B','C','D'],heat=[24.8,23.3,28.4,22.1],r=stats?undefined:m.rows[at%Math.max(1,m.rows.length)]
 return <div className="pf-zones"><div className="pf-head"><Pic pic={photo(at===2?tomatoes:at===1?leaves:greenhouse)}/><span><small>{zones[at]}구역</small><b aria-live="polite" data-edit-label={stats?'label':undefined}>{r?.name||m.label}</b></span>{at===2?<em>더워요</em>:<em data-ok>좋아요</em>}</div><div className="pf-garden"><Garden selected={at}/>{zones.map((z,k)=><button type="button" key={z} data-at={z} aria-pressed={k===at} aria-label={z+'구역'} onClick={()=>{set(k);if(!stats)m.pick(k)}}>{z} · {heat[k]}°</button>)}</div>{stats?<Facts parts={m.rows.map(x=>x.parts[0])} names={m.names}/>:<Facts parts={[heat[at]+'°C',61-at*3+'%',r?.parts[0]||'']} names={['기온','습도',factName(r?.parts[0]||'')==='정보'?'물':factName(r?.parts[0]||'')]}/>}</div>
}
function Trail({p}:{p:Props}){
 const m=useRows(p)
 return <div className="pf-trail" data-pet={!!p.part.fields?.includes('강아지')||undefined} data-long={m.rows.some(r=>(r.parts[0]||'').replace(/\s/g,'').length>5)||undefined}><div><Park precise/><span className="pf-tag"><Footprints aria-hidden size={14}/><span data-edit-label="label">{m.label}</span></span></div><section><Facts parts={m.rows.map(r=>r.parts[0])} names={m.names}/></section></div>
}
const two=(n:number)=>String(n).padStart(2,'0')
function Recorder({p}:{p:Props}){
 const [since,run]=useShared(p.session,'recSince'),[,tick]=useState(0),n=since?Math.floor((Date.now()-since)/1000):0,list=p.part.view==='notes'?rowsOf(p.items,p.made):p.made.map(e=>({key:e.id,name:e.name,parts:[e.detail]})),last=list[0]
 useEffect(()=>{if(!since)return;const id=setInterval(()=>tick(k=>k+1),400);return ()=>clearInterval(id)},[since])
 const press=()=>{if(!since){run(Date.now());return}run(0);addEntry(p.session,{name:'새 녹음 '+(p.made.length+1),detail:Math.max(1,Math.ceil(n/60))+'분',state:'',day:0})}
 return <div className="pf-recorder"><div className="pf-meters" aria-hidden><Levels/><Levels right/></div><div className="pf-screen"><p><span data-on={!!since||undefined}>{since?'녹음 중':'준비됐어요'}</span><span data-edit-label="label">{p.label}</span></p><strong role="timer">{two(Math.floor(n/60))}:{two(n%60)}</strong><div aria-hidden><Wave seed={2} phase={n*3}/></div></div><div className="pf-knobs"><button type="button" aria-label="모든 녹음 보기" disabled={!p.every} onClick={p.every}><i aria-hidden><FolderOpen size={19}/></i><small>보관함</small></button><button type="button" data-rec data-on={!!since||undefined} aria-pressed={!!since} onClick={press}><i aria-hidden/><small>{since?'그만하고 저장':'녹음 시작'}</small></button><span><b>{last?.name||'첫 녹음을 남겨요'}</b><small>{last?.parts[0]}</small></span></div></div>
}

// ---- Tickets
function Arrived({p}:{p:Props}){
 const t=useTicket(p),m=useRows(p),post=/택배|배송|수령/.test(p.label+p.items.join()),sold=p.part.view==='ticket'
 return <div className="pf-arrived"><b className="pt-title">{post?'택배가 오고 있어요!':t.sure?'예약이 확정됐어요!':'예약을 확인하고 있어요'}</b><small data-edit-label="label">{p.label}</small><span className="pf-pic" aria-hidden>{post?<Box v={0}/>:m.pic(sold?t.at:m.i).view}</span><div><b>{sold?t.time:m.row?.parts[0]||m.names[0]}</b><span><b>{sold?t.row?.name:m.row?.name}</b><small>{sold?t.date:m.row?.parts.slice(1).join(' · ')}</small></span>{t.rows.length>1&&<button type="button" aria-label="다음 것 보기" onClick={()=>sold?t.next():m.pick(m.i+1)}><ChevronRight aria-hidden size={18}/></button>}</div></div>
}
function Voucher({p}:{p:Props}){
 const t=useTicket(p),m=useRows(p)
 return <div className="pf-voucher"><Title side={t.rows.length+'장'}>{p.label}</Title><Week session={p.session}/><div><header><b>{t.time}</b><em>{t.status}</em></header><section><Pic pic={m.pic(t.at)}/><span><b className="pt-name">{t.row?.name}</b><small>{t.date}</small><small>{t.info}</small></span></section><i aria-hidden/>{t.rows.length>1&&<button type="button" className="pt-go" onClick={t.next}>다음 예약 보기<ArrowRight aria-hidden size={16}/></button>}</div></div>
}
function Pass({p}:{p:Props}){
 const t=useTicket(p),ticket=p.part.view==='ticket',m=useRows(p)
 return <div className="pf-pass"><div><small data-edit-label="label">{p.label}</small><b className="pt-name">{(ticket?t.row:m.row)?.name}</b><p>{ticket?t.date+' '+t.time:said(m.row)}</p><svg viewBox="0 0 260 34" preserveAspectRatio="none" aria-hidden>{Array.from({length:62},(_,k)=><rect key={k} x={k*4.2} width={[1.2,2.6,1.8,3][(k*7+k%5)%4]} height="34" fill="currentColor"/>)}</svg></div><section>{t.rows.slice(0,2).map((r,k)=><button type="button" key={k} onClick={()=>ticket?t.show(k):m.pick(k)}><em>{'A-0'+(k+1)}</em><span><b>{r.name}</b><small>{r.detail}</small></span><ChevronRight aria-hidden size={17}/></button>)}</section></div>
}

// ---- Listening
type Player=ReturnType<typeof usePlayer>
const Keys=({p,size=24}:{p:Player;size?:number})=><div className="pt-keys"><button type="button" aria-label="이전" onClick={()=>p.step(-1)}><SkipBack aria-hidden size={20} fill="currentColor"/></button><PlayKey p={p} size={size}/><button type="button" aria-label="다음" onClick={()=>p.step(1)}><SkipForward aria-hidden size={20} fill="currentColor"/></button></div>
const artist=(p:Player)=>p.row?.parts.slice(0,2).join(' · ')
function RecordSleeve({p,k}:{p:Props;k:Player}){return <div className="pf-record"><div aria-hidden><i/><span><Sleeve seed={(k.row?.key||0)%4}/></span></div><section><span><small data-edit-label="label">{p.label}</small><b className="pt-name">{k.row!.name}</b><small>{artist(k)}</small></span><PlayKey p={k} size={22}/></section><Seek p={k}/></div>}
function Turntable({p,k}:{p:Props;k:Player}){return <div className="pf-table"><p><small>STEREO</small><small data-edit-label="label">{p.label}</small></p><div aria-hidden><i data-on={k.on||undefined}><span><ShowArt row={k.row!}/></span></i><svg viewBox="0 0 100 250" fill="none"><path d="M65 28V152L25 202" stroke="#231D18" strokeWidth="15"/><path d="M65 28V152L25 202" stroke="#B6AEA0" strokeWidth="9"/><circle cx="65" cy="33" r="27" fill="#24211F"/><circle cx="65" cy="33" r="21" fill="#98958D"/><circle cx="65" cy="33" r="14" fill="#484646"/><g transform="rotate(35 25 202)"><rect x="14" y="183" width="22" height="42" rx="4" fill="#242320"/><rect x="16" y="216" width="18" height="13" fill="#CC4C2E"/></g></svg></div><b className="pt-name">{k.row!.name}</b><small>{artist(k)}</small><Keys p={k}/></div>}
function Scenery({p,k}:{p:Props;k:Player}){return <div className="pf-scenery"><img src={aurora} alt="" draggable={false}/><div><small data-edit-label="label">{p.label}</small><b className="pt-name">{k.row!.name}</b><small>{artist(k)}</small><div className="pf-wave" aria-hidden><Wave seed={1+(k.row!.key%4)} b={k.pos/k.len||.04}/></div><Keys p={k}/></div></div>}
function WaveCard({p,k}:{p:Props;k:Player}){return <div className="pf-wavecard"><header><Pic pic={{photo:'scene',view:<ShowArt row={k.row!}/>}}/><span><small data-edit-label="label">{p.label}</small><b className="pt-name">{k.row!.name}</b><small>{artist(k)}</small></span></header><div className="pf-wave" aria-hidden><Wave seed={1+(k.row!.key%5)} b={Math.max(.12,k.pos/k.len)}/></div><footer><PlayKey p={k} size={19}/><Seek p={k}/></footer></div>}
function OnAirCard({p,k}:{p:Props;k:Player}){return <div className="pf-onair"><Title>{p.label}</Title><div className="pf-shot"><Pic pic={{photo:'scene',view:<Radio v={0}/>}}/><div><small>{artist(k)}</small><b className="pt-name">{k.row!.name}</b><Seek p={k}/></div><PlayKey p={k} size={18}/></div></div>}
const OnAir=(m:Model)=><div className="pf-onair"><Title>{m.label}</Title><div className="pf-shot"><Pic pic={m.p.part.view==='resume'?{photo:'scene',view:<Radio v={0}/>}:m.pic(m.i)}/><div><small>{said(m.row)}</small><Name m={m}/></div>{m.go&&<button type="button" className="pt-play" aria-label={m.row?.name+' 열기'} onClick={()=>m.go!(m.i)}><Play aria-hidden size={18} fill="currentColor"/></button>}</div></div>
function ScoreCard({p,k}:{p:Props;k:Player}){return <div className="pf-score"><div className="pf-shot"><Pic pic={{view:<Song v={0}/>,photo:'scene'}}/><div><small data-edit-label="label">{p.label}</small><b className="pt-name">{k.row!.name}</b></div></div><div className="pf-staff" aria-hidden><Staff notes={[2,4,6,8,5,4,2,3]}/></div><Seek p={k}/><Keys p={k}/></div>}
const decks={record:RecordSleeve,turntable:Turntable,scenery:Scenery,wave:WaveCard,onair:OnAirCard,score:ScoreCard}
function Listen({p,form}:{p:Props;form:keyof typeof decks}){const k=usePlayer(listFor(p),p.session),Deck=decks[form];return k.row?<Deck p={p} k={k}/>:null}

// ---- Maps
const spots:Record<string,[number,number][]>={pins:[[53,54],[22,26],[77,69],[27,77],[70,24],[44,84]],docks:[[19,35],[48,74],[82,38],[60,18],[30,60],[76,72]],prices:[[25,47],[74,50],[30,76],[62,20],[54,66],[82,80]]}
function MapForm({p,form}:{p:Props;form:'pins'|'docks'|'prices'}){
 const m=useRows(p),shownRows=m.rows.slice(0,form==='docks'?3:5),tag=(r:Row)=>sumOf(r)||r.parts.find(s=>/\d/.test(s)&&s.length<10)||r.name.split(' ').at(-1)!,far=m.row?.parts.find(s=>/^\d+(?:\.\d+)?\s*k?m$/.test(s))
 return <div className="pf-map" data-form={form}><div>{form==='pins'?<Atlas selected={-1} choose={()=>{}}/>:form==='docks'?<City/>:<Plan/>}<span className="pf-tag"><MapPin aria-hidden size={13}/><span data-edit-label="label">{m.label}</span></span>
  {shownRows.map((r,k)=><button type="button" key={r.key} aria-pressed={k===m.i} aria-label={r.name+' 위치'} style={{left:spots[form][k][0]+'%',top:spots[form][k][1]+'%'}} onClick={()=>m.pick(k)}>{form==='pins'?<><i aria-hidden>{k%2?<Trees size={17}/>:<MapPin size={17}/>}</i><b>{r.name}</b></>:form==='docks'?<><i aria-hidden>{/자전거|대여/.test(m.names.join())?<Bike size={15}/>:<MapPin size={15}/>}{tag(r)}</i></>:<i>{tag(r)}</i>}</button>)}</div>
  <section role="status"><div className="pf-line"><span><Name m={m}/><small>{form==='prices'?rest(m.row).at(-1):said(m.row)}</small></span>{far&&<em>{far}</em>}</div>{form==='docks'?<div className="pf-trio" role="group" aria-label={m.label}>{shownRows.map((r,k)=><button type="button" key={r.key} aria-pressed={k===m.i} onClick={()=>m.pick(k)}><b>{r.name}</b><small>{tag(r)}</small></button>)}</div>:form==='prices'?<div className="pf-pair">{(m.row?.parts||[]).slice(0,2).map((s,k)=><span key={k}><b>{s}</b></span>)}</div>:m.rows.length>1&&<button type="button" className="pf-row" data-card onClick={()=>m.pick(m.i+1)}><Pic pic={m.pic((m.i+1)%m.rows.length)}/><span><b>{m.rows[(m.i+1)%m.rows.length].name}</b><small>{said(m.rows[(m.i+1)%m.rows.length])}</small></span><ChevronRight aria-hidden size={18}/></button>}</section></div>
}
function Way({p}:{p:Props}){
 const m=useRows(p),[to]=useWord(p.session,'to',p.people?.[2]||p.people?.[0]||''),[first,...others]=m.row?.parts||[],open=p.open
 return <div className="pf-map" data-form="way"><div><NightMap path={0} stop={0}/><span className="pf-tag"><Navigation aria-hidden size={13}/><span data-edit-label="label">{m.label}</span></span></div><section role="status"><div className="pf-line"><span><Name m={m}/><small>{to?to+'까지':'도착할 곳을 정해 주세요'}</small></span><button type="button" className="pf-round" data-soft aria-label="다른 방법 보기" onClick={()=>m.pick(m.i+1)}><ChevronRight aria-hidden size={18}/></button></div><p><b>{first}</b><small>{others.join(' · ')}</small></p>{open&&<button type="button" className="pt-more" onClick={open}>{p.part.fields?.[0]==='택시'?'택시 고르기':'자세히 보기'}<ChevronRight aria-hidden size={14}/></button>}</section></div>
}

const drawings={film:Film,page:Page,covers:Covers,bento:Bento,planet:Planet,stars:Stars,snap:Snap,outfit:Outfit,sleeves:Sleeves,score:Score,banner:Banner,menu:Menu,tally:Tally,bubble:Bubble,seek:Asking,board:Board,course:Course,dish:Dish,brew:Brew,index:Index,folder:Folder,tints:Tints,arch:Arch,tabs:Tabs,night:Night,lesson:Lesson,cause:Cause,onair:OnAir} as Partial<Record<HomeForm,(m:Model)=>ReactNode>>
export function HomeFormBlock({form,...p}:Props&{form:HomeForm}){
 if(p.part.view==='tool')return <ToolHome key={form} p={p} form={form}/>
 if(p.part.view==='playing')return <Listen p={p} form={form as keyof typeof decks}/>
 if(form==='pins'||form==='docks'||form==='prices')return <MapForm p={p} form={form}/>
 const Own=({way:Way,floor:FloorPlan,lockers:Lockers,zones:Zones,trail:Trail,recorder:Recorder,arrived:Arrived,voucher:Voucher,pass:Pass} as Partial<Record<HomeForm,(q:{p:Props})=>ReactNode>>)[form]
 if(Own)return <Own p={p}/>
 const Drawn=drawings[form]
 return Drawn?<Browse key={form} draw={Drawn} p={p}/>:null
}
