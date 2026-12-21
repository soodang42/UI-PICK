import type {LucideIcon} from 'lucide-react'
import './craft.css'

// Each drawing has a silhouette, inner engraving, and optional angular silhouette.
// SVG paths are local constants. Labels and model responses never become markup.
const glyphs:Record<string,readonly [string,string,string?]>={
 home:['M3 10Q3 8 5 7L10 3Q12 1.5 14 3L19 7Q21 8 21 10V18Q21 21 18 21H6Q3 21 3 18Z','M9 16.8H15','M2 10L12 2 22 10H20V21H4V10Z'],
 search:['M18 10.4A7.6 7.6 0 1 1 2.8 10.4A7.6 7.6 0 1 1 18 10.4ZM16 16L21.5 21.5','M7 10Q7.5 7.5 10 7','M3 6L7 2H14L18 6V14L14 18H7L3 14ZM16 16L22 22'],
 compass:['M21.7 12A9.7 9.7 0 1 1 2.3 12A9.7 9.7 0 1 1 21.7 12Z','M16.6 7.4L13.7 13.7 7.4 16.6 10.3 10.3Z','M12 1L22 12L12 23L2 12Z'],
 camera:['M2 10Q2 7 5 7H6L8 4H15L17 7H19Q22 7 22 10V17Q22 20 19 20H5Q2 20 2 17Z','M15.5 13A3.5 3.5 0 1 1 8.5 13A3.5 3.5 0 1 1 15.5 13ZM18 10h.2','M2 7H7L9 4H15L17 7H22V20H2Z'],
 mic:['M8.5 5.5A3.5 3.5 0 0 1 15.5 5.5V10A3.5 3.5 0 0 1 8.5 10ZM5 10A7 7 0 0 0 19 10A7 7 0 0 1 5 10M12 17V22M9 22H15','M11 6H13','M8.5 4L10.5 2H13.5L15.5 4V11L13.5 13H10.5L8.5 11ZM5 10V13L9 17H15L19 13V10L19 13L15 17H9L5 13V10M12 17V22M9 22H15'],
 bookmark:['M5 6Q5 3 8 3H16Q19 3 19 6V21L12 16.7L5 21Z','M9 7.5H15','M4 3H20V21L12 16 4 21Z'],
 user:['M16 6.7A4 4 0 1 1 8 6.7A4 4 0 1 1 16 6.7ZM4 18Q6 13.5 12 13.5Q18 13.5 20 18Q21 21 18 21H6Q3 21 4 18Z','M9 17.8h6','M8 3H16V11H8ZM3 21V18L8 14H16L21 18V21Z'],
 chat:['M2 11C2 5 7 3 12 3S22 5.5 22 11S17 19 12 19H10L5 22V17Q2 15 2 11Z','M8 11h.2M12 11h.2M16 11h.2','M2 3H22V18H10L4 22V18H2Z'],
 map:['M2.5 6L9 3L15 6L21.5 3V18L15 21L9 18L2.5 21Z','M9 7v7M15 10v7'],
 calendar:['M3 8Q3 5 6 5H18Q21 5 21 8V18Q21 21 18 21H6Q3 21 3 18ZM8 2v4M16 2v4','M6.5 10H17.5M8 15h.2M12 15h.2M16 15h.2','M3 5H21V21H3ZM8 2v4M16 2v4'],
 chart:['M3 18V11Q3 9 5 9H6Q8 9 8 11V18Q8 20 6 20H5Q3 20 3 18ZM11 20V5Q11 3 13 3H14Q16 3 16 5V20ZM20 12V20','M13.5 8v3','M2 20V10H7V20ZM11 20V3H16V20ZM21 12V20'],
 bag:['M5 7H19L21 18Q21 21 18 21H6Q3 21 3 18ZM8.5 8V6A3.5 3.5 0 1 1 15.5 6V8','M8.5 12Q12 17 15.5 12','M4 7H20L22 21H2ZM9 7V3H15V7'],
 heart:['M12 21C9 18 2 14 2 8.5C2 3 9 1.5 12 6C15 1.5 22 3 22 8.5C22 14 15 18 12 21Z','M6 9Q6 7 8 7','M2 7L6 3H9L12 6 15 3H18L22 7V11L12 21 2 11Z'],
 bell:['M4 17Q3 16 5 14L6 9Q6 3 12 3Q18 3 18 9L19 14Q21 16 20 17ZM10 20Q12 22 14 20','M9 9Q9 7 11 7'],
 edit:['M4 15L15 4Q17 2 19 4L20 5Q22 7 20 9L9 20L3 21Z','M13 7L17 11M6 15L9 18','M3 15L16 2L22 8 9 21H3Z'],
 play:['M6 6Q6 2 10 4L20 10Q23 12 20 14L10 20Q6 22 6 18Z','M10 9v6','M5 2L22 12 5 22Z'],
 clock:['M21.5 12A9.5 9.5 0 1 1 2.5 12A9.5 9.5 0 1 1 21.5 12Z','M12 6.5V12L15.5 14'],
 grid:['M3 5Q3 3 5 3H8Q10 3 10 5V10H3ZM14 3H21V10H14ZM3 14H10V21H3Z','M14 17.5H21M17.5 14V21','M3 3H10V10H3ZM14 3H21V10H14ZM3 14H10V21H3Z'],
 book:['M2 5Q7 3 12 6Q17 3 22 5V19Q17 17 12 20Q7 17 2 19Z','M12 6V18M5 9L8 9.5','M2 3L12 6L22 3V18L12 21 2 18Z'],
 settings:['M3 7H7M13 7H21M3 17H11M17 17H21M13 7A3 3 0 1 1 7 7A3 3 0 1 1 13 7ZM17 17A3 3 0 1 1 11 17A3 3 0 1 1 17 17Z',''],
 music:['M9 16V6L20 3V15M9 16A3.4 3.4 0 1 1 2.2 16A3.4 3.4 0 1 1 9 16ZM20 15A3 3 0 1 1 14 15A3 3 0 1 1 20 15Z','M10 9L19 6.5'],
 activity:['M2 12H6L9 4L14 20L18 9L20 12H22',''],
 list:['M4 4H20V20H4Z','M8 9H16M8 14H13'],
 wallet:['M4 6L16 2V6M5 6H18Q21 6 21 9V18Q21 21 18 21H6Q3 21 3 18V8Q3 6 5 6Z','M19 11H15A2.5 2.5 0 1 0 15 16H19'],
 plus:['M12 4V20M4 12H20',''],
 compare:['M2 5H10V19H2ZM14 5H22V19H14Z','M5 9H7M17 14H19'],
 image:['M3 6Q3 3 6 3H18Q21 3 21 6V18Q21 21 18 21H6Q3 21 3 18Z','M6 16L9 12 12 15 15 10 18 15M9 8h.1','M2 3H22V21H2Z'],
 scan:['M3 9V5Q3 3 5 3H9M15 3H19Q21 3 21 5V9M21 15V19Q21 21 19 21H15M9 21H5Q3 21 3 19V15M2 12H22','M8 8V9M12 7V9M16 8V9M8 15V16M12 15V17M16 15V16'],
 location:['M20 10Q20 15 12 22Q4 15 4 10A8 8 0 1 1 20 10Z','M15 10A3 3 0 1 1 9 10A3 3 0 1 1 15 10Z'],
 video:['M2 7Q2 5 4 5H13Q15 5 15 7V17Q15 19 13 19H4Q2 19 2 17ZM15 10L22 6V18L15 14Z','M6 9H9'],
 box:['M2 7L12 2L22 7V17L12 22L2 17Z','M5 8.5L12 12L19 8.5M12 12V18M8 6L15 9.5'],
 leaf:['M4 16C0 5 14 6 20 2Q23 17 13 20Q7 21 4 16ZM3 21L6 18','M7 16Q10 11 16 8M11 12V9'],
 moon:['M21 15A9.5 9.5 0 1 1 9 3Q7 17 21 15Z',''],
 star:['M12 2L15 8L22 9.5L17 14L18.5 21L12 17.5L5.5 21L7 14L2 9.5L9 8Z','M12 8V11'],
 sun:['M17 12A5 5 0 1 1 7 12A5 5 0 1 1 17 12ZM12 1V3M12 21V23M1 12H3M21 12H23M4 4L5.5 5.5M20 4L18.5 5.5M4 20L5.5 18.5M20 20L18.5 18.5',''],
 bolt:['M14 1L4 14H10L9 23L20 10H14Z',''],
 shield:['M12 2L21 6Q21 18 12 22Q3 18 3 6Z','M8 12L11 15 16 9'],
 check:['M3 12L9 18L21 5',''],
 send:['M2 10L22 2L15 22L10 14Z','M11 13L17 7'],
 timer:['M20.5 13A8.5 8.5 0 1 1 3.5 13A8.5 8.5 0 1 1 20.5 13ZM10 2H14M19 7L21 5','M12 9V13L15 11'],
}
const generic=new Set(['','grid','list','activity','plus','compass','clock','star'])
const semantics:[RegExp,string][]=[
 [/비교|대조|비율|compare/i,'compare'],[/앨범|갤러리|화보|사진첩|album/i,'image'],
 [/촬영|카메라|찍기|camera/i,'camera'],[/스캔|인식|scan/i,'scan'],[/타이머|스톱워치|timer/i,'timer'],
 [/영상|영상통화|화상|video/i,'video'],[/보관|저장|스크랩|save/i,'bookmark'],[/프로필|내 정보|마이페이지|profile/i,'user'],
 [/위치|근처|장소|location/i,'location'],[/검색|찾기|search/i,'search'],[/홈$|메인$|home$/i,'home'],
 [/설정|조절|settings/i,'settings'],[/대화|채팅|메시지|chat/i,'chat'],[/일정|예약|달력|calendar/i,'calendar'],
 [/음악|듣기|music/i,'music'],[/지갑|결제|wallet/i,'wallet'],[/장바구니|shopping/i,'bag'],
 [/배송|택배|포장|package/i,'box'],[/통계|차트|분석|chart/i,'chart'],[/보안|보호|privacy/i,'shield'],
 [/작성|편집|수정|edit/i,'edit'],[/알림|소식|bell/i,'bell'],[/좋아요|찜|like/i,'heart'],
]
export function semanticIcon(name:string,label:string){
 if(generic.has(name)||!Object.hasOwn(glyphs,name)){
  const found=semantics.find(([rx])=>rx.test(label))
  if(found)return found[1]
 }
 return name
}

