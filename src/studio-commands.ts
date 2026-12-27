import type {Project,Screen,El} from './types'
import {propertyLocked} from './edits/locks'
import {deviceElement,layoutFields,writeElement} from './edits/platform'
import {generated} from './composed/schema'
import {isButton} from './triggers'
import {palette} from './visual'

type Style=NonNullable<El['style']>
type Change={screen:string;id:string;title:string;before:string;after:string;colors?:string[];next:El}
export type StudioPlan={rows:Change[];skipped:number;unchanged:number;message:string}
const shades:[RegExp,string][]=[
 [/보라|퍼플|바이올렛|purple/,'#7149ce'],[/남색|네이비|navy/,'#172c4a'],[/하늘|스카이/,'#88d5ff'],
 [/파랑|파란|파랗|블루|blue/,'#2855e6'],[/민트|mint/,'#56d5ba'],[/초록|그린|녹색|green/,'#097858'],
 [/분홍|핑크|pink/,'#d84985'],[/빨간|빨강|빨갛|붉은|레드|red/,'#cc3147'],[/주황|오렌지|orange/,'#ff8240'],
 [/노란|노랑|노랗|옐로|yellow/,'#ffcd35'],[/흰색|하얀|하얗|화이트|white/,'#ffffff'],
 [/검정|검은|검게|블랙|검은색|black/,'#18202d'],[/회색|그레이|gr[ae]y/,'#6a7281']
]
const fonts:[RegExp,string][]=[
 [/프리텐다드|pretendard/,'Pretendard'],[/맑은고딕|malgungothic/,'Malgun Gothic'],
 [/바탕체|바탕글꼴|batang/,'Batang'],[/궁서체|궁서글꼴|gungsuh/,'Gungsuh'],
 [/고정폭|monospace/,'monospace'],[/아리알|arial/,'Arial'],[/조지아|georgia/,'Georgia']
]
const normalize=(q:string)=>q.normalize('NFKC').toLowerCase().replace(/\s+/g,'')
const clamp=(n:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,n))
const button=(e:El)=>generated(e)?generated(e)?.kind==='button':isButton(e)
function directionOf(q:string){
 const left=/왼쪽|좌측|좌[상하](?:단|향)|[←↖↙]/.test(q)
 const right=/오른쪽|우측|우[상하](?:단|향)|[→↗↘]/.test(q)
 const up=/위로|위쪽으로|올려|올리고|[좌우]상(?:단|향)|[↑↖↗]/.test(q)||/(?:왼쪽|오른쪽|좌측|우측)(?:으로)?(?:위|상단)/.test(q)
 const down=/아래로|아래쪽으로|밑으로|내려|내리고|[좌우]하(?:단|향)|[↓↙↘]/.test(q)||/(?:왼쪽|오른쪽|좌측|우측)(?:으로)?(?:아래|하단)/.test(q)
 return {x:Number(right)-Number(left),y:Number(down)-Number(up),conflict:left&&right||up&&down}
}

export function planLayerMove(p:Project,screen:Screen,raw:El,delta:{x:number;y:number}){
 const e=p.layoutScope==='device'?deviceElement(raw,p.device):raw
 const axes=(['x','y'] as const).filter(axis=>delta[axis]!==0)
 const locked=(item:El)=>axes.some(axis=>propertyLocked(item,axis))
 if(locked(e)||e.group&&screen.elements.some(item=>item.group===e.group&&locked(item)))return {blocked:true}
 const plane=generated(e)?.plane
 const x=e.style?.x??0,y=e.style?.y??0
 const reach=plane?360:130
 const nextX=delta.x?clamp(Math.round(x+delta.x),-reach,reach):x
 const minY=plane?-plane.y:screen.elements[0]?.id===e.id?0:-300
 const nextY=delta.y&&(plane||e.zone!=='top'&&e.zone!=='bottom')?clamp(Math.round(y+delta.y),minY,1200):y
 if(x===nextX&&y===nextY)return {blocked:false}
 const style={...e.style,...(x!==nextX?{x:nextX}:{}),...(y!==nextY?{y:nextY}:{})}
 const label=axes.length===2?'대각선 위치':axes[0]==='x'?'가로 위치':'세로 위치'
 const value=(a:number,b:number)=>axes.length===2?a+'px, '+b+'px':(axes[0]==='x'?a:b)+'px'
 const row:Change={screen:screen.id,id:e.id,title:[screen.name,e.label||e.type,label,p.layoutScope==='device'?p.device||'iOS':''].filter(Boolean).join(' · '),
  before:value(x,y),after:value(nextX,nextY),next:writeElement(raw,{...e,style},p.device,p.layoutScope==='device')}
 return {row,blocked:false}
}

