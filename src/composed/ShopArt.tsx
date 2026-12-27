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
import {artFor,pictured,shadeOf,stocked} from './artCues'
import {PartArt} from './PartArt'
import {goodsPhotos} from './goodsPhotos'

// Pictures drawn for the team's own gallery, looked up by the name of an item.
type Picture={key:string;view:ReactNode;photo?:'product'|'scene'|'goods'}
const grocery=(key:string)=>{const product=produce.find(p=>p.key===key)!;return <ProductArt product={product}/>}
const photo=(src:string)=><img src={src} alt="" draggable={false}/>
const frames=['#e8562f','#2f6fb5','#3c8f63','#c79a2b','#7a5bb0','#4a5560']
const views:Record<string,(i:number)=>ReactNode>={
 bike:i=><svg viewBox="0 20 320 210"><Bike color={frames[i%frames.length]}/></svg>,
 camera2:()=>photo(twin),
 camera1:()=>photo(compact),
 camera0:()=>photo(slr),
 flower1:()=><Flower kind={1}/>,
 flower2:()=><Flower kind={2}/>,
 flower3:()=><Flower kind={3}/>,
 flower0:()=><Flower kind={0}/>,
 cloth2:()=><Cloth n={2}/>,
 cloth0:()=><Cloth n={0}/>,
 cloth1:()=><Cloth n={1}/>,
 cloth3:()=><Cloth n={3}/>,
 cloth4:()=><Cloth n={4}/>,
 cloth5:()=><Cloth n={5}/>,
 home0:()=><ObjectArt n={0}/>,
 home1:()=><ObjectArt n={1}/>,
 home2:()=><ObjectArt n={2}/>,
 home3:()=><ObjectArt n={3}/>,
 thing0:()=><Item n={0}/>,
 thing1:()=><Item n={1}/>,
 thing3:()=><Item n={3}/>,
 cup4:()=><Cup i={4}/>,
 cup3:()=><Cup i={3}/>,
 cup2:()=><Cup i={2}/>,
 cup1:()=><Cup i={1}/>,
 cup0:()=><Cup i={0}/>,
 tangerine:()=>grocery('tangerine'),
 soy:()=>grocery('soy'),
 milk:()=>grocery('milk'),
 bread:()=>grocery('bread'),
 lettuce:()=>grocery('lettuce'),
 eggs:()=>grocery('eggs'),
 tomato:()=>grocery('tomato'),
 banana:()=>grocery('banana'),
 carrot:()=>grocery('carrot'),
 apple:()=>grocery('apple'),
 paper:()=>grocery('paper'),
 soap:()=>grocery('soap')
}
function find(title:string,label:string,i:number):Picture|undefined{
 const found=artFor(title,label,i)
 if(!found)return
 if(found.art)return {key:found.key,photo:found.photo,view:goodsPhotos[found.art]?photo(goodsPhotos[found.art]):views[found.art]?.(i)??<PartArt name={found.art} tone={found.tone}/>}
 return {key:found.key,view:photo(photoExample(title,label,i)!.src),photo:'scene'}
}
export function pictures(titles:string[],label:string):Picture[]|undefined{
 return pictured(titles,label)?titles.map((t,i)=>find(t,label,i)!):undefined
}

// For goods on sale: every item gets a picture, whatever it is called.
export function goodsPictures(titles:string[],sells=''):Picture[]{
 return stocked(titles,sells).map(({art,src,tone,photo:kind,key,again},i)=>{
  const image=src?photoExample(titles[i],sells,i)?.src:art&&goodsPhotos[art],turn=again%3
  const view=image?<img src={image} alt="" draggable={false} style={turn?{transform:turn===1?'scaleX(-1)':'scale(1.18)'}:undefined}/>:views[art!]?.(i)??<PartArt name={art||'present'} tone={tone} turn={shadeOf(titles[i])?0:turn}/>
  return {key,photo:src?'scene':kind,view}
 })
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
