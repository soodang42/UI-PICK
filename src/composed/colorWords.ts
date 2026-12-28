import {palettes} from './looks'

// The colours offered for the point colour, and how people write colours in a
// request. A colour somebody already wrote is ticked when the choices open.
export const swatches:[string,string][]=[
 ['블루','#3565E5'],['네이비','#253451'],['민트','#148875'],['코랄','#E36352'],
 ['옐로','#F1B644'],['라벤더','#8971DE'],['로즈','#D45B89'],['차콜','#35383F']
]
const swatch=(name:string)=>swatches.find(s=>s[0]===name)![1]
// Longer names come first, so that 하늘 or 연두 is not read as part of another.
const named:[string,string][]=[
 ['네이비(?:\\s*블루)?|남색|navy',swatch('네이비')],
 ['스카이\\s*블루|하늘(?=색|빛)|소라(?=색)','#3E93D6'],
 ['민트|청록|에메랄드|틸(?=색)|mint|teal',swatch('민트')],
 ['코랄|산호(?=색)|coral',swatch('코랄')],
 ['살구|복숭아(?=색)|피치|peach','#EB9C82'],
 ['라벤더|라일락|보라|퍼플|바이올렛|purple|violet|lavender',swatch('라벤더')],
 ['로즈|분홍|핑크|pink',swatch('로즈')],
 ['차콜|먹(?=색)|charcoal',swatch('차콜')],
 ['버건디|와인(?=색|\\s*컬러|\\s*레드)|burgundy','#7A2438'],
 ['연두|라임(?=색)','#6FA52E'],['초록|녹(?=색)|그린|카키|green','#217E45'],
 ['빨강|빨간|붉은|레드|\\bred\\b','#D3394A'],['주황|오렌지|orange','#D9601A'],
 ['노랑|노란|옐로우?|yellow',swatch('옐로')],['금(?=색)|골드|gold','#B98A2E'],
 ['갈(?=색)|브라운|brown','#84552B'],['베이지|beige','#B89B72'],
 ['회(?=색)|그레이|gr[ae]y','#6B7280'],
 ['파랑|파란|푸른|청(?=색)|블루|blue',swatch('블루')]
]
const source='#(?:[0-9a-f]{6}|[0-9a-f]{3})(?![0-9a-f])|(?:'+named.map(([s])=>s).join('|')+')(?:색상?|빛)?'
const hues=named.map(([s,hex])=>[new RegExp('^(?:'+s+')','i'),hex] as const)
const valueOf=(word:string)=>word[0]==='#'?(word.length===4?'#'+[...word.slice(1)].map(c=>c+c).join(''):word).toUpperCase():hues.find(([re])=>re.test(word))?.[1]

// A colour typed into the box of its own.
export function readColor(text:string){
 const word=text.trim().match(new RegExp('^(?:연한|진한|짙은|밝은|어두운)?\\s*('+source+')','i'))?.[1]
 return word&&valueOf(word)
}
// Colour words also name things: 블루베리, 빨간펜. One counts when a word about
// looks, a particle or the end of the sentence follows.
const about='\\s*(?:계열|톤|컬러|느낌|분위기|테마|포인트|버튼|디자인|스타일|위주|중심|바탕|배경|강조)'
const after='(?='+about+'|(?:으로|로|이|가|을|를|은|는|과|와|이랑|랑|하고|의)?(?:[\\s,.!?/·)]|$))'
const inText=new RegExp('(^|[\\s,.("“‘/·:])('+source+')'+after,'gi')
const refused=/^(?:\s*(?:계열|톤|컬러|느낌|배경|버튼))?(?:은|는|을|를|이|가)?\s*(?:말고|빼|제외|싫|아닌|없이|쓰지|넣지)/
// These are also a drink, a fruit, a flower or a metal.
const thing=/^(?:오렌지|피치|민트|골드|로즈|라벤더|살구|에메랄드)$/
const adjective=/^(?:파란|빨간|노란|푸른|붉은)$/
const families:[RegExp,string][]=[
 [/파스텔/,'파스텔 색'],[/(?:따뜻한|따듯한|따스한|웜)\s*(?:색|톤|컬러)/,'따뜻한 색'],[/(?:차가운|시원한|쿨)\s*(?:색|톤|컬러)/,'차가운 색'],
 [/자연(?:의|스러운|적인)?\s*(?:색|톤|컬러)|어스\s*톤/,'자연의 색'],[/(?:선명한|쨍한|강렬한|비비드(?:한)?)\s*(?:색|톤|컬러)/,'선명한 색'],
 [/무채색|흑백|모노톤|모노크롬/,'무채색'],
 [/(?:다크|야간|어두운|어둡게|검은(?:색)?|검정(?:색)?|까만|블랙)\s*(?:모드|테마|배경|바탕|화면|톤|컬러|느낌|분위기|디자인)|(?:검은|검정|까만|블랙)색?(?:으로|로|\s*계열|\s*위주|\s*중심)|(?:^|\s)(?:검은|검정)색?\s*앱|어둡게/,'어두운 배경']
]
export function colorsIn(text:string):{point?:string;colors:string[]}{
 const said=text.normalize('NFKC'),not=(end:number)=>refused.test(said.slice(end,end+14))
 const colors=families.filter(([re])=>{const m=re.exec(said);return m&&!not(m.index+m[0].length)}).map(([,name])=>name).filter(n=>palettes.some(p=>p.name===n)).slice(0,3)
 let point:string|undefined,best=0
 for(const m of said.matchAll(inText)){
  const word=m[2],start=m.index+m[1].length,end=start+word.length,rest=said.slice(end)
  if(not(end)||word==='보라'&&(/^[\s.!?]*$/.test(rest)||/[가-힣]\s+$/.test(said.slice(0,start))&&/[아어여해러]\s+$/.test(said.slice(0,start))))continue
  // "파란 하늘" is a sky. "파란 느낌" and "파란 버튼" are choices.
  if(adjective.test(word)&&!new RegExp('^'+about).test(rest))continue
  if(thing.test(word)&&/^\s+[가-힣]/.test(rest)&&!new RegExp('^(?:'+about+'|\\s+(?:앱|어플))').test(rest))continue
  // The colour of the paper is not the colour of the buttons.
  const paper=/(?:배경|바탕)(?:색|화면)?(?:은|는|을|를|이|가|:)?\s*$/.test(said.slice(0,start))||/^\s*(?:배경|바탕)/.test(rest)
  const lead=/(?:버튼|포인트|대표|메인|강조)\s*(?:색상?|컬러)?(?:은|는|을|를|이|가|:)?\s*$/.test(said.slice(0,start))||/^\s*(?:버튼|포인트|강조)/.test(rest)
  const weight=lead?3:paper?1:2
  if(weight>best){best=weight;point=valueOf(word)}
 }
 return {point,colors}
}
