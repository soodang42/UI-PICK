import {entries as patterns} from './ranker/model'
export const sampleInfo=(key:string)=>key.startsWith('ui:')?patterns.find(p=>p.id===key.slice(3)):undefined
// Features are opt-in and resolve to real, reachable modules, never free-form route names.
export const blocks=[
 ['sheet','표','행과 열 편집 · 정렬',/(?:^|[\s,·.])표(?=[을를로가도와에만랑\s,.!]|$)|(?<!턴|타임|식탁)테이블(?!게임|탑|웨어)|비교표|데이터표|수치표|가격표|기록표|수량표|표형식|스프레드시트/],
 ['check','체크리스트','할 일 추가 · 완료 체크',/체크\s*리스트|할\s*일|준비물\s*(?:목록|체크)|투두|확인\s*목록/],
 ['note','메모','메모 작성 · 목록 관리',/메모(?!리)|한줄\s*노트|비망록|쪽지장/],
 ['timer','타이머','시간 설정 · 일시 정지',/타이머|카운트\s*다운|뽀모도로/],
 ['chart','차트','선 · 막대 · 도넛 그래프',/차트|(?<!목표)그래프|(?:수치|기록|횟수|분포|비율)(?:를|을)?\s*시각화/],
 ['board','작업 보드','할 일 · 진행 중 · 완료',/칸반|(?:카드|업무|작업|과제|프로젝트|진행)\s*보드|(?:할\s*일|작업|카드)(?:을|를)?\s*(?:진행\s*중|단계별로|상태별로)/],
 ['agenda','일정','달력 · 일정 추가',/캘린더|달력|일정(?:표|을|도|과|관리|\s*추가|\s*관리)|스케줄/],
 ['rooms','채팅','대화방 · 메시지 보내기',/채팅|대화방|채팅방|메신저|실시간\s*대화|단톡/],
 ['callLobby','영상 통화','입장 준비 · 통화 체험',/영상\s*(?:통화|회의)|화상\s*(?:통화|회의)|캠\s*(?:켜기|통화|화면)/],
 ['teamSpace','멤버','팀 초대 · 권한 관리',/(?:팀원|멤버|팀)\s*(?:을|를)?\s*(?:초대|관리|권한)/],
 ['editMe','프로필','이름 · 프로필 편집',/프로필/],
 ['inbox','알림함','알림 목록 · 읽음 표시',/알림\s*(?:함|목록|센터|내역|모아)/],
 ['insights','통계','기간별 추이 · 기록',/통계|추이|분석\s*리포트/],
 ['gallery','사진','사진 선택 · 편집',/(?:사진|이미지)\s*(?:을|를|도)?\s*(?:업로드|추가|첨부|고르기)|갤러리/],
 ['collections','폴더','분류 · 폴더 관리',/폴더|보관함|컬렉션\s*관리/],
 ['mapSearch','지도','위치 찾기 · 장소 저장',/지도(?!록|교수|자|안|법)|위치\s*검색/],
 ['date','예약','날짜 · 시간 선택',/예약\s*(?:기능|화면|하기|신청|버튼|도|을|페이지)|방문\s*예약/],
 ['reviews','리뷰','평가 · 후기 쓰기',/리뷰|후기|별점/],
 ['feed','커뮤니티','게시물 · 댓글',/커뮤니티|게시판|소식\s*피드/],
 ['plans','이용권','요금제 · 구독 체험',/구독|요금제|이용권|멤버십|유료\s*플랜/],
 ['checkout','결제','주문 확인 · 결제 체험',/결제(?!내역|기록|취소|실패)|체크아웃/],
 ['tracking','배송 조회','배송 과정 · 주문 정보',/배송\s*(?:현황|추적|조회|상태)/],
 ['support','문의','문의 작성 · 접수',/고객\s*센터|고객\s*지원|문의\s*(?:하기|창|버튼|게시판)/]
] as const
export type SimpleBlock=typeof blocks[number][0]
export type Block=SimpleBlock|`ui:${string}`
export function getBlock(key:string):readonly [Block,string,string,RegExp?]|undefined{
 const sample=sampleInfo(key)
 return sample?['ui:'+sample.id as Block,sample.actions[0],sample.name]:blocks.find(([id])=>id===key)
}
export function unpack(value?:string):Block[]{
 return [...new Set((value||'').split(',').filter((k):k is Block=>!!getBlock(k)))]
}
export const canPin=(id:Block)=>['sheet','note','check','timer','chart','board'].includes(id)||!!sampleInfo(id)
export function pinned(look:Record<string,string>){
 return unpack(look.kit).find(id=>id===look.kitMain&&canPin(id))
}
export const namesOf=(ids:Block[])=>ids.map(k=>getBlock(k)![1]).join(' · ')
// Keep each command attached to its own noun or joined list. A rejected option
// in an addition request is not permission to delete an existing shortcut.
type BlockIntent='mention'|'add'|'move'|'remove'|'omit'
function blockIntents(text:string){
 const result=new Map<Block,BlockIntent>()
 const normalized=text.normalize('NFKC')
  .replace(/(?:기차|항공|영화|콘서트|입장|공연|승차|열차|버스|교통|대기|번호|시간|시각|출발|도착)\s*표(?!시)/g,'승차권')
  .replace(/(?:구독|정기)?\s*결제(?:한|했던|된)?\s*(?:내역|이력|기록|실패|취소|환불|결과|상태|여부|오류)/g,'구매 내역')
  .replace(/(?:카메라\s*(?:를|도)?\s*(?:켜고|키고|켠|킨)|화상으로)(?=.{0,20}(?:공부|스터디|자습))/g,'영상통화')
  .replace(/(?<!홈|펫|액션)(?:웹\s*)?캠\s*(?:을|도)?\s*(?:켜|키|켠|켤|킨|킬)(?!지|진)/g,'영상통화')
  .replace(/(?:캠|화상)\s*스터디/g,'영상통화')
  .replace(/채팅방|단톡방/g,'채팅').replace(/메모장/g,'메모').replace(/지도\s+교수/g,'담당교수')
  .replace(/일정(?!\s*(?:시간|기간|간격|수준|한도))(?:표|(?=[을은이도과만에,·\s]|$))/g,'캘린더')
  .replace(/예약(?=[은과만,·]|$|\s*(?:추가|넣|삭제|바로가기))/g,'예약기능')
  .replace(/(?<![가-힣])표(?=추가|넣|빼|삭제|만들|은|는|및|하고|[·/])/g,'데이터표')
 const terms=blocks.map(([id,,,pattern])=>({id,pattern:new RegExp(pattern.source,'g')}))
 for(const sentence of normalized.split(/[。.!?;\r\n]|하지만/)){
  const hits=terms.flatMap(({id,pattern})=>Array.from(sentence.matchAll(pattern),hit=>({
   id,start:hit.index!,end:hit.index!+hit[0].length
  }))).sort((a,b)=>a.start-b.start)
  if(!hits.length&&/(?:삭제하|제거하|빼|지우|없애)지\s*(?:는\s*)?(?:마|말|않)|삭제\s*취소/.test(sentence)){
   for(const [id,action] of result)if(action==='remove')result.delete(id)
  }
  for(let i=0;i<hits.length;){
   let j=i+1
   while(j<hits.length&&/^(?:[와과랑,·/+]|이랑|하고|및|또는|이나|나|그리고)+$/.test(
    sentence.slice(hits[j-1].end,hits[j].start).replace(/\s/g,'')
   ))j++
   const lead=sentence.slice(hits[i-1]?.end??0,hits[i].start).replace(/\s/g,'')
   const after=sentence.slice(hits[j-1].end,hits[j]?.start).replace(/\s/g,'')
   const verb=after.replace(/^(?:[은는을를가이도]|만(?!들))?(?:기능|화면|바로가기|메뉴|버튼)?(?:[은는을를가이도]|만(?!들))?(?:홈에서|홈에)?/,'')
   let intent:BlockIntent='mention'
   if(/^(?:그대로|유지|남겨|말고|대신|아니라|아니고|아닌|빼고|제외|필요(?:가)?없|없[이어는]|안(?:해|할|넣|써|보|쓰|만들|추가|쓸)|원하지|하지|싫어)/.test(verb)||
      /지(?:는|도)?(?:마|말|않)|(?:추가|사용|생성|연결)안(?:해|할|하)/.test(verb)){
    intent='omit'
   }else if(/^(?:(?:삭제|제거)(?:해|하고)?|지워|빼|없애)(?:줘|주세요|주고|줄래|주실래요|줘요|요)?[,~]*$/.test(verb)){
    // Match the entire removal instruction. "메모 내용 삭제" is not "메모 삭제".
    intent=i>0&&/^(?:안에|안의|안에서|속의?|중|에서|에있는|에)$/.test(lead)?'omit':'remove'
   }else if(/삭제|제거|지워|빼|없애/.test(verb)){
    intent='omit'
   }else if(/맨앞|첫번째|앞으로|우선/.test(verb)||/(?:맨앞|첫번째)(?:에|로)?$/.test(lead)){
    intent='move'
   }else if(/추가|넣|붙|만들|배치|연결|생성/.test(verb)||/추가$/.test(sentence.slice(hits[j-1].start,hits[j-1].end))){
    intent='add'
   }
   for(const hit of hits.slice(i,j)){
    if(intent==='omit'||intent==='remove')result.delete(hit.id)
    if(intent!=='omit'&&(intent!=='mention'||!result.has(hit.id)))result.set(hit.id,intent)
   }
   i=j
  }
 }
 return result
}
export function inferBlocks(text:string):Block[]{
 return [...blockIntents(text)].filter(([,intent])=>intent!=='remove').map(([id])=>id)
}
export function editBlocks(text:string,current:string|undefined,locked:boolean){
 const intents=blockIntents(text)
 const ids=(action:BlockIntent)=>[...intents].filter(([,intent])=>intent===action).map(([id])=>id)
 const remove=ids('remove'),move=ids('move'),add=ids('add')
 if(!remove.length&&!move.length&&!add.length)return
 if(locked)return {message:'홈 바로가기가 잠겨 있어요. 먼저 잠금을 풀어 주세요.'}
 const old=unpack(current)
 const rest=old.filter(id=>!remove.includes(id)&&!move.includes(id))
 const next=[...new Set([...move,...rest,...add])]
 if(next.join()===old.join())return {message:remove.length?'해당 기능이 바로가기에 없어요.':'이미 적용된 구성이에요.'}
 const changes=[]
 const removed=remove.filter(id=>old.includes(id)),added=add.filter(id=>!old.includes(id))
 if(removed.length)changes.push(namesOf(removed)+' 바로가기를 뺄게요.')
 if(move.length)changes.push(namesOf(move)+' 바로가기를 맨 앞에 놓을게요.')
 if(added.length)changes.push(namesOf(added)+' 바로가기를 홈에 추가할게요.')
 return {value:next.join(),message:changes.join(' ')}
}
