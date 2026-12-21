import {useId,type ReactNode} from 'react'
import {ArrowUpRight,Check,ChevronLeft,ChevronRight,Coffee,Grid3X3,MapPin,Moon,Search,SlidersHorizontal,Star,Thermometer} from 'lucide-react'
import type {ExploreProps} from './ExploreTypes'
import {browseIndex} from './browse-data'
import {explorePlan} from './explore-config'
import coast from './assets/scene3.webp'
import train from './assets/scene1.webp'
import desert from './assets/scene2.webp'
import village from './assets/scene0.webp'
import c0 from './assets/clay0.webp'
import c1 from './assets/clay1.webp'
import c2 from './assets/clay2.webp'
import c3 from './assets/clay3.webp'
import b0 from './assets/book0.webp'
import b1 from './assets/book1.webp'
import b2 from './assets/book2.webp'
import b3 from './assets/book3.webp'
import g0 from './assets/green0.webp'
import g1 from './assets/green1.webp'
import g3 from './assets/green3.webp'
import t0 from './assets/glass0.webp'
import t2 from './assets/glass2.webp'
import t3 from './assets/glass3.webp'
import t4 from './assets/glass4.webp'
import t6 from './assets/glass6.webp'
import t7 from './assets/glass7.webp'
import n0 from './apps/night/art0.webp'
import n1 from './apps/night/art1.webp'
import n2 from './apps/night/art2.webp'
import n3 from './apps/night/art3.webp'
import {Levels,Sleeve} from './apps/audio/graphics'
import {Garden} from './apps/garden/vectors'
import {Bundle,Wheel,Spool} from './apps/dye/art'
import {Cloth} from './apps/closet/fabric'
import {Print as Cliff} from './apps/boulder/wall'
import {Envelope} from './apps/post/art'
import {Poster,prints} from './apps/press/press'
import {Art as Planet} from './apps/orbit/sky'
import {Art as Choir} from './apps/choir/Art'
import {Art as Loop} from './apps/loop/Art'
import {Flower} from './apps/bouquet/Flower'
import './explore-studio.css'

const imgs:Record<string,string[]>={sign:[coast,train,desert,village,desert,village],clay:[c1,c0,c3,c2,c0,c3],book:[b0,b1,b2,b3,b0,b2],garden:[g1,g0,g3,g1,g3,g0],tide:[t2,t4,t6,t0,t3,t7],night:[n0,n2,n3,n1,n3,n2],post:[b1,n1,b0,b2,g1,n3],audio:[n3,t4,b3,n1,g0,b1]}
const paints=['#223f6f','#c28b49','#69856d','#ce7e7b','#626266','#df863b']
const inks=['#eb5b27','#202966','#91336f','#262329','#187673','#1a68b6']
const vinyl=['#ef6635','#f2b5d4','#e4ce8d','#5793d4','#e36350','#a780ed']
const tracks=[4,3,6]
const strips=['#92b7de','#4a627b','#f5e7d5','#eee1ce','#cad0d1','#6a3c2c']
const idx=[0,1,2,3,4,5]
const arr=(n:number)=>Array.from({length:n},(_,i)=>i)
const num=(i:number)=>String(i+1).padStart(2,'0')
const photo=(src:string)=><img alt="" src={src} className="es-photo"/>

