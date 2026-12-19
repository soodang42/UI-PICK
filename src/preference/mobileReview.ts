import model from './mobile-review.json'
import type {MobileBox} from '../composed/mobileAppeal'

// Mirrors training/mobile_review.py. Read only relative geometry of visible elements.
export function reviewScores(boxes:MobileBox[]){
 if(!model.enabled||boxes.length>250)return []
 return boxes.map(([kind,l,r,t,b],i)=>{
  const w=r-l,h=b-t,area=Math.log(w*h/(999**2))
  const counts=Array<number>(11).fill(0)
  boxes.forEach(([k,x,y,u,v],j)=>{
   if(i===j)return
   const a=y-x,d=v-u
   const hits=[a*d>w*h,a>w,d>h,k===kind,Math.abs(a-w)<15&&Math.abs(d-h)<10,
    Math.abs(x-l)<15,Math.abs(y-r)<15,Math.abs(u+v-t-b)<25,
    Math.max(x-r,l-y)<50&&Math.max(u-b,t-v)<25,
    x<=l&&y>=r&&u<=t&&v>=b,x>=l&&y<=r&&u>=t&&v<=b]
   hits.forEach((hit,n)=>{if(hit)counts[n]++})
  })
  const features=[...model.names.slice(0,6).map(x=>Number(x===kind)),area,area*area,w/999,h/999,
   l/999,t/999,(999-r)/999,(999-b)/999,...[...counts,boxes.length].map(Math.log1p)]
  const logit=features.reduce((sum,v,j)=>sum+model.weights[j]*Math.min(4,Math.max(-4,
   (v-model.center[j])/model.scale[j])),model.bias)
  return 1/(1+Math.exp(-logit))
 })
}

const checks={
 button:['버튼','가장 중요한 버튼에만 강조색을 남기고, 누른 뒤 일어날 일을 동사로 적어 보세요.'],
 icon:['아이콘','주변 기호와 선 굵기·끝 모양을 맞추고, 뜻이 모호하면 짧은 이름을 붙여 보세요.'],
 text:['글자','제목과 설명이 비슷해 보이면 제목의 굵기를 높이고, 긴 문장은 의미 단위로 나눠 보세요.'],
 row:['목록','항목의 제목과 세부 정보가 같은 위치에서 시작하도록 맞추고, 보조 정보는 한 단계 가볍게 해 보세요.'],
 field:['입력·선택','입력한 뒤에도 항목 이름이 보이게 하고, 선택 상태에는 색과 함께 표시를 더해 보세요.'],
 image:['이미지','피사체와 글자가 겹치면 그림의 중심을 옮기고, 글자 쪽에만 은은한 명암을 넣어 보세요.']
} as const

export function reviewAreas(boxes:MobileBox[]){
 const prior=model.metrics.train.positive/model.metrics.train.elements
 const ranked=reviewScores(boxes).map((score,i)=>({box:boxes[i],score})).sort((a,b)=>b.score-a.score)
 const used=new Set<string>()
 return ranked.slice(0,2).filter(({box:[kind],score})=>{
  if(!(score>prior)||used.has(kind))return false
  used.add(kind)
  return true
 }).map(({box})=>{
  const [kind,l,r,t,b]=box
  const [label,tip]=checks[kind]
  const y=t+b<666?'상단':t+b>1332?'하단':'중앙'
  const x=l+r<666?' 왼쪽':l+r>1332?' 오른쪽':''
  return {box,label:y+x+' '+label,tip}
 })
}
