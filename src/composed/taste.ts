import type {Variant} from './schema'

export type Preference={weights:number[];count:number;share:boolean}
export type Sample={features:number[];base:number|null;support?:boolean[]}
export const emptyPreference=():Preference=>({weights:[],count:0,share:false})
const storageKey=(web:boolean)=>'uipick.visual-preferences.v1.'+(web?'web':'app')
export function preferences(web:boolean):Preference{
 try{
  const p=JSON.parse(localStorage.getItem(storageKey(web))||'null')
  if(p&&Number.isInteger(p.count)&&p.count>0&&p.count<=1e6&&typeof p.share==='boolean'&&
   Array.isArray(p.weights)&&p.weights.length>0&&p.weights.length<400&&p.weights.every((v:unknown)=>typeof v==='number'&&Number.isFinite(v)&&Math.abs(v)<=4))return migrate(p,web)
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
 ['top','bottom','위쪽에 모인 디테일','아래쪽에 모인 디테일'],
 ['columns','stacked','나란히 배치','세로로 배치'],
 ['wide','compact','넓은 영역','작게 나눈 영역'],
 ['display','modest','큰 제목','작은 제목'],
 ['heavy','fine','두꺼운 글자','가는 글자'],
 ['scale','steady','크기 차이가 큰 글자','고른 글자 크기'],
 ['center','start','가운데 정렬','왼쪽 정렬'],
 ['stretch','fit','넓은 버튼','작은 버튼'],
 ['pill','boxy','둥근 버튼','각진 버튼'],
 ['filled','outline','채운 버튼','가벼운 버튼'],
 ['thick','slim','굵은 아이콘','가는 아이콘'],
 ['solid','line','면 아이콘','선 아이콘'],
 ['caption','symbol','글자가 있는 메뉴','아이콘 메뉴'],
 ['float','flush','떠 있는 메뉴','화면에 붙은 메뉴']
]
const limit=(v:number)=>Math.min(1,Math.max(0,v))
const channels=(s:string)=>[1,3,5].map(i=>parseInt(s.slice(i,i+2),16)/255)
const light=([r,g,b]:number[])=>.3*r+.6*g+.1*b


export const areas=[
 ['all','전체','시안 전체의 차이를 반영해요.'],
 ['layout','구성','요소의 배치와 화면의 밀도를 살펴봐요.'],
 ['type','글자','글자 크기와 굵기, 정렬을 비교해요.'],
 ['control','버튼','버튼의 너비와 모양, 채움을 비교해요.'],
 ['symbol','아이콘/메뉴','아이콘의 선과 채움, 메뉴 형태를 살펴봐요.'],
 ['color','색감','배경과 강조색, 명암을 비교해요.']
] as const
export type Area=typeof areas[number][0]
// The v1 prefix is retained in full. Insert only the new interpretable axes,
// ahead of the 68 pixel and optional 71 mobile measurements.
const groups:Area[]=[
 'color','color','color','color','layout','layout','layout','layout','color','layout',
 'layout','layout','type','type','type','type',
 'control','control','control','symbol','symbol','symbol','symbol'
]
export function migrate(p:Preference,web:boolean):Preference{
 const legacy=p.weights.length-(web?68:139)
 if(legacy!==10&&legacy!==7)return p
 return {...p,weights:[...p.weights.slice(0,legacy),...Array(axes.length-legacy).fill(0),...p.weights.slice(legacy)]}
}

/** Geometry and numeric styles only. Never read text, paths, images or field values. */
export function visibleStyle(root:HTMLElement){
 const win=root.querySelector<HTMLElement>('.cg-window')||root
 const bounds=win.getBoundingClientRect()
 const clip=win.querySelector('.ph-scroll')?.getBoundingClientRect()
 const area=win.querySelector<HTMLElement>('.wb-site')||win
 const visible=(node:Element)=>{
   if(node.closest('.ph-stats,.ph-line,[hidden],.wb-badge'))return false
   const r=node.getBoundingClientRect()
   const local=node.closest('.ph-scroll')&&clip?clip:bounds
   if(!r.width||!r.height||r.left>=bounds.right||r.right<=bounds.left||
     r.top>=Math.min(local.bottom,bounds.bottom)||r.bottom<=Math.max(local.top,bounds.top))return false
   const style=getComputedStyle(node)
   return style.display!=='none'&&style.visibility==='visible'&&style.opacity!=='0'
 }
 const find=(sel:string)=>Array.from(area.querySelectorAll(sel)).filter(visible)
 const mean=(xs:number[])=>xs.length?limit(xs.reduce((a,b)=>a+b,0)/xs.length):null
 const ratios:number[]=[]
 for(const box of find('.free-grid,.free-col,.free-row,.free-space,.co-options,.ph-scroll,.co-page')){
   const blocks=Array.from(box.children).filter(visible).map(n=>n.getBoundingClientRect())
   for(let i=1;i<blocks.length;i++){
     const a=blocks[i-1],b=blocks[i]
     if(b.left>=a.right-1&&b.top<a.bottom-1&&b.bottom>a.top+1)ratios.push(1)
     else if(b.top>=a.bottom-1)ratios.push(0)
   }
 }
 const panels=find('.co-block,.free-col[data-panel],.free-card,.wb-copy')
 const text=find('.free-text,.co-box>strong,.co-story>strong,.co-story>span,.up-copy>strong,.up-caption,.co-options button>span,.wb-copy h1,.wb-copy h2,.wb-copy p')
 const typography=text.map(n=>getComputedStyle(n))
 const sizes=typography.map(s=>parseFloat(s.fontSize))
 const buttons=find('button[data-form],button.free-button,button.free-save,button.free-set,button.free-reset,.co-cta,.mt-play,.up-home-cell[data-role=action],.co-options>button,.op-em').filter(n=>!n.closest('nav'))
 const icons=find('svg.ui-glyph,svg.lucide').filter(n=>n.getBoundingClientRect().width<bounds.width*.22)
 const nav=find('.uip-dock,.co-nav>nav,.wb-site>header nav')
 const labels=nav.flatMap(n=>Array.from(n.querySelectorAll('button')))
 const signal=[
   mean(ratios),
   panels.length>1?limit(Math.max(...panels.map(b=>b.getBoundingClientRect().width))/bounds.width):null,
   sizes.length?limit((Math.max(...sizes)-14)/32):null,
   mean(typography.map(s=>limit((parseFloat(s.fontWeight)-350)/500))),
   sizes.length>1?limit((Math.max(...sizes)/Math.min(...sizes)-1)/1.5):null,
   mean(typography.map(s=>Number(s.textAlign==='center'))),
   mean(buttons.map(n=>n.getBoundingClientRect().width/bounds.width)),
   mean(buttons.map(n=>{
     const r=getComputedStyle(n).borderTopLeftRadius
     const height=(n as HTMLElement).offsetHeight
     return r.endsWith('%')?limit(parseFloat(r)/50):limit(parseFloat(r)*2/Math.max(1,height))
   })),
   mean(buttons.map(n=>{
     const style=getComputedStyle(n)
     return Number(style.backgroundImage!=='none'||!/(rgba\(0, 0, 0, 0\)|\/ 0\)$|^transparent$)/.test(style.backgroundColor))
   })),
   mean(icons.map(n=>limit((parseFloat(getComputedStyle(n).strokeWidth)-1.35)/1.25))),
   mean(icons.map(n=>{
     const style=getComputedStyle(n.querySelector('.glyph-shape')||n)
     return style.fill==='none'?0:Number(style.fillOpacity)
   })),
   mean(labels.map(n=>Number(!!n.closest('.wb-site>header nav')||Array.from(n.children).some(c=>c.matches('span')&&visible(c))))),
   mean(nav.map(n=>Number(['island','focus','segment'].includes(n.getAttribute('data-dock')||'')||
       n.getBoundingClientRect().width<bounds.width*.83)))
 ]
 return signal.map(x=>x!=null&&Number.isFinite(x)?x:null)
}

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
export function describe(v:Variant,pixels:number[],regions:number[],visual:(number|null)[]=Array(13).fill(null)){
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
 return [...flat,...visual.map(v=>v??.5),...pixels.map(x=>limit(x)*.38),...regions.map(x=>limit(x)*.32)]
}
const dot=(w:number[],x:number[])=>x.reduce((s,v,i)=>s+v*(w[i]||0),0)

