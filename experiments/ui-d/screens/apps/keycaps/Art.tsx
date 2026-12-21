import {useId} from 'react'
import {catalog,type Layout,type SetInfo} from './products'

const seq=(count:number)=>Array.from({length:count},(_,i)=>i)
const fit={width:'100%',height:'100%',display:'block'}
function Emblem({motif}:{motif:SetInfo['motif']}){
 switch(motif){
 case 'citrus':return <g>
  <path fill="#fff4cd" d="M-5-15Q-25-17-24 3C-23 29 22 29 24 4Q24-17 4-15Q0-13-5-15"/>
  <path d="M-3-11Q3-21 0-26Q-10-23-3-11M1-13Q4-30 21-24Q16-11 1-13" fill="#305630"/>
  <path d="M-15-3Q-16-7-10-8" stroke="#ffaa48" strokeWidth="4" fill="none" strokeLinecap="round"/>
  <path d="M-5 7Q0 13 5 7" fill="none" stroke="#773318" strokeWidth="2.3" strokeLinecap="round"/>
  {[-9,9].map(x=><ellipse key={x} cx={x} cy="3" rx="2" ry="2.8" fill="#773318"/>)}
 </g>
 case 'wave':return <g fill="#fff9e6">
  <path d="M-25 8Q-15 7-9-6Q3-30 22-12Q12-14 11-6Q11 3 24 2Q21 8 12 8Q3 9-3 4Q-10 15-25 8M-22 14Q-10 17-3 10Q8 18 22 11Q12 24-3 16Q-15 23-22 14"/>
  <circle cx="-19" cy="-7" r="3.1"/><circle cx="-12" cy="-15" r="2"/><circle cx="20" cy="-6" r="2"/>
 </g>
 case 'flower':return <g>
  {seq(5).map(i=><ellipse key={i} rx="10" ry="13" cy="-12" fill="#ffdfdb" transform={'rotate('+i*72+')'}/>)}
  <circle r="8" fill="#ffb049"/><circle r="4.4" fill="#ffdf7a"/>
 </g>
 case 'orbit':return <g fill="#252538" transform="rotate(-24)">
  <circle r="15.5"/><ellipse rx="28" ry="7" fill="none" stroke="#252538" strokeWidth="3"/>
  <path d="M-15 6Q0 9 15 6" fill="none" stroke="#d3fc5c" strokeWidth="2.5"/>
  <path d="M19-10l-2-5-5-2 5-2 2-5 2 5 5 2-5 2Z"/><circle cx="-19" cy="15" r="3"/>
 </g>
 case 'leaf':return <g fill="#e6ecbc">
  <path d="M-1 12Q-6-13-26-12Q-25 9-1 12M1 3Q-1-23 24-23Q24-1 1 3M4 17Q9 5 24 7Q19 20 4 17"/>
  <path d="M0 22Q-4-4 12-14" fill="none" stroke="#e6ecbc" strokeWidth="3" strokeLinecap="round"/>
 </g>
 case 'moon':return <g fill="#fff2c4">
  <path d="M4-22A22 22 0 1 0 21 7A19 19 0 0 1 4-22"/>
  <path d="M12-1L9-8L2-11L9-14L12-21L15-14L22-11L15-8Z"/><circle cx="23" cy="0" r="2.6"/>
 </g>
 }
}

