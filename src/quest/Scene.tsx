import {useId} from 'react'
import type {Badge} from './session'
import {Crown,Leaf,Star} from 'lucide-react'
import {Avatar} from '../character/Avatar'
import type {AvatarSpec} from '../character/model'

function Pine({x,y,size,color}:{x:number;y:number;size:number;color:string}){
  return <g transform={'translate('+x+' '+y+') scale('+size+')'} fill={color}>
    <rect x="-1.7" y="-6" width="3.4" height="10" rx="1.6"/>
    <path d="M0-35Q-12-20-6-21L-5-21Q-16-9-8-11L-7-11Q-20 2 0-3Q20 2 7-11L8-11Q16-9 5-21Q13-19 0-35"/>
  </g>
}

function Sky({dark}:{dark:boolean}){
  const key=useId()
  const fill=(id:string)=>'url(#'+key+id+')'
  return <svg className="qs-sky" aria-hidden="true" viewBox="0 0 300 165" preserveAspectRatio="none">
    <defs>
      <linearGradient id={key+'sky'} x2="0" y2="1">
        <stop stopColor={dark?'#344675':'#acdfff'}/><stop offset=".68" stopColor={dark?'#8d89bf':'#f4faf1'}/>
      </linearGradient>
      <linearGradient id={key+'lawn'} x2=".2" y2="1">
        <stop stopColor={dark?'#315479':'#cfee88'}/><stop offset="1" stopColor={dark?'#102a4a':'#78cd9d'}/>
      </linearGradient>
      <linearGradient id={key+'mist'}>
        <stop stopColor={dark?'#1b3258':'#e0f7ff'} stopOpacity=".93"/>
        <stop offset=".58" stopColor={dark?'#1b3258':'#dff7ff'} stopOpacity="0"/>
      </linearGradient>
    </defs>
    <rect width="300" height="165" fill={fill('sky')}/>
    <circle cx="257" cy="31" r="25" fill="#fff" opacity=".2"/>
    <circle cx="257" cy="31" r="18" fill={dark?'#fff5de':'#ffedac'}/>
    {dark&&<circle cx="250" cy="25" r="16" fill="#4b5a88"/>}
    <g fill="white" opacity={dark?.3:.82}>
      <path d="M74 41q0-7 9-7a12 12 0 0 1 23-2q16-4 18 9z"/>
      <path d="M128 28q4-9 13-7a13 13 0 0 1 25-1q8-3 11 5l12 3z"/>
      <path d="M230 52q4-6 16-7q9-12 19-3q8-11 18 2q10-1 13 8z"/>
    </g>
    <path d="M0 88Q35 57 81 75T144 70Q166 42 184 64T219 76Q257 40 300 65V131H0Z" fill={dark?'#585681':'#8acccd'}/>
    <path d="M0 85Q48 68 108 84T210 85T300 77V133H0Z" fill={dark?'#385076':'#69bfa8'}/>
    <path d="M0 94Q60 70 120 96T235 94T300 111V165H0Z" fill={fill('lawn')}/>
    {[[126,104,.8],[144,98,.64],[155,103,.95],[266,94,.8],[285,101,1.4],[300,95,1.85]].map(([x,y,s],i)=>
      <Pine key={x} x={x} y={y} size={s} color={dark?['#173b54','#28605f'][i%2]:['#2d9778','#53ad80'][i%2]}/>)}
    <path d="M0 118Q55 91 122 110Q214 76 300 108V165H0Z" fill={fill('lawn')}/>
    <path d="M208 102q-5 6 10 12t-38 51h72q20-34-13-45t-25-18z" fill={dark?'#6d7d97':'#ffe7ac'} opacity=".88"/>
    <path d="M0 117q6-21 27-15q17-21 37 3q17 0 25 14Q50 149 0 128Z" fill={dark?'#25515a':'#43ab7f'}/>
    <rect width="300" height="119" fill={fill('mist')}/>
    {[[144,113],[157,108],[266,115],[284,111],[133,118],[112,111],[92,116]].map(([x,y],i)=>
      <g transform={'translate('+x+' '+y+')'} key={x}><path d="M0 1v4" stroke="#268968" strokeWidth="1.6"/>
        <path d="M0 0c-5-4 4-5 0 0c4-5 5 4 0 0c5 4-4 5 0 0c-4 5-5-4 0 0" fill={i%3?'#fffef8':'#ffd96a'}/><circle r="1.3" fill="#ffad3d"/></g>)}
    <path d="M163 49l3-6 3 6 5 2-5 1-3 6-3-6-5-1zM226 10l2-5 2 5 4 1-4 2-2 5-2-5-4-2z" fill="white"/>
  </svg>
}

