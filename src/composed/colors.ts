export function luminance(color:string){
 const [r,g,b]=[1,3,5].map(i=>parseInt(color.slice(i,i+2),16)/255).map(n=>n<=.04045?n/12.92:((n+.055)/1.055)**2.4)
 return r*.2126+g*.7152+b*.0722
}
export function contrast(bg:string,ink?:string){
 const y=luminance(bg),z=luminance(ink||bg)
 if(ink&&(Math.max(y,z)+.05)/(Math.min(y,z)+.05)>=4.5)return ink
 return y>.179?'#08090A':'#FFFFFF'
}

// Keep native CSS, imported elements and the static Figma export on the same opaque paper.
export function blend(bg:string,ink:string,amount:number) {
 return '#'+[1,3,5].map(i=>{
  const a=parseInt(bg.slice(i,i+2),16), b=parseInt(ink.slice(i,i+2),16)
  return Math.round(a+(b-a)*amount).toString(16).padStart(2,'0')
 }).join('')
}
// Hue 0-360, saturation and lightness 0-1.
export function toHsl(hex:string):[number,number,number]{
 const [r,g,b]=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255),hi=Math.max(r,g,b),lo=Math.min(r,g,b),l=(hi+lo)/2,d=hi-lo
 if(!d)return [0,0,l]
 return [60*(hi===r?((g-b)/d+6)%6:hi===g?(b-r)/d+2:(r-g)/d+4),d/(1-Math.abs(2*l-1)),l]
}
export function fromHsl(h:number,s:number,l:number){
 const a=s*Math.min(l,1-l)
 return '#'+[0,8,4].map(n=>{const k=(n+((h%360)+360)%360/30)%12;return Math.round((l-a*Math.max(-1,Math.min(k-3,9-k,1)))*255).toString(16).padStart(2,'0')}).join('')
}
const ratio=(a:string,b:string)=>{const y=luminance(a),z=luminance(b);return (Math.max(y,z)+.05)/(Math.min(y,z)+.05)}
// Moves a colour's lightness only as far as it takes to read on another one.
export function readable(color:string,on:string,least=4.5){
 const [h,s,l]=toHsl(color),step=luminance(on)>.18?-.01:.01
 let out=color
 for(let k=l;ratio(out,on)<least&&k>0&&k<1;k+=step)out=fromHsl(h,s,k)
 return out
}
// Dark enough for white words. A colour that only gets darker also gets louder,
// coral turning to red, so it gives up some strength on the way.
export function grounded(color:string,least=4.6){
 const [h,s,l]=toHsl(color)
 let out=color
 for(let k=l;ratio(out,'#ffffff')<least&&k>0;k-=.01)out=fromHsl(h,s*(1-Math.min(.35,(l-k)*2.6)),k)
 return out
}
export type HomeTheme={bg:string;surface:string;ink:string;muted:string;accent:string;line:string;'on-accent':string}
// A liked home in a colour somebody asked for. Its paper stays when it is a
// neutral of its own; tinted paper turns with the accent. Light homes carry
// white on the colour, the second one in a deeper shade; dark homes keep it as is.
export function inColor<T extends HomeTheme>(t:T,color:string,deep:boolean):T{
 const [hue,sat]=toHsl(color),dark=luminance(t.bg)<.18,[paper,tint]=toHsl(t.bg),gap=Math.abs(paper-toHsl(t.accent)[0]),near=tint>.04&&Math.min(gap,360-gap)<75
 const turn=(c:string)=>{const [,s,l]=toHsl(c);return fromHsl(hue,Math.min(s,sat),l)}
 const bg=near?turn(t.bg):t.bg,surface=near?turn(t.surface):t.surface,accent=dark?readable(color,bg):grounded(color,deep?6.6:4.6),low=luminance(surface)<luminance(bg)===dark?bg:surface
 return {...t,bg,surface,accent,ink:readable(dark?t.ink:turn(t.ink),low),muted:readable(dark&&!near?t.muted:turn(t.muted),low),line:near||!dark?turn(t.line):t.line,'on-accent':dark?contrast(accent,fromHsl(hue,.5,.09)):'#ffffff'}
}
export function compositionCard(bg:string,surface?:string) {
 return surface||(luminance(bg)<.18?blend(bg,'#ffffff',.07):'#ffffff')
}
