import {widgetFor,widgetName,firstViews} from './widget'
import {supportsButtonSize} from './home-actions'
import {unpack,getBlock,pinned,sampleInfo} from './assembly'
import {accessoryChoices,titles} from './Accessory'
import {settings} from 'studio:registry'
import {Families,names,list} from './parts'
import {navOptions} from './nav-custom'

export type Option={id:string,name:string,easyName?:string,use?:string,pro?:string,con?:string}
export type Choice={key:string,title:string,choices:Option[]}
export type Look=Record<string,string>
export const labels:Look={...names,...titles,dock:'하단 메뉴',field:'검색창',notice:'알림 설정',shape:'모서리',buttonSize:'버튼 크기'}
const presets={
 shape:[['original','원래 모서리'],['4','각진 모서리'],['12','살짝 둥글게'],['20','둥근 모서리'],['28','아주 둥글게']],
 buttonSize:[['original','기본 크기'],['compact','조금 작게'],['large','조금 크게']]
}
export function choices(key:string,v:number,os:string):Choice[]{
 const rows:Choice[]=[]
 function add(k:string,options:Option[]){
  if(options.length)rows.push({key:k,title:labels[k],choices:options})
 }
 for(const family of Families[key]||[])add(family,list(family,os))
 if(supportsButtonSize(key,v))add('buttonSize',presets.buttonSize.map(([id,name])=>({id,name})))
 add('dock',navOptions(key,v,'dock'))
 add('field',navOptions(key,v,'field'))
 if(settings.length)add('notice',[{id:'original',name:'기본 알림 설정'},...settings])
 add('shape',presets.shape.map(([id,name])=>({id,name})))
 rows.push(...accessoryChoices(key,v,os))
 return rows
}
export const selectedOption=(r:Choice,prefs:Look)=>r.choices.find(o=>o.id===prefs[r.key])||r.choices[0]
export const shapeValue=(s?:string)=>presets.shape.some(([id])=>id===s)&&s!=='original'?s+'px':null
const rules:Record<string,[RegExp,number][]> = {
 button:[[/밀|슬라이드|스와이프/,2],[/고정|금액|작업바/,1],[/본문|한줄|한번/,0]],
 nav:[[/옆|사이드|서랍/,1],[/위|상단/,2],[/하단|아래/,0]],
 table:[[/카드|펼|접/,2],[/옆|가로|나란히|대조|열로/,1],[/정렬|세로|기본/,0]],
 dialog:[[/아래|바닥|하단|시트/,1],[/펼|인라인/,2],[/중앙|가운데|팝업/,0]],
 list:[[/세로|한눈|전부|전체/,1],[/하나씩|페이지|넘겨/,2],[/색인|번호/,3]],
 multi:[[/체크/,1],[/칩|태그/,2],[/나눠|두목록|분리/,3]],
 profile:[[/명함/,1],[/얼굴|아바타/,2],[/한사람|넘겨/,3]],
 week:[[/띠|한줄|가로/,1],[/목록|리스트|세로/,2],[/넘겨|하루씩/,3]],
 sort:[[/간편|드롭다운|선택창/,1],[/바꾸기|버튼|차례/,2],[/목록|펼치/,3]],
 notice:[[/스위치|켜기/,1],[/선택|두가지/,2],[/적용|체크/,3]],
 shape:[[/각지|각진|네모/,1],[/살짝|조금/,2],[/아주|많이/,4],[/둥|둥글/,3]],
 buttonSize:[[/줄|작|좁|낮|축소|작게/,1],[/크게|키워|키우|늘|높|확대|넓/,2]]
}
const matchers:[RegExp,string][]=[
 [/버튼.*(크기|높이|좁|낮|키우|키워|줄|작|넓|크게|늘|축소|확대)/,'buttonSize'],
 [/모서리|곡률|라운드|각지게/,'shape'],[/확인창|확인판|팝업|다이얼로그|모달/,'dialog'],
 [/검색(결과)?(순서|정렬)|정렬(방식|기준)/,'sort'],[/초대(할|할사람|대상|자)|멤버선택/,'profile'],
 [/자주(묻는|찾는)질문|도움말질문|고객센터|faq/i,'list'],[/받을소식|알림종류|수신항목/,'multi'],[/주간(일정|달력)|한주일정/,'week'],
 [/검색(창|바|칸)?/,'field'],[/(상단|하단)(메뉴|바|탭|내비)|아래탭|탭바|탭디자인/,'dock'],[/목록메뉴|이동메뉴/,'nav'],
 [/비교표|비교카드|^표|테이블/,'table'],[/알림/,'notice'],[/버튼/,'button']
]
export type Command={message:string,row?:Choice,option?:Option,lock?:boolean,undo?:boolean}
export function interpret(text:string,rows:Choice[],look:Look,locked:(k:string)=>boolean):Command{
 const q=text.normalize('NFKC').replace(/\s+/g,'')
 if(/^(실행취소|되돌려|되돌리기|한단계전|취소)(줘|주세요)?[!.]?$/.test(q))return {message:'마지막 변경을 되돌려요.',undo:true}
 if(/하지마|지말|지마|말고|말아|쓰지않|빼고|없이|아닌|아니라|안(?:바|할|해|넣|보|풀|켜|고|되|쓰|줄|늘|잠)|취소|않|그대로|유지해/.test(q))return {message:'현재 설정을 유지할게요. 바라는 결과만 한 가지 적어 주세요.'}
 const hits=matchers.filter(([re])=>re.test(q)).map(([,k])=>k)
 const keys=hits.filter(k=>!(k==='button'&&hits.includes('buttonSize'))&&!(k==='field'&&hits.includes('sort'))&&!(k==='notice'&&hits.includes('multi')))
 if(keys.length>1)return {message:'한 번에 한 항목씩 말해 주세요. 먼저 '+labels[keys[0]]+'부터 바꿔 볼까요?'}
 const row=rows.find(r=>r.key===keys[0])
 if(!row)return {message:keys.length?'이 시안에는 '+labels[keys[0]]+' 교체가 없어요. 목록에 있는 요소를 골라 주세요.':'바꿀 요소의 이름과 바라는 모습을 함께 적어 주세요.'}
 const {key,title,choices}=row
 if(/잠금해제|풀어|해제|잠가|잠궈|잠금/.test(q)){
  const lock=!/풀어|해제/.test(q)
  return {row,lock,message:title+(lock?' 잠금을 켜요.':' 잠금을 풀어요.')}
 }
 if(locked(key))return {row,message:title+'에 잠금이 걸려 있어요. 자물쇠를 눌러 먼저 풀어 주세요.'}
 const chosen=selectedOption(row,look)
 const ordinals=[...q.matchAll(/([+-]?\d+(?:\.\d+)?)번/g)]
 const sizes=[...q.matchAll(/([+-]?\d+(?:\.\d+)?)(?:px|픽셀)/gi)]
 if(ordinals.length+sizes.length>1)return {message:'번호 또는 크기를 한 가지씩 적어 주세요.'}
 const ordinal=ordinals[0]
 if(ordinal&&(!/^[1-9]\d*$/.test(ordinal[1])||Number(ordinal[1])>choices.length))return {message:title+'은 1번부터 '+choices.length+'번까지 골라 주세요.'}
 if(sizes.length){
  const option=key==='shape'?choices.find(x=>x.id===sizes[0][1]):null
  if(!option)return {message:key==='shape'?'모서리는 4px, 12px, 20px, 28px 중에서 골라 주세요.':title+'은 픽셀로 지정할 수 없어요. 아래 목록에서 번호를 골라 주세요.'}
  if(chosen.id===option.id)return {message:'이미 '+option.name+' 디자인이에요.'}
  return {row,option,message:title+' · '+chosen.name+' → '+option.name+' ('+option.id+'px)'}
 }
 let idx=ordinal?Number(ordinal[1])-1:choices.findIndex(x=>q.includes(x.name.replace(/\s+/g,'')))
 if(/원래|기본으로|원상복구|처음처럼/.test(q))idx=0
 else if(idx===-1&&/다른|다음|바꿔봐|하나다르게/.test(q))idx=(choices.indexOf(chosen)+1)%choices.length
 else if(idx===-1)idx=rules[key]?.find(([re])=>re.test(q))?.[1]??-1
 const option=choices[idx]
 if(!option)return {message:title+'에서 '+choices.map((x,i)=>(i+1)+'번 '+x.name).join(', ')+' 중 하나를 골라 주세요.'}
 if(chosen.id===option.id)return {message:'이미 '+option.name+' 디자인이에요.'}
 return {row,option,message:title+' · '+chosen.name+' → '+option.name}
}