function wave(seed:number,thick=false){
 const count=thick?39:81
 return <svg className="es-wave" viewBox="0 0 320 90" preserveAspectRatio="none" aria-hidden="true">
 {arr(count).map(n=>{const h=3+Math.abs(Math.sin(n*1.576+seed)*Math.cos(n*.6632+seed)*Math.cos(n*.113-seed))*80
 return <rect key={n} x={(n+.18)*320/count} width={320*.63/count} height={h} y={45-h/2} rx="1.5" fill="currentColor" opacity={n/count<.66?1:.39}/>})}
 </svg>
}
function score(seed:number){
 return <svg viewBox="0 0 320 115" preserveAspectRatio="xMidYMid slice" aria-hidden="true" className="es-score">
 {arr(5).map(n=><path key={n} d={'M0 '+(39+n*10)+'h320'} stroke="currentColor" strokeOpacity=".38"/>)}
 <path d="M12 32v55M16 39v40M154 39v40M309 39v40M314 39v40" stroke="currentColor" fill="none"/>
 {arr(12).map(n=>{const y=79-5*([0,2,4,6,5,3,1,4,2,1,0,0,5,3][n+seed%3])
 return <g key={n} transform={'translate('+(31+n*23+(n>5?6:0))+' '+y+')'} fill="currentColor">
 <ellipse rx="6.4" ry="4.6" transform="rotate(-22)"/><path stroke="currentColor" strokeWidth="1.6" d="M5 -1v-27"/>
 {n%2===1&&n<7?<path d="M5 -28l9 6v4l-9-6Z"/>:null}
 </g>})}
 </svg>
}
function Sky({i}:{i:number}){
 const id='planet'+useId().replace(/[^a-zA-Z0-9-]/g,'')
 const stars=i===1?[[38,34],[133,26],[105,80],[93,88],[79,93],[128,138],[44,139],[38,34],[79,93],[105,80],[133,26]]:[[14,93],[49,78],[76,69],[94,47],[144,41],[150,93],[101,104],[94,47]]
 const radius=[43,0,53,58,0,56][i]
 return <svg className="es-object" aria-hidden="true" viewBox="-65 -30 300 230" preserveAspectRatio="xMidYMid slice">
 <defs><radialGradient id={id} fx=".24" fy=".24" cx=".26" cy=".24" r=".8"><stop stopColor="#fff5d8"/><stop offset=".65" stopColor={i%3===0?'#d49165':'#a9bcca'}/><stop offset="1" stopColor="#4a4760"/></radialGradient>
 <clipPath id={id+'ball'}><circle r={radius}/></clipPath></defs>
 <rect x="-100" y="-70" width="380" height="300" fill="#10182f"/>
 {arr(118).map(n=><circle key={n} fill={n%3?'#ede4d3':'#88b9ee'} opacity={.16+(n%9)/13} cx={Math.sin(n*3243)*147+85} cy={Math.cos(n*29.242)*117+85} r={n%7===0?1.1:.55}/>)}
 {i%3===1?<><polyline points={stars.join(' ')} fill="none" stroke="#9bbce4" strokeWidth="1" opacity=".75"/>
 {stars.map(([x,y],k)=><g key={k} transform={'translate('+x+' '+y+')'}><circle r="9" fill="#bedfff" opacity=".09"/><circle r={k>6?1.3:2.8} fill="#ffe9a8"/>{k%3===1&&<path d="M0 -12L1 -1L10 0L1 1L0 12L-1 1L-10 0L-1 -1Z" fill="#fff7e3"/>}</g>)}</>:<g transform={'translate(85 85) rotate('+(i?-14:-22)+')'}>
 {i===0&&<ellipse rx="90" ry="17" fill="none" stroke="#ce9a7a" strokeWidth="14"/>}
 <circle r={radius} fill={'url(#'+id+')'}/>
 <g clipPath={'url(#'+id+'ball)'}>{i%3===0?arr(16).map(k=><path key={k} d={'M-64 '+(k*7-53)+'q60 12 128 0'} fill="none" stroke={k%2?'#f8d2a8':'#8d443d'} strokeOpacity=".45" strokeWidth={k%3?5:2}/>):arr(32).map(k=><circle key={k} cx={Math.sin(k*3.83)*47} cy={Math.cos(k*5.9)*51} fill="#142545" r={k%7+1} opacity=".15"/>)}
 {i===2&&<ellipse cx="-32" rx="35" ry="61" fill="#10182f" opacity=".9"/>}</g>
 {i===0&&<><path d="M-90 0A90 17 0 0 0 90 0" stroke="#e8cba2" fill="none" strokeWidth="14"/><path d="M-96 0A96 19 0 0 0 96 0" stroke="#876350" strokeWidth="2" fill="none"/></>}
 </g>}</svg>
}
export function studioPicture(app:string,n:number,_v:number):ReactNode | null{
 if(n<0||n>=6)return null
 if(app==='book')return <span className="es-book-art" style={{backgroundImage:'url('+imgs.book[n]+')'}}><b>{browseIndex(app).items[n].name}</b></span>
 if(app==='garden'&&n>2)return <img className="es-photo" src={imgs[app][n]} alt="" style={{objectPosition:'right center',filter:'saturate(.85) contrast(1.06)'}}/>
 if(imgs[app])return photo(imgs[app][n])
 if(app==='orbit')return n%3===0?<span className="es-world"><Planet id={n===0?0:1}/></span>:<Sky i={n}/>
 if(app==='choir')return <span className="es-sheet" style={{background:['#fdefd7','#e2efd7','#f6dee4'][n%3]}}>{score(n)}</span>
 if(app==='vinyl'&&_v===1){
  const color=['#bd4229','#1f4891','#563775','#267466','#a03d74','#272432'][n]
  return <span className="es-gallery-cover" style={{backgroundColor:color}}>
   <b>{browseIndex(app).items[n].name}</b><em>{['SLOW SIDE','INDIE','N°03','BLUE CLUB','SUNSET','CONCERTO'][n]}</em>
   <svg viewBox="0 0 200 200" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    {n===0?<><circle fill="#ffd889" cx="139" cy="96" r="42"/><path fill="#223b61" d="M0 110H200V200H0Z"/>{arr(9).map(k=><path key={k} d={'M0 '+(118+k*10)+'l190 -8'} stroke="#a3d5dc" strokeWidth={k+2}/>)}</>
    :n===1?<><circle cx="58" cy="102" r="43" fill="#f5c279"/>{arr(13).map(k=><path key={k} d={'M-5 '+(135+k*7)+'q83 -56 146 -15t90 -9'} fill="none" stroke="#ffcad5" strokeWidth="2"/>)}</>
    :n===2?<g fill="#eeadbf"><circle cx="111" cy="112" r="56"/><circle cx="87" cy="90" r="55" fill={color}/>{arr(11).map(k=><circle key={k} cx={Math.cos(k*15)*87+100} cy={Math.sin(k*4.3)*55+108} r={k%3+1}/>)}</g>
    :n===3?<g transform="translate(103 109)">{arr(14).map(k=><ellipse key={k} rx="16" ry="41" cy="-43" fill={k%2?'#8fb6e7':'#95e0d5'} transform={'rotate('+k*360/14+')'}/>)}<circle r="31" fill="#183d75"/></g>
    :n===4?<g transform="translate(100 116) rotate(32)">{arr(10).map(k=><ellipse key={k} cx={k*9-43} rx="28" ry="65" fill="none" stroke="#ffc297" strokeWidth="6"/>)}</g>
    :<g>{arr(13).map(k=><path key={k} d={'M'+(20*k-32)+' 71l74 150'} stroke={['#f9ce57','#eb724f','#7e9ec2'][k%3]} strokeWidth="10"/>)}</g>}
   </svg>
  </span>
 }
 if(app==='vinyl')return <span className="es-disc" style={{backgroundColor:vinyl[n]}}><i/><b/></span>
 if(app==='dye')return <span className="es-fabric" style={{backgroundColor:paints[n]}}/>
 if(app==='press')return <span className="es-print" style={{backgroundColor:inks[n],color:['#fff2dd','#c6dfef','#ffc3aa','#f4dfb3','#f3c543','#fff7d1'][n]}}>
 {n===3?<b>活</b>:n%3===0?<svg viewBox="0 0 200 200" aria-hidden="true"><circle cx="96" cy="116" r="62" fill="currentColor"/><path d="M91 64Q80 3 18 28Q32 68 91 64M106 61Q157 60 173 11Q117 10 106 61" fill="#1b3b2e"/></svg>:n%3===1?<b>{n===1?'詩':'記'}</b>:<svg viewBox="0 0 200 200"><path d="M15 46H185V167H15ZM15 46L100 113L185 46" fill="none" stroke="currentColor" strokeWidth="7"/><circle cx="100" cy="113" r="19" fill="currentColor"/></svg>}</span>
 if(app==='loop')return <span className="es-pulse">{arr(tracks[n%3]).map(k=><i key={k}/>)}</span>
 if(app==='bouquet'&&(n===1||n===4))return <span className="es-bloom"><Flower kind={n===1?1:3} mode={1}/></span>
 if(app==='closet'&&n<2)return <span className="es-cloth-icon"><Cloth n={n?4:0}/></span>
 if(app==='closet')return <svg className="es-object" viewBox="0 0 180 180" aria-hidden="true">
 <rect width="180" height="180" fill={n%2?'#eceae6':'#e9e3da'}/>
 <g fill={strips[n]} stroke="#2224" strokeWidth="1.1" strokeLinejoin="round">
 {n%3===0?<><path d="M68 23Q90 34 112 23L138 35L167 80L141 96L127 76L132 157Q88 161 48 157L53 76L39 96L13 80L42 35Z"/><path d="M68 23l-5 27 27-8 27 8-5-27L90 42Z" fill="#ffffff55"/><path d="M90 42V157"/>{arr(6).map(i=><circle key={i} cx="92" cy={52+i*18} r="2" fill="white"/>)}</>:n%3===1?<><path d="M48 21H132L139 155H97L90 72L83 155H41Z"/><path d="M48 31H132M90 31V70M48 54L71 31M132 54L109 31" fill="none"/></>:<><path d="M26 62Q52 73 69 55L87 65L114 88L150 99Q166 105 163 120Q86 136 21 119Z"/><path d="M20 113Q82 122 164 111V126Q99 136 20 124Z" fill="#fffaf3"/><path d="M89 67L75 83M98 75L83 90M107 82L92 97" stroke="#fff" strokeWidth="5"/></>}
 </g></svg>
 if(app==='boulder')return <svg className="es-object" viewBox="0 0 320 230" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
 <rect width="320" height="230" fill="#343d43"/><path d="M0 0H233L128 191 0 215Z" fill="#4e595e"/><path d="M170 0L214 105L320 61V0Z" fill="#647178"/>
 {arr(154).map(i=><circle key={i} cx={i%14*24+5} cy={Math.floor(i/14)*23+5} r="1.5" fill="#232628"/>)}
 {arr(21).map(i=><g key={i} transform={'translate('+(i%5*62+32+Math.sin(i*2)*17)+' '+(212-i*9.85)+') rotate('+(Math.sin(i+1)*65)+') scale('+(i%3===0?1.04:.81)+')'}>
 <path d="M-13 9Q-21 -1 -6 -7T18 2T-13 9" fill="#131e24" transform="translate(1 4)"/>
 <path d="M-13 9Q-21 -1 -6 -7T18 2T-13 9" fill={i%3===0?['#f6d437','#b1de7a','#8faaff','#bd97ee','#6fd396','#ff8f5f'][n]:'#8d9a9d'}/>
 <path d="M-10 -1Q-3 -8 7 -6" stroke="#fff8" strokeWidth="2" fill="none"/><circle r="2" fill="#1c2527"/>
 </g>)}
 </svg>
 return null
}

