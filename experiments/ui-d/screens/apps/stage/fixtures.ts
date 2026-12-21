export const rooms = ['메인홀 A', '라이브룸 B', '스튜디오 C']
export const weekdays = [...'월화수목금토일']
export const two = (n: number) => String(n).padStart(2, '0')
export const clock = (n: number) => two(Math.floor(n/60))+':'+two(n%60)
export type Block = {id:string; name:string; day:number; at:number; duration:number; place:number; confirmed:boolean; genre:string; count:number; needs:string}
export const when = (b:Pick<Block,'at'|'duration'>) => clock(b.at)+'–'+clock(b.at+b.duration)
export const dayName = (day:number) => '12월 '+(21+day)+'일 '+weekdays[day]+'요일'
const bands = [
  ['유리정원','오프비트','새벽열차','로우키','청춘극회','한낮의 꿈'],
  ['모노톤','여름의 집','한강소년','정다인','스텝업','물결'],
  ['브릭스','느린산책','온유','샛별','상상무대','살롱'],
  ['포레스트','유월','헤이븐','라운드','등대지기','저녁노을'],
  ['모래시계','민들레','리버티','한소리','헬로우','그림자'],
  ['반딧불','블루스톤','레이지데이','슬로우','숲속극장','월광'],
  ['무지개','작은 행성','먼 바다','주파수','어제오늘','피아노'],
]
const demo = [
  {at:780,duration:60,place:1,confirmed:true,genre:'어쿠스틱',count:2,needs:'통기타 DI 2채널, 보컬 마이크 2대'},
  {at:840,duration:90,place:0,confirmed:true,genre:'재즈 밴드',count:6,needs:'드럼, 건반, 스탠딩 마이크'},
  {at:900,duration:60,place:0,confirmed:false,genre:'인디 밴드',count:4,needs:'보컬 마이크 2대, 기타 앰프 1대'},
  {at:900,duration:60,place:1,confirmed:true,genre:'솔로 보컬',count:1,needs:'무선 마이크, 모니터 스피커'},
  {at:960,duration:60,place:2,confirmed:false,genre:'낭독극',count:5,needs:'의자 5개, 이동식 조명'},
  {at:1020,duration:60,place:0,confirmed:false,genre:'피아노',count:1,needs:'전자 피아노, 페달'},
]
export const initial = () => bands.flatMap((group,day)=>demo.map((b,i)=>({...b,day,id:day+'-'+i,name:group[i]})))
export const overlap = (a:Block,b:Block) => a.id!==b.id && a.day===b.day && a.place===b.place && a.at < b.at+b.duration && a.at+a.duration>b.at
export const collision = (b:Block, all:Block[]) => all.find(q=>q.confirmed && overlap(q,b))
export const clash = (a:Block,b:Block) => (Math.min(a.at+a.duration,b.at+b.duration)-Math.max(a.at,b.at))+'분'
export const inside = (q:Block) => q.at >= 720 && q.at + q.duration <= 1200
export const openTimes = (b:Block, all:Block[], preferred?:number) => {
  const choices:Block[] = []
  const add = (q:Block) => {
    if(inside(q) && !collision(q,all) && !(q.place===b.place&&q.at===b.at) && !choices.some(x=>x.place===q.place && x.at===q.at)) choices.push(q)
  }
  if (preferred!==undefined) add({...b,place:preferred})
  rooms.forEach((_,i)=>add({...b,place:i}))
  for (let step=1;step<=14;step++) {
    for (const sign of [1,-1]) add({...b,at:b.at+step*sign*30})
    if(choices.length>=3)break
  }
  return choices.slice(0,3)
}
const shared={font:'Pretendard, sans-serif',duration:'220ms',gap:'16px'}
export const specs=[
  {id:'sj-stage-01',title:'리허설 캘린더', action:'겹친 시간을 찾아 조정',layout:'요일 띠와 공간별 시간표',nav:'일정과 신청, 이력 탭',
   theme:{...shared,bg:'#FFFFFF',surface:'#F6F6FB',ink:'#20212B',muted:'#656877',accent:'#5848DB',onAccent:'#FFFFFF',line:'#E2E4EC',radius:'16px'},
   steps:['겹친 일정 선택','신청 상세','대체 시간 비교','변경 확정','시간표 확인','되돌리기']},
  {id:'sj-stage-02',title:'사운드 체크', action:'대기 중인 신청 검토',layout:'인쇄 티켓과 우선 처리 목록',nav:'대기와 확정 필터',
   theme:{...shared,bg:'#151516',surface:'#252527',ink:'#FBF9F2',muted:'#B8B6B3',accent:'#FF8044',onAccent:'#151516',line:'#39393D',radius:'10px'},
   steps:['대기 티켓 선택','신청 상세','대체 시간 비교','변경 확정','처리 결과','되돌리기']},
  {id:'sj-stage-03',title:'스페이스 보드', action:'빈 연습실에 대기 팀 배정',layout:'입체 평면도와 선택한 방의 상태판',nav:'공간별 탐색과 시간 선택',
   theme:{...shared,bg:'#E3F2EC',surface:'#FFFFFF',ink:'#0E382D',muted:'#4C7067',accent:'#036956',onAccent:'#FFFFFF',line:'#C6DCD4',radius:'21px'},
   steps:['빈 연습실 선택','배정할 신청','신청 상세','대체 공간 비교','변경 확정','되돌리기']},
]
