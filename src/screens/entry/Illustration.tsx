import {useId} from 'react'
import type {Motif} from './themes'

const colors={
  map:['#ff9d66','#ec3251'],sport:['#536979','#152036'],diary:['#ffa57e','#ef5464'],
  chat:['#8b98ff','#513adb'],food:['#ff8557','#cd253c'],media:['#6769cc','#202040'],collection:['#93adfd','#4b59da']
}

export function Illustration({motif}:{motif:Motif}){
  const id=useId(),fill='url(#'+id+')'
  const [light,dark]=colors[motif]
  return <svg className="enx-art enx-draw" viewBox="0 0 210 210" fill="none" aria-hidden="true" strokeLinecap="round" strokeLinejoin="round">
    <defs><linearGradient id={id} x1="0" y1="0" x2=".7" y2="1">
      <stop stopColor={light}/><stop offset="1" stopColor={dark}/>
    </linearGradient></defs>
    {motif==='map'?<>
      <g transform="rotate(-7 105 120)">
        <path d="M17 82 77 69 132 88 188 75 201 176 137 193 74 176 7 189Z" fill="#2c6192"/>
        <path d="M17 75 77 62 132 81 188 68 201 169 137 186 74 169 7 182Z" fill="#fffdf1"/>
        <path d="M23 80 76 69 74 163 16 174Z" fill="#b6e39c"/>
        <path d="M76 69 131 87 136 178 74 163Z" fill="#89c3d5"/>
        <path d="M131 87 182 75 193 164 136 178Z" fill="#9bdcf3"/>
        <path d="M132 119 Q155 119 150 96L182 77 193 164 136 178Z" fill="#96d89b"/>
        <path d="m21 111 54 17 58-16 56 23M48 76l-9 94m124-89-4 91" stroke="#fffdf1" strokeWidth="7"/>
        <path d="M44 143c6-28 35-16 45-5s43 23 65-3" stroke="#284563" strokeWidth="4" strokeDasharray="3 8"/>
        <circle cx="44" cy="143" r="7" fill="#ff8953" stroke="#fff" strokeWidth="4"/>
      </g>
      <ellipse cx="140" cy="121" rx="21" ry="6" fill="#204764" opacity=".18"/>
      <g className="enx-hop">
        <path d="M140 119c-12-9-45-45-45-68a45 45 0 0 1 90 0c0 23-33 59-45 68Z" fill={fill}/>
        <circle cx="140" cy="52" r="21" fill="#b73150"/><circle cx="140" cy="55" r="18" fill="#fff9e8"/>
        <path d="M108 42q4-18 23-23" stroke="#ffd8bd" strokeWidth="6"/>
      </g>
      <path d="M39 53c-20 0-17-22-3-22 4-18 30-17 32 2 17 0 18 20 2 20Z" fill="#fff"/>
    </>:motif==='sport'?<>
      <g transform="rotate(-16 105 105)">
        <rect x="61" y="4" width="88" height="202" rx="22" fill="#75b823"/>
        <rect x="65" y="4" width="78" height="199" rx="20" fill="#c6fb44"/>
        {[78,103,128].map(x=><path key={x} d={'M'+x+' 16v181'} stroke="#7cbc27" strokeWidth="8" strokeDasharray="1 11"/>)}
        <rect x="170" y="83" width="13" height="30" rx="6" fill="#7b8b97"/>
        <rect x="35" y="42" width="139" height="140" rx="37" fill="#0a1321"/>
        <rect x="32" y="34" width="139" height="140" rx="37" fill={fill} stroke="#8194a3" strokeWidth="3"/>
        <rect x="41" y="43" width="121" height="121" rx="28" fill="#131c2b"/>
        <circle cx="101" cy="103" r="44" stroke="#3f4d5b" strokeWidth="11"/>
        <circle className="enx-progress" cx="101" cy="103" r="44" stroke="#c8fd4b" strokeWidth="11" strokeDasharray="215 300" transform="rotate(-90 101 103)"/>
        <circle cx="101" cy="103" r="30" stroke="#56dfe1" strokeWidth="9" strokeDasharray="118 200" transform="rotate(-90 101 103)"/>
        <path d="M101 117C62 93 96 82 101 97c8-15 39-4 0 20" fill="#ff586d"/>
      </g>
      <path d="m8 121 20-8M19 139l11-5m134-86 9-20m2 29 17-10" stroke="#82b81f" strokeWidth="6"/>
      <path d="m173 120-29 44 23-2-8 35 42-55-26 5 13-29Z" fill="#ffd64c" stroke="#fff4af" strokeWidth="3"/>
    </>:motif==='diary'?<>
      <g transform="rotate(-11 105 105)">
        <rect x="34" y="19" width="137" height="176" rx="16" fill="#b73352"/>
        <rect x="32" y="12" width="137" height="176" rx="16" fill={fill}/>
        <rect x="41" y="20" width="120" height="156" rx="11" fill="#e3d1ab"/>
        <rect x="41" y="16" width="118" height="154" rx="11" fill="#fffdf4"/>
        <path d="M61 21v142" stroke="#ffada0" strokeWidth="2"/>
        {[37,61,85,109,133,155].map(y=><g key={y}>
          <circle cx="48" cy={y} r="6" fill="#3c4569"/>
          <path d={'M23 '+y+'h24'} stroke="#8694b5" strokeWidth="7"/>
          <path d={'M23 '+(y-2)+'h23'} stroke="#e6f5ff" strokeWidth="3"/>
        </g>)}
        <rect x="71" y="32" width="31" height="10" rx="5" fill="#395178"/>
        {[60,81,102,123,144].map(y=><path key={y} d={'M72 '+y+'h68'} stroke="#bdd2ed" strokeWidth="3"/>)}
        <path d="m76 76 4 4 8-10m-12 27 4 4 8-10" stroke="#488778" strokeWidth="4"/>
        <circle cx="137" cy="31" r="20" fill="#ffce4c"/><path d="M129 35q8 10 16 0" stroke="#623833" strokeWidth="2.5"/>
        <path d="M131 27v2m11-2v2" stroke="#623833" strokeWidth="3.5"/>
      </g>
      <g transform="rotate(33 155 127)">
        <rect x="142" y="53" width="26" height="117" rx="8" fill="#f58389"/>
        <path d="M142 78h26v86l-13 26-13-26Z" fill="#ffce4c"/>
        <path d="M160 78h8v86h-8Z" fill="#e5943b"/>
        <path d="M142 164q6-6 13 0 6-6 13 0l-13 26Z" fill="#ffe5bc"/>
        <path d="m150 180 5 10 5-10Z" fill="#283459"/>
        <path d="M142 70h26v11h-26Z" fill="#3b598e"/>
      </g>
    </>:motif==='chat'?<>
      <g transform="rotate(7 125 82)">
        <rect x="68" y="33" width="130" height="107" rx="39" fill="#34528f"/>
        <path d="M172 127q-3 14 13 31-31 1-44-24" fill="#34528f"/>
        <rect x="68" y="26" width="130" height="107" rx="39" fill="#fffaf0"/>
        <path d="M172 117q-3 14 13 34-31-2-44-23" fill="#fffaf0"/>
        <path className="enx-beat" d="M135 109C58 58 126 35 135 64c17-29 77-5 0 45" fill="#ff566f"/>
      </g>
      <g transform="rotate(-8 78 125)">
        <rect x="9" y="71" width="133" height="103" rx="40" fill="#3926a6"/>
        <path d="M34 150q4 19-13 36 37 5 55-19" fill="#3926a6"/>
        <rect x="9" y="64" width="133" height="103" rx="40" fill={fill}/>
        <path d="M34 143q4 19-13 36 37 5 55-19" fill="#513adb"/>
        <path d="M24 93q6-14 24-18" stroke="#c0c7ff" strokeWidth="6"/>
        <path d="M55 101v10m41-10v10" stroke="white" strokeWidth="11"/>
        <path d="M58 128q17 22 35 0" stroke="white" strokeWidth="6"/>
      </g>
      <path d="M34 50 19 35m33 9-3-23" stroke="#ffa523" strokeWidth="8"/>
    </>:motif==='food'?<>
      <g transform="rotate(22 150 72)">
        <rect x="128" y="10" width="46" height="137" rx="23" fill="#bd6026"/>
        <rect x="123" y="10" width="44" height="137" rx="22" fill="#f5a142"/>
        <path d="m125 54 23-22m-23 50 23-22m-23 50 23-22" stroke="#ffda8c" strokeWidth="9"/>
      </g>
      <path d="M71 96Q-2 77 29 52 19 15 56 30 78 4 87 49q23 10 11 44Z" fill="#62a546"/>
      <path d="M87 96 46 45m13 17-18-3m29 16-3-22" stroke="#afdc72" strokeWidth="5"/>
      <circle cx="99" cy="65" r="30" fill="#f03941"/>
      <path d="m79 36 13 2-4-11 14 10 13-5-6 11 9 8-18-3-14 6 4-10Z" fill="#276742"/>
      <path d="M23 76h162l-15 111q-2 9-12 9H52q-12 0-13-11Z" fill="#a72239"/>
      <path d="M23 73h135l-9 110q-1 9-10 9H51q-12 0-13-11Z" fill={fill}/>
      <path d="M20 76h168" stroke="#ffca7a" strokeWidth="10"/>
      <path d="M54 94c0 52 71 52 71 0" stroke="#a92534" strokeWidth="11"/>
      <path d="M54 91c0 52 71 52 71 0" stroke="#fff6d2" strokeWidth="9"/>
      <path d="m79 157 12 11 22-26" stroke="#fff3ca" strokeWidth="8"/>
      <path d="M165 100v32" stroke="#f25d42" strokeWidth="5"/>
    </>:motif==='media'?<>
      <g transform="rotate(-6 100 107)">
        <rect x="18" y="36" width="173" height="151" rx="25" fill="#1b173d"/>
        <rect x="18" y="27" width="173" height="151" rx="25" fill={fill}/>
        <rect x="28" y="37" width="153" height="102" rx="17" fill="#31235b"/>
        <circle cx="115" cy="87" r="46" fill="#6b3ce6"/>
        <circle cx="71" cy="88" r="41" fill="#e968ac"/>
        <path d="M28 98q36-37 77-6t76-17v47q0 17-17 17H45q-17 0-17-17Z" fill="#9b77ff"/>
        <circle cx="104" cy="89" r="34" fill="#fff9eb"/><path d="M95 72v34l27-17Z" fill="#5536bf"/>
        <path d="M38 156h128" stroke="#707296" strokeWidth="5"/>
        <path d="M38 156h55" stroke="#ff92d6" strokeWidth="5"/>
        <circle cx="93" cy="156" r="6" fill="#fff"/>
      </g>
      <g className="enx-hop">
        <path d="M149 55V23l40-10v34" stroke="#ffcf58" strokeWidth="9"/>
        <ellipse cx="140" cy="57" rx="14" ry="11" fill="#ffcf58"/>
        <ellipse cx="181" cy="49" rx="14" ry="11" fill="#ffcf58"/>
      </g>
    </>:<>
      <rect x="31" y="22" width="140" height="156" rx="22" fill={fill} transform="rotate(-12 101 100)"/>
      <g transform="rotate(11 103 100)">
        <rect x="43" y="31" width="140" height="157" rx="21" fill="#fffdf6"/>
        <rect x="54" y="43" width="118" height="98" rx="13" fill="#9bdbff"/>
        <circle cx="137" cy="72" r="18" fill="#ffcd4b"/>
        <path d="m54 122 38-43 39 45 17-20 24 22q0 15-13 15H67q-13 0-13-19" fill="#348775"/>
        <path d="M66 157h78m-78 14h45" stroke="#3d509c" strokeWidth="7"/>
      </g>
      <circle cx="49" cy="154" r="32" fill="#ffa454"/>
      <path d="m35 154 10 10 19-24" stroke="#fff" strokeWidth="7"/>
    </>}
  </svg>
}