const guide:Record<string,string>={
 clay:'유약이나 소성 기록 찾기',audio:'장소와 소리로 검색',book:'책 제목, 장르로 찾기',garden:'식물 이름이나 종류 검색',dye:'염료, 색 이름 찾기',press:'작업명으로 찾기',orbit:'관측할 천체 찾기',tide:'유리 조각, 해변, 작품 검색',night:'잠들 때 듣고 싶은 소리',closet:'옷 이름이나 종류 검색',boulder:'벽 종류, 홀드 색으로 찾기',post:'편지 제목 검색',vinyl:'앨범명, 장르 검색',bouquet:'꽃 이름 검색',choir:'곡명, 성부, 합주 일정 찾기',podcast:'에피소드나 주제 찾기',pour:'원산지, 향미로 찾기',sign:'사진 주제와 구도 찾기',lens:'새소리나 깃털로 찾기',loop:'박자 또는 연습곡 이름 찾기'
}
const clue:Record<string,string[]>={clay:['비취','소성','백자토'],audio:['저녁','바람','피아노'],book:['여름','동네','판화'],garden:['몬스테라','바질','선인장'],dye:['쪽','황토','홍화'],press:['과일','겨울','바다'],orbit:['토성','오리온','달'],tide:['코발트','협재','노을빛'],night:['밤바다','빗소리','피아노'],closet:['셔츠','데님','스니커즈'],boulder:['노랑','초록','루프'],post:['내년','여름','여행'],vinyl:['Late','오후','겨울'],bouquet:['장미','금잔화','연보라'],choir:['봄','소프라노','합주'],podcast:['기차','재즈','취미'],pour:['꿀','아몬드','산딸기'],sign:['삼분할','풍경','방향'],lens:['노랑','울음','산책길'],loop:['발라드','왈츠','스윙']}
const topics=['clay','audio','book','garden','dye','press','orbit','tide','night','closet','boulder','post','vinyl','bouquet','choir','podcast','pour','sign','lens','loop']
export function ExploreStudio(p:ExploreProps){
 const {app,v,items,cats,set,data,open,category,find,filter,star}=p
 const list=idx.slice(0,3),name=(i:number)=>items[i].name,cat=(i:number)=>items[i].cat
 const key='es_'+app+v
 const selected=(fallback:number)=>data[key]??fallback
 const choose=(i:number)=>set({[key]:i})
 const pic=(i:number)=>studioPicture(app,i,v)??p.media(i)
 const {facts,tool,action}=explorePlan(app,v)
 const heights=app==='loop'?facts.map(s=>parseInt(s,10)):[]
 const toolAction=(i:number)=>{
  const tick=tool==='tick'||tool==='board',pair=tool==='pair'
  const ids:number[]=pair?data.dockPair??[0,1]:tick?data.dockDone??[]:data.dockIds??[0,1,2]
  const selected=ids.includes(i)
  const side=data.dockSide??1
  const toggle=()=>pair?set(selected?{dockSide:ids.indexOf(i)}:{dockPair:ids.map((n,k)=>k===side?i:n)}):set({[tick?'dockDone':'dockIds']:selected?ids.filter(k=>k!==i):[...ids,i]})
  const title=pair?selected?(ids.indexOf(i)?'오른쪽':'왼쪽')+' 비교 대상':'비교 대상에 넣기':tick?action+(selected?' 취소':' 표시'):action+(selected?'에서 빼기':'에 추가')
  return <button className="es-tool" aria-pressed={selected} aria-label={name(i)+' '+title} onClick={toggle}>{selected?<Check size={15}/>:<span>＋</span>}{title}</button>
 }
 const page=(...blocks:ReactNode[])=><div className={'es-page es-'+app+' es-v'+v}>{blocks.map((b,k)=><div className="es-block" key={k}>{b}</div>)}</div>
 const heading=(title:string,meta='',action?:()=>void)=><div className="es-heading"><strong>{title}</strong>{action?<button onClick={action}>{meta}<ChevronRight size={15}/></button>:meta&&<small>{meta}</small>}</div>
 const legend=(caption:string)=><div className="es-legend">{caption}</div>
 const sub=(t:string,s='')=><div className="es-sub">{s&&legend(s)}<strong>{t}</strong></div>
 const search=(kind='',hint=guide[app])=><button className={'es-search es-'+kind} data-nb="open" aria-label={p.object+' 검색 열기'} onClick={()=>find()}><Search size={kind==='icon'?22:19}/>{kind!=='icon'&&<><span>{hint}</span>{kind!=='line'&&<ArrowUpRight size={16}/>}</>}</button>
 const split=(text:string,hint='')=><div className="es-split">{sub(text,hint)}{search('icon')}</div>
 const refine=(hint=guide[app])=><div className="es-two">{search('plain',hint)}<button className="es-adjust" aria-label="조건으로 찾기" onClick={filter}><SlidersHorizontal size={19}/></button></div>
 const hit=(i:number,body:ReactNode,cls='')=><button key={i} data-nb="featured" aria-label={name(i)+' 열기'} onClick={()=>open(i)} className={'es-hit '+cls}>{body}</button>
 const row=(ids:number[],kind='',desc?:string[])=> <div className={'es-rows es-'+kind}>{ids.map((i,k)=><div key={i}>{hit(i,<>{kind==='numbers'?<em>{num(k)}</em>:kind==='sound'?<i>{wave(i,true)}</i>:kind==='cloth'?<i style={{background:paints[i]}}/>:kind!=='thin'?<i>{pic(i)}</i>:null}<span><b>{name(i)}</b><small>{desc?.[k]||facts[i]||cat(i)}</small></span></>)}{star(i)}</div>)}</div>
 const collection=(ids:number[],kind='')=><div className={'es-collection es-'+kind}>{ids.map(i=>hit(i,<><i>{pic(i)}</i><strong>{name(i)}</strong><small>{cat(i)}</small></>))}</div>
 const series=(ids:number[],kind='')=><div className={'es-series es-'+kind}>{ids.map(i=>hit(i,<><i>{pic(i)}</i><b>{name(i)}</b></>))}</div>
 const tags=(kind='',words=clue[app])=><div className={'es-tags es-'+kind}>{words.map((w,i)=><button key={i} onClick={()=>find(w)}>{kind==='keyword'?'# ':''}{w}{kind==='arrow'&&<ArrowUpRight size={15}/>}</button>)}</div>
 const folders=(kind='')=><div className={'es-topics es-'+kind}>{list.map(i=><button key={i} onClick={()=>category(i)}>{kind==='visual'?<i>{pic(i)}</i>:kind==='ordered'?<em>{num(i)}</em>:null}<span>{cats[i]}</span>{kind==='ordered'&&<ArrowUpRight size={16}/>}</button>)}</div>
 const header=(i:number,hint='')=><div className="es-heading es-featured">{hit(i,<><small>{hint||cat(i)}</small><b>{name(i)}</b></>)}{star(i)}</div>
 const banner=(i:number,size='',caption='')=><div className={'es-banner es-'+size}>{hit(i,<>{pic(i)}<span className="es-shadow"><small>{caption||cat(i)}</small><strong>{name(i)}</strong><ArrowUpRight size={23}/></span></>)}{star(i)}</div>
 const switcher=(ids:number[],k:number,fn=choose)=><div className="es-switcher">{ids.map(i=><button key={i} onClick={()=>fn(i)} aria-pressed={k===i}>{name(i)}</button>)}</div>
 const step=(i:number,ids=idx)=><div className="es-step"><button onClick={()=>choose(ids[(ids.indexOf(i)+ids.length-1)%ids.length])} aria-label="이전 항목"><ChevronLeft size={21}/></button>{hit(i,<>{name(i)}<ArrowUpRight size={17}/></>)}<button onClick={()=>choose(ids[(ids.indexOf(i)+1)%ids.length])} aria-label="다음 항목"><ChevronRight size={21}/></button></div>
 const mosaic=(ids:number[])=><div className="es-mosaic">{ids.map(i=>hit(i,<>{pic(i)}<span>{name(i)}</span></>))}</div>
 const stage=(i:number,kind:string,body:ReactNode=pic(i))=>hit(i,body,'es-stage es-'+kind)
 const swatches=(palette:string[],i:number,cb=choose)=><div className="es-swatches">{palette.map((color,n)=><button onClick={()=>cb(n)} key={n} aria-pressed={i===n} aria-label={name(n)}><i style={{background:color}}/></button>)}</div>
 const dial=(i:number,labels:string[])=> <div className="es-dial"><div>{arr(51).map(k=><i key={k} className={k===i*10?'es-needle':''}/>)}</div><div>{labels.map((l,k)=><button key={k} aria-pressed={i===k} onClick={()=>choose(k)}>{l}</button>)}</div></div>
 if(p.mode==='discover'){
  const a=topics.indexOf(app)
  const caption=({clay:'재료와 공정',audio:'소리가 있는 곳',book:'서가 둘러보기',garden:'식물 분류',dye:'천연 염료 견본',press:'인쇄물 형식',orbit:'천체 분류',tide:'색으로 기억한 순간',night:'잠드는 소리',closet:'옷의 종류',boulder:'벽 기울기',post:'어느 편지함을 볼까요?',vinyl:'장르 탐색',bouquet:'꽃 고르기',choir:'연습 자료',podcast:'방송 주제',pour:'원두 산지',sign:'사진 분류',lens:'기억나는 단서',loop:'박자 찾기'} as Record<string,string>)[app]
  const k=(a+v)%4
  return page(heading(caption),app==='tide'?v===0?<div className="es-tidal">{[3,0,2,5].map(i=><button key={i} onClick={()=>find(name(i))}>{pic(i)}<b>{['파랑','','노을','비취','','밤'][i]}</b></button>)}</div>:v===1?series([0,3,2],'mini'):folders('visual')
   :app==='dye'?swatches(paints,-1,n=>find(name(n))):app==='loop'?<div className="es-tempos">{list.map(i=><button key={i} onClick={()=>category(i)}>{pic(i)}{cats[i]}</button>)}</div>
   :app==='audio'||app==='choir'?<div className="es-freq">{list.map(i=><button key={i} onClick={()=>category(i)}>{app==='choir'?score(i):wave(i,true)}{cats[i]}</button>)}</div>
   :k===0?folders('visual'):k===1?tags('arrow'):k===2?series(list,'mini'):folders('ordered'))
 }
 if(app==='tide'){
  if(v===0)return page(refine('색, 해변, 작품으로 찾기'),
   <div className="es-shore">
    {hit(3,<>{photo(t0)}<i><MapPin size={14}/>협재해변</i><span><small>오늘의 발견</small><strong>파도에 닳은 비취</strong><ArrowUpRight size={22}/></span></>)}
    {star(3)}
   </div>,
   heading('모아 둔 순간','색으로 찾기',()=>category(0)),
   <div className="es-glass-grid">{[0,4,2].map(i=>hit(i,<>{pic(i)}<b>{name(i)}</b></>))}</div>,
   heading('산책한 해변'),row([1,4]))
  if(v===1){
   const ids=[0,3,4,2,5,1],i=selected(0),hues=['#1a42a7','#4584a4','#ef9839','#65ac96','#e4be79','#20334d']
   return page(<div className="es-index">{legend('SEA GLASS   /   '+num(ids.indexOf(i))+'    —    06')}{search('icon')}</div>,
    <div className="es-swatch-slide" style={{color:hues[i]}}>
     {stage(i,'slab')}<div>{hit(i,<><b>{name(i)}</b><ArrowUpRight/></>)}{star(i)}</div>
     <span>{facts[i]}<em>{hues[i].toUpperCase()}</em></span></div>,
    <div className="es-swatch-panel"><div className="es-heading"><strong>다른 색 찾기</strong>{toolAction(i)}</div>{swatches(ids.map(j=>hues[j]),ids.indexOf(i),k=>choose(ids[k]))}</div>,
    folders('ordered'))
  }
  const i=selected(2)
  return page(<div className="es-glow">{legend(i===2?'SUNSET   ·   18:42':'MIDNIGHT   ·   23:10')}{hit(i,<strong>{name(i)}</strong>)}
   {stage(i,'round')}{switcher([2,5],i)}</div>,search('round','유리 작품과 재료 찾기'),
   heading('바다가 남긴 재료','모두 보기',()=>category(0)),row([3,0]))
 }
 if(app==='clay'){
  if(v===0)return page(search('line'),heading('유약 노트','최근 기록'),banner(0,'tall',facts[0]),series([2,3,4]),folders())
  if(v===1){const i=selected(1)
   return page(split('소성 기록','KILN  /  02'),<div className="es-kiln">{hit(i,<><Thermometer size={19}/><strong>{Number(facts[i].replace(/\D/g,'')).toLocaleString('ko-KR')}<em>°C</em></strong><ArrowUpRight/></>)}
    <svg viewBox="0 0 310 120" aria-hidden="true">{arr(5).map(k=><path key={k} d={'M0 '+(k*25+12)+'H310'} stroke="currentColor" strokeOpacity=".15" strokeDasharray="3 3"/>)}
    <path d={i===1?'M2 108L70 84L93 83L145 29L175 12L200 12Q224 77 308 107':'M2 108L80 77L130 74L162 43H202Q226 72 308 103'} stroke="#ea783f" fill="none" strokeWidth="3"/></svg>{switcher([1,4],i)}</div>,
    heading('재료별 실험'),mosaic([0,2,3]),row([5]))}
  return page(sub('여섯 가지 시편','MATERIAL INDEX'),series([0,3,2],'big'),refine('재료 또는 실험명'),collection([4,5,1,2]))
 }
 if(app==='audio'){
  const i=selected(v)
  if(!v)return page(split('녹음 보관함','FIELD   /   06'),<div className="es-levels"><Levels/><Levels right/></div>,<div className="es-monitor">{legend('STEREO    ·    48 kHz')}{stage(i,'bars',wave(i))}<div><span>00:00</span><span>{facts[i].split(' · ')[1]}</span></div>{step(i)}</div>,folders(),<div className="es-heading"><strong>자주 찾는 소리</strong>{toolAction(i)}</div>,row([3,2,5],'sound'))
  if(v===1)return page(<div className="es-horizon">{photo(t4)}{search('float','산책길의 소리 검색')}{hit(1,<>{wave(1)}<span>파도와 바람 <ArrowUpRight size={17}/></span></>)}</div>,heading('장소별 산책','03'),folders('visual'),row([0,4],'sound'))
  return page(sub('창가에서 들은 소리'),stage(2,'sleeve',<><span className="es-disc"><i/><b/></span><Sleeve seed={2}/></>),search('line'),row([2,5,0,4],'sound',[2,5,0,4].map(j=>facts[j])))
 }
 if(app==='book'){
  if(!v)return page(search('line'),legend('EDITOR’S PICK    01 / 06'),<div className="es-binder">{stage(0,'hardback')}<div><p>파도가 머무는<br/>계절의 끝에서.</p>{hit(0,<>책 살펴보기<ArrowUpRight size={16}/></>)}</div></div>,heading('다음에 읽을 책'),series([1,2,3],'books'),folders())
  if(v===1)return page(split('서가 탐색'),folders('ordered'),heading('읽고 싶은 이야기'),collection([1,3,2,0],'folio'))
  const i=selected(3)
  return page(<div className="es-stack">{idx.map(k=>hit(k,<><em>{num(k)}</em><b>{name(k)}</b><small>{cat(k)}</small></>))}</div>,refine('한 권의 책 찾기'),header(i,'책장에 남긴 문장'),banner(i,'short'))
 }
 if(app==='garden'){
  if(!v)return page(split('온실 현황','GREENHOUSE  /  A'),<div className="es-plant">{photo(g3)}<span>평균 온도<strong>23.6°</strong></span><span>상대 습도<strong>64%</strong></span></div>,folders(),heading('식물별 상태'),row([0,1,2,3],'',['새잎 · 23.4°','향기 · 22.8°','햇빛 · 24.1°','물주기 · 23.7°']))
  if(v===1)return page(<div className="es-horizon">{photo(g0)}{search('float','온실 일기에서 검색')}{hit(0,<span>새잎이 자란 아침 <ArrowUpRight/></span>)}</div>,heading('이 계절의 잎사귀'),collection([0,1,4,3]))
  return page(refine(),<div className="es-greenhouse"><Garden selected={selected(0)}/>{['관엽','허브','다육'].map((label,k)=><button key={k} onClick={()=>category(k)}>{label}<ArrowUpRight size={14}/></button>)}</div>,heading('식물 세부 기록'),row([0,1,2,3]),folders('ordered'))
 }
 if(app==='dye'){
  const i=selected(v)
  if(!v)return page(search('line'),stage(i,'swatchfan',<Bundle colors={paints.map((_,k)=>paints[(i+6-k)%6])}/>),header(i,'천연 염료 견본'),swatches(paints,i),folders(),row([0,2,3],'cloth'))
  if(v===1){
   const shades=paints.flatMap((hex,j)=>[.75,1,1.34].map((m,k)=>({txt:name(j)+' '+['진한색','원색','연한색'][k],h:'#'+[1,3,5].map(n=>Math.min(255,Math.round(parseInt(hex.slice(n,n+2),16)*m)).toString(16).padStart(2,'0')).join('')})))
   const c=data.esShade??4
   return page(split('염료색 찾기'),<div className="es-hue"><Wheel shades={shades} selected={c} onSelect={k=>set({[key]:Math.floor(k/3),esShade:k})}/>{hit(i,<><b>{name(i)}</b><small>{shades[c].h.toUpperCase()}</small></>)}</div>,heading('염료별 배합'),row([i,(i+2)%6,(i+1)%6],'cloth'))
  }
  return page(refine(),stage(i,'spool',<Spool hex={paints[i]} duration={22+i*3}/>),<div className="es-heading">{hit(i,<b>{name(i)}</b>)}{toolAction(i)}</div>,swatches(paints,i),row([2,5,3,0],'cloth'))
 }
 if(app==='press'){
  if(!v)return page(search('line'),<div className="es-hanging">{stage(0,'printstage',<Poster value={{...prints[0],text:name(0)}}/>)}</div>,heading('다른 인쇄물'),series([2,1,3],'mini'),folders())
  if(v===1)return page(search('line'),<div className="es-galley">{stage(2,'printstage',<Poster value={{...prints[1],text:name(2)}}/>)}</div>,<div className="es-reg">{idx.map(i=>hit(i,<><span>{num(i)}</span><i>{pic(i)}</i><b>{name(i)}</b><ArrowUpRight size={15}/></>))}</div>,folders())
  return page(<div className="es-bold">{hit(3,<>활자의<br/>방<span>↗</span></>)}{search('solid','작업명으로 찾아보기')}</div>,heading('인쇄 목록','06'),row([0,1,5],'numbers'))
 }
 if(app==='orbit'){
  const i=selected(v)
  if(!v)return page(search('round'),stage(i,'space'),step(i),folders(),heading('달의 모양'),row([2,5]))
  if(v===1)return page(<div className="es-skymap">{stage(i,'full')}{search('float','밤하늘 검색')}{hit(i,<>{name(i)}<ArrowUpRight size={20}/></>,'es-maplabel')}</div>,switcher([1,4],i),row([0,3]))
  return page(split('관측 수첩','OBSERVATION LOG'),<div className="es-lunar">{[2,5].map(j=>hit(j,<>{pic(j)}<b>{name(j)}</b></>))}</div>,folders('ordered'),row([1,0],'numbers'))
 }
 if(app==='night'){
  const i=selected(v)
  if(!v)return page(<div className="es-horizon es-nightscape">{photo(n0)}{search('float','편안한 소리 검색')}{hit(0,<span><Moon size={19}/>잔잔한 밤바다<ArrowUpRight size={19}/></span>)}</div>,heading('자연의 소리'),row([1,3,4],'sound'))
  if(v===1)return page(split('오늘 밤의 주파수'),stage(i,'sound-wave',wave(i)),dial(i,['01','02','03','04','05','06']),header(i,'고요한 시간'),folders(),row([3,1,5],'sound'))
  return page(stage(i,'arch'),step(i),refine('잠들기 전 듣고 싶은 소리'),heading('저녁의 풍경'),series([3,4,5]))
 }

 if(app==='closet'){
  if(!v)return page(sub('나의 옷장','WARDROBE   /   06'),refine(),folders(),collection([0,1,2,3,4,5],'wardrobe'))
  if(v===1){
   const top=selected(0),bottom=data.esFit??1
   return page(split('오늘 입을 조합'),<div className="es-look">{[top,bottom].map((item,k)=><div key={k}>{stage(item,'lookitem')}{switcher(k?[1,4]:[0,3],item,k?m=>set({esFit:m}):choose)}</div>)}</div>,heading('마지막 한 켤레'),row([2,5]))
  }
  return page(search('round','입었던 옷을 찾아보세요'),heading('이번 주 옷장','6월 셋째 주'),<div className="es-week">{idx.map(i=>hit(i,<span><small>{'월화수목금토'[i]}</small><b>{i+16}</b>{pic(i)}</span>))}</div>,header(0,'16일 · 월요일'),mosaic([0,4,2]),folders())
 }
 if(app==='boulder'){
  const i=selected(v)
  if(!v)return page(<div className="es-wall">{stage(i,'wallmap')}{search('float','문제나 홀드 색상 검색')}{hit(i,<span>{name(i)}<ArrowUpRight size={19}/></span>,'es-wallname')}</div>,swatches(['#f6d437','#b1de7a','#8faaff','#bd97ee','#6fd396','#ff8f5f'],i),<div className="es-heading">{legend(facts[i])}{toolAction(i)}</div>,folders('ordered'))
  if(v===1)return page(split('벽 고르기','ROUTE BOOK   /   06'),<div className="es-slabs">{list.map(k=><button key={k} onClick={()=>category(k)}><svg viewBox="0 0 60 64" aria-hidden="true"><path d={['M10 56L41 4H53V56Z','M25 56V4H53V56Z','M37 56L8 4H53V56Z'][k]} fill="currentColor"/><path d="M3 59H57" stroke="currentColor" strokeWidth="2"/></svg>{cats[k]}</button>)}</div>,heading('오늘 올라 볼 문제'),banner(1,'short','수직벽'),row([4,2]))
  return page(<div className="es-route">{legend('PROBLEMS   /   06')}{hit(2,<>파란<br/>루프<ArrowUpRight/></>)}{stage(2,'route-poster',<Cliff/>)}</div>,refine(),row([0,1,3,4],'numbers'))
 }
 if(app==='post'){
  if(!v)return page(search('line'),<div className="es-greeting">{legend('TO.   1년 뒤의 나')}{hit(0,<b>{name(0)}</b>)}{stage(0,'coral',<Envelope/>)}</div>,folders(),heading('함께 담은 안부'),row([1,4],'thin'))
  if(v===1)return page(<div className="es-postsky">{photo(n3)}{search('float','별의 편지함 검색')}<div>{[0,2,4].map(i=>hit(i,<><Star size={16} fill="#ffde95"/>{name(i)}</>))}</div></div>,heading('다가오는 편지'),row([3,0],'numbers'),folders())
  return page(split('작은 우체국','MAILBOX  /  06'),<div className="es-stamps">{[0,1,2].map(i=><button key={i} onClick={()=>category(i)}><i>{pic(i)}</i>{cats[i]}</button>)}</div>,heading('편지 묶음','06'),row([4,5,2,3],'',[4,5,2,3].map(k=>facts[k])))
 }
 if(app==='vinyl'){
  const i=selected(v)
  if(!v)return page(search('line'),<div className="es-turntable">{stage(i,'platter')}<i/></div>,step(i),<div className="es-heading">{legend(facts[i])}{toolAction(i)}</div>,folders('ordered'))
  if(v===1)return page(split('음반 가게','RECORD STORE'),folders(),collection(idx,'record'))
  return page(<div className="es-mix">{legend('SIDE A    /   '+num(i))}{hit(i,<strong>{name(i)}</strong>)}{stage(i,'mixwave',wave(i))}{switcher([2,5],i)}</div>,refine(),row([4,0,3],'sound'))
 }
 if(app==='bouquet'){
  const i=selected(v)
  if(!v)return page(split('이번 주의 꽃'),stage(0,'flower'),header(0,'제철 꽃다발'),folders(),series([1,2,3]))
  if(v===1)return page(search('round','지금 만나는 꽃 찾기'),<div className="es-sample">{[1,0,2].map(k=>hit(k,<><i>{pic(k)}</i><span>{cat(k)}<b>{name(k)}</b></span><ArrowUpRight size={18}/></>))}</div>,folders())
  return page(legend('FLOWER CALENDAR'),<div className="es-dates">{idx.map(k=><button key={k} onClick={()=>choose(k)} aria-pressed={i===k}><span>{k<3?'6월':'7월'}</span><b>{[11,18,25,2,9,16][k]}</b></button>)}</div>,stage(i,'petal'),header(i,'수요일의 꽃'),refine())
 }
 if(app==='choir'){
  const i=selected(v)
  if(!v)return page(split('오늘의 악보','REPERTOIRE'),<div className="es-manuscript">{stage(i,'music',<Choir v={0}/>)}{hit(i,<><b>{name(i)}</b>{score(i)}</>)}</div>,switcher([0,3],i),folders(),row([2,4],'thin'))
  if(v===1)return page(search('line'),stage(1,'voices-art',<Choir v={1}/>),heading('연습할 성부 선택'),<div className="es-voices">{[4,1].map(k=>hit(k,<><b>{name(k)}</b>{score(k)}<ArrowUpRight size={19}/></>))}</div>,heading('다음 합창'),row([0,3,2],'numbers'))
  return page(stage(2,'choir-art',<Choir v={2}/>),<div className="es-agenda">{legend('합주 일정')}{hit(2,<><b>토요일 <em>14:00</em></b><ChevronRight/></>)}</div>,refine(),heading('같이 부를 노래'),row([5,3,0],'',['전 성부','봄 연주회','파트 연습']))
 }
 if(app==='podcast'){
  const i=selected(1)
  if(!v)return page(search('round'),banner(0,'tall',facts[0]),tags('keyword'),heading('비슷한 방송'),row([3,2,5]))
  if(v===1)return page(split('라디오 다이얼','ON AIR   /   '+num(i)),<div className="es-radio">{hit(i,<><i>{pic(i)}</i><span><small>{cat(i)}</small><b>{name(i)}</b></span></>)}{wave(i)}{dial(i,['91.1','93.5','97.3','99.9','102','106'])}</div>,<div className="es-heading">{legend(facts[i])}{toolAction(i)}</div>,folders(),row([0,4,2],'sound'))
  return page(heading('주제별 채널'),folders('visual'),refine(),heading('저장해 둘 이야기'),collection([2,0,1,3],'pack'))
 }
 if(app==='pour'){
  const i=selected(v)
  if(!v)return page(search('round'),stage(i,'brew'),step(i),heading('산지별로 찾기'),folders('ordered'))
  if(v===1)return page(split('원두 고르기','BREW LOG'),<div className="es-roast">{[0,1,2].map(k=><button key={k} onClick={()=>category(k)}><i><Coffee size={20}/></i><span>{cats[k]}<small>{['에티오피아 고지대','안티구아','우일라'][k]}</small></span><ArrowUpRight size={18}/></button>)}</div>,banner(1,'short','이달의 추출법'),row([2,5]))
  return page(sub('어떤 향이 좋아요?'),tags('keyword',['꿀','아몬드','산딸기','허브']),search('line'),stage(2,'beans'),heading('향미 노트'),row([3,4,5],'numbers'))
 }
 if(app==='sign'){
  const grid=data.esThirds??true
  if(!v)return page(split('구도 연습','01  /  FRAME'),<div className="es-camera">{stage(0,'full')}{grid&&<i/>}<button aria-label="삼분할 선" aria-pressed={grid} onClick={()=>set({esThirds:!grid})}><Grid3X3 size={18}/></button></div>,header(0,'첫 연습'),heading('사진을 고르세요'),series([1,3,4]))
  if(v===1)return page(<div className="es-roll">{legend('CONTACT SHEET    /   06')}{collection([1,0,2,3],'film')}</div>,search('round'),folders())
  return page(search('line'),heading('구도 퀴즈','02'),mosaic([2,0,1]),row([5,4,3],'numbers'))
 }
 if(app==='lens'){
  const i=selected(v)
  if(!v)return page(sub('어떤 새를 만났나요?'),refine('깃털과 이름으로 찾기'),stage(0,'bird'),header(0,'깃털 단서 · 노랑'),folders(),row([3,2]))
  if(v===1)return page(split('귀로 찾는 새','SOUND INDEX'),<div className="es-listen">{stage(i,'listener')}{hit(i,<>{wave(i,true)}<b>{name(i)}</b></>)}</div>,switcher([1,4],i),folders('ordered'))
  return page(<div className="es-bird-map">{stage(2,'full')}{search('float','관찰 장소 검색')}{hit(5,<><MapPin size={16}/>{name(5)}</>,'es-floater')}</div>,heading('산책길에서 만난 새'),row([0,2,3]))
 }
 const i=selected(v)
 if(!v)return page(split('템포 찾기','BPM  /  06'),<div className="es-bpm">{stage(i,'tempo',<Loop v={0}/>)}{hit(i,<><strong>{heights[i]}</strong><small>BPM</small></>)}{dial(i,heights.map(String))}{pic(i)}</div>,<div className="es-heading">{hit(i,<b>{name(i)}</b>)}{toolAction(i)}</div>,heading('느린 곡부터'),row([...idx].sort((a,b)=>heights[a]-heights[b]),'thin',[...facts].sort((a,b)=>parseInt(a)-parseInt(b))))
 if(v===1)return page(refine(),heading('어떤 박자로 연습할까요?'),<div className="es-meters">{list.map(k=><button onClick={()=>category(k)} key={k}><strong>{tracks[k]}<span>박</span></strong>{pic(k)}<ChevronRight size={19}/></button>)}</div>,heading('자주 연습하는 곡'),row([1,4,0],'numbers'))
 return page(<div className="es-clock">{legend('TEMPO PRESET    /   '+num(i))}<span><Loop v={2}/></span>{hit(i,<><strong>{heights[i]}</strong><small>BPM</small>{arr(tracks[i%3]).map(k=><i key={k} style={{transform:'rotate('+(k*360/tracks[i%3])+'deg) translateY(-25cqw)'}}/>)}</>)}{step(i)}</div>,search('round','연습곡 또는 박자 검색'),folders(),row([2,5],'thin'))
}