// One mould, with separate lighting for the skirt, bevel and dished top.
function Cap({item,side,x,y,size,angle,letter}:{item:SetInfo,side:number,x:number,y:number,size:number,angle:number,letter?:string}){
 const base=item.colors[side],id=useId().replace(/[^a-z0-9]/gi,'')
 const ref=(name:string)=>'url(#'+id+name+')'
 const face='M-25-43Q-36-43-37-32L-40 2Q-41 15-29 16Q0 19 29 16Q41 15 40 2L37-32Q36-43 25-43Q0-42-25-43'
 const shell='M-36-35Q-33-41-24-41H24Q35-41 37-31L49 23Q52 39 36 41Q0 44-36 41Q-51 39-49 23Z'
 return <g transform={'translate('+x+' '+y+') rotate('+angle+') scale('+size/100+')'}>
  <defs>
   <linearGradient id={id+'rim'}>
    <stop stopColor="#10122d" stopOpacity=".26"/><stop offset=".065" stopColor="#fff" stopOpacity=".25"/>
    <stop offset=".17" stopColor="#170a1d" stopOpacity=".03"/><stop offset=".81" stopColor="#332314" stopOpacity=".14"/>
    <stop offset=".91" stopColor="#281124" stopOpacity=".31"/><stop offset="1" stopColor="#040613" stopOpacity=".52"/>
   </linearGradient>
   <linearGradient id={id+'heel'} x2="0" y2="1">
    <stop offset=".06" stopColor="#612b04" stopOpacity=".2"/><stop offset=".6" stopColor="#340823" stopOpacity=".12"/>
    <stop offset=".78" stopColor="#fff" stopOpacity=".07"/><stop offset=".93" stopColor="#000" stopOpacity=".02"/>
    <stop offset="1" stopColor="#301522" stopOpacity=".32"/>
   </linearGradient>
   <radialGradient id={id+'top'} cx=".65" cy=".28" r=".82">
    <stop stopColor="#4a213a" stopOpacity=".075"/><stop offset=".65" stopColor="#fff" stopOpacity=".02"/>
    <stop offset=".92" stopColor="#fff" stopOpacity=".24"/><stop offset="1" stopColor="#fff" stopOpacity=".44"/>
   </radialGradient>
   <radialGradient id={id+'shade'}>
    <stop stopColor="#1d0e27" stopOpacity=".5"/><stop offset=".68" stopColor="#321629" stopOpacity=".24"/><stop offset="1" stopColor="#312230" stopOpacity="0"/>
   </radialGradient>
   <pattern id={id+'fleck'} width="4" height="3" patternUnits="userSpaceOnUse">
    <circle r=".4" cx="1.3" cy=".66" opacity=".08"/><circle r=".5" cx="3.4" cy="1.9" fill="white" opacity=".17"/>
   </pattern>
  </defs>
  <ellipse cx="7" cy="37" rx="62" ry="24" fill={ref('shade')}/>
  <path d={shell} fill={base}/><path d={shell} fill={ref('rim')}/><path d={shell} fill={ref('heel')}/>
  <path d={face} fill={base} stroke="#fff" strokeOpacity=".4" strokeWidth="1.6"/>
  <path d={face} fill={ref('top')}/><path d={shell} fill={ref('fleck')}/>
  <g transform="translate(0 -12) scale(1 .9)">
   {letter?<text textAnchor="middle" y={letter.length>1?8:14} fill={item.legend} fontFamily="Arial,sans-serif" fontSize={letter.length>1?23:42} fontWeight="bold">{letter}</text>:<Emblem motif={item.motif}/>}
  </g>
 </g>
}

export function Sample({item,solo=false}:{item:SetInfo,solo?:boolean}){
 if(solo)return <svg viewBox="0 0 120 120" style={fit} aria-hidden>
  <Cap item={item} side={2} x={58} y={55} size={92} angle={-11}/>
 </svg>
 return <svg style={fit} viewBox="0 0 210 156" aria-hidden>
  <Cap item={item} side={1} x={61} y={51} size={76} angle={-17} letter="Esc"/>
  <Cap item={item} side={0} x={145} y={58} size={83} angle={14} letter="K"/>
  <Cap item={item} side={2} x={94} y={97} size={94} angle={-7}/>
 </svg>
}

export function Splash({item}:{item:SetInfo}){
 return <svg viewBox="0 0 210 185" style={fit} aria-hidden>
  <g fill="#fffdf6">
   <path d="M30 37Q31 16 45 15Q31 14 30 0Q29 14 14 15Q29 16 30 37"/>
   <path d="M172 153Q173 133 185 132Q173 131 172 116Q171 131 158 132Q171 133 172 153"/>
   <circle cx="189" cy="99" r="4"/><circle cx="54" cy="23" r="2"/>
  </g>
  <Cap item={item} side={1} x={145} y={51} size={86} angle={18} letter="Esc"/>
  <Cap item={item} side={0} x={130} y={149} size={73} angle={11} letter="K"/>
  <Cap item={item} side={2} x={72} y={91} size={111} angle={-14}/>
 </svg>
}

