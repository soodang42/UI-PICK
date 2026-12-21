import {useId} from 'react'
export function Runner({body,skin,legs,x,y,s=1,k=0}:{body:string,skin:string,legs:string,x:number,y:number,s?:number,k?:number}){
 const shoe=['#faff8e','#fff7dd','#deff78'][k]
 return <g transform={`translate(${x} ${y}) scale(${s})`}>
 <path d={k===1?'M-6 4Q-26 23 -36 30L-59 4':'M-6 4L-29 37L-64 30'} fill="none" stroke={skin} strokeWidth="11" strokeLinecap="round" strokeLinejoin="round"/>
 <path d={k===1?'M-66 7L-55-3L-39 4L-38 10Z':'M-68 36L-64 22L-56 36L-48 42L-52 46Z'} fill={shoe}/>
 <path d="M12 -39L35 -23L51 -44" fill="none" stroke={skin} strokeWidth="8" strokeLinecap="round" strokeLinejoin="round"/>
 <path d="M5 -4L37 6L51 42" fill="none" stroke={skin} strokeWidth="12" strokeLinecap="round" strokeLinejoin="round"/>
 <path d="M46 43L54 38Q58 45 70 44L74 49Q61 53 46 51Z" fill={shoe}/>
 <path d="M-13-9Q-19-2 -26 18L-7 25L4 9L24 19L31-1L8-15Z" fill={legs}/>
 <path d="M13-50Q-3-51 -10-26L-17-10Q-3-4 14-10L27-41Q24-47 13-50" fill={body}/>
 <path d="M5-40L-21-32L-31-14" fill="none" stroke={skin} strokeWidth="8" strokeLinecap="round" strokeLinejoin="round"/>
 <path d="M5-40L-5-37" stroke={body} strokeWidth="12" strokeLinecap="round"/>
 <path d="M17-51L21-57M23-55Q31-56 30-66L15-70L14-58Z" fill={skin} stroke={skin} strokeWidth="5"/>
 <path d="M13-55Q4-65 14-73Q25-81 34-68Q29-63 21-65L18-60Z" fill="#231a32"/>
 {k!==1&&<path d="M12-68Q3-82-9-72Q-20-62-34-68Q-17-50-3-60L13-63Z" fill="#231a32"/>}
 <path d="M13-65L39-68Q29-77 20-76Q11-75 13-65" fill={legs}/>
 <path d="M2-30L12-31M0-26L9-27" stroke={shoe} strokeWidth="2"/>
 </g>
}
export function Track({n}:{n:number}){
 return <svg viewBox="0 0 144 92" aria-hidden>
 <path d={['M30 69Q1 29 35 23Q62 17 78 8L116 23L129 58Q111 92 55 74L30 69Z','M17 52L38 18L79 33L120 17L131 63L71 78L17 52Z','M17 53Q31 6 65 27Q98 53 130 22Q127 69 75 71Q14 79 17 53Z'][n%3]} fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round"/>
 <circle cx={n%3?17:30} cy={n%3?52:69} r="7" fill="#fff" stroke="currentColor" strokeWidth="4"/>
 </svg>
}
export function Art({v}:{v:number}){
 const id='ry'+useId().replace(/:/g,'')
 if(v===1)return <svg className="ry-art" viewBox="0 0 330 244" aria-hidden>
 <defs><linearGradient id={id}><stop stopColor="#fff8bd"/><stop offset=".62" stopColor="#c2fa42"/><stop offset="1" stopColor="#97b625"/></linearGradient>
 <pattern id={id+'mesh'} width="5" height="5" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1" fill="#375304" opacity=".3"/></pattern></defs>
 <ellipse cx="159" cy="208" rx="113" ry="9" fill="#151711" opacity=".11"/>
 <g transform="rotate(-17 165 122)">
 <path d="M37 80Q37 57 53 68Q105 97 131 57Q137 43 154 67Q216 118 269 125Q310 133 306 149Q259 196 197 181L39 144Q14 120 37 80" fill={'url(#'+id+')'}/>
 <path d="M44 78Q77 101 123 69L139 85Q102 116 42 96Z" fill="#283320"/>
 <path d="M125 94L230 121L261 151L117 143Z" fill={'url(#'+id+'mesh)'}/>
 <path d="M34 136Q149 166 300 155L280 174Q222 202 163 188L130 177L40 171Q25 170 28 152Z" fill="#171a17"/>
 <path d="M27 120Q108 139 183 147Q238 154 306 141Q311 159 273 169Q218 181 168 170Q108 158 83 159L27 157Q17 148 27 120Z" fill="#fefef1" stroke="#dbdfd1"/>
 <path d="M23 133Q117 145 166 158L122 160L32 148M31 105L67 101L96 131L47 123Z" fill="#d4d6c4"/>
 <path d="M70 108L177 101L112 121L191 139L71 130L102 115Z" fill="#101812"/>
 <path d="M124 88L148 72M142 94L162 80M164 100L177 90M181 109L196 98" stroke="#ecffba" strokeWidth="5" strokeLinecap="round"/>
 </g>
 <g stroke="#bce34d" strokeWidth="4" strokeLinecap="round"><path d="M22 50H89M31 62H65M236 26H301M211 39H258"/></g>
 </svg>
 if(v===2)return <svg className="ry-art" viewBox="0 0 310 228" aria-hidden>
  {[0,1,2,3,4,5].map(i=><rect key={i} x={8+i*12} y={19+i*12} width={294-i*24} height={190-i*24} rx={95-i*12} fill={i===0?'#7a4adb':'none'} stroke="#e8dcff" strokeWidth="2"/>)}
  <path d="M89 20V79M229 150V209" stroke="#fff" strokeWidth="3" strokeDasharray="6 4"/>
  <Runner x={127} y={134} s={1.28} body="#ff956a" legs="#252143" skin="#774235" k={1}/>
  <Runner x={201} y={122} body="#ccf469" legs="#261351" skin="#ffb08b"/>
 </svg>
 return <svg className="ry-art" viewBox="0 0 360 256" aria-hidden>
 <defs><linearGradient id={id} x2="0" y2="1"><stop stopColor="#fff1bc"/><stop offset="1" stopColor="#ff8460"/></linearGradient></defs>
 <rect width="360" height="256" rx="12" fill={'url(#'+id+')'}/>
 <circle cx="262" cy="78" r="58" fill="#fff5cd"/>
 <path d="M0 109Q66 80 138 119T360 102V186H0Z" fill="#d86c4d"/>
 {Array.from({length:27},(_,i)=><rect key={i} x={14*i-8} y={95+Math.cos(i*2.1)*23+i*1.8} width="15" height="85" fill={i%2?'#944757':'#ac5360'}/>)}
 <path d="M0 158H360V190H0Z" fill="#ffc077"/>
 <path d="M0 180L360 168V243Q360 256 348 256H12Q0 256 0 244Z" fill="#eb6640"/>
 <path d="M0 212L360 200M0 237L360 225" stroke="#f7c590" strokeWidth="2"/>
 <Runner x={80} y={162} body="#9ec9ff" legs="#191747" skin="#6c332d" k={1}/>
 <Runner x={251} y={155} body="#fff" legs="#172443" skin="#945545" k={2}/>
 <Runner x={172} y={160} s={1.38} body="#ffdd49" legs="#212552" skin="#fbb084"/>
 </svg>
}