// One explicit choice supplies pairwise comparisons within this same set.
// Bounded logistic SGD, a single mean update, and decay keep one large
// gallery from drowning out earlier choices.
export function learn(old:Preference,preferred:number[],others:number[][],focus:Area='all'):Preference{
 const w=old.weights.length===preferred.length?old.weights:preferred.map(()=>0)
 const grad=w.map(()=>0)
 let used=0
 for(const other of others){
  if(other.length!==w.length)continue
  const d=preferred.map((v,j)=>focus==='all'||groups[j]===focus?v-other[j]:0)
  const norm=Math.sqrt(dot(d,d))
  if(!Number.isFinite(norm)||norm<.025)continue
  const step=1/(1+Math.exp(dot(w,d)))/Math.max(.65,norm)
  d.forEach((v,j)=>grad[j]+=step*v)
  used++
 }
 if(!used||!grad.some(v=>Math.abs(v)>1e-8))return old
 return {...old,count:Math.min(1e6,old.count+1),
  weights:w.map((v,j)=>!grad[j]?v:Math.max(-4,Math.min(4,.982*v+1.6*grad[j]/used)))}
}
export function learnChoice(base:Preference,samples:Sample[],index:number,focus:Area='all'){
 const best=samples[index]
 if(!best)return base
 const others=samples.filter((_,i)=>i!==index).map(s=>s.features.map((v,j)=>
   best.support?.[j]===false||s.support?.[j]===false?best.features[j]:v))
 return learn(base,best.features,others,focus)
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
 const common=p.weights.map((w,j)=>samples.some(s=>s.support?.[j]===false)?0:w)
 const avg=samples.map(s=>mine?dot(common,s.features):0)
 const usePersonal=mine&&Math.max(...avg)-Math.min(...avg)>.055
 if(!whole&&!usePersonal)return null
 const votes=samples.map((s,index)=>({index,score:usePersonal ? avg[index] : s.base!}))
 votes.sort((a,b)=>b.score-a.score)
 if(votes[0].score-votes[1].score<(usePersonal ? .035 : .12))return null
 return {index:votes[0].index,personal:usePersonal}
}
