// People doing the same thing side by side. Each form follows a liked home:
// shares the split bill's bars, faces the talk's row of friends, voices the
// choir's parts in boxes.
import {Title,type Props} from './PartView'
import {Animal} from './Animal'
import {sayOf,sizeOf} from './entries'
const ME='나'
type Friend={name:string;n:number;now:boolean;me:boolean;look:number}
const long=(n:number)=>sayOf(n,'분',true)
// What the person timed is added to their own row, so the order can change.
function friends(items:string[],all:Props['all']):Friend[]{
 const mine=all.filter(e=>/한 시간$/.test(e.name)).reduce((n,e)=>n+(sizeOf(e.detail)?.n||0),0)
 return items.map((s,look)=>{const [name,time='',state='']=s.split('|');return {name,look,n:(sizeOf(time)?.n||0)+(name===ME?mine:0),now:/^공부/.test(state),me:name===ME}})
}
const order=(l:Friend[])=>[...l].sort((a,b)=>b.n-a.n)
const placeOf=(l:Friend[])=>{const at=l.findIndex(f=>f.me);return at<0?undefined:`나는 ${at+1}위`}
// Where little room is left, only the person and whoever is just ahead.
function near(l:Friend[],part:Props['part']){
 if(!part.tight)return l
 const at=Math.max(1,l.findIndex(f=>f.me))
 return part.fields?l.slice(at-1,at+1):l.slice(Math.max(0,at-2),Math.max(3,at+1))
}
const pale=['#FFE4C4','#CEE1FF','#F4DCEB','#D1EDC1','#E2DAFB']
export function Shares({label,items,part,all}:Props){
 const list=order(friends(items,all)),most=Math.max(1,...list.map(f=>f.n)),shown=near(list,part)
 return <div className="pt-shares" data-tight={part.tight||undefined}><Title small={part.tight} side={placeOf(list)}>{label}</Title><div role="list">{shown.map(f=><div role="listitem" key={f.name} data-me={f.me||undefined}><i style={{background:pale[f.look%5]}} aria-hidden>{f.name.slice(0,1)}</i><span><b>{f.name}</b><i aria-hidden><i style={{width:Math.max(4,f.n/most*100)+'%'}}/></i></span><strong>{long(f.n)}</strong></div>)}</div></div>
}
export function Faces({label,items,part,all}:Props){
 const list=friends(items,all).sort((a,b)=>Number(b.me)-Number(a.me)||b.n-a.n),on=list.filter(f=>f.now).length
 return <div className="pt-animals" data-tight={part.tight||undefined}><Title small={part.tight} side={on+'명'}>{label}</Title><div role="list">{list.map(f=><span role="listitem" key={f.name} data-me={f.me||undefined} data-off={!f.me&&!f.now||undefined}><i aria-hidden><Animal n={f.me?0:f.look+1}/></i><b>{f.name}</b><small>{f.me||f.now?long(f.n):'쉬는 중'}</small></span>)}</div></div>
}
const voice=['#F09A66','#F6CE74','#8EE0C0','#B8AEFB','#F4A9C4']
export function Voices({label,items,part,all}:Props){
 const list=order(friends(items,all)),shown=near(list,part)
 return <div className="pt-voices" data-tight={part.tight||undefined}><Title small={part.tight} side={placeOf(list)}>{label}</Title><div role="list">{shown.map(f=>{const i=list.indexOf(f);return <div role="listitem" key={f.name} data-me={f.me||undefined}><i style={{background:voice[i%5]}} aria-label={i+1+'위'}>{i+1}</i><span><b>{f.name}</b><small>{f.me?'오늘 공부한 시간':f.now?'지금 공부 중':'쉬는 중'}</small></span><strong>{long(f.n)}</strong></div>})}</div></div>
}
