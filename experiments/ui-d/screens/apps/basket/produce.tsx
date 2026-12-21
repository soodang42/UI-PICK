import {useId} from 'react'
export type Product={name:string,unit:string,price:number,category:number,key:string,tint:string,alias:string}
export const categories=['추천','과일','채소','식품','생활']
export const items:Product[]=[
  ['제주 감귤','1kg',6900,1,'tangerine','#FFE4BF','귤 오렌지 과일'],
  ['목장 우유','900ml',2900,3,'milk','#D8EBFA','우유 흰우유 유제품 밀크'],
  ['아침 식빵','6장',4200,3,'bread','#F9DEDA','토스트 빵 베이커리'],
  ['버터헤드','1통',3200,2,'lettuce','#E5EFC6','양상추 상추 채소 샐러드'],
  ['달걀','10구',5600,3,'eggs','#FBEACA','계란 달걀 단백질'],
  ['방울토마토','500g',5100,1,'tomato','#FDE1D8','토마토 채소'],
  ['완숙 바나나','1송이',4300,1,'banana','#FBF1CA','바나나 과일'],
  ['흙당근','500g',2500,2,'carrot','#FBE2CC','당근 채소'],
  ['무농약 대파','1단',2200,2,'leek','#DCECD4','대파 채소'],
  ['두루마리 휴지','6롤',7500,4,'paper','#E2E6FA','티슈 화장지 휴지'],
  ['주방 세제','500ml',4100,4,'soap','#FBE4C8','설거지 주방세제'],
  ['바삭한 사과','3개',8900,1,'apple','#FFDCD6','사과 부사 홍옥'],
  ['무가당 두유','1팩',1600,3,'soy','#F2E6D5','두유 콩 우유'],
  ['친환경 수세미','2개',2300,4,'sponge','#DBF0E0','청소 설거지 수세미']
].map(([name,unit,price,category,key,tint,alias])=>({name,unit,price,category,key,tint,alias} as Product))

export const people=[{name:'나',color:'#5242C8',face:'#E0D8FF'},{name:'유진',color:'#CC512D',face:'#FFC8AF'},{name:'민호',color:'#087764',face:'#B3E7D9'}]

