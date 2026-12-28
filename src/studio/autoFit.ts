import {luminance,readable} from '../composed/colors'
import {renderedLayer} from '../studio-metrics'
import {modelScope} from './quickEdits'
import type {describeScreen,Operation} from './designOperations'

const ratio=(a:string,b:string)=>{
 const x=luminance(a),y=luminance(b)
 return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)
}
function opaque(css:string){
 const match=css.match(/^(rgb\(|color\(srgb )([\d., ]+)\)$/)
 if(!match)return
 const channels=match[2].trim().split(/[, ]+/).map(Number)
 if(channels.length!==3||channels.some(v=>!Number.isFinite(v)))return
 return '#'+channels.map(n=>Math.round(n*(match[1]==='rgb('?1:255)).toString(16).padStart(2,'0')).join('')
}
function paper(node:HTMLElement){
 for(let parent:HTMLElement|null=node;parent;parent=parent.parentElement){
  const css=getComputedStyle(parent)
  if(css.backgroundImage!=='none')return
  const hex=opaque(css.backgroundColor)
  if(hex)return hex
  if(css.backgroundColor!=='rgba(0, 0, 0, 0)')return
 }
}

// Resolve broad design goals against the visible controls, never against user input values.
export function autoFit(layers:ReturnType<typeof describeScreen>,text:string,previous?:string){
 const q=text.replace(/\s/g,'')
 if(/[0-9#“”"‘’]|말고|빼고|하지|그대로|유지|제외|추가|삭제|바꾸지|만들|옮겨|배치|정렬|바꿔서|으로해|색으로|배경을|배경색|빨강|파랑|보라|노랑|흰색|검정|말아|건드리|빼줘|지워|없애|돌려|그만|취소|대신|않아도|괜찮|어때|어떨|[?？]|아니|나머지|다른요소/.test(q))return
 const smart=/알아서|보기좋게|보기편하게|센스있게|손봐|다듬어|불편한부분|불편한점/.test(q)
 const read=/가독성|읽기|읽고싶|읽기힘|읽기어려|안읽|안보|묻혀|흐릿|희미|눈에안|글[씨자].*작/.test(q)
 const touch=/누르기|누르기가|터치|누르기힘|잘못눌|누르기어려|클릭하기/.test(q)
 const airy=/답답|빽빽|다닥|붙어있|숨막/.test(q)
 if(!smart&&!read&&!touch&&!airy)return
 if(/너무크|너무커|줄여|작게|더많이|보이게.*곡|스크롤|버튼.*없|아이콘|이미지|사진|순서|애니메이션/.test(q))return
 const scope=modelScope(layers,text,true)
 const global=/전체|이화면|화면전반|전부|모든|전반적으로|모두/.test(q)
 if(scope===layers&&!global&&!/^(여기|이거|그거|이게|글씨|글자|텍스트|가독성|좀|너무|잘|더|지금|화면|알아서|보기|읽기|누르기|터치|답답|빽빽|흐릿|센스|다듬어|불편한|손봐)/.test(q))return
 const selected=layers.find(l=>l.selected)??layers.find(l=>l.id===previous)
 const targets=scope!==layers||global?scope:selected?[selected]:layers
 const changes:Operation[]=[],reasons=new Set<string>()
 for(const layer of targets){
  const root=renderedLayer(layer.id)
  if(!root||!root.getClientRects().length)continue
  const control=root.querySelector<HTMLElement>('.pt-find input,.co-cta,.co-story strong,.co-story h2,.pt-title,.pn-content h1,.pn-content h2')
  if(!control||!control.offsetWidth)continue
  const css=getComputedStyle(control),bg=paper(control),ink=opaque(css.color)
  const size=parseFloat(css.fontSize),weight=parseInt(css.fontWeight)
  const field=control.closest<HTMLElement>('.pt-find,.co-cta')
  if(touch&&!field&&!read&&!smart&&!airy)continue
  const add=(key:Operation['field'],value:string|number,why:string)=>{
   if(!layer.options.includes(key)||changes.length>=16)return
   changes.push({index:layers.indexOf(layer),field:key,value:String(value)})
   reasons.add(why)
  }
  if((read||smart)&&bg&&ink&&ratio(bg,ink)<4.5){
   const tint=readable(ink,bg,5)
   const best=ratio(bg,'#FFFFFF')>ratio(bg,'#000000')?'#FFFFFF':'#000000'
   add('color',ratio(bg,tint)>=4.5?tint:best,'글자와 배경의 대비를 높였어요.')
  }
  if((read||smart)&&size<16&&control.scrollWidth<=control.clientWidth)
   add('size',16,'작은 글자를 키웠어요.')
  if(read&&weight<500)add('weight',500,'얇은 글자를 또렷하게 했어요.')
  if(field&&(touch||smart)&&field.offsetHeight<(touch?50:44))
   add('boxH',touch?50:44,'누를 수 있는 높이를 늘렸어요.')
  if(field&&airy&&field.offsetHeight<54&&!changes.some(op=>op.index===layers.indexOf(layer)&&op.field==='boxH'))
   add('boxH',54,'입력칸과 버튼에 여유를 줬어요.')
 }
 return changes.length?{changes,reason:[...reasons].join(' ')}:undefined
}
