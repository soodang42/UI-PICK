import type {Variant} from './schema'

export type Preference={weights:number[];count:number;share:boolean}
export type Sample={features:number[];base:number|null}
export const emptyPreference=():Preference=>({weights:[],count:0,share:false})
const storageKey=(web:boolean)=>'uipick.visual-preferences.v1.'+(web?'web':'app')
export function preferences(web:boolean):Preference{
 try{
  const p=JSON.parse(localStorage.getItem(storageKey(web))||'null')
  if(p&&Number.isInteger(p.count)&&p.count>0&&p.count<=1e6&&typeof p.share==='boolean'&&
   Array.isArray(p.weights)&&p.weights.length>0&&p.weights.length<400&&p.weights.every((v:unknown)=>typeof v==='number'&&Number.isFinite(v)&&Math.abs(v)<=4))return p
 }catch{}
 return emptyPreference()
}
export function remember(web:boolean,p:Preference){
 try{
  if(!p.count)localStorage.removeItem(storageKey(web))
  else localStorage.setItem(storageKey(web),JSON.stringify(p))
  return true
 }catch{return false}
}

const axes=[
 ['light','dark','밝은 바탕','어두운 바탕'],['vivid','muted','선명한 색','절제한 색'],
 ['warm','cool','따뜻한 색감','차분한 푸른 색감'],['bold','soft','뚜렷한 명암','부드러운 톤'],
 ['rich','quiet','풍부한 정보','여유로운 화면'],['graphic','words','그림 중심','활자 중심'],
 ['round','square','둥근 모서리','각진 윤곽'],
 ['balanced','asymmetric','좌우 균형','비대칭 구도'],
 ['spot','wash','한곳에 모은 색','넓게 펼친 색'],
 ['top','bottom','위쪽에 모인 디테일','아래쪽에 모인 디테일']
]
const limit=(v:number)=>Math.min(1,Math.max(0,v))
const channels=(s:string)=>[1,3,5].map(i=>parseInt(s.slice(i,i+2),16)/255)
const light=([r,g,b]:number[])=>.3*r+.6*g+.1*b

// Use relative variation to avoid treating dark, muted or low-contrast
// designs as intrinsically more symmetric. A missing signal stays neutral.
export function compositionAxes(pixels:number[]){
 if(pixels.length!==68)return [.5,.5,.5]
 const chroma=pixels.slice(59,68)
 const sum=chroma.reduce((s,v)=>s+v,0)
 const norm=chroma.reduce((s,v)=>s+v*v,0)
 const focus=sum>.12?limit((1-sum*sum/(9*norm))*1.25):.5
 const balance=pixels[1]>.02?limit(1-pixels[32]/(1.35*pixels[1])):.5
 const emphasis=pixels[25]>.002?limit(.5+2*(.5-pixels[34])):.5
 return [balance,focus,emphasis]
}

// First dimensions are interpretable directions. The rest describe actual
// local pixel and region patterns, never screen text or exact colors.
export function describe(v:Variant,pixels:number[],regions:number[]){
 const bg=channels(v.bg),ink=channels(v.ink),accent=channels(v.accent)
 const blocks=(v.pages.find(p=>p.name==='홈')||v.pages[0]).blocks
 const mass=blocks.filter(b=>b.panel?.art.length||['photo','scene','illustration','hero','map'].includes(b.kind)
      ||b.kind==='layout'&&b.items.some(i=>/\|(stage|photo|mark)\|/.test(i))).length
 const flat=[
  pixels[0]??light(bg),
  (Math.max(...accent)-Math.min(...accent))*.6+.4*limit((pixels[2]||0)*3),
  .5+(accent[0]-accent[2])*.5,
  pixels[1]!=null?limit(pixels[1]*2.8):Math.abs(light(bg)-light(ink)),
  pixels[28]!=null?limit(pixels[28]*2):limit(blocks.length/8),
  limit(mass/Math.max(1,blocks.length)*3),
  limit(v.round/28),...compositionAxes(pixels)
 ]
 return [...flat,...pixels.map(x=>limit(x)*.38),...regions.map(x=>limit(x)*.32)]
}
const dot=(w:number[],x:number[])=>x.reduce((s,v,i)=>s+v*(w[i]||0),0)

// One explicit choice supplies pairwise comparisons within this same set.
// Bounded logistic SGD, a single mean update, and decay keep one large
// gallery from drowning out earlier choices.
export function learn(old:Preference,preferred:number[],others:number[][]):Preference{
 const w=old.weights.length===preferred.length?old.weights:preferred.map(()=>0)
 const grad=w.map(()=>0)
 let used=0
 for(const other of others){
  if(other.length!==w.length)continue
  const d=preferred.map((v,j)=>v-other[j])
  const norm=Math.sqrt(dot(d,d))
  if(!Number.isFinite(norm)||norm<.025)continue
  const step=1/(1+Math.exp(dot(w,d)))/Math.max(.65,norm)
  d.forEach((v,j)=>grad[j]+=step*v)
  used++
 }
 if(!used)return old
 return {...old,count:Math.min(1e6,old.count+1),
  weights:w.map((v,j)=>Math.max(-4,Math.min(4,.982*v+1.6*grad[j]/used)))}
}
export function tastes(p:Preference){
 return axes.map((a,i)=>({key:a[p.weights[i]>=0?0:1],label:a[p.weights[i]>=0?2:3],value:Math.abs(p.weights[i]||0)}))
  .filter(t=>t.value>.065).sort((a,b)=>b.value-a.value).slice(0,3)
}
export function generationHints(web:boolean,supported?:boolean){
 if(!supported)return {}
 const p=preferences(web)
 const tags=p.share?tastes(p).map(t=>t.key):[]
 return tags.length?{tasteHints:tags}:{}
}
export function nomination(samples:Sample[],p:Preference){
 if(samples.length<2)return null
 const whole=samples.every(s=>s.base!=null&&Number.isFinite(s.base))
 const mine=!!p.count&&samples.every(s=>s.features.length===p.weights.length)
 if(!whole&&!mine)return null
 const avg=samples.map(s=>mine?dot(p.weights,s.features):0)
 const usePersonal=mine&&Math.max(...avg)-Math.min(...avg)>.055
 if(!whole&&!usePersonal)return null
 const votes=samples.map((s,index)=>({index,score:usePersonal ? avg[index] : s.base!}))
 votes.sort((a,b)=>b.score-a.score)
 if(votes[0].score-votes[1].score<(usePersonal ? .035 : .12))return null
 return {index:votes[0].index,personal:usePersonal}
}
