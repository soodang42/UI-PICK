import type {CSSProperties,ReactNode} from 'react'
import {ArrowLeft,ArrowRight,MapPinned,Store,Utensils,ShoppingBag,Bike,Newspaper,PenLine,MessagesSquare,Headphones,CalendarDays,ListChecks,ChartNoAxesCombined} from 'lucide-react'
import type {BlockProps} from '../shared'
import type {Project,El} from '../../types'
import {uid} from '../../data'
import {useStory,currency} from './state'
import {Local} from './Local'
import {Journal} from './Journal'
import {Habits} from './Habits'
import './more.css'

export const moreScenes=[
  {key:'map',label:'지도 탐색',group:'장소와 주문',icon:MapPinned,desc:'예시 지도의 위치를 눌러 동네 가게를 둘러보세요.',variants:['지도와 목록','오늘의 장소','가게 카드']},
  {key:'place',label:'장소 소개',group:'장소와 주문',icon:Store,desc:'방문할 가게의 위치와 영업시간을 보고 즐겨찾기에 추가해요.',variants:['가게 안내','브랜드 포스터','방문 정보판']},
  {key:'menu',label:'메뉴 선택',group:'장소와 주문',icon:Utensils,desc:'메뉴를 골라 수량과 합계를 바로 확인해요.',variants:['메뉴판','시그니처 메뉴','진열대']},
  {key:'cart',label:'장바구니',group:'장소와 주문',icon:ShoppingBag,desc:'수량과 수령 방법에 따라 바뀌는 주문 금액을 비교해요. 실제 결제는 없어요.',variants:['주문 내역','영수증','금액 요약']},
  {key:'track',label:'주문 추적',group:'장소와 주문',icon:Bike,desc:'주문 접수부터 수령까지 단계를 직접 진행해요.',variants:['실시간 지도','준비 상황','단계별 추적']},
  {key:'posts',label:'커뮤니티 피드',group:'콘텐츠',icon:Newspaper,desc:'사람들이 남긴 일상 이야기에서 읽고 싶은 글을 선택해요.',variants:['글 목록','오늘의 글','사진 모음']},
  {key:'article',label:'게시글과 댓글',group:'콘텐츠',icon:MessagesSquare,desc:'선택한 게시글에 공감을 표시하고 직접 댓글을 남겨요.',variants:['본문 중심','포토 에세이','댓글 카드']},
  {key:'writer',label:'글쓰기',group:'콘텐츠',icon:PenLine,desc:'표지와 글을 조합해 이 앱 안에서만 볼 수 있는 게시글을 만들어요.',variants:['원고지','표지와 글','발행 미리보기']},
  {key:'player',label:'미디어 재생',group:'콘텐츠',icon:Headphones,desc:'직접 만든 짧은 연주를 재생하고 듣고 싶은 구간을 찾아가요.',variants:['앨범 커버','바이닐','재생 목록']},
  {key:'calendar',label:'나의 달력',group:'생활과 기록',icon:CalendarDays,desc:'날짜를 선택해 그날의 습관 기록과 달성도를 확인해요.',variants:['월간 달력','그림 달력','주간 일정']},
  {key:'routine',label:'습관 체크',group:'생활과 기록',icon:ListChecks,desc:'오늘 실천한 일을 체크하면 달력과 통계에 반영돼요.',variants:['체크 목록','성장 일기','목표 카드']},
  {key:'stats',label:'활동 통계',group:'생활과 기록',icon:ChartNoAxesCombined,desc:'최근 일주일 동안의 활동을 습관별로 비교해요.',variants:['주간 그래프','활동 리포트','기록 타일']}
]
// Previous screen, primary content label, next screen, primary action.
const flows:Record<string,[string,string,string,string]>={
  map:['feed','연남동 주변','place','장소 자세히 보기'],
  place:['map','가게 이야기','menu','메뉴 둘러보기'],
  menu:['place','오늘의 메뉴','cart','장바구니 보기'],
  cart:['menu','수령 방법','track','주문 체험하기'],
  track:['cart','주문을 확인했어요','review','후기 작성하기'],
  posts:['feed','오늘의 산책','article','선택한 글 읽기'],
  article:['posts','이야기 나누기','writer','새 글 쓰기'],
  writer:['article','오늘 남기고 싶은 이야기','posts','피드에 올리기'],
  player:['feed','풍경을 듣는 시간','saved','저장한 항목 보기'],
  calendar:['feed','나의 작은 기록','routine','이날의 습관 보기'],
  routine:['calendar','하루 네 가지','stats','활동 통계 보기'],
  stats:['routine','한 주 돌아보기','my','내 공간으로']
}
export function moreBlocks(_p:Project,kind:string,v:number):El[]{
  const [back,title,to,button]=flows[kind]
  return ['heading','body','cta'].map((part,i)=>({
    type:'app-'+kind+'-'+part,id:uid(),label:[moreScenes.find(x=>x.key===kind)!.label,title,button][i],
    action:i===1?'demo':'navigate',target:i===1?undefined:'app-'+(i===0?back:to),variant:String(v)
  }))
}
export function MoreBlock({p,el,go,live,info}:BlockProps){
  const story=useStory(p)
  const {s,set,total,count}=story
  const [,kind,part]=el.type.split('-'),v=Number(el.variant)||0
  const [back,,to]=flows[kind]
  const Icon=moreScenes.find(x=>x.key===kind)!.icon
  const style=el.style||{}
  const overrides={fontFamily:style.font,background:style.bg,color:style.color,padding:style.pad,minHeight:style.height,
    borderRadius:style.radius,textAlign:style.align,'--p-ink':style.color,'--mo-size':style.size?style.size+'px':undefined,'--mo-weight':style.weight} as CSSProperties
  const wrap=(children:ReactNode)=><div className={'mo mo-'+kind+' mo-'+part+' mo-v'+v} inert={!live} style={overrides}>{children}</div>
  if(part==='heading')return wrap(<><button aria-label="이전 화면" onClick={()=>go(el.target||'app-'+back)}><ArrowLeft size={18}/></button>
    <b>{el.label}</b><Icon size={17}/></>)
  function advance(){
    if(kind==='writer'){
      const title=s.headline.trim(),body=s.draft.trim()
      if(!title||!body){info('제목과 내용을 모두 적어 주세요.');return}
      set({posts:[{title,body,author:'나',art:s.cover,liked:false,comments:[]},...s.posts],post:0,draft:'',headline:''})
    }
    if(kind==='cart'){
      if(!count){info('메뉴에서 한 가지 이상 담아 주세요.');return}
      set({stage:0})
    }
    go(el.target||'app-'+to)
  }
  if(part==='cta')return wrap(<button onClick={advance} style={{background:style.bg,color:style.color,borderRadius:style.radius}}>
    <b>{el.label}</b>{kind==='cart'?<span>{currency(total)}</span>:kind==='menu'?<span>{count}개</span>:<ArrowRight size={16}/>}</button>)
  const Body=['map','place','menu','cart','track'].includes(kind)?Local:['calendar','routine','stats'].includes(kind)?Habits:Journal
  return wrap(<Body key={p.id+el.id} {...story} v={v} kind={kind} title={el.label}/>)
}