function ink(bg:string){
 const [r,g,b]=bg.slice(1).match(/../g)!.map(x=>parseInt(x,16)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4)
 return r*.2126+g*.7152+b*.0722>.179?'#000000':'#ffffff'
}

// Local, opt-in commands. Resolve once against a specific revision. The caller
// must reject stale plans rather than applying them to a newer project.
export function planEdits(p:Project,screen:Screen,ids:string[],request:string,measure?:(el:El,p:Project)=>Style):StudioPlan{
 const q=normalize(request)
 const result:StudioPlan={rows:[],skipped:0,unchanged:0,message:''}
 const explain=(message:string)=>({...result,message})
 if(!q||/하지마|말고|안바|바꾸지|빼고|제외|건들지|그대로|말아|않|취소|삭제|지워|추가|복제|잠금/.test(q))return explain('한 번에 한 가지 변경만 적어 주세요. 제외할 항목은 미리보기에서 체크를 풀 수 있어요.')
 const explicit=/모든|전체|모두|전부|다같이/.test(q)
 const selected=/선택|지금누른|이요소|이버튼/.test(q)
 const scope=/현재화면|이화면|지금화면/.test(q)
 const targets=explicit&&!scope?p.screens:[screen]
 const narrow=selected&&!explicit
 const labels=targets.flatMap(s=>s.elements.map(e=>normalize(e.label))).filter(name=>name.length>1&&q.includes(name))
 const label=labels.sort((a,b)=>b.length-a.length)[0]
 const buttons=/버튼|단추/.test(q)
 const title=/제목|타이틀/.test(q)&&!buttons
 const allItems=/모든요소|전체요소|요소전부|요소모두/.test(q)
 const choose=narrow||!explicit&&!scope&&!label&&!title&&ids.length>0&&(!buttons||screen.elements.some(e=>ids.includes(e.id)&&button(e)))
 if(choose&&!ids.length)return explain('휴대폰이나 레이어 목록에서 바꿀 요소를 골라 주세요.')
 if(!choose&&!buttons&&!title&&!label&&!allItems)return explain('어디를 바꿀까요? 요소를 누르거나 “이 화면의 버튼”처럼 알려 주세요.')
 const look=palette(p)
 const colors=[...q.matchAll(/#[0-9a-f]{6}(?![a-f\d])/g)].map(m=>m[0]).concat(shades.filter(([r])=>r.test(q)).map(([,h])=>h))
 const color=colors[0],text=/글자|텍스트|글씨|폰트|문구/.test(q)
 const dim=q.match(/(\d+(?:\.\d+)?)(?:px|픽셀|%|퍼센트)?/)
 const unit=dim?Number(dim[1]):undefined
 const diff=/작게|작아|줄여|줄이|낮춰|좁혀|좁게|덜|축소|얇게/.test(q)?-1:/크게|늘려|늘리|키워|키우|높여|넓혀|넓게|확대|굵게|두껍게|진하게/.test(q)?1:0
 const by=/만큼|씩|정도|(?:픽셀|px|%|퍼센트)(?:더|줄|키|높|넓|낮|작|크|확|늘)/.test(q)
 const bg=/배경/.test(q)
 const movementText=label?q.replace(label,''):q
 const vector=directionOf(movementText)
 const direction=!!(vector.x||vector.y)
 if(vector.conflict&&!/정렬/.test(q))return explain('이동 방향을 하나로 정해 주세요. “오른쪽 위로”처럼 두 방향을 묶어서 말할 수 있어요.')
 const reset=/기본색|원래색|색상?초기화|(?:배경색?|글자색|색상?)(?:을|를)?기본으로/.test(q)
 const size=/글자|폰트|텍스트|글씨/.test(q)
 const family=/글꼴|서체|폰트/.test(q)&&fonts.find(([pattern])=>pattern.test(q))?.[1]
 const shadow=/그림자/.test(q)&&/없애|빼|제거|끄|넣|추가|켜|살려/.test(q)
 const count=/모서리|둥글|둥근|각지게|라운드/.test(q)
 const candidates=[!!color||reset,!!family,shadow,count,/여백|패딩/.test(q),/너비|가로폭/.test(q),/높이|세로폭/.test(q),/굵기|굵게|얇게|두껍|진하게|볼드/.test(q),!!direction||/정렬/.test(q)]
 if(colors.length>1||candidates.filter(Boolean).length>1||color&&/\d+(px|픽셀|%)/.test(q.replace(/#[a-f\d]{6}/g,'')))return explain('변경할 속성을 한 가지씩 요청해 주세요. 여러 요소는 한꺼번에 선택할 수 있어요.')
 const device=p.layoutScope==='device'
 for(const s of targets)for(const raw of s.elements){
  const wanted=choose?ids.includes(raw.id)
   :label&&!explicit?normalize(raw.label)===label
   :buttons?button(raw)
   :title?raw.type==='title'||generated(raw)?.kind==='text'
   :allItems
  if(!wanted)continue
  if(/주요버튼|메인버튼/.test(q)&&/link|secondary|toggle|guest|love/.test(raw.type))continue
  const e=device?deviceElement(raw,p.device):raw
  const style=e.style??{},plane=generated(e)?.plane
  const sample:Style=s.id===screen.id&&measure?measure(e,p):{}
  let patch:Style={},field:keyof Style='scale',name='',before='',after='',swatches:string[]|undefined
  function numeric(key:keyof Style,label:string,current:number,lo:number,hi:number,step:number,suffix='px'){
   field=key;name=label
   const amount=unit==null?current+diff*step:diff&&by?current+diff*unit:unit
   const next=clamp(Math.round(amount),lo,hi)
   before=current+suffix;after=next+suffix
   patch={[key]:next}
  }
  if(color||reset){
   field=text&&!bg?'color':'bg'
   name=field==='color'?'글자색':'배경색'
   const old=style[field]??(field==='bg'?(plane?.fill||sample.bg||(button(e)?look.accent:undefined)):plane?.color||sample.color||look.ink)
   before=old&&/^#[\da-f]{6}$/i.test(old)?old:'기본'
   after=reset?'기본':color
   swatches=[before,after]
   if(reset&&!style[field]){result.unchanged++;continue}
   patch={[field]:reset?undefined:color}
   // Preserve an explicitly chosen text color. Give unstyled buttons legible text.
   if(field==='bg'&&button(e)&&(!style.color||style.bg&&/^#[\da-f]{6}$/i.test(style.bg)&&ink(style.bg)===style.color))patch.color=reset?undefined:ink(color)
  }else if(family){
   field='font';name='글꼴';before=style.font||p.design.font||'Pretendard';after=family;patch={font:family}
  }else if(shadow){
   field='shadow';name='그림자';before=style.shadow==null?'기본':style.shadow?'있음':'없음'
   const show=!/없애|빼|제거|끄/.test(q)
   after=show?'있음':'없음';patch={shadow:show}
  }else if(count){
   numeric('radius','모서리',style.radius??plane?.radius??sample.radius??look.radius,0,100,4)
   if(unit==null&&!diff){const v=/각지게/.test(q)?0:20;patch.radius=v;after=v+'px'}
  }else if(/정렬/.test(q)&&/왼쪽|오른쪽|가운데|중앙/.test(q)){
   field='align';name='글자 정렬'
   const align=/왼쪽/.test(q)?'left':/오른쪽/.test(q)?'right':'center'
   const label={left:'왼쪽',right:'오른쪽',center:'가운데'}
   before=style.align?label[style.align]:sample.align?label[sample.align]:'기본';after=label[align];patch={align}
  }else if(direction){
   const distance=Number(movementText.match(/\d+(?:\.\d+)?/)?.[0]??8)
   const movement=planLayerMove(p,s,raw,{x:vector.x*distance,y:vector.y*distance})
   if(movement.blocked)result.skipped++
   else if(movement.row)result.rows.push(movement.row)
   else result.unchanged++
   continue
  }else if(/굵기|굵게|얇게|두껍|진하게|볼드/.test(q))numeric('weight','굵기',style.weight??plane?.weight??sample.weight??600,100,900,100,'')
  else if(unit==null&&!diff)return explain('크기나 색을 알려 주세요. “선택한 요소를 조금 작게”처럼 말해도 돼요.')
  else if(/여백|패딩/.test(q))numeric('pad','여백',style.pad??sample.pad??0,0,60,4)
  else if(/너비|가로폭/.test(q)&&(!unit||/%|퍼센트/.test(q)))numeric('width','너비',style.width??100,20,100,10,'%')
  else if(/높이|세로폭/.test(q)&&unit!=null&&!/%|퍼센트/.test(q)){
   if(diff&&by&&!style.boxH&&!plane?.h)return explain('높이가 자동이에요. “높이 48px”처럼 원하는 값을 적어 주세요.')
   numeric('boxH','높이',style.boxH??plane?.h??0,0,1200,6)
   if(!style.boxH&&!plane?.h)before='자동'
   if(!patch.boxH)after='자동'
  }
  else if(size)numeric('size','글자 크기',style.size??plane?.size??sample.size??15,9,plane?96:52,2)
  else if((diff||/%|퍼센트/.test(q))&&!/높이|너비|세로폭|가로폭/.test(q))numeric('scale','크기',style.scale??100,50,160,10,'%')
  else return explain('너비와 전체 크기는 %로, 높이와 글자는 px로 알려 주세요.')
  if(propertyLocked(e,field)){
   result.skipped++;continue
  }
  if(before.toLowerCase()===after.toLowerCase()&&!reset){result.unchanged++;continue}
  const next=writeElement(raw,{...e,style:{...style,...patch}},p.device,device)
  const perDevice=device&&layoutFields.some(k=>k===field)
  result.rows.push({screen:s.id,id:e.id,title:[s.name,e.label||e.type,name,perDevice?p.device||'iOS':''].filter(Boolean).join(' · '),before,after,colors:swatches,next})
 }
 if(!result.rows.length)result.message=result.skipped?'잠긴 항목은 바꾸지 않았어요. 레이어·속성에서 잠금을 확인해 주세요.':result.unchanged?'이미 같은 값이에요.':'해당 요소를 찾지 못했어요. 화면에서 직접 골라 주세요.'
 return result
}

export function applyPlan(p:Project,rows:Change[]){
 const patches=new Map<string,Map<string,El>>()
 for(const row of rows){
  if(!patches.has(row.screen))patches.set(row.screen,new Map())
  patches.get(row.screen)!.set(row.id,row.next)
 }
 return {...p,screens:p.screens.map(s=>!patches.has(s.id)?s:{...s,elements:s.elements.map(e=>patches.get(s.id)!.get(e.id)??e)})}
}
