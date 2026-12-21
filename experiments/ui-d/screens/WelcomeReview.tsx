import {JoinLabel} from './account'
import {ArrowRight,ArrowUpRight,MailOpen,Flame,NotebookPen,Orbit,Check,MapPin,TrainFront,Disc3,AudioLines,Plus,Telescope,BookOpen} from 'lucide-react'
import type {CSSProperties,ReactNode} from 'react'
import a from './assets/book0.webp'
import b from './assets/book1.webp'
import c from './assets/book2.webp'
import d from './assets/book3.webp'
import fired from './assets/clay1.webp'
import cards from './assets/clay3.webp'
import {Art} from './apps/orbit/sky'
import {Face,Logo,ProductArt,items} from './apps/basket/produce'
import './welcomeReview.css'

type WelcomeProps={app:string,v:number,brand:string,enter:()=>void,join:()=>void}
const skins:Record<string,string[][]>={
 basket:[['#F4E7D8','#301F18','#C03D17','#FFF','13'],['#FCFAF1','#0A513F','#0C5C43','#FFF','42'],['#F0F0FD','#1B2145','#5145C6','#FFF','17']],
 book:[['#F9F9F7','#171F27','#154EC5','#FFF','13'],['#F6F1E3','#2D2923','#A53417','#FFF','2'],['#112A23','#FFFCEB','#E2EEA8','#173329','38']],
 clay:[['#FAF6ED','#422F21','#7E3924','#FFF','4'],['#14191E','#FFFBF4','#FF985C','#241507','14'],['#F6F6F2','#16322F','#126A5B','#FFF','44']],
 orbit:[['#080A10','#FFF','#F4D3A7','#251B12','12'],['#07172C','#FFF','#BDEAFE','#07192B','40'],['#F6F2E8','#182D4D','#214A78','#FFF','9']],
 rail:[['#A9DFFF','#132F54','#1856C8','#FFF','16'],['#191A1C','#FAFBF7','#FFCB53','#251D0E','8'],['#FAF8EF','#153D33','#007767','#FFF','44']],
 vinyl:[['#F2E5C9','#2A211B','#A93716','#FFF','13'],['#FCFBF9','#1E2028','#193FBD','#FFF','6'],['#141321','#FAF8FF','#E3B6FB','#2B173A','40']]
}
const list=(n:number)=>Array.from({length:n},(_,i)=>i)
const bits=[a,b,c,d]
function Paper({i}:{i:number}){
 return <span className={'wr-paper wr-c'+i}><img src={bits[i]} alt=""/>{i===0&&<b>여름의 반대편</b>}</span>
}
function plate(i:number){
 const x=[52,185,317,450][i%4],y=[36,214,391][Math.floor(i/4)]
 return <span className="wr-tile" key={i}><img src={cards} alt="" style={{left:-x/105*100+'%',top:-y/158*100+'%'}}/></span>
}
export function WelcomeReview({app,v,brand,enter,join}:WelcomeProps){
 const [bg,ink,ac,on,r]=(skins[app]??skins.vinyl)[v]
 const vars={'--wr-bg':bg,'--wr-ink':ink,'--wr-ac':ac,'--wr-on':on,'--wr-r':r+'px','--bt-bg':bg} as CSSProperties
 function act(text:string,icon:ReactNode=<ArrowRight size={19}/>){
   return <div className="wr-act"><button type="button" data-go="signin" onClick={enter}>{text}{icon}</button><button type="button" data-go="alternative" onClick={join}><JoinLabel/></button></div>
 }
 const label=(icon:ReactNode)=><div className="wr-id">{icon}{brand}</div>
 const wrap=(children:ReactNode)=><div className="wr-hold" style={vars}><div className={'wr-inner wr-'+app+v}>{children}</div></div>
 const goods=(i:number)=><ProductArt product={items[i]}/>
 if(app==='basket'){
  if(v===0)return wrap(<>
    <div className="wr-space wr-mid"><div className="wr-receipt">
    {label(<Logo/>)}<h1>이번 주 장보기,<br/>한 장이면 돼요.</h1>
    <section>{[0,1,2].map((i)=><div key={i}>{goods(i)}<b>{items[i].name}</b><i>{items[i].unit}</i><Check size={18}/></div>)}</section>
    <div className="wr-bars"/></div></div>
    {act('장보기 목록 열기')}
  </>)
  if(v===1)return wrap(<>
    {label(<Logo/>)}<h1>오늘 장바구니에<br/>뭘 담을까요?</h1>
    <div className="wr-space wr-mid"><div className="wr-goods">{[8,1,2,3,0,5].map(i=><span key={i}>{goods(i)}</span>)}<Logo/></div></div>
    {act('먹거리 둘러보기',<Plus size={19}/>)}
  </>)
  return wrap(<>
    <div className="wr-space wr-mid"><div className="wr-coins">{[1,0,2].map(i=><div key={i}><Face who={i}/>{goods([0,1,2][i])}</div>)}</div></div>
    <div className="wr-foot">{label(null)}<h1>장보기는 나눠서,<br/>예산은 한눈에.</h1>{act('우리 집 예산 보기')}</div>
  </>)
 }
 if(app==='book'){
  if(v===0)return wrap(<>
   {label(<BookOpen size={23}/>)}<div className="wr-space wr-mid"><div className="wr-shelf"><Paper i={2}/><Paper i={1}/><Paper i={0}/></div></div>
   <h1>다 읽은 책 한 권,<br/>이웃의 다음 책으로.</h1>
   {act('동네 책장 둘러보기')}
  </>)
  if(v===1)return wrap(<>
   <div className="wr-issue"><span>동네 서점 발행</span><span>창간호</span></div><h1>{brand}</h1>
   <div className="wr-space wr-mid"><div className="wr-bird"><img alt="" src={c}/></div></div>
   <h2>우리 골목 책 교환 소식</h2><p>이웃이 아껴 읽은 책을 매주 한데 모아요.</p>
   {act('첫 호 펼치기',<ArrowUpRight size={18}/>)}
  </>)
  return wrap(<>
   <img src={d} className="wr-bg" alt=""/>{label(<MailOpen size={21}/>)}
   <div className="wr-space"/><h1>책 한 권에 담긴<br/>이웃의 편지가 왔어요.</h1>
   {act('첫 편지 읽기',<MailOpen size={19}/>)}
  </>)
 }
 if(app==='clay'){
  if(v===0)return wrap(<>
   <div className="wr-issue"><b>{brand}</b><span>작품 수첩</span></div>
   <h1>불이 남긴 빛을<br/>기록하다</h1>
   <div className="wr-space wr-mid"><div className="wr-bowl"><img src={fired} alt=""/><b>靑<br/>瓷</b></div></div>
   {act('소성 일지 펼치기')}
  </>)
  if(v===1)return wrap(<>
   {label(<Flame size={21} fill={ac} color={ac}/>)}<h1>온도 기록이<br/>곡선이 돼요.</h1>
   <div className="wr-space wr-mid">
    <svg className="wr-fire" viewBox="0 0 340 272" aria-hidden>
    <defs><linearGradient id="wr-firing" x1="0" x2="0" y1="0" y2="1"><stop stopColor={ac} stopOpacity=".4"/><stop offset="1" stopColor={ac} stopOpacity="0"/></linearGradient></defs>
    {list(6).map(i=><path key={i} d={'M0 '+(73+i*36)+'h340'} stroke="#495158" strokeDasharray="3 4"/>)}
    <path d="M0 250L48 223 120 175 162 143 208 76 262 76 299 144 340 166V272H0Z" fill="url(#wr-firing)"/>
    <path d="M0 250L48 223 120 175 162 143 208 76 262 76 299 144 340 166" fill="none" stroke={ac} strokeWidth="2.8"/>
    {[[48,223],[120,175],[162,143],[208,76],[262,76],[299,144]].map(([x,y])=><circle key={x} cx={x} cy={y} r={x===208?7:4} fill={bg} stroke={ac} strokeWidth="3"/>)}
    <circle cx="208" cy="76" r="19" fill={ac} opacity=".15"/><text x="210" y="38" fill={ac} fontSize="36" textAnchor="middle" fontWeight="740">1,245 °C</text></svg>
   </div>{act('가마 온도 살펴보기')}
  </>)
  return wrap(<>
   <div className="wr-space wr-mid"><div className="wr-glazes">{[4,1,10,5,6,0,2,11,3].map(plate)}</div></div>
   <h1>마음에 든 유약,<br/>배합까지 찾아보세요.</h1>{act('시편 서랍 열기',<ArrowUpRight size={19}/>)}
  </>)
 }
 if(app==='orbit'){
  if(v===0)return wrap(<>
   <Art/>{label(<Orbit size={21}/>)}<div className="wr-space wr-mid"><div className="wr-ring"><Art id={0} large/></div></div>
   <h1>가까이서 만나는<br/>먼 행성들</h1>{act('행성 도감 펼치기')}
  </>)
  if(v===1)return wrap(<>
   <Art rich/><h1>오늘 밤,<br/>어떤 별을 찾을까요?</h1>
   <div className="wr-space wr-mid">
   <svg className="wr-chart" viewBox="0 0 330 304" aria-hidden>
   {[72,105,144].map(n=><circle key={n} cx="165" cy="152" r={n} fill="none" stroke="#ffffff36" strokeDasharray={n===144?'none':'1 4'}/>)}
   <path d="M30 87L128 99 144 162 162 156 182 149 197 76 128 99 149 53 197 76 244 106 272 77M144 162L126 232 216 242 182 149" stroke="#D9F2FF98" strokeWidth="1.35" fill="none"/>
   {[[30,87],[128,99],[144,162],[162,156],[182,149],[197,76],[149,53],[244,106],[272,77],[126,232],[216,242]].map(([x,y],i)=><g key={x} transform={'translate('+x+' '+y+')'} fill={i===1?'#FFD2A6':'#FBFBFF'}><circle r={i===1?6:3}/><path d="M0-14L1 0L0 14L-1 0ZM-14 0L0-1L14 0L0 1Z"/></g>)}
   </svg></div>{act('별자리 찾아보기',<Telescope size={19}/>)}
  </>)
  return wrap(<>
    <div className="wr-issue"><b>{brand}</b><span>제 01권</span></div>
    <h1>달이 뜨면<br/>수첩을 펼쳐요.</h1>
    <div className="wr-space wr-mid"><div className="wr-moon"><Art id={3} large/></div></div>
    {act('첫 관측 시작하기',<NotebookPen size={19}/>)}
  </>)
 }
 if(app==='rail'){
  if(v===0)return wrap(<>
   <div className="wr-space wr-mid"><h1>다음 여행은<br/>기차를 타고.</h1></div>
   <Landscape/><div className="wr-line">{act('열차 찾아보기',<TrainFront size={20}/>)}</div>
  </>)
  if(v===1)return wrap(<>
   {label(<TrainFront size={23} color={ac}/>)}<div className="wr-space wr-mid"><div className="wr-board">
    <span>첫 출발</span><div>{'07:08'.split('').map((x,i)=><b key={i}>{x}</b>)}</div>
    <p>서울 <ArrowRight size={24}/> 부산</p>
    </div></div>
    <h1>떠날 시간부터<br/>골라 보세요.</h1>{act('출발 시각 확인하기')}
  </>)
  return wrap(<>
   <div className="wr-space wr-mid"><div className="wr-fold">{[0,1,2].map(i=><div key={i}/>)}
    <svg viewBox="0 0 300 250" aria-hidden><path d="M52 80L116 135 179 112 241 176" stroke={ink} strokeWidth="6" fill="none"/>
    {[[52,80],[116,135],[179,112],[241,176]].map(([x,y])=><circle key={x} cx={x} cy={y} r="8" fill="#fff" stroke={ink} strokeWidth="4"/>)}</svg><MapPin/>
   </div></div>
   <h1>지도를 따라<br/>다음 역을 정해요.</h1>{act('노선도 열기',<MapPin size={19}/>)}
  </>)
 }
 if(v===0)return wrap(<>
  <div className="wr-issue"><b>{brand}</b><span>33 ⅓ RPM</span></div>
  <div className="wr-space wr-mid"><div className="wr-jacket"><Cover i={0}/><div><Cover i={0}/></div></div></div>
  <h1>한 곡 한 곡,<br/>취향을 모아요.</h1>{act('첫 음반 고르기',<Disc3 size={20}/>)}
 </>)
 if(v===1)return wrap(<>
  <h1>표지부터 끌리는<br/>음반이 있나요?</h1>
  <div className="wr-space wr-mid"><div className="wr-vgrid">{[3,4,1,2].map(i=><Cover i={i} key={i}/>)}</div></div>
  {act('레코드 숍 둘러보기')}
 </>)
 return wrap(<>
   {label(<AudioLines size={22} color={ac}/>)}<div className="wr-space wr-mid">
   <svg className="wr-waves" viewBox="0 0 350 258" aria-hidden>{list(52).map(i=><path key={i} d={'M0 '+(91+i*2)+'Q54 '+(270-4*i)+' 116 '+(117+i*1.2)+'T220 '+(126-i*1.4)+'T350 '+(76+i*2)} stroke={'hsl('+(212+i*2)+' 90% 78%)'} fill="none" strokeWidth="1.25" opacity=".87"/>)}</svg>
   </div><h1>노래가 끝나도<br/>남는 한 줄.</h1>{act('오늘의 곡 들어보기')}
 </>)
}