type Key=string|[string,number]
const chars=(str:string)=>str.split('')
const numbers:Key[]=['~',...chars('1234567890-='),['←',2]]
const qwerty:Key[]=[['Tab',1.5],...chars('QWERTYUIOP[]'),['\\',1.5]]
const home:Key[]=[['Caps',1.75],...chars("ASDFGHJKL;'"),['Enter',2.25]]
const fn=seq(12).map(n=>'F'+(n+1))
function board(layout:Layout){
 const compact=layout==='65%'||layout==='75%'
 const extended=layout==='텐키리스'||layout==='풀배열',full=layout==='풀배열'
 const mini=layout==='60%'
 const rows:Key[][]=[
  [mini?'Esc':'~',...numbers.slice(1)],qwerty,home,
  [['Shift',2.25],...chars('ZXCVBNM,./'),['Shift',compact?1.75:2.75]],
  [['Ctrl',1.25],['◆',1.25],['Alt',1.25],[' ',6.25]]
 ]
 if(compact){
  const extra=['Del','Ins','Pg↑','↑']
  extra.forEach((key,i)=>rows[i].push(key))
  rows[3].push('Pg↓')
  rows[4].push('Alt','Fn','Ctrl','←','↓','→')
  if(layout==='75%')rows.unshift(['Esc',...fn,'Prt','Scr','End'])
 }else{
  rows[4].push(['Alt',1.25],['◆',1.25],['Fn',1.25],['Ctrl',1.25])
  if(extended){
   rows.unshift(['Esc',['',1],...fn.slice(0,4),['',.5],...fn.slice(4,8),['',.5],...fn.slice(8)])
   const nav:Key[][]=[['Prt','Scr','Pau'],['Ins','Hm','Pg↑'],['Del','End','Pg↓'],['','',''],['','↑',''],['←','↓','→']]
   const pad:Key[][]=[[],['Num','/','*','-'],['7','8','9','+'],['4','5','6',''],['1','2','3','↵'],[['0',2],'.','']]
   rows.forEach((r,i)=>{r.push(['',.4],...nav[i]);if(full)r.push(['',.4],...pad[i])})
  }
 }
 return {rows,width:mini?15:compact?16:full?22.8:18.4}
}

export function Board({item,layout}:{item:SetInfo,layout:Layout}){
 const {rows,width}=board(layout)
 const w=width*20+16,h=rows.length*20+16
 const dark=item.motif==='orbit',caseColor=dark?'#81869c':item.colors[0]
 const id=useId().replace(/[^a-z0-9]/gi,'')
 return <svg style={fit} viewBox={'0 0 '+w+' '+(h+6)} aria-hidden>
  <defs>
   <linearGradient id={id} x2=".3" y2="1">
    <stop stopColor="#fff" stopOpacity=".23"/><stop offset=".45" stopColor="#fff" stopOpacity="0"/><stop offset="1" stopColor="#070521" stopOpacity=".18"/>
   </linearGradient>
  </defs>
  <rect width={w} height={h+5} rx="9" fill={caseColor}/>
  <rect width={w} height={h+5} rx="9" fill="#070518" opacity=".38"/>
  <rect width={w-1} height={h} x=".5" rx="8" fill={caseColor}/>
  <rect width={w-1} height={h} x=".5" rx="8" fill={'url(#'+id+')'}/>
  <rect x="6" y="6" width={w-12} height={h-12} fill={dark?'#151723':'#514e53'} rx="4"/>
  {rows.map((row,y)=>{
   let x=8
   return row.map((k,n)=>{
    const [label,span]=typeof k==='string'?[k,1]:k
    const dx=x,b=span*20-1,d=dx>395&&(label==='+'||label==='↵')?39:19
    x+=span*20
    if(!label)return null
    const tone=['Esc','Enter','↑','←','↓','→','↵'].includes(label)?2:
     label===' '||/^[0-9A-Z]$/.test(label)?0:1
    const fg=tone===2&&!dark?'#fff':dark&&tone===2?'#252931':item.legend
    return <g key={n} transform={'translate('+dx+' '+(y*20+8)+')'}>
     <rect width={b} height={d} rx="3" fill={item.colors[tone]}/>
     <rect width={b} height={d} rx="3" fill="#171126" opacity=".3"/>
     <rect x="1" width={b-2} height={d-3} rx="2.8" fill={item.colors[tone]}/>
     <rect x="1" width={b-2} height={d-3} rx="2.8" fill={'url(#'+id+')'}/>
     {label==='Esc'?<g transform="translate(9 8) scale(.21)"><Emblem motif={item.motif}/></g>:
      <text x={b/2} y={d/2+1} fill={fg} fontSize={label.length>1?6:7.5} fontWeight="700" textAnchor="middle">{label}</text>}
    </g>
   })
  })}
 </svg>
}

export function Art({v}:{v:number}){
 return v===1?<Board item={catalog[3]} layout="75%"/>:<Splash item={catalog[v===0?2:4]}/>
}
