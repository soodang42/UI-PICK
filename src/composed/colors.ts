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
export function compositionCard(bg:string,surface?:string) {
 return surface||(luminance(bg)<.18?blend(bg,'#ffffff',.07):'#ffffff')
}
