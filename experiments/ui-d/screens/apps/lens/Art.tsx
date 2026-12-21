import {useId} from 'react'
const colors=[['#243d41','#ffbe36','#e18f19','#733f27','#fffacb'],['#53362f','#ff7d49','#e25631','#672e1c','#fff4da'],['#113366','#38bedd','#1e81bd','#1c3262','#c4fff9']]
export function Bird({i}:{i:number}){
 const [head,hue,wing,deep,cream]=colors[i]
 return <g>
  <g stroke="#48311c" strokeWidth="3" strokeLinecap="round" fill="none"><path d="M120 159L111 197L95 199M111 197L103 203M148 161L148 193L136 195M148 193L139 199"/></g>
  <path d="M175 137L306 174L286 181L305 192L273 191L286 198L162 158Z" fill={deep}/>
  <path d="M165 142L300 185L192 158Z" fill={cream}/>
  <path d="M57 92C44 123 64 176 119 181Q177 191 233 143Q194 72 104 59Z" fill={hue}/>
  <path d="M49 104Q68 186 166 178C101 195 49 156 49 104Z" fill={cream}/>
  <path d="M72 89Q66 134 113 158L99 126Z" fill={cream} opacity=".55"/>
  <path d="M104 99C129 65 197 86 256 158L209 151L224 162L179 155Q120 142 104 99Z" fill={head}/>
  <path d="M124 96Q163 62 224 139Q171 138 124 96Z" fill={wing}/>
  {Array.from({length:6},(_,k)=><path key={k} d={`M${118+k*9} ${110-k*4}q27 38 ${67+k*4} ${43+k*3}`} stroke={k===3?cream:hue} opacity={k===3?1:.55} strokeWidth={k===3?6:1.6} fill="none"/>)}
  <path d="M45 91Q34 44 83 31Q104 25 138 54L144 42L158 71L129 75L110 105L77 120L48 106Z" fill={head}/>
  <path d="M48 92Q65 75 88 84L129 71Q105 113 61 105Z" fill={cream}/>
  <path d="M47 95L10 89L45 78L57 89Z" fill="#3b3130"/><path d="M10 89L44 91L52 89L42 98Z" fill="#966034"/>
  <path d="M48 67L80 50L116 61Q77 51 48 67Z" fill={hue}/>
  <circle cx="65" cy="71" r="10" fill="#f8cb78"/><circle cx="65" cy="71" r="8" fill="#172328"/><circle cx="68" cy="68" r="3" fill="white"/>
  {i===1&&<path d="M72 35Q91 22 113 12L102 26L139 21L124 38Z" fill={head}/>}
  {i===2&&<path d="M40 83L1 88L39 90Z" fill="#1c2835"/>}
 </g>
}
export function Portrait({i}:{i:number}){
 return <svg viewBox="0 0 320 260" aria-hidden width="100%" height="100%" style={{display:'block',background:['#dfedbf','#f6d8b4','#bee7ed'][i]}} preserveAspectRatio="xMidYMid slice">
  <circle cx="97" cy="92" r="85" fill="#fff1bc"/>
  <path d="M-10 180Q50 134 122 188Q172 73 358 86V280H-10Z" fill="#a7cc9c" opacity=".67"/>
  <g fill="#739a76" opacity=".74"><path d="M273 -11Q307 19 231 48Q236 4 273 -11M331 -15Q271 60 329 88Q360 61 331 -15M241 -7Q209 35 180 25Q192 -18 241 -7 M-20 30Q54 10 38 -20Z"/></g>
  <path d="M-25 222Q180 211 349 154L356 198Q163 210 -22 238Z" fill="#674e38"/>
  <path d="M-25 222Q180 211 349 154" stroke="#b3845d" fill="none" strokeWidth="5"/>
  <path d="M17 227L62 188M257 192L218 222" stroke="#65442d" strokeWidth="4"/>
  <path d="M46 209Q64 149 18 151Q7 191 46 209M50 200Q57 158 81 183Q79 196 50 200M219 212Q161 204 183 251Q219 241 219 212M235 215Q266 206 265 251Q231 248 235 215" fill="#335e43"/>
  <g transform="translate(13 22) scale(.94)"><Bird i={i}/></g>
 </svg>
}
export const pins=[[93,66],[223,113],[119,190]]
export function Terrain(){
 return <svg width="100%" height="100%" viewBox="0 0 320 260" preserveAspectRatio="none" style={{display:'block',background:'#eee8d1'}} aria-hidden>
  <path d="M-30 -40L120 -10Q266 89 142 144T-31 91Z" fill="#acd199"/>
  <path d="M255 -27Q156 91 246 153T212 280H330V-15Z" fill="#84b88d"/>
  {Array.from({length:11},(_,i)=><path key={i} d={`M${33+i*15} -2Q${214+i*12} ${41+i*3} ${116+i*5} 103T${18+i*10} 249`} stroke="#776638" opacity=".33" strokeWidth=".9" fill="none"/>)}
  <path d="M-14 138Q53 229 137 161T343 218" fill="none" stroke="#8cc7d3" strokeWidth="50"/>
  <path d="M-14 143Q53 234 137 166T343 223" fill="none" stroke="#fff6d9" strokeWidth="1.3" strokeDasharray="4 7"/>
  <path d="M37 -5Q69 124 138 83Q262 38 221 132T168 268" stroke="#fcf4db" strokeWidth="8" fill="none"/>
  {Array.from({length:29},(_,k)=><g key={k} transform={`translate(${(k*167)%302} ${12+(k*137)%85})`}><path d="M0 -5L-6 8H6Z" fill="#468470"/><path d="M0 -5L1 8H6Z" fill="#2d6e58"/></g>)}
 </svg>
}
export function Sound({i,live=false}:{i:number,live?:boolean}){
 const id=useId().replace(/\W/g,'')
 return <svg aria-hidden viewBox="0 0 320 260" width="100%" height="100%" style={{display:'block',background:'#102a2d'}}>
  <defs><clipPath id={id}><circle cx="160" cy="130" r="79"/></clipPath></defs>
  {[83,96,109,122].map((r,k)=><circle key={r} cx="160" cy="130" r={r} fill="none" stroke="#82efca" strokeDasharray={k===1?'1 4':undefined} opacity={live?.67:.45-k*.08}/>)}
  <g clipPath={`url(#${id})`}><circle cx="160" cy="130" r="80" fill="#d3ecd5"/><g transform="translate(96 53) scale(.95)"><Bird i={i}/></g></g>
  {Array.from({length:28},(_,k)=><path key={k} d={`M${(k%14)*5.2+(k<14?4:247)} 130v${(6+Math.cos(2*k+2)*7+5*Math.sin(k+4))*2*(k%2?1:-1)}`} stroke="#a5ffe6" strokeWidth="3" strokeLinecap="round"/>)}
 </svg>
}
export function Art({v}:{v:number}){
 return v===0?<Portrait i={0}/>:v===1?<Sound i={1}/>:<div style={{position:'relative',width:'100%',height:'100%'}}><Terrain/>{pins.map(([x,y],i)=><div key={i} style={{position:'absolute',top:y/2.6+'%',left:x/3.2+'%',transform:'translate(-50%,-50%)',width:'26%',aspectRatio:'1',borderRadius:'50%',overflow:'hidden',border:'3px solid #fff'}}><Portrait i={i}/></div>)}</div>
}