export const iconNames:Record<string,string>={
 home:'홈',search:'검색',compass:'탐색',camera:'카메라',mic:'마이크',image:'앨범',scan:'스캔',bookmark:'보관함',user:'프로필',chat:'대화',map:'지도',location:'위치',calendar:'달력',clock:'시계',timer:'타이머',chart:'통계',bag:'쇼핑백',heart:'하트',star:'별',bell:'알림',edit:'작성',play:'재생',grid:'모음',book:'책',settings:'설정',music:'음악',activity:'활동',list:'목록',wallet:'지갑',plus:'추가',compare:'비교',video:'영상',box:'상자',leaf:'잎사귀',moon:'달',sun:'해',bolt:'번개',shield:'보호',check:'체크',send:'전송',
}

type Props={name:string;fixed?:boolean;label?:string;active?:boolean;size?:number|string;fallback?:LucideIcon}
export function CraftGlyph({name,label='',size=21,active=false,fallback:Fallback,fixed}:Props){
 const key=fixed?name:semanticIcon(name,label)
 if(!Object.hasOwn(glyphs,key)&&Fallback)return <Fallback aria-hidden className="ui-glyph" size={size}/>
 const [shape,detail,angular]=Object.hasOwn(glyphs,key)?glyphs[key]:glyphs.grid
 return <svg xmlns="http://www.w3.org/2000/svg" aria-hidden="true" width={size} height={size} viewBox="0 0 24 24"
  className="ui-glyph" data-glyph={key} data-lit={active||undefined} fill="none" stroke="currentColor"
  strokeWidth={active?2:1.8} strokeLinecap="round" strokeLinejoin="round">
   <path className={'glyph-shape'+(angular?' glyph-soft':'')} d={shape}/>
   {angular&&<path className="glyph-cut glyph-shape" d={angular}/>}
   {detail&&<path className="glyph-etch" d={detail}/>}
 </svg>
}
