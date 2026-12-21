import React, {useId} from 'react'
import {rooms} from './fixtures'

const at=(x:number,y:number,z=0)=>[187+x-y,49+0.53*(x+y)-z]
const pt=(x:number,y:number,z=0)=>at(x,y,z).join(',')
const slab=(x:number,y:number,w:number,h:number,z:number)=>[pt(x,y,z),pt(x+w,y,z),pt(x+w,y+h,z),pt(x,y+h,z)].join(' ')
const shadow='#22382C26'
const ash=['#FFF7E9','#CDD7D0','#A1B8B1'],sand=['#E7B58D','#BA7557','#975A41'],oak=['#D9B78A','#AD8F66','#99704D'],black=['#41474D','#242F32','#101D23'],sea=['#69B3A7','#3B7F73','#245F56']
function box(x:number,y:number,w:number,h:number,z:number,p:string[],b=0){
 return <g><polygon points={[pt(x,y+h,b),pt(x+w,y+h,b),pt(x+w,y+h,z),pt(x,y+h,z)].join(' ')} fill={p[1]}/>
 <polygon points={[pt(x+w,y+h,b),pt(x+w,y,b),pt(x+w,y,z),pt(x+w,y+h,z)].join(' ')} fill={p[2]}/>
 <polygon points={slab(x,y,w,h,z)} fill={p[0]}/></g>
}
const plate=(x:number,y:number,w:number,h:number,z:number,c:string)=><polygon points={slab(x,y,w,h,z)} fill={c}/>
const ray=(x:number,y:number,z:number,xx:number,yy:number,zz:number,c:string,width=1)=><polyline points={[pt(x,y,z),pt(xx,yy,zz)].join(' ')} stroke={c} strokeWidth={width} fill="none"/>
function drum(x:number,y:number,s:number,size:number,p:string[]){
 const [cx,cy]=at(x,y,s)
 return <g transform={`translate(${cx},${cy})`}><ellipse rx={size+2} ry={size/1.8} cy={s+1} cx={2} fill={shadow}/>
 <ellipse rx={size} ry={size/1.95} cy={s} fill={p[2]}/>
 <path d={`M${-size},0h${size*2}v${s}a${size},${size/1.95} 0 0 1 ${-size*2},0z`} fill={p[1]}/>
 <ellipse rx={size} ry={size/1.95} fill={p[0]} stroke="#ffffff70" strokeWidth=".7"/></g>
}
const seq=(n:number,draw:(i:number)=>React.ReactNode)=>Array.from({length:n},(_,i)=><g key={i}>{draw(i)}</g>)
function plant(x:number,y:number){
 const [cx,cy]=at(x,y,11)
 return <g>{drum(x,y,10,6,['#625340','#F5E9D8','#B3967B'])}
 <g transform={`translate(${cx},${cy})`}>{seq(7,i=><ellipse rx={2.8} ry={8+i%3} fill={['#247F69','#58A17D','#96C376'][i%3]} transform={`rotate(${-69+i*23}) translate(0 -8)`}/>)}</g></g>
}
function seat(x:number,y:number,p:string[]){
 return <g>{plate(x,y,14,13,.35,shadow)}{box(x+1,y+1,10,9,4,black)}{box(x,y+1,11,10,7,p,4)}{box(x,y,11,3,13,p,6)}{box(x,y+2,1.5,9,9,p,6)}{box(x+9.5,y+2,1.5,9,9,p,6)}</g>
}
export function Floor({room,occupied,select}:{room:number;occupied:boolean[];select:(n:number)=>void}){
 const id=useId().replace(/[^a-z0-9]/gi,'')
 const beam=`url(#${id}beam)`
 return <div className="st-floor">
 <svg viewBox="0 0 390 256" width="100%" aria-hidden>
 <defs><pattern id={id+'mesh'} x="0" y="0" width="28" height="14.84" patternUnits="userSpaceOnUse"><path d="M0 0L28 14.84M28 0L0 14.84" fill="none" stroke="#4E948F" strokeOpacity=".12" strokeWidth=".65"/></pattern>
 <linearGradient id={id+'beam'} x1="0" y1="0" x2="0.7" y2="1"><stop stopColor="#F6F8EC" stopOpacity=".69"/><stop offset=".75" stopColor="#F6F8EC" stopOpacity=".03"/></linearGradient></defs>
 <path d="M0 0H390V256H0Z" fill={`url(#${id}mesh)`}/>
 <g style={{filter:'drop-shadow(0 12px 9px #18543f30)'}}>
 {box(-3,-3,188,171,0,['#E7E6D8','#B1C9BA','#89AC9F'],-9)}
 {plate(0,0,90,165,0,room===0?'#F8D6A3':'#DDC6AB')}
 {seq(14,i=>ray(0,11+i*11,.2,90,11+i*11,.2,'#AD865953',.8))}
 {box(-3,-3,5,171,33,ash)}{box(-3,-3,188,5,33,ash)}
 {seq(8,i=>box(7+i*10,1,3,2,30,oak,2))}
 {seq(5,i=>box(2,10+i*12,2.8,9.5,27,black,8))}
 {plate(13,9,62,40,.5,shadow)}{box(9,5,65,38,5,oak)}
 {box(6,8,8,9,25,black,5)}{box(66,8,8,9,25,black,5)}
 {plant(15,58)}
 {box(22,14,36,9,18,black,5)}{box(22,15,36,12,16,black,14)}
 {plate(23,21,34,5,16.2,'#F3F0E7')}{seq(13,i=>plate(24+i*2.5,21,1,3,16.5,'#0F1E22'))}
 {box(31,30,17,6,12,black,5)}
 {seq(4,j=>seq(4,i=>seat(12+i*17+(i>1?6:0),67+j*20,sand)))}
 {box(6,152,26,7,8,oak)}
 {plant(8,133)}
 {plate(92,0,90,82,0,room===1?'#B4DCCB':'#C7D5C9')}
 {box(88,1,5,78,26,ash)}
 {seq(4,i=>box(92,7+i*16,2,12,24,black,6))}
 {seq(6,i=>box(105+i*11,1,8,2,29,sea,9))}
 {plate(107,21,56,43,.4,'#315B56')}{plate(109,23,52,39,.5,'#5E8980')}
 {box(105,9,11,9,18,black)}{box(161,9,11,9,18,black)}
 {drum(127,27,13,6,black)}{drum(117,36,12,7,ash)}{drum(128,39,9,9,black)}
 {drum(117,23,1.4,7,oak)}{ray(117,23,0,117,23,19,'#3D4A49')}{drum(137,24,11,7,ash)}
 {box(149,44,16,8,3,black)}{box(149,44,16,8,13,black,12)}{plate(149,48,16,3.5,14,'#EEEAE1')}
 {plant(173,34)}{seat(147,58,sea)}
 {plate(93,82,89,83,.3,room===2?'#AEE5C9':'#F3DFC6')}
 {seq(9,i=>ray(94+i*9,83,.6,94+i*9,164,.6,'#5475652C',.85))}
 {box(88,103,5,64,26,ash)}{box(88,77,69,5,26,ash)}
 {box(99,82,51,1,23,oak,8)}{box(101,83,47,1,22,ash,10)}
 {plate(109,85,65,75,1,beam)}
 {seat(113,98,sea)}{seat(134,98,sea)}
 {plate(105,114,58,22,1.1,shadow)}{box(107,110,3,19,10,oak)}{box(151,110,3,19,10,oak)}{box(104,109,53,22,13,oak,10)}
 {plate(111,116,13,9,13.2,'#fff')}{plate(124,116,5,3,13.2,'#ff8257')}{plate(134,116,13,9,13.2,'#fff')}
 {plant(100,151)}
 {box(148,149,28,11,9,sea)}{box(147,157,29,4,16,sea,6)}
 {box(-3,163,92,5,4,ash)}{box(88,163,97,5,4,ash)}{box(180,1,5,167,4,ash)}
 {room===0&&<polygon points={slab(0,1,90,163,3)} className="st-active-floor"/>}
 {room===1&&<polygon points={slab(94,2,87,75,3)} className="st-active-floor"/>}
 {room===2&&<polygon points={slab(94,83,87,79,3)} className="st-active-floor"/>}
 </g>
 </svg>
 {rooms.map((title,i)=><button key={i} className={`st-pin st-pin-${i}`} aria-label={title+(occupied[i]?' 사용 중':' 이용 가능')} aria-pressed={i===room} onClick={()=>select(i)}>{'ABC'[i]}{!occupied[i]&&<span> 가능</span>}</button>)}
 </div>
}
