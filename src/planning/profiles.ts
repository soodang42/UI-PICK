import type {Planning} from './types'
import {predictIntent} from '../learned/intent'
import {recipeForText} from './generic'

type Profile={label:string;accent:string;names:string[]}
const brand=(label:string,accent:string,...names:string[]):Profile=>({label,accent,names})
const profiles:Record<string,Profile>={
 observation:brand('자연 관찰','#216C55','발견일지','숲의눈','바깥수첩'),
 craft:brand('공예 작업','#AB464E','한코한코','지은결','작업바구니'),
 collection:brand('수집품 관리','#7051AC','소장함','취향서랍','아껴둔것들'),
 practice:brand('악기 연습','#4450B9','작은마디','소리연습장','다음박자'),
 maintenance:brand('점검과 정비','#275C93','정비수첩','고쳐봄','손볼때'),
 care:brand('돌봄 기록','#137764','보듬','곁에봄','오늘돌봄'),
 inventory:brand('재고 관리','#1D639B','곳간','채울때','한칸재고'),
 reading:brand('독서 기록','#916044','읽는사이','한쪽더','책장너머'),
 finance:brand('예산 관리','#1769BB','잔돈노트','차곡통장','오늘장부'),
 meal:brand('식단 계획','#A6532E','오늘한상','한끼집','식탁일기'),
 recipe:brand('레시피','#C64D34','키친노트','한끼집','오늘한상'),
 study:brand('공부와 복습','#4058CD','한뼘공부','배움칸','다시한장'),
 garden:brand('텃밭 가꾸기','#43702F','작은밭','씨앗달력','텃밭살이'),
 exercise:brand('운동 기록','#13725E','한걸음','페이스온','내속도'),
 sleep:brand('수면 관리','#554AA2','고요한밤','잠결','오늘의쉼'),
 health:brand('건강 기록','#086E82','건강수첩','몸의리듬','오늘안부'),
 diary:brand('일기','#91528A','하루결','마음한쪽','기분온도'),
 note:brand('메모 정리','#496491','한칸노트','작은서랍','적어봄'),
 quest:brand('성장형 플래너','#087963','하루퀘스트','레벨로그','모험수첩'),
 routine:brand('일정과 습관','#2660B4','하루칸','틈새노트','오롯이'),
 travel:brand('여행 계획','#1467A8','여정집','떠나는날','한뼘여행'),
 delivery:brand('음식 배달','#BD3D23','한끼온','밥도착','한입마실'),
 music:brand('음악 감상','#5846AB','소리결','듣는밤','온에어'),
 booking:brand('예약','#2758BE','자리온','약속칸','일정마루'),
 chat:brand('대화','#147956','사잇말','말동무','톡이음'),
 social:brand('커뮤니티','#324BB7','사이마당','동그라미','모여봄'),
 shopping:brand('쇼핑','#A64E62','고른마켓','담다숍','취향가게')
}
export const profile=(key?:string)=>key&&Object.hasOwn(profiles,key)?profiles[key]:undefined
export const domains=Object.entries(profiles).map(([id,entry])=>({id,label:entry.label}))
  .sort((a,b)=>a.label.localeCompare(b.label,'ko'))
export const niche=new Set(['observation','craft','collection','practice','maintenance','care','inventory','reading'])
export function classify(plan:Planning){
 if(plan.manualIntent&&profile(plan.manualIntent))return {plan:{...plan,intent:plan.manualIntent},selected:plan.manualIntent,learned:false}
 const input=plan.items.filter(i=>i.status==='confirmed'&&['purpose','screen','feature'].includes(i.kind)).map(i=>i.text).join(' ').slice(0,6000)
 // A short reference can be drowned out by the common endings in a request.
 const reference=input.match(/^(.{2,40}?)(?:\s*(?:와|과|이랑|랑|하고)?\s*(?:같은|같이|처럼|비슷한|스타일의))\s*(?:앱|웹|어플|서비스|플랫폼|사이트)/)?.[1]
 const prediction=predictIntent(reference||input)
 const direct=/(?:오일|소모품|타이어|필터|체인|주행거리|오토바이).{0,30}(?:정비|갈아|점검|교체|수리|갈\s*때)/.test(input)?'maintenance':
   /목도리|뜨던|단수|코\s*수|털실|뜨기|옷본|도안/.test(input)&&!/출퇴근|운동|상하수도|단수\s*예정/.test(input)?'craft':
   /울음소리|새소리|조류|철새|조개껍질|버섯\s*종|탐조|동식물|도감\s*관찰/.test(input)?'observation':recipeForText(input)
 const intent=prediction.accepted&&profile(prediction.label)?prediction.label:undefined
 const selected=intent==='quest'&&/게임|성장|미션|핀치|finch|키우|레벨|보상/i.test(input)&&(!direct||['routine','note'].includes(direct))?'quest':
   direct&&!['diary','health','note'].includes(direct)?direct:intent||direct
 return {plan:{...plan,intent:selected},selected,learned:!!intent&&intent===selected}
}
