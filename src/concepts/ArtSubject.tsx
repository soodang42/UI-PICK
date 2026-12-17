import type {Project} from '../types'

// Paths share a central 100 × 96 artboard. Their negative space doubles as a
// second printing plate, glossy highlights, or illuminated engraving.
const cuts={
  quest:[
    'M-23-32Q-39-32-45-10L-52 17Q-55 38-42 38Q-34 39-20 22H20Q34 39 42 38Q55 38 52 17L45-10Q39-32 23-32Q10-32 0-29Q-10-32-23-32Z',
    'M-29-15H-21V-7H-13V1H-21V9H-29V1H-37V-7H-29Z M17 0a6 6 0 1 0 .01 0M31-14a6 6 0 1 0 .01 0M-6 10h12v3H-6Z'
  ],
  food:[
    'M-46-10C-46-49 46-49 46-10Q46-7 42-7H-42Q-46-7-46-10ZM-42-2H42a8 8 0 0 1 0 16H-42a8 8 0 0 1 0-16M-46 19H46Q46 39 29 39H-29Q-46 39-46 19Z',
    'M-28-19l5-5 2 3-5 5ZM-11-26l3-3 5 5-3 3ZM8-23l5-5 2 3-5 5ZM21-17l5-5 2 3-5 5ZM-1 0H28L13 11Z'
  ],
  coffee:[
    'M-43-19H22V-14Q53-22 50-1Q50 19 18 17Q15 26 7 29H-28Q-43 23-43-19ZM-49 34H40Q37 42 27 42H-36Q-46 41-49 34ZM-20-25Q-36-34-18-46Q-23-38-16-35Q-9-30-20-25ZM-3-25Q-14-31-3-41Q-6-34-1-32Q3-30-3-25Z',
    'M22-6Q43-11 41 0Q40 9 20 10ZM-26 0Q-26-9-19-9Q-12-9-10-4Q-3-13 3-7Q10 0-10 14Q-26 5-26 0Z'
  ],
  nature:[
    'M-55 36L-14-35Q-11-40-8-35L6-10L19-26Q21-29 23-25L55 36ZM6-26a14 14 0 1 1 27-6Q21-41 14-31L9-23Z',
    'M-30 3L-11-29L5 0L-8-7L-14-1L-17-6ZM11-4L20-20L36 7L23-2L17 1L16-3ZM-16 36C-24 22 8 15 9 5C18 19-7 23 5 36Z'
  ],
  music:[
    'M-17 8V-29L37-43V14C37 30 4 38 4 20Q4 7 26 6V-18L-6-10V26C-6 42-40 50-40 33Q-40 19-17 18Z',
    'M-10-25L30-35V-31L-10-20Z'
  ],
  heart:[
    'M0 42Q-47 9-47-13C-47-43-16-48 0-28C16-48 47-43 47-13Q47 9 0 42Z',
    'M-36-5H-19L-11-20L1 5L9-11L15-5H33V1H13L10-2L1 17L-11-6L-14 1H-36Z'
  ],
  pet:[
    'M-30 20Q-30 13-17 1C-7-11 7-11 17 1Q33 16 30 27Q26 41 11 37Q0 33-11 37Q-30 43-30 20ZM-46-10a10 13-22 1 0 19-6a10 13-22 1 0-19 6M-24-29a10 13-14 1 0 20-3a10 13-14 1 0-20 3M46-10a10 13 22 1 0-19-6a10 13 22 1 0 19 6M24-29a10 13 14 1 0-20-3a10 13 14 1 0 20 3',
    'M-14 13Q-14 3-6 5Q-2 5 0 9Q6 1 12 7Q18 14 0 26Q-14 18-14 13Z'
  ],
  photo:[
    'M-49-16Q-49-26-39-26H-25L-19-37H19L25-26H39Q49-26 49-16V26Q49 36 39 36H-39Q-49 36-49 26Z',
    'M0-19a22 22 0 1 0 .01 0M0-12a15 15 0 1 0 .01 0M-11 4Q-10-6 0-8L0-4Q-6-3-7 4ZM30-18h11v6H30Z'
  ],
  bag:[
    'M-38-18H-24C-24-53 24-53 24-18H38L43 32Q44 41 33 41H-33Q-44 41-43 32Z',
    'M-16-18C-16-42 16-42 16-18ZM0-7Q3 9 20 12Q3 14 0 31Q-3 14-20 12Q-3 9 0-7Z'
  ],
  chat:[
    'M0-40C58-40 69 22 15 31L-20 46L-16 30C-68 19-57-40 0-40Z',
    'M-22-11a6 6 0 1 0 .01 0M0-11a6 6 0 1 0 .01 0M22-11a6 6 0 1 0 .01 0'
  ],
  note:[
    'M-38-34Q-38-41-30-41H31Q38-41 38-34V21L16 43H-31Q-38 43-38 36Z',
    'M-25-25H24V-19H-25ZM-25-9H16V-3H-25ZM-25 7H3V13H-25ZM12 36V17H31Z'
  ],
  study:[
    'M-48-32Q-21-41 0-27Q21-41 48-32V34Q18 28 0 40Q-18 28-48 34Z',
    'M-3-23L3-23V31H-3ZM-39-21Q-26-25-12-20V-15Q-26-20-39-16ZM-39-8Q-26-12-12-7V-2Q-26-7-39-3ZM24-22Q26-7 40-5Q26-3 24 13Q22-3 9-5Q22-7 24-22Z'
  ],
  finance:[
    'M-47 35V5Q-47 0-42 0H-28Q-23 0-23 5V35ZM-12 35V-13Q-12-18-7-18H7Q12-18 12-13V35ZM23 35V-33Q23-38 28-38H42Q47-38 47-33V35Z',
    'M-41 23h12v4h-12ZM-6 23H6v4H-6ZM29 23H41v4H29Z'
  ],
  orbit:[
    'M0-46C8-46 3-17 10-16C18-14 27-44 34-35C41-27 15-15 17-9C20-2 48-9 48 0C48 8 20 3 17 10C16 18 41 28 34 35C26 42 16 16 9 18C2 20 9 46 0 46C-8 46-3 17-10 16C-18 14-27 44-34 35C-41 27-15 15-17 9C-20 2-48 9-48 0C-48-8-20-3-17-10C-16-18-41-28-34-35C-26-42-16-16-9-18C-2-20-9-46 0-46Z',
    'M0-11a11 11 0 1 0 .01 0'
  ],
} as const
export type Subject=keyof typeof cuts
const themes:[Subject,RegExp][]=[
  ['quest',/미션|퀘스트|게임|레벨\s*업|gamif|quest|rpg|game/i],
  ['coffee',/카페|커피|원두|에스프레소|커피숍|café|cafe|coffee/i],
  ['food',/배달|배민|식사|맛집|주방|요리|간식|식단|식당|음식|레시피|냉장고|베이커리|디저트|푸드|한끼|배고|농산물|도시락|food|delivery|meal|cook/i],
  ['pet',/애견|고양이|반려|강아지|유기동물|동물|멍냥|펫|pet\b|dog\b|cats?\b/i],
  ['nature',/여행|자연|야외|풍경|날씨|빙하|얼음|농장|생태|교통|타기|버스|자전거|우주|바다|동굴|관측|지구|낚시|다이빙|해변|환경|공원|숲|텃밭|식물|등산|탐험|산책|탐방|트레킹|캠핑|지도|숙소|천체|별자리|tour|travel|camping|map\b/i],
  ['music',/음악|오디오|사운드|악보|피아노|노래|녹음|스포티파이|멜론|악기|music|audio|podcast/i],
  ['heart',/건강|감정|운동|러닝|달리기|헬스|복약|심박|명상|마음|의료|병원|약국|진료|다이어트|스트레스|수면|fitness|health|sleep/i],
  ['study',/학습|스터디|독서|공부|도서|책|강의|학원|학교|어휘|시험|강좌|수업|교재|book|study|school|learn/i],
  ['finance',/주식|가계부|금융|예산|소비|재무|자산|재정|통계|지출|비트코인|암호화폐|저축|정산|은행|뱅크|토스|stock|finance|budget|money/i],
  ['photo',/사진|포토|포카|인스타|갤러리|영상|동영상|촬영|카메라|영화|유튜브|전시|이미지|video|photo|camera/i],
  ['bag',/상점|쇼핑|마켓|구매|중고|거래|판매|주문|패션|물건|장바구니|쿠팡|shop|store|commerce/i],
  ['chat',/소셜|커뮤니티|채팅|대화|메신저|친구|게시판|모임|모여|디스코드|연락|소통|카톡|카카오톡|chat|talk|community/i],
  ['note',/기록|노트|메모|플래너|습관|계획|일정|일기|다이어리|루틴|할\s*일|관리|체크리스트|예약|노션|record|note|plan|schedule|habit/i]
]
export type ArtInput=Pick<Project,'idea'|'name'|'kind'|'planning'|'screens'|'typedIdea'|'avatar'>
export function subjectFor(p:ArtInput):Subject{
  const plan=p.planning
  if(plan?.manualIntent==='quest'||p.screens.some(s=>s.id==='plan-app-a-quest-create'))return 'quest'
  const name=plan?.composition?.topic||plan?.customTopic||''
  const text=(p.typedIdea||p.idea).slice(0,1200)
  for(const s of [name,text,p.name]){
    const match=themes.find(([,re])=>re.test(s))
    if(match)return match[0]
  }
  if(p.kind==='cafe')return 'coffee'
  if(p.kind==='pet')return 'pet'
  if(p.kind==='book'||p.kind==='study')return 'study'
  switch(plan?.composition?.actions[0]){
    case 'map':return 'nature'
    case 'record':case 'schedule':case 'checklist':return 'note'
    case 'track':case 'calculate':return 'finance'
    case 'capture':return 'photo'
    case 'share':case 'discuss':return 'chat'
    case 'order':return 'bag'
    case 'play':return 'music'
    default:return 'orbit'
  }
}
export function SubjectShape({subject,base,detail}:{subject:Subject;base:string;detail:string}){
  const [a,b]=cuts[subject]
  return <><path d={a} fill={base}/><path d={b} fill={detail} fillRule="evenodd"/></>
}
