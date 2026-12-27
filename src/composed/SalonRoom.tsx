// A small salon seen from above: the wide picture that leads a booking home.
const u=18,at=(x:number,y:number,z=0):[number,number]=>[134+(x-y)*u,58+(x+y)*u*.42-z*u]
const pts=(l:[number,number,number?][])=>l.map(p=>at(...p).map(n=>n.toFixed(1)).join()).join(' ')
function Box({x,y,z=0,w,d,h,fill,flat}:{x:number;y:number;z?:number;w:number;d:number;h:number;fill:string;flat?:boolean}){
 const t=z+h,X=x+w,Y=y+d,top=pts([[x,y,t],[X,y,t],[X,Y,t],[x,Y,t]]),left=pts([[x,Y,t],[X,Y,t],[X,Y,z],[x,Y,z]]),right=pts([[X,y,t],[X,Y,t],[X,Y,z],[X,y,z]])
 return <g strokeLinejoin="round" strokeWidth={flat?0:2.4}>{[top,left,right].map((p,i)=><polygon key={i} points={p} fill={fill} stroke={fill}/>)}
  <polygon points={top} fill="#fff" opacity=".26"/><polygon points={right} fill="#10131c" opacity=".2"/></g>
}
// Something round on the back wall, drawn on the slant of that wall.
const Mirror=({x}:{x:number})=>{const [X,Y]=at(x,0,2.15);return <g transform={`matrix(${u} ${u*.42} 0 ${-u} ${X} ${Y})`}>
 <circle r="1.02" cx=".06" cy="-.05" fill="#10131c" opacity=".16"/><circle r="1" fill="#D9A866"/><circle r=".85" fill="#EAF6F8"/><path d="M-.62 -.36 .22 .7 .48 .56 -.4 -.62z" fill="#fff"/></g>}
function Chair({x,y,tone}:{x:number;y:number;tone:string}){
 const [X,Y]=at(x+.8,y+.8),[,S]=at(x+.8,y+.8,.8)
 return <g><ellipse cx={X+5} cy={Y+3} rx="24" ry="10" fill="#3a2a20" opacity=".16"/><ellipse cx={X} cy={Y} rx="13" ry="5.500" fill="#8C979C"/><ellipse cx={X} cy={Y-2} rx="13" ry="5.500" fill="#CBD4D7"/><path d={`M${X} ${Y-3}V${S}`} stroke="#8C979C" strokeWidth="6"/>
  <Box x={x} y={y} z={.7} w={1.6} d={1.5} h={.4} fill={tone}/><Box x={x-.12} y={y+.1} z={1.1} w={.26} d={1.2} h={.45} fill="#D9A866"/><Box x={x+1.46} y={y+.1} z={1.1} w={.26} d={1.2} h={.45} fill="#D9A866"/>
  <Box x={x} y={y+1.35} z={1} w={1.6} d={.36} h={1.55} fill={tone}/></g>
}
function Plant({x,y,s=1}:{x:number;y:number;s?:number}){
 const [X,Y]=at(x,y)
 return <g transform={`translate(${X} ${Y}) scale(${s})`}><ellipse cx="5" cy="1" rx="17" ry="6" fill="#3a2a20" opacity=".16"/>
  {[[-34,'#3F7D54'],[30,'#5E9C62'],[-13,'#86B870'],[12,'#4C8C5A']].map(([r,c])=><path key={r} d="M0 -14C-11 -28 -9 -44 0 -54 9 -44 11 -28 0 -14z" fill={c as string} transform={`rotate(${r} 0 -14)`}/>)}
  <path d="M-10 -17h20l-3 18c-3 2-11 2-14 0z" fill="#DE8A5C"/><path d="M-11 -19h22v5h-22z" fill="#EDA57B"/></g>
}
const Bottles=({x}:{x:number})=><>{[['#E98166',.8],['#F2C265',.55],['#7FB9C4',.7]].map(([c,h],i)=>{const [X,Y]=at(x+i*.42,.42,1.35);return <g key={i}><rect x={X-3} y={Y-(h as number)*u} width="6" height={(h as number)*u} rx="2" fill={c as string}/><rect x={X-1.500} y={Y-(h as number)*u-3} width="3" height="3" fill="#4C4550"/></g>})}</>
export function SalonRoom({tone}:{tone:string}){
 const left=pts([[0,0,3.6],[0,7,3.6],[0,7,0],[0,0,0]]),right=pts([[0,0,3.6],[10,0,3.6],[10,0,0],[0,0,0]]),floor=pts([[0,0],[10,0],[10,7],[0,7]])
 const [px,py]=at(9.4,0,3)
 return <svg viewBox="2 -10 322 208" aria-hidden="true">
  <polygon points={pts([[0,7.4,-.9],[10,7.4,-.9],[10.6,0,-.9],[0,0,-.9]])} fill="#10131c" opacity=".07"/>
  <Box x={0} y={0} z={-.5} w={10} d={7} h={.5} fill="#D7B283" flat/><polygon points={floor} fill="#F3E2C6"/>
  {[1,2,3,4,5,6].map(y=><polyline key={y} points={pts([[0,y],[10,y]])} stroke="#DEC49C" strokeWidth="1" fill="none"/>)}
  {[left,right].map((p,i)=><g key={i}><polygon points={p} fill="#fff"/><polygon points={p} fill={tone} opacity={i?.2:.36}/></g>)}
  <polyline points={pts([[0,7,3.6],[0,0,3.6],[10,0,3.6]])} fill="none" stroke="#fff" strokeWidth="4" strokeLinejoin="round" strokeLinecap="round"/>
  <polygon points={pts([[0,1.6,3],[0,4.4,3],[0,4.4,1.3],[0,1.6,1.3]])} fill="#D8F0F6" stroke="#fff" strokeWidth="4" strokeLinejoin="round"/><polyline points={pts([[0,3,3],[0,3,1.3]])} stroke="#fff" strokeWidth="3"/>
  <polygon points={pts([[1.2,2.1],[9.2,2.1],[9.2,5.1],[1.2,5.1]])} fill={tone} opacity=".2"/>
  <Mirror x={3}/><Mirror x={6.8}/>
  <Box x={1.7} y={0} z={1.05} w={2.7} d={.75} h={.22} fill="#C98F55"/><Box x={5.5} y={0} z={1.05} w={2.7} d={.75} h={.22} fill="#C98F55"/><Bottles x={1.95}/><Bottles x={7.05}/>
  <g transform={`matrix(1 .42 0 1 ${px} ${py})`}><rect x="-5" width="10" height="38" rx="3" fill="#fff"/><path d="M-5 6l10-5v7l-10 5zM-5 18l10-5v7l-10 5zM-5 30l10-5v7l-10 5z" fill="#E4694F"/><rect x="-6.500" y="-4" width="13" height="5" rx="2" fill="#7B868C"/><rect x="-6.500" y="37" width="13" height="5" rx="2" fill="#7B868C"/></g>
  <Plant x={.7} y={.8} s={.86}/>
  <Box x={.25} y={3} z={0} w={1.3} d={3} h={.75} fill="#E9A58A"/><Box x={.05} y={3} z={0} w={.4} d={3} h={1.5} fill="#DF8F72"/>
  <Chair x={3} y={2.5} tone={tone}/><Chair x={6.6} y={2.5} tone={tone}/>
  <Plant x={9.3} y={1.2} s={.8}/><Plant x={1} y={6.500} s={.9}/>
 </svg>
}
