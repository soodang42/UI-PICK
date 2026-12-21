import {JoinLabel} from './account'
import {type ReactNode} from 'react'
import {ArrowRight,Mountain,PawPrint,Footprints,MoonStar,Leaf,Waves,Radio,Video,Sprout,ArrowUpRight,Mail,Sun,Clock3,Check,Star,CalendarDays} from 'lucide-react'
import {Ascent,Runner,Universe} from './apps/mission/art'
import {Park} from './apps/walk/map'
import {Garden} from './apps/garden/vectors'
import {Bundle,Spool,Swatch} from './apps/dye/art'
import {Cloth} from './apps/closet/fabric'
import {Envelope,Orbit,Postage} from './apps/post/art'
import desk from './assets/cam0.webp'
import study from './assets/cam1.webp'
import notes from './assets/cam2.webp'
import tablet from './assets/cam5.webp'
import dog from './assets/dog0.webp'
import play from './assets/dog1.webp'
import rest from './assets/dog3.webp'
import garden from './assets/green0.webp'
import leaf from './assets/green1.webp'
import tomato from './assets/green2.webp'
import aurora from './apps/night/art0.webp'
import forest from './apps/night/art2.webp'
import sunset from './apps/night/art1.webp'
import city from './apps/night/art3.webp'
import './welcomeMission.css'

