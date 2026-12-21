import type {CSSProperties} from 'react'
import {identity} from '../identity'
import './picture.css'
import film0 from '../assets/scene0.webp'
import film1 from '../assets/scene1.webp'
import film2 from '../assets/scene2.webp'
import book0 from '../assets/book0.webp'
import book1 from '../assets/book1.webp'
import book2 from '../assets/book2.webp'
import walk0 from '../assets/dog0.webp'
import walk1 from '../assets/dog1.webp'
import walk2 from '../assets/dog2.webp'
import clay0 from '../assets/clay0.webp'
import clay1 from '../assets/clay1.webp'
import clay2 from '../assets/clay2.webp'
import campus0 from '../assets/cam0.webp'
import campus1 from '../assets/cam1.webp'
import campus2 from '../assets/cam2.webp'
import garden0 from '../assets/green0.webp'
import garden1 from '../assets/green1.webp'
import garden2 from '../assets/green2.webp'
import night0 from '../apps/night/art0.webp'
import night1 from '../apps/night/art1.webp'
import night2 from '../apps/night/art2.webp'
import tide0 from '../assets/glass0.webp'
import tide1 from '../assets/glass1.webp'
import tide2 from '../assets/glass2.webp'

// Reuse the imagery already bundled for the app. Reserve full phone captures for zoomed views.
const covers:Record<string,string[]>={
 film:[film0,film1,film2],
 book:[book0,book1,book2],
 walk:[walk0,walk1,walk2],
 clay:[clay0,clay1,clay2],
 campus:[campus0,campus1,campus2],
 garden:[garden0,garden1,garden2],
 night:[night0,night1,night2],
 tide:[tide0,tide1,tide2]
}
export const design=(s:{theme:Record<string,string>})=>({
 '--ex-paper':s.theme.surface||s.theme.bg,'--ex-ink':s.theme.ink,
 '--ex-color':s.theme.accent,'--ex-on':s.theme.onAccent
} as CSSProperties)

export function Picture({app,i,full=false}:{app:any,i:number,full?:boolean}){
 const Art=app.Art,s=app.specs[i]
 const {Icon,cover}=identity(app.key,i)
 const photo=covers[app.key]?.[i]||cover
 const shot=full&&typeof window!=='undefined'&&(window as Window & {homeShots?:Record<string,string>}).homeShots?.[app.key]
 return <span className="ex-pic" style={design(s)} aria-hidden="true">
  {shot?<span className="ex-screen" style={{backgroundImage:'url('+shot+')',backgroundPosition:i*50+'% top'}}/>:
   photo?<img src={photo} alt="" draggable={false}/>:Art?<Art v={i}/>:
   <svg viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice" fill="var(--ex-color)" className="kd-print">
    {i===0?<g transform="translate(160 100)">{Array.from({length:22},(_,j)=>
      <rect key={j} x="-10" y="37" width="20" height="115" rx="10" transform={'rotate('+j*360/22+')'}/>)}</g>:
    i===1?<g transform="rotate(-28 160 100)">{[-1,0,1,2,3,4,5,6].map(n=>
      <rect key={n} x="-50" y={n*43-22} width="430" height="27" rx="13.5"/>)}</g>:
    <g stroke="var(--ex-color)" strokeWidth="6" fill="none">{Array.from({length:9},(_,n)=>
      <ellipse key={n} cx="160" cy="100" rx="151" ry="59" transform={'rotate('+n*20+' 160 100)'}/>)}</g>}
    <circle cx="160" cy="100" r="52" fill="var(--ex-paper)"/>
    <circle cx="160" cy="100" r="48" fill="var(--ex-ink)"/>
    <Icon x="133" y="73" size={54} color="var(--ex-paper)" strokeWidth={1.55}/>
   </svg>}
 </span>
}