export function brief(app:any,v:number,os:string,look:Look,locked:(k:string)=>boolean,input?:{request:string,reason:string,notes?:string[]}){
 const s=app.specs[v],t=s.theme,first=pinned(look)
 const safe=(text:string)=>text.replace(/\s+/gu,' ').trim().replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/([\\*`_\[\]])/g,'\\$1')
 const row=(k:string,val:string)=>'- '+k+' · '+val
 return ['# '+app.title+' · '+s.title,'',row('대상',os==='ios'?'iOS':'Android'),row('홈 ID',s.id),
 input?.request?row('최초 요청',safe(input.request)):row('예시 설명',app.prompt),
 row('선택한 홈','ABC'[v]+'안 · '+s.action+' · '+s.layout),...(input?.reason&&input.reason!==s.action+' · '+s.layout?[row('선택 기준',input.reason)]:[]),
 ...(input?.notes?.length?['','## AI 기획 제안과 선택한 답변','','아래 목록은 개발 후보입니다. 미리보기에서 실제 제공하는 경로는 다음 절과 구분해 확인하세요.','',...input.notes.map(x=>'- '+safe(x))]:[]),
 '','## 홈에서 시작하는 사용 흐름','',s.action+' · '+s.layout,s.nav,s.steps.join(' → '),
 ...app.features.map((x:string)=>'- [ ] '+x),'','## 사용할 디자인','',
 row('글꼴',t.font),row('색상','배경 '+t.bg+' / 본문 '+t.ink+' / 강조 '+t.accent+' / 강조 위 '+t.onAccent),
 row('간격',t.gap),row('모서리',shapeValue(look.shape)||t.radius),row('전환',t.duration),'',
 ...choices(app.key,v,os).map(r=>{const o=selectedOption(r,look);return row(r.title,o.name+' ('+o.id+')'+(locked(r.key)?' · 변경 금지':''))}),
 ...firstViews.filter(view=>unpack(look.kit).includes(view.id)||look.kitWidget===view.id)
  .map(view=>row(view.label,view.choices.find(([id])=>id===look[view.key])?.[1]??view.choices[0][1])),
 ...(widgetFor(look.kitWidget)?[row('홈 위젯',widgetName(widgetFor(look.kitWidget)!)+' · '+(look.kitPos==='bottom'?'하단':'상단')+'에서 직접 조작, 전체 보기와 내용 공유'+(locked('kit')?' · 변경 금지':''))]:[]),
 ...(unpack(look.kit).length?['','## 홈 바로가기','',row('앱 진입',first?(sampleInfo(first)?.name||getBlock(first)![1])+' → 기존 홈':'기존 홈'),row('배치',(look.kitPos==='bottom'?'하단':'상단')+' · '+(({pill:'강조 버튼',line:'구분선',icon:'둥근 테두리'} as Look)[look.kitStyle]||'시안에 맞게')+(locked('kit')?' · 변경 금지':'')),...unpack(look.kit).map((id,i)=>{const [,name,detail]=getBlock(id)!;return (i+1)+'. '+name+' · '+detail}),'- 네 개 이상일 때는 첫 두 기능과 전체 메뉴를 보여 준다. 체험에 입력한 값은 내보내지 않는다.']:[]),
 '','## 구현 후 확인','',
 '- [ ] 선택한 화면의 디자인을 유지하고 모든 주요 동작을 연결한다.',
 '- [ ] 부품을 바꿀 때 같은 항목·입력값·선택값을 유지하고 다른 시안은 그대로 둔다.',
 '- [ ] 앱 안에서 뒤로 가기와 오류 복구, 빈 상태, 글자 확대 및 대비를 확인한다.',
 '- [ ] 미리보기에서 가상으로 처리하는 인증·결제·연락 등은 실제 연동 전까지 시연이라고 표시한다.',''].join('\n')
}
