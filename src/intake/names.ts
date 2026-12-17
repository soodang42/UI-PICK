import type {Project,El} from '../types'
import {briefName} from './model'
import type {Planning} from '../planning/types'

const themes:[RegExp,string[]][]=[
 [/포토\s*카드|포카|photocard/i,['픽메이트','포카마루','한장사이']],
 [/배달|배민|요기요|쿠팡이츠|음식\s*주문|테이크아웃|음식점|푸드/i,['한끼온','밥도착','한입마실']],
 [/미션|퀘스트|레벨\s*업|성장형|게임처럼|경험치|quest|gamif/i,['하루퀘스트','레벨로그','모험수첩']],
 [/플래너|할\s*일|습관|루틴|투두|계획표|일정|캘린더|노션|planner|todo/i,['하루칸','틈새노트','오롯이']],
 [/일기|감정|마음|다이어리|저널|diary/i,['하루결','마음한쪽','기분온도']],
 [/가계부|재정|지출|수입|저축|가상화폐|토스|뱅크|금융|주식|예산|정산/,['잔돈노트','차곡통장','돈의흐름']],
 [/식단|요리|레시피|냉장고|재료/,['한끼집','오늘한상','요리수첩']],
 [/맛집|식당|외식|식사/,['한술지도','맛길','한입동네']],
 [/운동|러닝|피트니스|헬스|달리기|산책|strava/i,['한걸음','페이스온','내속도']],
 [/스터디|공부|수업|학습|단어|시험|강의|강좌|듀오링고/,['모여스터디','배움칸','한뼘공부']],
 [/병원|건강|의료|진료|약국|복약|진찰/,['온케어','튼튼수첩','곁에건강']],
 [/여행|숙소|관광|호텔|에어비앤비|관광지/,['여정집','떠나는날','한뼘여행']],
 [/지도|교통|대중교통|지하철|길찾기|버스/,['길모아','다음정류장','길동행']],
 [/사진|이미지|포트폴리오|갤러리|인스타|핀터레스트/,['빛서랍','모먼트북','한컷사이']],
 [/메신저|카톡|카카오톡|채팅|대화|디스코드/,['사잇말','말동무','톡이음']],
 [/음악|노래|오디오|스포티파이|멜론|팟캐스트/,['소리결','듣는밤','온에어']],
 [/영화|동영상|영상|미디어|유튜브|넷플릭스/,['장면집','보다온','플레이룸']],
 [/중고|교재|거래|당근|번개장터/,['다시마켓','바통장터','이웃가게']],
 [/옷|쇼핑|쿠팡|주문|장바구니|패션|무신사|쇼핑몰|커머스/,['고른마켓','담다숍','취향가게']],
 [/독서|책|도서/,['책갈피숲','읽는사이','서가록']],
 [/커뮤니티|게시판|소셜|친구|모임|동네|블로그|에브리타임|소개팅/,['사이마당','동그라미','모여봄']],
 [/예약|대여|접수/,['자리온','약속칸','일정마루']],
 [/반려|애견|펫/,['포근발','꼬리마을','멍냥일지']],
 [/메모|정리|문서|기록|노트|자료/,['한칸노트','작은서랍','적어봄']],
 [/디자인|화면|편집|피그마|캔바/,['그림결','스케치룸','모양집']]
]
export function isPhrase(name:string){
 return /같[은이]|처럼|비슷|유사|참고|스타일로|만들|싶|하는|되는|인데|해서|했으면|하는데|해줘|해\s*줘|합니다|해요|습니다|주세요|위한|할 수|하고|이런|하듯|(?:을|를|에서|으로|이랑|와|은|는|과|한테|에게|거나|거든|할|하는|해서)$/.test(name)
}
export function nameIdeas(idea:string,aiName?:string){
 const text=idea.slice(0,12000)
 const choices=themes.find(([re])=>re.test(text))?.[1]??['모아온','한뼘','담아봄']
 const ai=aiName?.trim()
 const usable=ai&&!isPhrase(ai)&&ai.length<=24&&!text.replace(/\s/g,'').includes(ai.replace(/\s/g,''))
 return [...new Set([...(usable?[ai]:[]),...choices])].slice(0,3)
}
export function proposedName(p:Project,plan?:Planning){
 const written=briefName(p.idea)
 if(written)return written
 if(plan?.blueprint?.name)return nameIdeas(p.idea,plan.blueprint.name)[0]
 return p.name&&!isPhrase(p.name)?p.name:nameIdeas(p.idea)[0]
}
export function oldPlaceholder(p:Project){
 return !p.sample&&p.mode!=='blank'&&!briefName(p.idea)&&!p.history.includes('프로젝트 이름 변경')&&
   p.idea.includes(p.name)&&(isPhrase(p.name)||p.name.length>=16)
}
// Change only untouched brand labels. Never replace text inside user content.
export function applyName(p:Project,name:string):Project{
 const prev=p.name
 const text=(s:string)=>s===prev?name:s===prev+' 관리'?name+' 관리':s
 const relabel=(e:El)=>!e.locked&&['app-splash-poster','app-feed-top','title','hero','app-chat-heading'].includes(e.type)?
   {...e,label:text(e.label)}:e
 return {...p,name,plan:{...p.plan,name},journeyName:p.journeyName===prev?name:p.journeyName,
   screens:p.screens.map(s=>({...s,elements:s.elements.map(relabel)})),
   web:p.web&&{...p.web,pages:p.web.pages.map(page=>({...page,sections:page.sections.map(section=>
     section.locked?section:{...section,title:text(section.title)})}))}}
}
