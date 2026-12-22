/** Research predictor. This module has no fitted weights or application side effects. */
import {contrast,lab,luminance,type Style} from '../runtime'

export type Example={bg:string,accent:string,ink:string,style:Style}
export type Matrix=number[][]

function channels(color:string) {
  const s=color.length===4?color.slice(1).replace(/./g,'$&$&'):color.slice(1)
  if(!/^#[a-f0-9]{6}$/i.test(color)&&!/^#[a-f0-9]{3}$/i.test(color)) throw Error('Expected opaque sRGB')
  return [0,2,4].map(i=>Number.parseInt(s.slice(i,i+2),16))
}
const byte=(v:number)=>Math.round(Math.max(0,Math.min(v,255))).toString(16).padStart(2,'0')
export function mix(bg:string,accent:string,fraction=.115) {
  const b=channels(accent)
  return '#'+channels(bg).map((v,i)=>byte(v+(b[i]-v)*fraction)).join('')
}

// Björn Ottosson's D65 inverse transform as used in the base palette model.
function display(L:number,a:number,b:number) {
  const l=(L+.3963377774*a+.2158037573*b)**3
  const m=(L-.1055613458*a-.0638541728*b)**3
  const s=(L-.0894841775*a-1.291485548*b)**3
  const gamma=(v:number)=>byte(255*(v<=.0031308?12.92*v:1.055*v**(1/2.4)-.055))
  return '#'+gamma(4.0767416621*l-3.3077115913*m+.2309699292*s)
    +gamma(-1.2684380046*l+2.6097574011*m-.3413193965*s)
    +gamma(-.0041960863*l-.7034186147*m+1.707614701*s)
}

export function basis({bg,accent,ink,style}:Example) {
  const [A,x,y]=lab(accent),[B,u,v]=lab(bg),[,p,q]=lab(ink)
  const c=Math.hypot(x,y)
  const bounded=(n:number)=>Math.max(-1.5,Math.min(1.5,n))
  return [1,...[...'esbdc'].map(s=>Number(s===style)),...[
    (B-.96)/.04,u/.02,v/.02,p/.04,q/.04,
    x/Math.max(.08,c),y/Math.max(.08,c),(A-.6)/.2,(c-.15)/.12,
  ].map(bounded)]
}

export function guard(candidate:string,bg:string,ink:string) {
  const [L,u,v]=lab(bg)
  // Adjust the background instead of rewriting text or primary action colors.
  if(contrast(bg,ink)<4.5) return null
  const c=Math.hypot(u,v)
  const quiet=c>.07?display(L,.06*u/c,.06*v/c):bg
  for(let i=0;i<=32;i++) {
    const current=i===0?candidate:mix(candidate,quiet,i/32)
    const [a,b,c]=lab(current)
    if(Math.hypot(b,c)<=.07&&Math.hypot(a-L,b-u,c-v)<=.18&&contrast(current,ink)>=4.5) return current
  }
  return null
}

export function estimate(weights:Matrix,row:Example) {
  const {bg,accent,ink}=row
  const x=basis(row)
  const [L,a,b]=weights.map(w=>w.reduce((sum,v,i)=>sum+v*x[i],0))
  const strength=Math.min(1,.064/Math.max(.001,Math.hypot(a,b)))
  const predicted=guard(display(L,a*strength,b*strength),bg,ink)
  if(predicted) {
    const base=lab(bg)
    const gap=Math.hypot(...lab(predicted).map((v,i)=>v-base[i]))
    if(gap>=.02) return predicted
  }
  return guard(mix(bg,accent),bg,ink)
}

export function mode(bg:string) {
  return luminance(bg)<.18?'dark':'light'
}