const colors=['#253f6d','#659aa2','#c7a674','#df9b34','#bc6446','#9d344b','#8b6780','#554951']
function img(src:string){return <img src={src} key={src} alt=""/>}
export function WelcomeMission({app,v,brand,enter,join}:{app:string,v:number,brand:string,enter:()=>void,join:()=>void}){
 const mark=(icon?:ReactNode)=><div className="wm-mark">{icon}{brand}</div>
 const go=(text:string,icon:ReactNode=<ArrowRight size={19}/>)=><footer>
  <button data-go="signin" onClick={enter}>{text}{icon}</button>
  <button data-go="alternative" onClick={join}><JoinLabel/></button>
 </footer>
 const name=app+v
 function scene(){
  switch(name){
   case 'mission0':return <><Ascent fraction={.48}/>{mark(<Mountain/>)}<div className="wm-bottom"><h1>할 일을 마칠 때마다<br/>조금 더 높은 곳으로.</h1>{go('첫 미션 시작하기')}</div></>
   case 'mission1':return <>{mark()}<div className="wm-race"><Runner index={0}/><div className="wm-check"/></div><h1>오늘의 미션,<br/>달려볼까?</h1>{go('레이스 시작',null)}</>
   case 'mission2':return <><Universe ratio={.45}/>{mark(<Star size={18}/>)}<h1>아주 작은 일도<br/>별이 돼요.</h1>{go('첫 별 밝히기',<Star size={17}/>)}</>
   case 'campus0':return <><div className="wm-back">{img(desk)}</div>{mark(<Video/>)}<h1>우리, 지금<br/>같이 공부할까?</h1><div className="wm-overlap">{[study,notes,tablet].map(img)}<span>친구들의 책상</span></div>{go('공부방 둘러보기')}</>
   case 'campus1':return <>{mark()}<h1>딱 25분만,<br/>함께 집중해요.</h1><div className="wm-watch"><b>25<span>:</span>00</b></div>{go('집중 시간 정하기',<Clock3 size={19}/>)}</>
   case 'campus2':return <><div className="wm-pair"><div>{img(study)}</div><div>{img(notes)}</div><Mail/></div>{mark()}<h1>서로의 옆자리가<br/>되어 줄래?</h1>{go('친구 초대장 보기',null)}</>
   case 'walk0':return <>{mark(<PawPrint/>)}<div className="wm-pic">{img(dog)}<Footprints/></div><h1>오늘도 신나게<br/>잘 다녀왔어요!</h1>{go('산책 사진 보러 가기')}</>
   case 'walk1':return <><div className="wm-park"><Park precise/></div>{mark(<PawPrint size={18}/>)}<div className="wm-card"><h1>우리가 걸은 길,<br/>어디까지 보여 줄까요?</h1>{go('경로 공개 범위 고르기',null)}</div></>
   case 'walk2':return <>{mark(<Footprints/>)}<h1>다음 산책은<br/>누구 차례일까?</h1><div className="wm-duo">{img(play)}{img(rest)}<Sun/><MoonStar/></div>{go('가족 교대표 열기',<CalendarDays size={18}/>)}</>
   case 'garden0':return <>{mark(<Radio/>)}<strong className="wm-num">26.8°</strong><svg className="wm-trace" viewBox="0 0 340 162" aria-hidden><path d="M0 148L20 140L40 147L70 134L92 105L120 110L135 88L150 97L180 83L200 97L240 65L260 70L275 51L309 29L340 39" fill="none" stroke="currentColor" strokeWidth="3"/><circle cx="309" cy="29" r="17" fill="currentColor" opacity=".2"/><circle cx="309" cy="29" r="6" fill="currentColor"/></svg><h1>온실의 작은 변화도<br/>한눈에.</h1>{go('센서 값 살펴보기')}</>
   case 'garden1':return <><div className="wm-back">{img(garden)}</div>{mark(<Sprout/>)}<div className="wm-page"><div>{img(leaf)}{img(tomato)}</div><h1>오늘은 얼마나<br/>자랐을까요?</h1>{go('작물별 기록 보기',<Leaf size={18}/>)}</div></>
   case 'garden2':return <>{mark()}<h1>어느 온실부터<br/>살펴볼까요?</h1><Garden selected={1}/>{go('구역별 상태 보기',<ArrowUpRight/>)}</>
   case 'dye0':return <>{mark()}<h1>천 한 장에 담긴<br/>자연의 색.</h1><Bundle colors={colors}/>{go('첫 견본 펼치기')}</>
   case 'dye1':return <><div className="wm-palette">{colors.map((c,i)=><div key={c} style={{transform:'rotate('+i*45+'deg)'}}><Swatch hex={c}/></div>)}{mark()}</div><h1>같은 재료에도<br/>다른 빛깔이 있어요.</h1>{go('두 색 비교하기',null)}</>
   case 'dye2':return <>{mark()}<Spool duration={30} hex="#273e64"/><div className="wm-samples">{colors.slice(0,4).map(c=><Swatch key={c} hex={c}/>)}</div><h1>한 번 더 담그면<br/>어떤 색이 될까요?</h1>{go('염색 시간 맞추기')}</>
   case 'closet0':return <>{mark()}<div className="wm-flat"><Cloth n={3}/><Cloth n={0}/></div><h1>오늘 입을 한 벌.</h1>{go('나의 옷장 열기',<ArrowUpRight/>)}</>
   case 'closet1':return <>{mark()}<div className="wm-fit"><Cloth n={1}/><b>+</b><Cloth n={4}/></div><h1>어제와 다르게<br/>섞어 입어요.</h1>{go('직접 맞춰 보기')}</>
   case 'closet2':return <>{mark(<CalendarDays/>)}<h1>내일 뭐 입지?<br/>오늘 골라 두세요.</h1><div className="wm-calendar">{['월','화','수','목','금','토'].map((d,i)=><div key={d}>{d}<Cloth n={[0,4,2,1,3,5][i]}/></div>)}</div>{go('입을 날 고르기',<Check size={19}/>)}</>
   case 'post0':return <>{mark()}<Envelope/><h1>미래의 나에게<br/>안부를 남겨요.</h1>{go('첫 문장 쓰기',null)}</>
   case 'post1':return <>{mark(<MoonStar/>)}<h1>언제쯤 이 마음을<br/>다시 읽을까요?</h1><div className="wm-due"><Orbit count={90}/><b>90<span>일 뒤</span></b></div>{go('편지 열 날 정하기')}</>
   case 'post2':return <><div className="wm-stamps"><Postage night/><Postage night={false}/></div><div className="wm-address">{mark()}<h1>천천히 닿아도<br/>좋은 마음.</h1></div>{go('엽서에 마음 담기',<Mail size={18}/>)}</>
   case 'night0':return <><div className="wm-back">{img(aurora)}</div>{mark(<Waves/>)}<h1>오늘 밤은<br/>파도 소리 곁에서.</h1>{go('나만의 소리 섞기',null)}</>
   case 'night1':return <>{mark(<Radio/>)}<div className="wm-tuner"><div>94.2 <small>MHz</small></div><i/><span/></div><h1>잠이 오는 주파수를<br/>찾아볼까요?</h1>{go('다이얼 맞추기')}</>
   case 'night2':return <>{mark(<MoonStar/>)}<h1>어떤 밤에<br/>머무르고 싶나요?</h1><div className="wm-panes">{[sunset,forest,city].map(img)}</div>{go('오늘의 풍경 고르기')}</>
  }
 }
 return <div className="wm-wrap"><div className={'wm-screen wm-'+name}>{scene()}</div></div>
}
