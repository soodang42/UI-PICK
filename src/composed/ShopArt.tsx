import {useId,type ReactNode} from 'react'
import {Cloth} from '../../experiments/ui-d/screens/apps/closet/fabric'
import {Bike} from '../../experiments/ui-d/screens/apps/ferry/Art'
import {Flower} from '../../experiments/ui-d/screens/apps/bouquet/Flower'
import {ObjectArt} from '../../experiments/ui-d/screens/apps/shelf/Art'
import {Item} from '../../experiments/ui-d/screens/apps/lost/Art'
import {ProductArt,items as produce} from '../../experiments/ui-d/screens/apps/basket/produce'
import slr from '../../experiments/ui-d/screens/assets/product0.webp'
import compact from '../../experiments/ui-d/screens/assets/product1.webp'
import twin from '../../experiments/ui-d/screens/assets/product2.webp'
import {photoExample} from './photoExamples'

// Pictures drawn for the team's own gallery, looked up by the name of an item.
type Picture={key:string;view:ReactNode;photo?:'product'|'scene'}
const grocery=(key:string)=>{const product=produce.find(p=>p.key===key)!;return <ProductArt product={product}/>}
const photo=(src:string)=><img src={src} alt="" draggable={false}/>
const frames=['#e8562f','#2f6fb5','#3c8f63','#c79a2b','#7a5bb0','#4a5560']
type Rule=[cue:RegExp,key:string,view:(i:number)=>ReactNode,photo?:'product']
const rules:Rule[]=[
 [/자전거|바이크/,'bike',i=><svg viewBox="0 20 320 210"><Bike color={frames[i%frames.length]}/></svg>],
 [/이안|중형.*카메라/,'camera2',()=>photo(twin),'product'],[/(?:소형|자동|콤팩트|컴팩트|미니).*카메라|카메라.*(?:소형|자동)/,'camera1',()=>photo(compact),'product'],[/카메라/,'camera0',()=>photo(slr),'product'],
 [/데이지|해바라기|프리지어|노란.*꽃/,'flower1',()=><Flower kind={1}/>],[/코스모스|라일락|라벤더\s*꽃|보라.*꽃/,'flower2',()=><Flower kind={2}/>],
 [/안개꽃|흰.*(?:꽃|튤립|장미)|하얀.*꽃/,'flower3',()=><Flower kind={3}/>],[/꽃다발|작약|장미|튤립|카네이션|부케/,'flower0',()=><Flower kind={0}/>],
 [/가디건|니트|스웨터/,'cloth2',()=><Cloth n={2}/>],[/원피스|코트|재킷|자켓|점퍼|패딩/,'',()=>null],[/셔츠(?!.*(?:티))|블라우스|남방/,'cloth0',()=><Cloth n={0}/>],[/저지|유니폼/,'cloth1',()=><Cloth n={1}/>],
 [/스커트|치마/,'cloth3',()=><Cloth n={3}/>],[/데님|청바지|진\s*팬츠/,'cloth4',()=><Cloth n={4}/>],[/슬랙스|바지|팬츠|트라우저/,'cloth5',()=><Cloth n={5}/>],
 [/의자|체어|소파/,'home0',()=><ObjectArt n={0}/>],[/조명|스탠드|램프/,'home1',()=><ObjectArt n={1}/>],[/수납장|책장|서랍|협탁|선반/,'home2',()=><ObjectArt n={2}/>],[/테이블|탁자|스툴/,'home3',()=><ObjectArt n={3}/>],
 [/헤드폰|헤드셋/,'thing0',()=><Item n={0}/>],[/지갑/,'thing1',()=><Item n={1}/>],[/우산/,'thing3',()=><Item n={3}/>],
 [/말차|녹차/,'cup4',()=><Cup i={4}/>],[/에이드|유자|자몽|레모네이드|아이스티/,'cup3',()=><Cup i={3}/>],[/바닐라|카라멜|모카|초코\s*라/,'cup2',()=><Cup i={2}/>],
 [/아메리카노|콜드\s*브루|드립\s*커피|에스프레소/,'cup1',()=><Cup i={1}/>],[/라[테떼]|카푸치노|크림\s*커피|플랫\s*화이트/,'cup0',()=><Cup i={0}/>],
 [/감귤|오렌지|귤/,'tangerine',()=>grocery('tangerine')],[/두유/,'soy',()=>grocery('soy')],[/우유/,'milk',()=>grocery('milk')],[/식빵/,'bread',()=>grocery('bread')],
 [/상추|양상추|버터헤드|샐러드\s*채소/,'lettuce',()=>grocery('lettuce')],[/달걀|계란/,'eggs',()=>grocery('eggs')],[/토마토(?!.*(?:모종|파스타))/,'tomato',()=>grocery('tomato')],
 [/바나나/,'banana',()=>grocery('banana')],[/당근/,'carrot',()=>grocery('carrot')],[/사과/,'apple',()=>grocery('apple')],[/휴지/,'paper',()=>grocery('paper')],[/세제/,'soap',()=>grocery('soap')]
]
function find(title:string,label:string,i:number):Picture|undefined{
 const rule=rules.find(([cue])=>cue.test(title))
 if(rule)return rule[1]?{key:rule[1]==='bike'?'bike'+i:rule[1],view:rule[2](i),photo:rule[3]}:undefined
 const example=photoExample(title,label,i)
 return example&&{key:example.src,view:photo(example.src),photo:'scene'}
}
// All or none: one drawing beside two blanks, or the same drawing three times,
// reads as a mistake. Without pictures the layout sets the names as covers.
export function pictures(titles:string[],label:string):Picture[]|undefined{
 const list=titles.map((t,i)=>find(t,label,i))
 return list.every(p=>!!p)&&new Set(list.map(p=>p!.key)).size>titles.length/2?list as Picture[]:undefined
}