// 홈에만 있는 비공개 SVG 두 종은 원본을 변경하지 않고 같은 도형으로 그린다.
function Landscape(){
 return <svg className="rl-scene" viewBox="0 0 390 228" preserveAspectRatio="none" aria-hidden>
  <defs><linearGradient id="wr-rlblue" x2="0" y2="1"><stop stopColor="#A9DFFF"/><stop offset="1" stopColor="#E7F4FA"/></linearGradient>
    <linearGradient id="wr-rlside" x2="0" y2="1"><stop stopColor="#FAFFFF"/><stop offset=".57" stopColor="#C8DFEB"/><stop offset="1" stopColor="#779CC0"/></linearGradient></defs>
  <rect width="390" height="228" fill="url(#wr-rlblue)"/>
  <circle cx="296" cy="66" r="37" fill="#FFCD69"/>
  <path d="M-10 43L26 36Q31 24 53 27Q71 9 90 24Q124 23 135 42ZM185 64Q201 55 213 57Q239 38 258 56L310 64Z" fill="#fff" opacity=".92"/>
  <path d="M0 87L64 59L90 78L123 69L178 103L274 82L309 56L336 77L390 49V177H0Z" fill="#7BB7CA"/>
  <path d="M0 95L102 105L176 95L240 111L329 85L374 93L390 80V137H0Z" fill="#438DA7"/>
  <path d="M0 109H390V228H0Z" fill="#74C5E6"/>
  <path d="M160 118H268M294 124H348M312 130H361M278 116H321M210 128H273" stroke="#D9F3F7" strokeWidth="2"/>
  <path d="M0 83L47 79L102 103L155 109L118 119L0 126ZM390 100L337 108L301 119L390 121Z" fill="#367965"/>
  <path d="M0 144L390 182V228H0Z" fill="#406180"/>
  <path d="M0 156L390 193" stroke="#A3BCCD" strokeWidth="4"/>
  <path d="M-10 88L155 101Q218 108 245 119L322 157Q350 174 342 184L321 192L-10 151Z" fill="url(#wr-rlside)"/>
  <path d="M0 97L191 113Q210 115 219 125L250 151L0 124Z" fill="#164899"/>
  <path d="M0 134L253 161Q279 167 306 180L0 141Z" fill="#1B65D3"/>
  {Array.from({length:9},(_,i)=><rect key={i} x={i*23-8} y={102+i*2.2} width="17" height={13+i*.36} rx="4" transform={'rotate(5 '+(i*23)+' '+(102+i*2)+')'} fill="#112E4B"/>)}
  <path d="M202 111Q222 111 242 119L300 147L252 139Q239 137 232 131Z" fill="#183B5C"/>
  <path d="M236 121L269 138L290 143L247 122Z" fill="#5398C1"/>
  <path d="M199 151L182 143L202 145L215 153Z" fill="#FF7C3D"/>
  <path d="M238 163L277 170Q290 173 285 175L258 173Z" fill="#FFF9CC"/>
  <path d="M310 179L339 175Q340 184 332 185Z" fill="#384F65"/>
  <path d="M0 198Q32 174 69 192Q102 179 127 198Q177 188 208 204L390 214V228H0Z" fill="#46986D"/>
  <path d="M0 209L36 187L68 211L118 196L161 214L390 217V228H0Z" fill="#86B84C"/>
  {Array.from({length:31},(_,i)=><circle key={i} cx={i*7} cy={206+8*Math.cos(i*8)} r={i%3+1} fill="#FFD86F"/>)}
 </svg>
}
const records=[
 {title:'Poolside',artist:'Slow Pier',genre:'재즈',songs:['Blue Hour','After a Dive','여름의 끝'],color:'#E14F22'},
 {title:'Lunar Tide',artist:'Mirae Club',genre:'일렉트로닉',songs:['First Orbit','밤의 조수','Field Notes'],color:'#193FBD'},
 {title:'An Orange Day',artist:'Fella June',genre:'소울',songs:['Small Talk','Lemon Soda','오렌지 빛'],color:'#EEB832'},
 {title:'Still Green',artist:'모과나무',genre:'재즈',songs:['새벽 여섯 시','Two Leaves','Rooftop'],color:'#224F38'},
 {title:'Velour',artist:'Faint Signs',genre:'소울',songs:['Needle Drop','윤슬','Stay Soft'],color:'#AB8CE9'},
 {title:'Current',artist:'Kite Avenue',genre:'일렉트로닉',songs:['Line 02','환승','Light Moves'],color:'#EF642F'}
]
function Cover({i}:{i:number}){
 const a=records[i]
 return <svg className="vn-art" viewBox="0 0 180 180" aria-hidden>
   <rect width="180" height="180" fill={a.color}/>
   {i===0&&<>
     <path d="M0 80H180V180H0Z" fill="#8FCBD6"/>
     <path d="M0 113L180 82V108L0 141ZM0 158L180 124V132L0 166Z" fill="#2379AA"/>
     <path d="M0 80H180V86H0Z" fill="#FCEDC5"/>
     <circle cx="139" cy="56" r="17" fill="#FFE480"/>
     <path d="M-2 102L106 118V124L0 116ZM40 108L37 153H32L31 108Z" fill="#F4E7BA"/>
     <text x="10" y="44" fontSize="40" fontStyle="italic" fontWeight="700" fontFamily="Georgia" fill="#FFEFCD" letterSpacing="-3">Poolside</text>
     <text x="12" y="61" fill="#FCEFD7" fontSize="9" letterSpacing="3">SLOW PIER</text>
   </>}
   {i===1&&<>
     <circle cx="100" cy="79" r="46" fill="#E9F19E"/>
     {Array.from({length:18},(_,k)=><path key={k} d={'M0 '+(117+k*4)+' Q38 '+(55+k*5)+' 96 '+(105+k*4)+'T180 '+(74+k*6)+'V180H0Z'} stroke="#B8D9FF" strokeWidth=".95" fill="#1530A4"/>)}
     <text x="9" y="21" fill="white" fontSize="13" fontWeight="700" letterSpacing="1.5">LUNAR TIDE</text>
     <text x="138" y="19" fill="white" fontSize="6">MIRAЕ CLUB</text>
   </>}
   {i===2&&<>
     <rect x="12" y="12" width="156" height="156" rx="78" fill="#F3E4BD"/>
     <circle cx="78" cy="91" r="48" fill="#E05C24"/>
     <circle cx="78" cy="91" r="39" fill="#EF8431" stroke="#F9CF72" strokeWidth="3"/>
     {Array.from({length:9},(_,k)=><path key={k} d="M78 91V51" transform={'rotate('+k*40+' 78 91)'} stroke="#F9CF72" strokeWidth="2"/>)}
     <path d="M83 39Q133 18 138 66Q102 62 83 39" fill="#39604A"/>
     <text x="24" y="152" fill="#2F2317" fontFamily="Georgia" fontWeight="700" fontSize="20" transform="rotate(-18 24 152)">An Orange Day</text>
   </>}
   {i===3&&<>
     {Array.from({length:14},(_,k)=><path key={k} transform={'rotate('+k*25.714+' 90 90)'} d="M90 90C40 70 86 13 90 6Q115 48 90 90" fill={k%2?'#8DA84D':'#CCE383'} opacity=".87"/>)}
     <circle cx="90" cy="90" r="24" fill="#E46038"/>
     <text x="90" textAnchor="middle" y="94" fill="white" fontSize="19" fontStyle="italic" fontFamily="Georgia" fontWeight="700">Still Green</text>
   </>}
   {i===4&&<>
     {Array.from({length:9},(_,k)=><ellipse key={k} cx={52+9*k} cy={86+Math.sin(k)*9} rx="29" ry="65" transform={'rotate(28 '+(52+9*k)+' 86)'} fill={k%2?'#2F1254':'#FFACAB'}/>)}
     <text x="10" y="165" fill="#FFF9F1" fontSize="45" fontFamily="Georgia" fontStyle="italic">Velour</text>
   </>}
   {i===5&&<>
     <rect x="0" y="0" width="180" height="180" fill="#222320"/>
     {Array.from({length:10},(_,k)=><rect key={k} x={15*k-55} y="0" width="7" height="245" transform="rotate(-37 90 90)" fill={k%2?'#E84B22':'#CDDBCE'}/>)}
     <text x="73" y="31" fontSize="21" fill="white" fontWeight="900">CURRENT</text>
   </>}
 </svg>
}
