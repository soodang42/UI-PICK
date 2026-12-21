export type Theme=Record<string,string>
type Color=[number,number,number]
function rgb(hex:string):Color{
 const h=hex.replace('#','')
 const word=h.length===3?h.split('').map(v=>v+v).join(''):h
 const n=parseInt(word,16)
 return [n>>16,(n>>8)&255,n&255].map(v=>v/255) as Color
}
const light=([r,g,b]:Color)=>.2126*r+.7152*g+.0722*b
const chroma=(c:Color)=>Math.max(...c)-Math.min(...c)
const warm=([r,,b]:Color)=>r-b
const metric=(v:string,defaultValue:number)=>Number.isFinite(parseFloat(v))?parseFloat(v):defaultValue
// Theme tokens only. Names, page order, IDs and variant letters cannot act as shortcuts.
export function features(t:Theme){
 const [bg,ink,a,surface]=[t.bg,t.ink,t.accent,t.surface].map(rgb)
 const radius=Math.min(32,metric(t.radius,12))
 return [light(bg),warm(bg),chroma(bg),light(ink),warm(ink),chroma(ink),
  light(a),warm(a),chroma(a),a[1]-a[2],light(surface)-light(bg),warm(surface),
  radius,metric(t.gap,16),Math.abs(light(a)-light(bg)),Math.min(.16,chroma(bg)),
  Math.max(0,light(bg)-.8),Math.max(0,warm(bg)),Math.min(0,warm(bg)),Math.max(0,12-radius)]
}
function luminance(c:string){
 return light(rgb(c).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4) as Color)
}
export function onAccent(t:Theme){
 const y=luminance(t.accent),other=luminance(t.onAccent)
 const ratio=(Math.max(y,other)+.05)/(Math.min(y,other)+.05)
 return ratio>=4.5?t.onAccent:y>.179?'#000000':'#ffffff'
}
export function contrast(a:string,b:string){
 const [x,y]=[luminance(a),luminance(b)]
 return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)
}
// Some app backdrops are a solid brand color with text intended for cards.
// Use the app's reading surface locally without changing the original home.
export function readable(t:Theme){
 const bg=contrast(t.ink,t.bg)<4.5&&contrast(t.ink,t.surface)>contrast(t.ink,t.bg)?t.surface:t.bg
 const ink=contrast(t.ink,bg)>=4.5?t.ink:luminance(bg)>.179?'#000000':'#ffffff'
 const surface=contrast(ink,t.surface)>=4.5?t.surface:bg
 const safe=(c:string)=>Math.min(contrast(c,bg),contrast(c,surface))>=4.5
 const blend=(a:string,b:string,x:number)=>'#'+rgb(a).map((v,i)=>Math.round(255*(v*x+rgb(b)[i]*(1-x))).toString(16).padStart(2,'0')).join('')
 const tone=(a:string,portion:number)=>{
  for(let r=portion;r>0;r-=.06){
   const c=blend(a,ink,r)
   if(safe(c))return c
  }
  return ink
 }
 return {bg,surface,ink,muted:safe(t.muted)?t.muted:tone(t.muted,.92),action:tone(t.accent,.54)}
}
