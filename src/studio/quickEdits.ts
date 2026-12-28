import {samples} from './songCount'
import type {describeScreen,Operation} from './designOperations'

type Layers=ReturnType<typeof describeScreen>
const ordinal=['첫','두','세','네','다섯','여섯']
const properties:Record<string,Operation['field']>={
 모서리:'radius',둥글기:'radius',글자크기:'size',폰트크기:'size',글씨크기:'size',
 여백:'pad',안쪽여백:'pad',높이:'boxH',너비:'width',가로폭:'width',배율:'scale',
 배경:'bg',배경색:'bg',글자색:'color',글씨색:'color',텍스트색:'color'
}
const colors:Record<string,string>={보라색:'#7C3AED',진한파랑:'#1E40AF',진한파란색:'#1E40AF',분홍색:'#EC4899',하늘색:'#7DD3FC',초록색:'#16A34A',회색:'#64748B',남색:'#172554',흰색:'#FFFFFF',하얀색:'#FFFFFF',검정:'#000000',검정색:'#000000',검은색:'#000000',빨간색:'#FF0000',파란색:'#0000FF'}
const compact=(s:string)=>s.replace(/\s/g,'')

// Only consume complete, unambiguous instructions. A partial match delegates the entire turn.
export function quickEdits(layers:Layers,text:string,previous?:string):Operation[]|string|undefined{
 if(text.length>350||/[?？\n]|말고|하지|않|빼고|제외|그대로|어때|어떨/.test(text))return
 const count=compact(text).match(/^(?:(?:모든노래|노래목록|목록|노래)(?:를|는|에서|에)?)?(?:한화면에|한눈에)?(\d+|두|세|네|다섯|여섯)(?:개|곡|줄)(?:정도|만|씩)?(?:보여줘|보였으면좋겠어|보이게해줘|보이도록해줘|보여주세요)[.!]?$/)
 if(count){
  const lists=layers.filter(l=>l.kind==='titles'&&l.options.includes('rows')&&(!/노래|곡/.test(text)||/노래|음악|곡/.test(l.label)||l.items.some(v=>/·.*\d+:\d+$/.test(v))))
  const layer=lists.find(l=>l.selected)??(lists.length===1?lists[0]:undefined)
  if(!layer)return lists.length>1?'바꿀 목록을 화면에서 먼저 선택해 주세요.':undefined
  const amount=Number(count[1])||['','','두','세','네','다섯','여섯'].indexOf(count[1])
  if(amount<2||amount>6)return '이 목록은 한 화면에 2~6개까지 표시할 수 있어요. 원하는 개수를 다시 알려 주세요.'
  const index=layers.indexOf(layer),missing=amount-layer.items.length
  const plan:Operation[]=[{index,field:'rows',value:String(amount)}]
  if(missing>0){
   if(!layer.options.includes('append')||!layer.items.length||!layer.items.every(v=>/\|.*·.*\d+:\d+$/.test(v)))return
   const extra=samples.filter(s=>!layer.items.includes(s)).slice(0,missing)
   if(extra.length!==missing)return
   plan.push({index,field:'append',value:extra.join('\n')})
  }
  return plan
 }
 const ops:Operation[]=[]
 let last=previous
 for(const clause of text.trim().replace(/[.!]+$/,'').split(/\s*,\s*|\s+그리고\s+|(?:바꾸|하|해주|해 주)고\s+/)){
  const part=clause.trim().replace(/\s*(?:바꿔|바꾸어|변경해|수정해|설정해|맞춰|해)(?:\s*(?:줘|주세요|줘요))?$/,'').replace(/(?:으)?로$/,'').trim()
  const item=part.match(/^(.*?)(첫|두|세|네|다섯|여섯|[1-6])\s*번째\s*(곡|노래|항목|줄|아이템)?\s*(?:의\s*)?(?:제목|이름|문구)(?:만|을|를|은|는)?\s+(.+)$/)
  const edit=compact(part).match(/^(.*?)(안쪽여백|여백|글자크기|글씨크기|폰트크기|모서리|둥글기|배율|높이|너비|가로폭|배경색?|글자색|글씨색|텍스트색)(?:만|을|를|은|는|도)?(#[a-fA-F0-9]{6}|\d{1,3}|[가-힣]{2,4})(px|%|픽셀)?$/)
  const label=part.match(/^(.+?)\s*(?:제목|문구|이름|텍스트)(?:만|을|를|은|는)?\s+(.+)$/)
  if(!item&&!edit&&!label)return
  const raw=compact((item||edit||label)![1])
  const name=raw.replace(/(?:에서|의|은|는|을|를|도)$/,'')
  const matches=layers.filter(l=>{
   if(!raw)return !ops.length&&layers.some(t=>t.selected)?l.selected:l.id===last
   if(['여기','이거','선택한요소','선택한부분'].includes(name))return l.selected
   if(['그거','방금그거','방금그','그'].includes(name))return l.id===last
   if(/^(?:위쪽|상단|그|방금그)?검색창$/.test(name))return ['find','search'].includes(l.kind)
   return [name,raw].includes(compact(l.label))||l.kind==='button'&&name===compact(l.label)+'버튼'
  })
  if(matches.length>1)return '같은 이름의 요소가 여러 개예요. 바꿀 요소를 선택하고 “여기”라고 지정해 주세요.'
  if(!matches.length)return
  const layer=matches[0],index=layers.indexOf(layer)
  let field:Operation['field'],value:string
  if(edit){
   field=properties[edit[2]]
   value=edit[3]
   if(field==='bg'||field==='color'){
    if(edit[4])return
    if(!value.startsWith('#')){
     if(!Object.hasOwn(colors,value))return
     value=colors[value]
    }
   }else if(!/^\d+$/.test(value)||edit[4]&&(edit[4]==='%')!==(field==='width'||field==='scale'))return
  }else{
   if(!/(?:으)?로\s*(?:바꿔|바꾸어|변경해|수정해|설정해|해)?(?:\s*(?:줘|주세요|줘요))?$/.test(clause.trim()))return
   const title=(item?item[4]:label![2]).replace(/^["“‘'](.+)["”’']$/,'$1')
   if(!title||/[“”"]/u.test(title)||title.length>64||/[|;]|하고 |바꾸고 |해줘|주세요|보이|줄여|늘려|작게|크게|색상|굵게|가운데|정렬|진하게/.test(title))return
   if(/^(?:#[a-f0-9]{6}|.*색|.*색상|.*픽셀|[0-9]+px)$/i.test(title))return
   field='label'
   value=title
   if(item){
    const n=Number(item[2])||ordinal.indexOf(item[2])+1
    if(!layer.items[n-1])return '현재 목록에는 '+layer.items.length+'개가 있어요. 몇 번째 항목을 바꿀까요?'
    field=('item'+n) as Operation['field']
    value=[title,...layer.items[n-1].split('|').slice(1)].join('|')
   }
  }
  if(!layer.options.includes(field))return '이 요소에서는 해당 속성을 수정할 수 없어요. 잠금 상태를 확인해 주세요.'
  ops.push({index,field,value})
  last=layer.id
 }
 return ops.length?ops:undefined
}

type Field=Operation['field']
type Plan={fixed:Operation[];remaining:string;layers:Layers;question?:string}
const groups:Record<string,string[]>={버튼:['button'],검색창:['find','search'],입력칸:['field'],목록:['list','titles'],카드:['card','cards']}
const clean=(s:string)=>compact(s).replace(/(?:에서|의|은|는|을|를|도)$/,'')
function targets(layers:Layers,raw:string,last?:string){
 const name=clean(raw)
 if(['아까그거','방금그거','그거','그것','방금그','아까그'].includes(name))return layers.filter(l=>l.id===last)
 if(!name)return layers.filter(l=>l.id===last)
 if(/^(여기|이거|선택한요소|선택한부분)$/.test(name))return layers.filter(l=>l.selected)
 const exact=layers.filter(l=>[compact(raw),name].includes(compact(l.label)))
 if(!exact.length&&name.endsWith('버튼')){
  const buttons=layers.filter(l=>l.kind==='button'&&compact(l.label)===name.slice(0,-2))
  if(buttons.length)return buttons
 }
 if(exact.length)return exact
 const kind=name.replace(/^(?:모든|전체|위쪽|상단)/,'').replace(/들$/,'')
 return Object.hasOwn(groups,kind)?layers.filter(l=>groups[kind].includes(l.kind)):[]
}

// Keep explicit values and exclusions outside model discretion. Only unresolved
// clauses are sent, with the remaining allowed fields for each layer.
export function planTurn(layers:Layers,text:string,previous?:string):Plan{
 const pageOp=namedScreen(layers,text)
 if(pageOp)return {fixed:[pageOp],remaining:'',layers:[]}
 const fixed:Operation[]=[],pending:string[]=[],blocked=new Set<string>()
 const ask=(question:string):Plan=>({fixed:[],remaining:'',layers:[],question})
 const key=(id:string,f:Field)=>JSON.stringify([id,f])
 let lastGroup:Layers=[]
 let last=layers.find(l=>l.selected)?.id||previous
 // Keep literal titles intact while splitting the instructions around them.
 const quotes:string[]=[]
 if(/[\uE000-\uF8FF]/.test(text))return ask('문구에 사용할 수 없는 기호가 있어요.')
 const safe=text.replace(/“([^”\n]+)”|"([^"\n]+)"|‘([^’\n]+)’|'([^'\n]+)'/g,(_,a,b,c,d)=>String.fromCharCode(0xe000+quotes.push(a??b??c??d)-1))
 const restore=(s:string)=>s.replace(/[\uE000-\uF8FF]/g,char=>quotes[char.charCodeAt(0)-0xe000])
 const grouped=new Set<Operation>()
 const clauses=safe.trim().replace(/[.!]+$/,'').split(/\s*[,;\n]+\s*|\s+그리고\s+|(?:바꾸|해 주|해주|하|맞추)고\s+|(?<=그대로 두|유지하|말|늘리|줄이|두)고\s+|(?<=빼고)\s+/).filter(Boolean)
 for(const original of clauses){
  let clause=original.trim()
  const correction=compact(clause).match(/^(?:아니|아니다|정정)(\d{1,3})(px|%|픽셀)?(?:으로|로)?(?:해줘|해주세요)?$/)
  if(correction&&fixed.length&&!pending.length){
   const prev=fixed[fixed.length-1]
   if(grouped.has(prev)||!['radius','pad','size','width','scale','boxH'].includes(prev.field))return ask('어느 요소의 값을 바꿀까요?')
   if(correction[2]&&(correction[2]==='%')!==['scale','width'].includes(prev.field))return ask('수정할 단위를 확인해 주세요.')
   prev.value=correction[1]
   continue
  }
  const context=clause.match(/^(.+?)(?:이|가|은|는)\s+[^.,!?]{0,38}(?:안\s*보여|안\s*보이네|잘\s*안\s*보여요|묻혀|흐릿해|너무\s*어두워)[.!]\s*(.+)$/)
  if(context){
   const found=targets(layers,context[1],last)
   if(found.length===1&&/^(?:글자|글씨|배경)/.test(context[2])){
    last=found[0].id
    clause=context[2]
   }
  }
  clause=clause.replace(/해\s*줄래[?？]?$/,'해줘').replace(/^(글자|글씨)(은|는|를|을)\s*(?=[가-힣]{1,4}색|#)/,'$1색$2 ')

  const keep=compact(clause).match(/^(.+?)(?:그대로(?:두|둬|두고|유지|유지해)?|유지해?|유지하|건드리지말|바꾸지말|변경하지말|제외|빼고)(?:줘|주세요)?$/)
  if(keep){
   const subject=clean(keep[1]),prop=Object.keys(properties).find(k=>subject.endsWith(k))
   const raw=prop?subject.slice(0,-prop.length):subject
   const scope=raw?targets(layers,raw,last):layers
   if(!scope.length)return ask('유지할 부분을 찾지 못했어요. 화면에 표시된 이름을 알려 주세요.')
   for(const layer of scope){
    for(const f of prop?[properties[prop]]:layer.options)blocked.add(key(layer.id,f))
   }
   if(scope.length===1)last=scope[0].id
   continue
  }
  const relative=compact(clause).match(/^(.*?)(모서리|여백|글자크기|폰트크기|높이|너비|배율)(?:을|를|은|는|도)?(?:지금보다)?(\d{1,3})(px|픽셀|%)?(?:만큼|만)?(줄이|늘리|줄여|늘려|키워|낮춰)(?:줘|주세요)?$/)
  const group=clause.match(/^((?:모든|전체)\s*(?:버튼|입력칸|카드|검색창|목록)(?:들)?)(?:의|은|는)?\s+(.+)$/)
  let result:Operation[]|string|undefined
  const continuation=lastGroup.length&&/^(?:여백|글자크기|글자색|모서리|배경|너비|높이|배율)/.test(compact(clause))
  if(relative||group||continuation){
   const raw=(relative||group)?.[1]??''
   const scope=continuation&&!raw?lastGroup:targets(layers,raw,last)
   const many=scope===lastGroup||/^(모든|전체)/.test(raw)
   if(!scope.length||scope.length>1&&!many)return ask('어느 요소에 적용할까요? 화면에서 선택해 주세요.')
   const batch:Operation[]=[]
   for(const layer of scope){
    if(relative){
     const field=properties[relative[2]],unit=relative[4]
     const current=layer.state.split(' ').find(s=>s.startsWith(field+'='))?.split('=')[1]
     if(!current||!layer.options.includes(field)||unit&&(unit==='%')!==(field==='width'||field==='scale'))return ask('현재 값을 기준으로 조절하기 어려워요. 원하는 최종 값을 알려 주세요.')
     const sign=/줄|낮/.test(relative[5])?-1:1
     batch.push({index:layers.indexOf(layer),field,value:String(Math.round(Number(current)+sign*Number(relative[3])))})
    }else{
     const one=quickEdits([{...layer,selected:true}],'여기 '+(group?.[2]??clause))
     if(!Array.isArray(one)){batch.length=0;break}
     batch.push(...one.map(op=>({...op,index:layers.indexOf(layer)})))
    }
   }
   if(batch.length){
    result=many?batch.filter(o=>!blocked.has(key(layers[o.index].id,o.field))):batch
    if(!result.length)return ask('유지 조건을 제외하면 수정할 대상이 없어요.')
    lastGroup=many?scope:[]
   }
  }else{
   lastGroup=[]
   result=quickEdits(layers.map(l=>({...l,selected:l.id===last})),clause,last)
  }
  if(typeof result==='string')return ask(result)
  if(!result){lastGroup=[];pending.push(restore(original));continue}
  for(const op of result){
   const duplicate=fixed.find(t=>t.index===op.index&&t.field===op.field)
   if(duplicate&&duplicate.value!==op.value)return ask('같은 속성에 다른 값이 두 개 있어요. 어느 값으로 적용할까요?')
   op.value=restore(op.value)
   if(lastGroup.length)grouped.add(op)
   if(!duplicate)fixed.push(op)
  }
  last=result.every(o=>o.index===result![0].index)?layers[result[0].index].id:undefined
 }
 for(let i=fixed.length-1;i>=0;i--){
  const op=fixed[i]
  if(grouped.has(op)&&blocked.has(key(layers[op.index].id,op.field)))fixed.splice(i,1)
 }
 for(const op of fixed){
  const k=key(layers[op.index].id,op.field)
  if(blocked.has(k))return ask('같은 부분을 유지하면서 바꾸는 요청이 겹쳤어요. 어느 쪽을 원하세요?')
  blocked.add(k)
 }
 if(fixed.length>16)return ask('한 번에 16개까지 변경할 수 있어요. 먼저 바꿀 부분을 골라 주세요.')
 const structural=/만들|만드|추가|넣어|넣고|구성|생성|붙여|배치해|신설|삽입/.test(text)&&!/추가하지|만들지|넣지/.test(compact(text))
 const page=structural&&/화면|페이지/.test(text)
 const available=layers.map(l=>({...l,options:l.options.filter(f=>!blocked.has(key(l.id,f))&&(f!=='page'||page)&&(!f.startsWith('add')&&f!=='section'||structural))})).filter(l=>l.options.length)
 if(!fixed.length&&!pending.length||pending.length&&!available.length)return ask('요청대로 현재 상태를 유지했어요.')
 return {fixed,remaining:pending.join(', '),layers:available}
}

// A named screen with an explicit list of controls needs no generation.
function namedScreen(layers:Layers,text:string):Operation|undefined{
 const match=text.trim().match(/^(?:새\s+)?([가-힣a-zA-Z0-9 ]{1,28}?)\s*(?:화면|페이지)(?:을|를)?\s*(?:만들어\s*(?:줘|주세요)[.!]\s*|만들고\s+)(.+?)(?:을|를)?\s*(?:넣어|추가해|배치해)\s*(?:줘|주세요)[.!]?$/)
 if(!match||/하지|말고|없이|제외|대신|위에|아래에|기존|버튼|연결/.test(text))return
 const index=layers.map(l=>l.options.includes('page')).lastIndexOf(true)
 if(index<0)return
 const controls:Record<string,string>={입력칸:'field',입력란:'field',카운터:'counter',타이머:'timer',달력:'calendar',체크리스트:'checklist',선택지:'choice',목록:'list',투표:'vote'}
 const parts=[match[1].trim()]
 for(const clause of match[2].split(/\s*,\s*|(?<=입력칸|입력란|카운터|타이머|달력|체크리스트|선택지|목록|투표)(?:과|와)\s+/)){
  const m=clause.trim().match(/^([가-힣a-zA-Z0-9 ]{0,60}?)(입력칸|입력란|카운터|타이머|달력|체크리스트|선택지|목록|투표)$/)
  if(!m||/입력칸|카운터|타이머|체크리스트|그리고/.test(m[1]))return
  const kind=controls[m[2]],label=m[1].trim()
  if(['checklist','choice','list','vote'].includes(kind)){
   const items=label.split(/(?:과|와)\s+/)
   if(items.length<2||items.length>6)return
   parts.push([kind,m[2],...items].join(':'))
  }else parts.push(kind+':'+(label||m[2]))
 }
 if(parts.length>9)return
 return {index,field:'page',value:parts.join('|')}
}

// Limit what the model can edit before constructing the server request. Keep
// the original IDs so filtered model indices can be mapped back safely.
export function modelScope(layers:Layers,text:string,strict=false){
 const query=compact(text)
 const names=layers.filter(l=>compact(l.label).length>1&&query.includes(compact(l.label)))
 const rest=names.reduce((s,l)=>s.replace(compact(l.label),''),query)
 if(!strict&&/전체|모두|모든|나머지|전부|화면전반|각각|다른요소/.test(rest))return layers
 const kinds=Object.keys(groups).filter(k=>rest.includes(k)&&!names.some(l=>groups[k].includes(l.kind)&&query.includes(compact(l.label)+k)))
 const selected=/^(여기|이거|선택한요소|선택된부분)/.test(query)&&layers.some(l=>l.selected)
 if(!selected&&!kinds.length&&!names.some(l=>query.startsWith(compact(l.label))))return layers
 const matches=layers.filter(l=>(selected&&l.selected)||names.includes(l)||kinds.some(k=>groups[k].includes(l.kind)))
 return strict||matches.length?matches:layers
}
