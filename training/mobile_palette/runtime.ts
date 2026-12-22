/** UI PICK theme experiment. All public colours are opaque sRGB. No DOM or external libraries. */
export type Style = 'e'|'s'|'b'|'d'|'c'
export const roles = ['bg','ink','surface','muted','line'] as const
type Role = typeof roles[number]
type Colors = Record<Role,string>
type Triple = [number,number,number]
export type Palette = Colors & {accent:string,onAccent:string}
type Weights = {light:number[][][],dark:number[][][]}

const limit=(n:number,min:number,max:number)=>Math.min(max,Math.max(min,n))
const byte=(x:number)=>Math.round(limit(x,0,1)*255).toString(16).padStart(2,'0')
function rgb(hex:string):Triple {
  if(!/^#(?:[a-f0-9]{3}|[a-f0-9]{6})$/i.test(hex)) throw Error('Expected #rgb or #rrggbb')
  const code=hex.length===4 ? hex.slice(1).replace(/./g,'$&$&') : hex.slice(1)
  return [0,2,4].map(i=>parseInt(code.slice(i,i+2),16)/255) as Triple
}
function linear(hex:string):Triple {
  return rgb(hex).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4) as Triple
}
export function luminance(hex:string) {
  const [r,g,b]=linear(hex)
  return .2126*r+.7152*g+.0722*b
}
export function contrast(a:string,b:string) {
  const x=.05+luminance(a), y=.05+luminance(b)
  return Math.max(x,y)/Math.min(x,y)
}

// D65 conversion used by server/open_palette.py, from Björn Ottosson's OKLab matrices.
export function lab(hex:string):Triple {
  const [r,g,b]=linear(hex)
  const l=Math.cbrt(.4122214708*r+.5363325363*g+.0514459929*b)
  const m=Math.cbrt(.2119034982*r+.6806995451*g+.1073969566*b)
  const s=Math.cbrt(.0883024619*r+.2817188376*g+.6299787005*b)
  return [.2104542553*l+.793617785*m-.0040720468*s,
    1.9779984951*l-2.428592205*m+.4505937099*s,
    .0259040371*l+.7827717662*m-.808675766*s]
}
function hex([L,a,b]:Triple) {
  const l=(L+.3963377774*a+.2158037573*b)**3
  const m=(L-.1055613458*a-.0638541728*b)**3
  const s=(L-.0894841775*a-1.291485548*b)**3
  const gamma=(v:number)=>byte(v<=.0031308?12.92*v:1.055*v**(1/2.4)-.055)
  return '#'+gamma(4.0767416621*l-3.3077115913*m+.2309699292*s)
    +gamma(-1.2684380046*l+2.6097574011*m-.3413193965*s)
    +gamma(-.0041960863*l-.7034186147*m+1.707614701*s)
}

export function features(accent:string, style:Style) {
  const [L,a,b]=lab(accent)
  const c=Math.hypot(a,b), divisor=Math.max(.075,c)
  const x=a/divisor, y=b/divisor
  return [1,...[...'esbdc'].map(k=>Number(k===style)),x,y,x*x-y*y,2*x*y,
    limit((L-.6)*6,-1.6,1.6),limit((c-.15)*10,-1.5,1.5)]
}

function ensure(color:string, backgrounds:string[], ratio:number, white:boolean) {
  const enough=(c:string)=>backgrounds.every(surface=>contrast(c,surface)>=ratio)
  if(enough(color)) return color
  const channels=rgb(color)
  // Check quantized results, not a floating-point color before rounding.
  let lo=0, hi=256
  function toward(step:number) {
    return '#'+channels.map(c=>byte(c+(Number(white)-c)*step/256)).join('')
  }
  while(hi-lo>1) {
    const mid=(hi+lo)>>1
    if(enough(toward(mid))) hi=mid
    else lo=mid
  }
  const result=toward(hi)
  if(!enough(result)) throw Error('No common text foreground')
  return result
}

export function finish(colors:Colors, accent:string, dark:boolean):Palette {
  const {bg,surface}=colors, paper=[bg,surface]
  const white=contrast(accent,'#fff')>=contrast(accent,'#000')
  return {accent,bg,surface,
    ink:ensure(colors.ink,paper,7,dark),
    muted:ensure(colors.muted,paper,4.5,dark),
    line:ensure(colors.line,paper,1.15,dark),
    onAccent:ensure(white?'#ffffff':'#191c20',[accent],4.5,white)}
}

/** Use this outline instead of a decorative divider for control boundaries against the page. */
export function boundary(p:Palette) {
  return ensure(p.line,[p.bg,p.surface],3,luminance(p.bg)<.18)
}

// [minimum L, maximum L, maximum chroma]. Avoid extrapolating a surface to a vivid accent.
const lightBands=[[.925,1,.042],[.195,.38,.064],[.935,1,.035],[.38,.59,.045],[.76,.94,.05]]
const darkBands=[[.14,.275,.044],[.90,1,.036],[.205,.345,.05],[.66,.865,.045],[.305,.47,.05]]

export function infer(weights:Weights, accent:string, dark:boolean, style:Style):Palette {
  const matrix=dark?weights.dark:weights.light
  const x=features(accent,style), colors={} as Colors
  const [,a,b]=lab(accent), fade=.12+.88*Math.min(1,Math.hypot(a,b)/.06)
  roles.forEach((name,i)=>{
    const [low,high,max]=(dark?darkBands:lightBands)[i]
    const [L,u,v]=matrix[i].map(coef=>coef.reduce((total,w,j)=>total+w*x[j],0))
    const strength=fade*Math.min(1,max/Math.max(1e-9,Math.hypot(u,v)))
    colors[name]=hex([limit(L,low,high),u*strength,v*strength])
  })
  return finish(colors,accent,dark)
}
