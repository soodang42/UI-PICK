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
const metric=(v:string,defaultValue:number)=>Number.isFinite(parseFloat(v))?parseFloat(v):defaultValue
// Measure hue separately from chroma. Fade the direction near grey so small
// differences between RGB channels don't dominate a neutral palette.
function hue(c:Color){
 const [r,g,b]=c,scale=Math.max(.04,chroma(c))
 return [(r-b)/scale,(g-(r+b)/2)/scale]
}
const lightDelta=(a:Color,b:Color)=>Math.abs(light(a)-light(b))
// Theme tokens only. Names, page order, IDs and variant letters cannot act as shortcuts.
export function features(t:Theme){
 const colors=[t.bg,t.ink,t.accent,t.surface,t.muted??t.ink,t.line??t.surface].map(rgb)
 const [bg,ink,accent,surface,muted,line]=colors
 const radius=Math.min(32,metric(t.radius,12)),gap=metric(t.gap,16)
 // Absolute differences capture emphasis on both dark and light backgrounds.
 return [...colors.flatMap(hue),...colors.map(chroma),radius,gap,Math.max(0,gap-radius),
  light(bg),lightDelta(bg,surface),lightDelta(bg,ink),lightDelta(bg,accent),
  lightDelta(ink,accent),lightDelta(bg,line),lightDelta(bg,muted),Math.abs(chroma(accent)-chroma(bg))]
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
