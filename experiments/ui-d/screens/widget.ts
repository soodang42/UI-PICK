import {getBlock,inferBlocks} from './assembly'

export const widgets=['sheet','note','check','timer','chart','board'] as const
export const firstViews=[
 {id:'chart',key:'kitChart',label:'차트 기본 디자인',choices:[['','시안에 맞게'],['line','선 그래프'],['bar','막대그래프'],['donut','도넛 차트']]},
 {id:'board',key:'kitBoard',label:'작업 보드 기본 디자인',choices:[['','기본 보드'],['list','목록']]}
] as const
export type WidgetID=typeof widgets[number]
export function widgetFor(value?:string){return widgets.find(id=>id===value)}
export function widgetName(id:WidgetID){return getBlock(id)![1]}
export function widgetCommand(query:string,current:string,locked:boolean){
 const q=query.normalize('NFKC').replace(/\s+/g,'')
 if(!/위젯|홈(?:화면)?(?:에서|에|위에|상단에|하단에)(?:바로|직접|항상|표시|보이|보여)|바로보이게|펼쳐(?:서|놓)/.test(q))return
 if(/잠금|취소|되돌/.test(q))return
 if(/그대로|말고|않|지마|없이|제외|안해|안넣|빼고|필요없/.test(q))return {message:'위젯 변경은 건너뛸게요. 홈 바로가기에서 직접 고를 수 있어요.'}
 const ids=inferBlocks(query)
 const off=/삭제|빼줘|없애|제거|숨겨|끄기|꺼줘|지워/.test(q)
 const id=widgetFor(ids[0])
 const old=widgetFor(current)
 if(!q.includes('위젯')&&!id)return
 if(locked)return {message:'홈 바로가기가 잠겨 있어요. 먼저 잠금을 풀어 주세요.'}
 if(off&&/위젯/.test(q)){
   const explicit=widgets.filter(k=>q.includes(widgetName(k)))
   const generic=/^(?:홈(?:화면)?(?:의|에서|에)?)?(?:지금|이|현재|지금쓰는|현재쓰는)?위젯(?:을|만|좀)?(?:삭제|빼줘|없애|제거|숨겨|끄기|꺼줘|지워)/.test(q)
   if(!old||ids.length>1||ids.length===1&&old!==id||!generic&&(explicit.length!==1||old!==explicit[0]))return {message:'표시 중인 위젯과 요청이 달라요. 홈 바로가기에서 확인해 주세요.'}
   return {value:'',message:widgetName(old)+' 위젯을 숨길게요. 같은 기능의 바로가기는 유지해요.'}
 }
 if(off||!id||ids.length!==1)return {message:'위젯은 표, 체크리스트, 메모, 타이머, 차트, 작업 보드 중 한 가지만 골라 주세요.'}
 if(old===id)return {message:'이미 홈에 표시하고 있어요.'}
 return {value:id,message:old?widgetName(old)+' 대신 '+widgetName(id)+' 위젯을 표시할게요.':widgetName(id)+' 위젯을 홈에 펼쳐 놓을게요.'}
}