// A little seed with a leaf sprout, travelling scarf and star-tipped walking stick.
function Sprout({badge}:{badge:Badge}){
  const id=useId()
  return <svg className="qs-sprout" aria-hidden="true" viewBox="0 0 136 128">
    <defs>
      <radialGradient id={id+'egg'} cx="42%" cy="24%" r="80%">
        <stop stopColor="#fffefb"/><stop offset=".73" stopColor="#fff7e5"/><stop offset="1" stopColor="#ffdbab"/>
      </radialGradient>
      <linearGradient id={id+'leaf'} x2=".3" y2="1">
        <stop stopColor="#cde863"/><stop offset="1" stopColor="#4bba57"/>
      </linearGradient>
    </defs>
    <ellipse cx="66" cy="116" rx="42" ry="6.3" fill="#116557" opacity=".26"/>
    <g className="qs-pal" strokeLinejoin="round" strokeLinecap="round" strokeWidth="2.7" stroke="#4a3e3d">
      <path d="M72 80q19 16 42 7l-6 8 5 7q-30 4-41-22" fill="#fc754b"/>
      <path d="M91 72q19-8 17 17t-23 13z" fill="#b76b43"/>
      <path d="M38 97q-15 14-2 17 15 3 18-10M73 104q-1 13 15 13t-1-18" fill="#93503a"/>
      <path d="M41 60q-15 14-7 33 10 24 46 16 26-5 14-42Z" fill={'url(#'+id+'egg)'}/>
      <path d="M46 84q-10 15-3 18l4-2 6 4 4-20" fill="#eb633d"/>
      <path d="M32 72q-4 9 8 12 28 9 54-1 8-2 2-13" fill="#ff7b49"/>
      <path d="M53 18C23 22 12 40 19 61q5 20 43 20 42 0 42-28c0-22-21-39-51-35Z" fill={'url(#'+id+'egg)'}/>
      <g stroke="#352c32" strokeWidth="6.4" className="qs-eyes">
        <path d="M37 51v4m36-5v4"/>
      </g>
      <path d="M49 57q5 7 10 0" fill="none" strokeWidth="2.8"/>
      <g stroke="none" fill="#ffab9b"><ellipse cx="32" cy="61" rx="6.5" ry="4"/><ellipse cx="79" cy="60" rx="6.5" ry="4"/></g>
      <path d="M58 20q-1-5-4-8" stroke="#38854b"/>
      <path d="M57 18Q41 22 38 5Q53 0 57 18M58 17Q62-2 80 4Q75 21 58 17" fill={'url(#'+id+'leaf)'} stroke="#357b40" strokeWidth="2.4"/>
      {badge==='crown'&&<g transform="rotate(10 68 22)"><path d="M42 9l13 6 8-13 10 13 14-6-5 19q-17 5-35 0z" fill="#ffcc39"/><circle r="4" cx="64" cy="21" fill="#ff7159" strokeWidth="1.6"/></g>}
      {badge==='star'&&<path d="M92 16l4 8 9 1-7 6 2 8-8-4-8 4 2-9-6-5 8-1Z" fill="#ffd546" strokeWidth="2"/>}
      <path d="M33 85q-9-14-16-6-5 7 4 14 5 4 11 1" fill="#fff1da"/>
      <path d="M6 56l19 53" strokeWidth="6"/><path d="M6 56l19 53" stroke="#dc9758" strokeWidth="2.3"/>
      <path d="M15 73l-5 2q-7 6 3 11l4-1" fill="#fff5db"/>
      <path d="M88 87q15 3 9 12-6 6-15-4" fill="#fff5db"/>
      <path className="qs-gem" d="M10 40l5 8 10 1-7 7 1 10-9-5-8 4 2-10-4-6 7-2Z" transform="translate(0 -1)" fill="#ffd75a" stroke="#aa6015" strokeWidth="2.1"/>
      <path d="M9 50l2-3" stroke="white" strokeWidth="2"/>
    </g>
  </svg>
}

export function Scene({badge,dark,avatar}:{badge:Badge;dark:boolean;avatar?:AvatarSpec}){
  const Icon=badge==='leaf'?Leaf:badge==='crown'?Crown:Star
  return <><Sky dark={dark}/>{avatar?
    <span className="qs-sprout qs-custom" aria-hidden="true">
      <Avatar spec={avatar}/>
      <span className="qs-pin" data-badge={badge}><Icon size={13} strokeWidth={2.4}/></span>
    </span>:<Sprout badge={badge}/>}</>
}