// The drink from the team's cafe screens, which do not export it.
function Cup({i,hot=false}:{i:number,hot?:boolean}){
 const k='cup'+useId().replaceAll(':',''),g=(j:number)=>'url(#'+k+j+')'
 const dark=['#8B4E2E','#331D1A','#9B502A','#F59C15','#457234'][i]
 const milk=['#FFF2D7','#A05225','#F3E0BE','#F7DC44','#DCE7B3'][i]
 return <svg width="100%" height="100%" viewBox="0 0 224 224" aria-hidden>
 <defs>
 <clipPath id={k+'cup'}><path d="M49 53H175L161 191Q113 208 63 191Z"/></clipPath>
 {[[milk,dark,dark],[dark,milk,milk],['#FFFEF6','#FFFAEB','#D9BCA3'],['#96674D','#653A27','#28170B']].map(([x,y,z],j)=><linearGradient id={k+j} key={j} x1="0" y1="0" x2=".1" y2="1"><stop stopColor={x}/><stop offset=".5" stopColor={y}/><stop offset="1" stopColor={z}/></linearGradient>)}
 <linearGradient id={k+4}><stop stopColor="white" stopOpacity=".62"/><stop offset=".17" stopColor="white" stopOpacity=".04"/><stop offset=".79" stopColor="#411500" stopOpacity="0"/><stop offset="1" stopColor="#391B0D" stopOpacity=".3"/></linearGradient>
 </defs>
 <ellipse cx="116" cy="200" rx="72" ry="11" fill="#532813" opacity=".12"/>
 <g clipPath={'url(#'+k+'cup)'}>
 <rect x={36} y={40} width={149} height={169} fill={g(1)}/>
 <path d="M25 64H178V93Q132 90 138 141Q121 153 105 111T52 128Z" fill={g(0)} opacity=".65"/>
 {Array.from({length:38},(_,n)=><circle key={n} cx={55+n*31%112} cy={63+n*43%133} r={n%3+.6} fill={i===3?'#D67E04':'#FFE5BC'} opacity=".4"/>)}
 {i===3&&<g transform="translate(135 142) rotate(-15)"><circle r="31" fill="#FFC923" stroke="#FFF4C1" strokeWidth={4}/>{[0,60,120,180,240,300].map(x=><path d="M0 0V29" key={x} stroke="#FFF9D9" strokeWidth={2.5} transform={'rotate('+x+')'}/>)}</g>}
 {hot&&<rect width={200} height={220} fill={g(3)}/>}
 <rect x={40} y={40} width={150} height={170} fill={g(4)}/>
 <path d="M63 71L74 178M160 66L153 141" stroke="white" strokeWidth={4} opacity=".4" strokeLinecap="round"/>
 </g>
 <ellipse cx={112} cy={53} rx={65} ry={19} fill={i===0?g(2):g(0)} stroke="#FFFAE8" strokeWidth={2}/>
 {hot?<><path d="M49 52L56 34Q104 18 170 35L175 52Z" fill="#4C3224"/><ellipse cx="112" cy="35" rx="57" ry="13" fill={g(3)}/></>:i===0?<g>
 <path d="M48 51Q48 36 70 33Q70 18 98 22Q123 8 141 26Q162 28 162 38Q193 53 151 61Q101 73 48 51" fill={g(2)}/>
 {Array.from({length:38},(_,n)=><circle key={n} cx={80+n*39%64} cy={25+n*71%32} r={n%3+.5} fill="#82572A" opacity=".61"/>)}
 </g>:Array.from({length:6},(_,n)=><rect key={n} x={63+n*17} y={35+n%2*10} width={22} height={16} rx={4} transform={'rotate('+((n%3-1)*24)+' '+(71+n*17)+' 44)'} fill="#FFFFFA" stroke="#FFFFFA" opacity=".55"/>)}
 <circle cx="111" cy="133" r="26" fill={['#BA3920','#18593D','#4A305C','#175E53','#CA3024'][i]}/>
 <path d="M96 137Q113 114 126 137M96 143Q113 122 126 143" fill="none" stroke="#FFF7DF" strokeLinecap="round" strokeWidth="3"/>
 </svg>
}
