import weights from '../learned/layout.json' with {type:'json'}

export const specs={
 search:['탐색','찾아보기','검색어로 원하는 항목을 찾아보세요.','search-bar','찾기','모아','116A6F'],
 map:['장소 지도','지도 보기','지도에서 핀을 눌러 장소별 정보를 확인하세요.','pro-map-list','지도','길','087866'],
 record:['새 기록','기록 남기기','지금 확인한 내용을 남기고 최근 기록을 모아 보세요.','text-field','수첩','기록','4658B5'],
 track:['변화 추이','추이 보기','날짜를 고르고 값을 조절해 변화를 확인하세요.','progress-bar','로그','흐름','086990'],
 schedule:['일정','일정 잡기','날짜를 고르고 다음 일정을 정해 보세요.','pro-month','달력','약속','5D54AC'],
 alert:['알림 설정','알림 맞추기','잊지 않도록 알림 받을 시각을 정해 보세요.','pro-bell','알림','때','B54432'],
 calculate:['계산기','계산하기','값을 차례로 입력해 결과를 확인하세요.','pro-quantity','셈','계산','1C668F'],
 compare:['나란히 비교','비교하기','후보별 차이를 비교하고 더 나은 쪽을 골라 보세요.','pro-compare-table','비교','비교','4748AC'],
 capture:['사진 첨부','사진 추가','기기에서 사진을 선택해 미리 보세요.','file-upload','앨범','사진','904373'],
 share:['함께 보기','공유하기','어떻게 공유할지 선택해 보세요.','share-sheet','이음','함께','B63C51'],
 discuss:['이야기','대화하기','궁금한 점이나 새로운 소식을 남겨 보세요.','chat-bubbles','톡','이야기','166B62'],
 checklist:['체크리스트','하나씩 확인','필요한 항목을 추가하고 마칠 때마다 체크하세요.','list','체크','할일','2A6D51'],
 vote:['의견 투표','투표하기','원하는 후보에 한 표를 남기고 결과를 확인하세요.','pro-chips','투표','한표','6943BE'],
 timer:['타이머','시간 재기','시작과 정지를 눌러 걸린 시간을 재 보세요.','time-picker','시계','시간','994023'],
 save:['보관함','모아 보기','마음에 드는 항목만 골라 두세요.','pro-love','서랍','보관','B1305F'],
 order:['주문 확인','주문서 보기','주문할 내용과 수량을 최종 확인하세요.','order-review','상점','가게','A44722'],
 review:['평가','평가 남기기','별점으로 이번 경험을 남겨 보세요.','pro-rating','별점','후기','965022'],
 play:['재생','바로 듣기','재생 버튼으로 샘플 사운드를 들어 보세요.','progress-bar','파동','소리','5B409C']
} as const
export type ActionId=keyof typeof specs
export const actionIds=Object.keys(specs) as ActionId[]
export const isAction=(id:unknown):id is ActionId=>typeof id==='string'&&Object.hasOwn(specs,id)
export const layouts={list:'목록형',panel:'도구형',cover:'큰 표지형'}
export type Layout=keyof typeof layouts
export type Composition={
  topic:string; actions:ActionId[]; layout:Layout; explicit?:Layout
  origin:'catalog'|'inferred'|'actions'|'suggestion'
}
export const hasTool=(action:ActionId)=>!['capture','share'].includes(action)
export function isComposition(o?:Composition){
  return !!o&&typeof o.topic==='string'&&o.topic.length<=32&&Array.isArray(o.actions)&&o.actions.length>0&&o.actions.length<=actionIds.length&&
    new Set(o.actions).size===o.actions.length&&o.actions.every(isAction)&&Object.hasOwn(layouts,o.layout)&&
    (o.explicit===undefined||Object.hasOwn(layouts,o.explicit))&&['catalog','inferred','actions','suggestion'].includes(o.origin)
}
export function recommendLayout(actions:ActionId[]):Layout{
  const score=weights.bias.slice()
  for(const id of new Set(actions))weights.features[id].forEach((w,i)=>score[i]+=w)
  return weights.labels[score.indexOf(Math.max(...score))] as Layout
}
export function variant(open?:Composition){
  return open?.explicit||open?.layout
}
export function openKey(action:ActionId){return 'tool_'+action}
export function tagFor(action:ActionId){return 'tool:'+action+'|'+specs[action][3]}
export function toolFrom(el?:{tag?:string;action?:string;type:string}){
  if(el?.action!=='demo'||typeof el.tag!=='string')return
  const [key,original]=el.tag.split('|')
  const action=key.replace(/^preview:tool_|^tool:/,'')
  if(key!==action&&isAction(action)&&hasTool(action)&&el.type===original&&el.type===specs[action][3])return action
}
export function brandNames({topic,actions:[primary]}:Composition){
  const stem=topic==='나의 관심사'?'모아':topic.length>9?topic.split(/\s+/).at(-1)!:topic.replace(/\s+/g,'')
  const [,,,,end,noun]=specs[primary]
  const names=[stem.endsWith(end)||stem.length>6?stem+'온':stem+end,noun+'결','오늘의 '+stem]
  return names.filter((s,i)=>names.indexOf(s)===i)
}