export function Face({who}:{who:number}){
  const ink='#2D2221'
  return <svg aria-hidden className="bt-face" viewBox="0 0 42 42" fill="none">
    <circle cx="21" cy="21" r="21" fill={people[who].face}/>
    {who===1?<path d="M5 31Q5 3 21 5Q35 3 37 29L39 33Q21 38 5 31" fill="#704535"/>:null}
    <path d="M8 37Q21 25 34 37Q21 47 8 37" fill={people[who].color}/>
    <ellipse cx="21" cy="21" rx="13" ry="14" fill={who===2?'#EFB488':'#FFCCA4'}/>
    <path d={['M7 21Q3 6 18 6Q35 1 35 20Q27 19 20 12Q16 19 7 21','M7 21Q6 6 21 5Q36 7 35 19Q22 13 19 11Q15 19 7 21','M8 21Q4 17 8 13Q7 9 13 8Q14 4 20 6Q25 2 28 7Q35 6 34 12Q38 18 34 20L31 15L24 17L20 15L14 17L11 15Z'][who]} fill={who===1?'#704535':ink}/>
    <path d="M16 21v1.4m10-1.4v1.4M19 27q2 2 4 0" stroke={ink} strokeWidth="1.8" strokeLinecap="round"/>
    {who===2&&<g stroke={ink} strokeWidth="1.1"><circle cx="15" cy="22" r="4.3"/><circle cx="27" cy="22" r="4.3"/><path d="M19 22h4"/></g>}
    {who===0&&<path d="M10 26h3m16 0h3" stroke="#F39488" strokeWidth="2.5" strokeLinecap="round"/>}
  </svg>
}
export function Logo(){
  return <svg width="33" height="31" viewBox="0 0 33 31" fill="none" aria-hidden>
    <path d="M2 11H31L27 26Q26 29 23 29H10Q7 29 6 26Z" fill="currentColor"/>
    <path d="M9 15L14 3M24 15L19 3" stroke="currentColor" strokeWidth="3.6" strokeLinecap="round"/>
    <path d="M12 18v4m9-4v4" stroke="var(--bt-bg)" strokeWidth="2.8" strokeLinecap="round"/>
  </svg>
}
export function ProductArt({product}:{product:Product}){
  const id='produce'+useId().replace(/[^a-zA-Z0-9]/g,'')
  const paint=(name:string)=>'url(#'+id+name+')'
  const key=product.key
  const gradients=[
    ['peel','#FFDA5B','#FFA914','#DE5513'],['apple','#FF8D53','#F44324','#AB251E'],['leaf','#CCEA65','#5CAC43','#147744'],
    ['dough','#FFF3BC','#F1B356','#BB5618'],['egg','#FFEDC7','#E6A86B','#99522F'],['cream','#FFFFFF','#F9F8F0','#BFC7CB'],
    ['green','#EBF485','#9CCA35','#40802A'],['yellow','#FFFF88','#FFCA24','#D99412']
  ]
  const leaf=(x:number,y:number,a:number,s=1)=><g transform={'translate('+x+' '+y+') rotate('+a+') scale('+s+')'}><path d="M0 0Q4-20 42-9Q22 12 0 0" fill={paint('leaf')}/><path d="M0 0L31-7" stroke="#347A2F" fill="none" strokeWidth="1.3"/></g>
  const fruit=(x:number,y:number,s:number,k='peel')=><g transform={'translate('+x+' '+y+') scale('+s+')'}>
    <ellipse rx="32" ry="30" fill={paint(k)}/>
    <path d="M-22-10Q-18-17-11-19" fill="none" stroke="#FFF1C6" strokeOpacity=".67" strokeWidth="3" strokeLinecap="round"/>
    {Array.from({length:36},(_,i)=><circle key={i} r={i%3===0?.8:1.3} cx={Math.cos(i*3.83)*(i%4*3+16)} cy={Math.sin(i*3.83)*(i%6*2+13)} fill={i%3===0?'#FFFCB8':'#994302'} opacity={i%3===0?.36:.13}/>)}
  </g>
  let content
  switch(key){
    case 'tangerine':
      content=<>
        {fruit(98,48,.99)}
        <path d="M98 23Q99 14 91 10" stroke="#35732C" strokeWidth="4" fill="none" strokeLinecap="round"/>
        {leaf(96,20,167,1.02)}
        {leaf(98,19,5,.84)}
        {fruit(57,71,1.1)}
        <path d="M53 45l-9-3m9 3 6-5m-6 5 2 4" stroke="#438229" strokeWidth="3" strokeLinecap="round"/>
        {leaf(51,44,193,.86)}
        <g transform="translate(109 85) rotate(-24)">
          <path d="M-33-9H33A33 33 0 0 1-33-9Z" fill="#FF9A13"/>
          <path d="M-31-10H31A31 29 0 0 1-31-10Z" fill="#FFF0BC"/>
          {Array.from({length:6},(_,i)=><path key={i} transform={'translate(0 -9) rotate('+i*30+')'} d="M4 1L26 1Q26 7 23 12L4 2Z" fill="#FF9B14"/>)}
        </g>
      </>
      break
    case 'milk':case 'soy':{
      const col=key==='soy'?'#7E6848':'#195DAE'
      content=<g transform="rotate(9 80 58)">
        <path d="M44 30L59 13H105L116 31L116 99L91 111L44 102Z" fill="#FDFBF1"/>
        <path d="M91 40L116 31V99L91 111Z" fill="#D0DCE1"/>
        <path d="M44 30L58 13L103 19L91 40Z" fill="#F6F4E8"/>
        <path d="M103 19L116 31L91 40Z" fill={col}/>
        <path d="M58 13V5L103 10V19L58 14Z" fill={col}/>
        <path d="M44 32L91 40V47L44 39ZM44 84Q56 72 70 84T91 80V111L44 102Z" fill={col}/>
        <path d="M91 81L116 76V99L91 111Z" fill={col} opacity=".85"/>
        <path d="M97 46L111 41M97 51L111 46M97 56L111 51M97 61L107 58" stroke="#724C3A" opacity=".36" strokeWidth="1.7"/>
        <text x="48" y="57" transform="rotate(9 48 57)" fontSize="15" fontFamily="Arial" fontWeight="900" fill={col}>{key==='soy'?'SOY':'MILK'}</text>
        <path d="M70 64Q57 77 68 77Q81 77 70 64" fill={col}/>
        <ellipse cx="78" cy="22" rx="10" ry="5" fill="#B2B7BA"/><ellipse cx="78" cy="19" rx="10" ry="5" fill="white"/>
      </g>
      break}
    case 'bread':
      content=<g transform="rotate(-7 80 60)">
        <path d="M29 48Q16 28 39 23L79 13Q109 9 125 25Q140 39 128 51L126 89L85 107L31 94Z" fill={paint('dough')}/>
        <path d="M84 49L131 36Q137 44 128 53L126 89L85 107Z" fill="#BA5524"/>
        {[0,1,2,3,4].map(i=><path key={i} d={'M'+(89+i*8)+' '+(59-i*2)+'l-2 42'} stroke="#843B1D" strokeWidth="2" opacity=".54"/>)}
        <path d="M29 52Q12 20 52 21Q95 20 96 42Q97 54 88 58L85 101Q85 108 77 106L35 98Q29 96 29 91Z" fill="#C96E29"/>
        <path d="M34 51Q16 26 52 26Q87 25 90 43Q90 50 82 55L80 101L34 93Z" fill="#FFE7AE"/>
        <path d="M54 43Q64 36 71 47L69 67Q60 78 49 68L46 50Q48 43 54 43" fill="#FFBF34"/>
        <path d="M53 47L66 45L69 60L53 63Z" fill="#FFE769"/>
        {Array.from({length:12},(_,i)=><circle key={i} cx={50+18*Math.sin(i)} cy={79+8*Math.cos(i*7.3)} r={i%2+1} fill="#E4B46C" opacity=".54"/>)}
      </g>
      break
    case 'lettuce':
      content=<g transform="translate(80 63)">
        {Array.from({length:10},(_,i)=><g key={i} transform={'rotate('+i*38+') scale('+(1.1-i*.067)+')'}>
          <path d="M-6 15Q-21 8-31-16Q-43-29-31-32Q-34-47-17-45Q-6-61 6-49Q19-57 23-42Q41-42 33-25Q27-7 2 18Z" fill={paint(i%3===0?'leaf':'green')} stroke="#4B9238" strokeWidth="1.6"/>
          <path d="M0 15Q-6-12 6-41M-1-9L-18-28M1-21L18-36M0 0L24-18" stroke="#D6E984" strokeWidth="2.2" strokeLinecap="round" fill="none"/>
        </g>)}
      </g>
      break
    case 'tomato':case 'apple':
      content=<>{fruit(96,49,1.03,'apple')}{fruit(55,70,.99,'apple')}{leaf(95,24,200,.9)}{leaf(54,45,2,.7)}
        <path d="M48 49L53 39L59 47L55 35M92 24l6-10 7 11" stroke="#4C7928" strokeWidth="4" fill="none"/></>
      break
    case 'eggs':
      content=<g transform="rotate(6 80 60)">
        <path d="M21 47L104 24L146 48L133 89L54 108L21 85Z" fill="#99B3A0"/>
        {Array.from({length:6},(_,i)=><ellipse key={i} cx={38+34*(i%3)+(i>2?19:0)} cy={49-7*(i%3)+(i>2?25:0)} rx="17" ry="24" fill={i%2===0?paint('egg'):paint('cream')}/>)}
        <path d="M22 65L55 87L138 65L133 89L54 108L22 85Z" fill="#669680"/>
        <path d="M55 87L138 65L133 89L54 108Z" fill="#A5C8AF"/>
      </g>
      break
    case 'banana':
      content=<>{[0,1,2].map(i=><g key={i} transform={'translate('+i*7+' '+i*4+') rotate('+i*11+' 80 60)'}>
        <path d="M40 17Q39 67 114 64Q132 64 115 79Q35 114 30 20Z" stroke="#E39B23" strokeWidth="2" fill={paint('yellow')}/>
        <path d="M34 20L33 12" stroke="#796B28" strokeWidth="10"/>
      </g>)}</>
      break
    case 'carrot':case 'leek':
      content=<>{[0,1,2].map(i=><g key={i} transform={'translate('+(44+i*29)+' '+(43+i%2*3)+') rotate('+(34-i*5)+')'}>
        {leaf(-5,-1,-43,.95)}{leaf(3,0,-91,.8)}{leaf(4,0,-15,.6)}
        <path d="M-12 6Q-12-9 12-2Q21 0 0 75Q-5 79-12 6" fill={paint(key==='leek'?'cream':'peel')}/>
        <path d="M-10 11H2M10 24H1M-6 36H0" stroke="#9F6B33" strokeWidth="2" opacity=".5"/>
      </g>)}</>
      break
    case 'paper':
      content=<>{[0,1].map(i=><g key={i} transform={'translate('+(54+i*48)+' '+(35+i*13)+')'}>
        <path d="M-31 0V46A31 16 0 0 0 31 46V0Z" fill={paint('cream')}/><ellipse rx="31" ry="17" fill="#FFFCF2"/><ellipse rx="11" ry="6" fill="#856540"/>
      </g>)}</>
      break
    case 'soap':
      content=<g transform="rotate(6 80 60)"><path d="M79 38V12H114V16H90" stroke="#413C3B" strokeWidth="6" fill="none"/><rect x="63" y="21" width="33" height="18" rx="5" fill="#535855"/><rect x="48" y="33" width="63" height="77" rx="18" fill={paint('leaf')}/><rect x="49" y="54" width="61" height="35" rx="5" fill="#FFF6D1"/>{leaf(62,74,4,.8)}</g>
      break
    case 'sponge':
      content=<>{[0,1].map(i=><g key={i} transform={'translate(80 '+(79-i*37)+') rotate('+(11-i*19)+')'}><rect x="-39" y="-18" width="78" height="38" rx="10" fill="#558566"/><rect x="-39" y="-25" width="78" height="31" rx="10" fill={paint('yellow')}/></g>)}</>
      break
    default:
      content=<g><path d="M32 37L74 19L126 39V88L86 107L32 86Z" fill="#E2A661"/><path d="M32 37L86 58L126 39L74 19Z" fill="#F6CC89"/><path d="M86 58L126 39V88L86 107Z" fill="#BC773F"/><path d="M55 29L109 48V69" fill="none" stroke="#FDE8BC" strokeWidth="13"/></g>
  }
  return <svg className="bt-art" viewBox="0 0 160 120" aria-hidden>
    <defs>
      {gradients.map(([name,a,b,c])=><radialGradient id={id+name} key={name} cx=".33" cy=".25" r=".76"><stop stopColor={a}/><stop offset=".52" stopColor={b}/><stop offset="1" stopColor={c}/></radialGradient>)}
      <radialGradient id={id+'shade'}><stop stopColor="#574124" stopOpacity=".21"/><stop offset="1" stopColor="#574124" stopOpacity="0"/></radialGradient>
    </defs>
    <ellipse cx="82" cy="106" rx="61" ry="11" fill={paint('shade')}/>
    {content}
  </svg>
}
