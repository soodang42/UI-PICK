import {intentWeights} from './intent-weights'
import {entries} from './model'
import {similar} from './terms'

// The margin compares the best two independent action categories.
// Values are decision scores, not percentages.
export function readIntent(text:string){
 const {values,hits}=similar(text,intentWeights,entries.length)
 const order=Array.from(values.keys()).sort((a,b)=>values[b]-values[a])
 const top=order[0]
 const action=entries[top].actions[0]
 const next=order.find(i=>entries[i].actions[0]!==action)!
 return {entry:entries[top],score:values[top],gap:values[top]-values[next],hits:hits[top],action,values,order}
}

export function independentPair(left:string,right:string){
 if(left.length<4||right.length<4)return false
 const sure=(r:ReturnType<typeof readIntent>)=>r.score>=.72&&r.hits>=4&&r.gap>.29
 const a=readIntent(left)
 if(!sure(a))return false
 const b=readIntent(right)
 return sure(b)&&a.action!==b.action
}

// The first pass sees short windows either side of a particle. Reconsider a
// *complete* predicate pair if two confident, distinct controls survived in
// the same span. The margins below are classifier scores, not probabilities.
export function predicateBreak(raw:string){
 if(raw.length<19||raw.length>250)return 0
 const delimiters=/(?:고(?:요)?|는데|은데|하되|놓되|리되|들되|주되|면서|다가|해서|찍으면|고르면|선택하면|(?:은|한|른|된)\s*(?:뒤|후|다음))[,\s]+/g
 let best=0,cut=0
 for(const m of raw.matchAll(delimiters)){
  const pos=m.index!+m[0].length
  const a=raw.slice(0,pos).replace(/[,\s]/g,''),b=raw.slice(pos).replace(/[,\s]/g,'')
  if(a.length<7||b.length<7||/^(?:거기|그걸|그안에|그옆에|이어서|다시|같은|따로따로|싶어|싶은|있어|적용|닫으|추가해|만들어|확인해)/.test(b))continue
  if(/^(?:누르|누를|누르면|눌러|눌렀|선택한|고른|펴면|접으|펼치|보낸뒤|나서|있으면)/.test(b)&&!/(?:알림|메시지|버튼|토스트|시트|순번)/.test(b))continue
  if(/누르고있|안넣|필요없/.test(a+b)||/빼고$|제외하고$|말고$/.test(a))continue
  if(/^(?:뒤집|뒷면|반대쪽|앞뒤로|다른주로|다른달로|이전주로|한번에적용|한꺼번에|그냥닫|말이안|잘못된|틀리면)/.test(b))continue
  if(/(?:그림|사진|이미지|표지)/.test(a)&&/^(?:기사|짧은글|짧은기사|한편씩|.{0,5}본문)/.test(b)&&!/메시지|알림|버튼|표시|되돌|복구/.test(b))continue
  if(/공유|받는|친구|상대/.test(a)&&/미리보/.test(b)&&!/알림|등록|일정/.test(b))continue
  if(/(?:다고|라고)$/.test(a)&&/^다음/.test(b))continue
  const x=readIntent(a),y=readIntent(b)
  if(x.entry===y.entry||Math.min(x.hits,y.hits)<5)continue
  const same=x.action===y.action
  const gap=Math.min(x.gap,y.gap)
  const strength=Math.min(x.score,y.score)
  const contrasting=/되$/.test(a)&&/^.{0,6}(?:로딩|불러|받아|마지막|끝난|완료|등록|제출|성공|신청|오류|실패|처리)/.test(b)
  const minScore=same ? 1.07 : contrasting ? .56 : .73
  const minGap=same ? .48 : contrasting ? .11 : .31
  if(strength<minScore||gap<minGap)continue
  // Protect changes to a single control and its detail view.
  const ids=[x.entry.id,y.entry.id].sort().join(' ')
  if(/^(?:pro-cover pro-magazine|grid pro-products|floating-action-button pro-fab|bottom-navigation pro-dock|accordion top-banner|loading-button spinner|action-sheet expanding-sheet)$/.test(ids)&&!/(?:따로|별도|다른|추가로|한쪽|반면|두종류)/.test(b))continue
  if(x.action==='날짜 선택'&&y.action==='날짜 선택'&&!/한달|월간|달전체|키보드|다른|별도/.test(b))continue
  const weight=strength+.35*gap+.2*Number(/고요|[,]|는데|되/.test(m[0]))
  if(weight>best){best=weight;cut=pos}
 }
 return cut
}
