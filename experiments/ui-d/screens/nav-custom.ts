import {explorePlan,type Tool} from './explore-config'

type Control='dock'|'field'
type Choice={id:string,name:string}
const menus:Record<string,string>={
 folio:'밑줄이 있는 가로 메뉴', rail:'현재 메뉴만 펼치기', dual:'끝 항목을 크게', thin:'얇은 상단 표시선', ticket:'티켓 모양 구분선', islands:'둥근 개별 버튼', round:'둥근 아이콘 받침',
 bubble:'강조색 말풍선', trail:'점으로 이어진 경로', ledger:'형광펜 표시', console:'눌리는 키패드', fold:'겹친 폴더 탭', raised:'주요 기능을 위로', dial:'눈금이 있는 다이얼', pocket:'부드러운 카드 받침', sleeve:'테두리 있는 키', chapter:'책의 장 번호', card:'색이 차는 카드', garden:'잎사귀 모양 선택', ribbon:'이어지는 리본', stack:'작은 사각 받침', signal:'색으로 채운 선택 칸', thread:'스티치 테두리', dark:'빛나는 선택선',paper:'종이 색인',block:'칸을 나눈 전면 메뉴',stars:'별빛 구분점',orbit:'궤도 위 아이콘',receipt:'영수증 점선',bearing:'나침반 눈금',coast:'작은 상단 선',gem:'짙은 반전 메뉴',stamp:'기울어진 도장'
}
const search:Record<string,string>={rule:'밑줄 한 줄',pill:'둥근 검색창',lens:'그림자 있는 검색창',divide:'아이콘 구분선',stub:'아래쪽 점선 티켓',dock:'아래쪽 캡슐',tag:'모서리 태그',index:'얇은 사각 테두리',code:'점선 테두리'}
// These screens own the original controls themselves, including buttons that act as the search entry.
const ownDock=new Set(['cardcase','lost','perks','podcast','resale','shelter','stay','tide'])
const ownField=new Set([...ownDock,'audio','basket','circle','loop','stitch'])
export function native(key:string,v:number,control:Control){
 return (key==='stage'&&v===0)||(control==='dock'?ownDock:ownField).has(key)
}
// Additional options are chosen for the task. Keep the three sibling designs closest to the original.
const extras:Record<Tool,[string[],string[]]>={
 pair:[['dual','thin','rail'],['divide','rule','pill']],
 board:[['pocket','stack','raised'],['pill','dock','lens']],
 trip:[['trail','round','thin'],['tag','dock','lens']],
 queue:[['dial','sleeve','dark'],['code','rule','divide']],
 tray:[['card','islands','pocket'],['lens','tag','pill']],
 swatch:[['paper','fold','folio'],['index','rule','tag']],
 tick:[['stack','pocket','thin'],['pill','divide','tag']],
 calendar:[['ticket','stack','thin'],['stub','divide','index']],
 index:[['ledger','block','thin'],['index','rule','divide']],
 sum:[['receipt','ticket','card'],['divide','pill','stub']],
 people:[['bubble','raised','round'],['pill','dock','lens']],
 stack:[['chapter','folio','paper'],['index','rule','lens']]
}
const cache=new Map<string,Choice[]>()
export function navOptions(key:string,v:number,control:Control):Choice[]{
 if(key==='sky'&&control==='field')return [] // 빨래 예보의 시간 찾기는 날짜와 옷감 선택을 유지한다.
 const token=key+'/'+v+'/'+control
 const known=cache.get(token)
 if(known)return known
 const original=explorePlan(key,v)
 const own=native(key,v,control),isDock=control==='dock'
 const names=isDock?menus:search
 const ids=new Set<string>()
 if(own)ids.add('original')
 for(const k of [v,(v+1)%3,(v+2)%3])ids.add(explorePlan(key,k)[control])
 if(!own||!isDock)for(const extra of extras[original.tool][isDock?0:1])ids.add(extra)
 if(own&&!isDock){
  // These search forms sit inside other controls. Moving them out would detach the original handlers.
  ids.delete('dock');ids.delete('stub')
 }
 if(!isDock){
  // In the original collection lens/pill and index/rule share the same search shell.
  // Omit an identical alternative and use a different shape instead.
  for(const alt of ['pill','index','rule','tag','code','lens','divide'])ids.add(alt)
  if(!own&&original.field==='lens')ids.delete('pill')
  if(!own&&original.field==='index')ids.delete('rule')
 }
 const values=[...ids].filter(id=>id==='original'||names[id]).slice(0,5)
 const options=values.map((id,i)=>({id,name:id==='original'?'기본 · 앱 고유 디자인':(i===0?'기본 · ':'')+names[id]}))
 cache.set(token,options)
 return options
}
export function customizedPlan(key:string,v:number,selected:Record<string,string>){
 const original=explorePlan(key,v)
 function change(control:Control){
  const id=selected[control]
  if(!id||id==='original')return
  const opts=navOptions(key,v,control)
  return opts[0]?.id!==id&&opts.some(x=>x.id===id)?id:undefined
 }
 const dock=change('dock'),field=change('field'),layout=field||original.field
 return {
  plan:{...original,dock:dock||original.dock,field:layout,bottom:layout==='dock'||layout==='stub'},
  originalDock:original.dock,
  attrs:{'data-custom-dock':dock,'data-custom-field':field}
 }
}
