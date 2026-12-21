import React,{useId} from 'react'
export const outlets=[
 {name:'연남 본점',menu:'진한 돈코츠',yen:'11,000원',line:4,no:43,address:'연남동 골목 안쪽',color:'#B73624',pale:'#FFDBAD'},
 {name:'성수점',menu:'매운 미소',yen:'12,000원',line:2,no:27,address:'성수역 3번 출구 앞',color:'#136452',pale:'#D5DFB1'},
 {name:'망원점',menu:'담백한 쇼유',yen:'10,500원',line:6,no:59,address:'망원시장 건너편',color:'#304778',pale:'#F5D28A'}
]
export function Bowl({idx}:{idx:number}){
 const id=useId().replaceAll(':','')
 const ref=(s:string)=>'url(#'+id+s+')'
 const seeds=Array.from({length:120},(_,i)=>i*29.631)
 return <svg className="ra-dish" viewBox="0 0 360 278" role="img" aria-label={outlets[idx].menu+' 라멘과 반숙 달걀, 차슈'}>
 <defs>
 <radialGradient id={id+'bowl'}><stop offset=".83" stopColor="#F5E9CA"/><stop offset=".91" stopColor="#AD7656"/><stop offset=".97" stopColor="#FFF9DB"/><stop offset="1" stopColor="#EAC7A8"/></radialGradient>
 <radialGradient id={id+'soup'}><stop stopColor={['#FFD369','#EE7126','#B45B21'][idx]}/><stop offset="1" stopColor={['#CB7730','#B73116','#6C2713'][idx]}/></radialGradient>
 <radialGradient id={id+'pork'}><stop stopColor="#FFF2CC"/><stop offset=".8" stopColor="#F19F71"/><stop offset="1" stopColor="#863319"/></radialGradient>
 <linearGradient id={id+'leaf'} x2=".9" y2=".4"><stop stopColor="#183331"/><stop offset=".5" stopColor="#466043"/><stop offset="1" stopColor="#162620"/></linearGradient>
 <radialGradient id={id+'egg'}><stop stopColor="#FFCC35"/><stop offset=".75" stopColor="#FF9312"/><stop offset="1" stopColor="#D36004"/></radialGradient>
 <clipPath id={id+'round'}><circle r="116"/></clipPath>
 <filter id={id+'grain'}><feTurbulence type="fractalNoise" baseFrequency=".65" numOctaves="3"/></filter>
 </defs>
 <g transform="translate(177 136)">
 <ellipse cy="11" rx="136" ry="130" fill="#4D150D" opacity=".12"/>
 <circle r="129" fill={ref('bowl')}/>
 <circle r="125" stroke="#AD3522" strokeWidth="4" strokeDasharray="2 3" fill="none"/>
 <circle r="116" fill={ref('soup')}/>
 <g clipPath={ref('round')}>
 {seeds.map((a,i)=><circle key={i} fill={i%3?'#FFE696':'#5C2410'} fillOpacity=".45" cx={Math.sin(a)*(30+i%86)} cy={Math.cos(a)*(30+i%86)} r={.8+i%4*.7}/>)}
 {seeds.slice(0,21).map((a,i)=><path key={i} transform={'rotate('+((i*83)%146-72)+')'} d={`M-100 ${i*8-75}q20 -27 44 -2t42 0t40 -6t61 -5`} fill="none" stroke={i%2?'#FFE595':'#F3C273'} strokeWidth={2.5} strokeLinecap="round" opacity=".86"/>)}
 <g transform="translate(-65 -5) rotate(12)">{[0,1,2,3,4].map(i=><rect x={i*9} key={i} y={-20+i*3} width="8" height={50+i*3} fill={i%2?'#FCB756':'#C0752C'} rx="3"/>)}</g>
 </g>
 {[-40,-18,6].map((a,i)=><g key={i} transform={`rotate(${a}) translate(-26 -123)`}><path d="M0 -4L55 -2L55 68L0 66Z" fill={ref('leaf')} stroke="#284436"/>{seeds.slice(0,22).map((x,i)=><path key={i} stroke="#9EA679" opacity=".25" d={`M${3+i*2.3} ${Math.cos(x)*4}l${Math.cos(x)*3} 50`}/>)}</g>)}
 {[-52,-19].map((x,i)=><g key={i} transform={`translate(${x} ${42+i*15}) rotate(${i*65-43})`}>
 <ellipse cy="4" rx="46" ry="35" fill="#693B23" opacity=".4"/>
 <ellipse rx="46" ry="35" fill={ref('pork')} stroke="#8A3113" strokeWidth="3"/>
 <path d="M-38 -7C-35 -33 39 -33 34 4S-45 30 -27 0S41 -10 14 9Q-1 18 -8 5" stroke="#A33F1B" fill="none" strokeWidth="5"/>
 <path d="M-30 -2C-11 -22 28 -14 28 3M-28 16Q-12 30 12 19" stroke="#FFE6BB" fill="none" strokeWidth="4"/>
 {seeds.slice(0,28).map((a,k)=><circle key={k} cx={Math.sin(a)*29} cy={Math.cos(a*5)*20} r={k%3+.3} fill="#742C16" opacity=".35"/>)}</g>)}
 {[0,1].map(i=><g key={i} transform={`translate(${70-i*19} ${-15+i*54}) rotate(${i*51+18})`}>
  <ellipse rx="31" ry="40" cy="3" fill="#9B4818"/>
  <ellipse rx="30" ry="39" fill="#FFEEBE" stroke="#FFE5AE" strokeWidth="2"/>
  <circle cy="4" r="21" fill={ref('egg')}/><path d="M-15 4q0 -10 11 -12" fill="none" stroke="#FFDD7C" strokeLinecap="round" strokeWidth="4"/>
 </g>)}
 {seeds.slice(0,63).map((a,i)=><ellipse key={i} transform={`translate(${Math.cos(a)*(i%26)-8} ${Math.sin(a)*(i%29)-31}) rotate(${i*23})`} rx="6.5" ry="4" stroke={['#216434','#54832F','#9DB83C'][i%3]} strokeWidth="3.6" fill={i%5?'none':'#C4CF51'}/>)}
 {seeds.slice(0,36).map((a,i)=><circle key={i} cx={Math.sin(a*3)*14-66} cy={Math.cos(a)*20-12} r={2+i%2} fill={idx===1?'#AE270D':'#F35045'}/>)}
 <circle r="128" filter={ref('grain')} opacity=".33" style={{mixBlendMode:'multiply'}}/>
 </g>
 {[0,1].map(i=><g key={i} transform={'translate('+(239+i*10)+' 139) rotate(-42)'}><path d="M0 0L192 -5L192 4L0 2Z" fill="#542217"/><path d="M0 0L192 -4" stroke="#E8A568" strokeWidth="1.3"/></g>)}
 </svg>
}
export function Shop({idx}:{idx:number}){
 const shop=outlets[idx]
 return <svg width="96" viewBox="0 0 100 90" aria-hidden="true">
 <rect width="100" height="90" rx="15" fill={shop.pale}/>
 <path d="M12 78H88V25H12Z" fill="#543B2B"/>
 {[0,1,2].map(i=><g key={i}><rect x={16+i*23} y="41" width="19" height="34" fill={i===idx?'#502F1C':'#F8C263'}/><path d={`M${25+i*23} 43v33m-8 -18h16`} stroke="#64402C" strokeWidth="2"/></g>)}
 <path d="M8 24L12 11H88L93 24Z" fill="#3F3528"/>
 <rect x="36" y="7" width="28" height="15" rx="2" fill="#FFF7DE"/><text x="50" y="18" textAnchor="middle" fontSize="9" fontWeight="900" fill={shop.color}>麺屋</text>
 {[0,1,2,3,4].map(i=><rect key={i} x={10+16*i} y="24" width="15.4" height="18" fill={shop.color} rx="1.5"/>)}
 <path d="M9 27H89M9 39H89" stroke="#FDD8A0"/>
 <rect x="76" y="48" width="13" height="19" rx="6" fill="#FD5734" stroke="#663023"/><path d="M79 47h7m-7 21h7" stroke="#463222" strokeWidth="2"/>
 <rect x="7" y="78" width="86" height="4" rx="2" fill="#7C4E38"/>
 </svg>
}
