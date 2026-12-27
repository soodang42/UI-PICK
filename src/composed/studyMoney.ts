import type {Kind} from './schema'
import type {Log} from './logs'
import type {Rows} from './records'
import {socialFor,type SocialMode} from './social'
import {placeFor,type PlaceMode} from './places'
import {showFor,type ShowMode} from './shows'
// Banks, savings, words to learn and online lessons: each one is about
// doing something next, not about writing a diary entry.
export type Mode='bank'|'save'|'words'|'course'|'focus'|'group'|SocialMode|PlaceMode|ShowMode
type Three=[string,string,string]
const days='월화수목금토'
const make=(mode:Mode,noun:string,types:number[],scene:Log['scene'],kinds:Kind[],examples:Three,columns:[string,Three][],label:string,values:string[],summary:string[]):Log=>({mode,noun,types,scene,kinds,examples:[...examples],
 measured:{label,items:values.map((v,i)=>days[i]+'|'+v),summary},
 rows:{exact:true,columns:columns.map(([name,values])=>({name,values,badge:false})),details:[0,1,2].map(i=>columns.map(([,v])=>v[i]).join(' · ')),states:[]} as Rows})
const words:[RegExp,Three,Three][]=[
 [/일본어|일어/,['旅','花火','約束'],['여행','불꽃놀이','약속']],[/중국어/,['旅行','朋友','天气'],['여행','친구','날씨']],[/한자/,['山','花','友'],['메 산','꽃 화','벗 우']],
 [/스페인어/,['viaje','amigo','lluvia'],['여행','친구','비']],[/프랑스어|불어/,['voyage','ami','pluie'],['여행','친구','비']],[/독일어/,['Reise','Freund','Regen'],['여행','친구','비']],
 [/./,['journey','curious','harvest'],['여행, 여정','궁금해하는','수확, 거두다']]]
const other=/예약|예매|쇼핑|판매|중고|모집|구인|구직|채용|알바|동호회|매장|손님|고객|직원|게임|후기|리뷰|평가|추천|신청|커뮤니티|가계부|용돈|지출|생활비|예산|정산/
export const lifeFor=(text:string):Log|undefined=>ownLife(text)||socialFor(text)||placeFor(text)||showFor(text)
export function ownLife(text:string):Log|undefined{
 // Accounts side by side, or lessons to choose from, are rows to compare.
 if(other.test(text)||/(?:통장|계좌)\s*(?:별|마다)|별점|가격/.test(text))return
 if(/적금|저축|저금|예금|돈\s*모으/.test(text))return make('save','적금',[16,17],'gift',['field','stats','list','chart'],['여행 적금','비상금 모으기','노트북 사기'],
  [['모은 돈',['1,200,000원','850,000원','640,000원']],['목표',['목표 2,000,000원','목표 1,000,000원','목표 1,600,000원']]],'이번 주 모은 돈',['20,000원','10,000원','30,000원','15,000원','25,000원','50,000원'],['모은 돈|2,690,000원','이번 달|300,000원','목표|4,600,000원'])
 if(/은행(?!나무|잎)|뱅킹|송금|계좌|통장|이체/.test(text)&&!/(?:혈액|문제|단어|씨앗)\s*은행/.test(text))return make('bank','통장',[16,17],'desk',['field','stats','list','chart'],['편의점','월급','지우에게 보냄'],
  [['금액',['-4,800원','+2,300,000원','-30,000원']],['분류',['간식','들어온 돈','보낸 돈']]],'이번 주 쓴 돈',['12,000원','31,000원','8,500원','24,800원','9,000원','38,000원'],['내 통장|2,480,000원','이번 달 쓴 돈|684,500원','들어온 돈|2,300,000원'])
 if(/단어|어휘|플래시\s*카드|암기\s*카드|한자/.test(text)&&!/타이머|단어\s*은행|구절|문장|시집|떠오른|소설/.test(text)&&(text.length<16||/외우|외운|외울|암기|공부|학습|단어장|카드|어휘/.test(text))){
  const [,terms,meanings]=words.find(([cue])=>cue.test(text))!
  return make('words','단어',[27,22],'book',['field','cards','stats','chart','list'],terms,[['뜻',meanings]],'외운 단어',['8개','15개','10개','18개','9개','12개'],['오늘|12개','연속|6일','목표|20개'])
 }
 if(/인강|강의(?!실|\s*(?:시간표|일정|노트|평))|강좌|온라인\s*(?:수업|클래스)/.test(text)&&!/타이머|시간표|출석|일정/.test(text))return make('course','강의',[27,22],'book',['stats','list','search','chart'],['디자인 기초','처음 만나는 파이썬','하루 10분 영어 회화'],
  [['들은 강의',['8강','5강','14강']],['전체',['모두 12강','모두 20강','모두 24강']]],'이번 주 들은 강의',['1강','2강','1강','3강','1강','2강'],['이번 주|10강','연속|6일','목표|14강'])
}
