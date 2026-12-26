import {pictureFor} from './mediaTopics'
// Which drawing suits an item, by its name. Kept apart from the drawings so
// that a layout can be chosen without loading them.
type Cue=[cue:RegExp,key:string,photo?:'product']
const cues:Cue[]=[
 [/자전거|바이크/,'bike'],
 [/이안|중형.*카메라/,'camera2','product'],
 [/(?:소형|자동|콤팩트|컴팩트|미니).*카메라|카메라.*(?:소형|자동)/,'camera1','product'],
 [/카메라/,'camera0','product'],
 [/데이지|해바라기|프리지어|노란.*꽃/,'flower1'],
 [/코스모스|라일락|라벤더\s*꽃|보라.*꽃/,'flower2'],
 [/안개꽃|흰.*(?:꽃|튤립|장미)|하얀.*꽃/,'flower3'],
 [/꽃다발|작약|장미|튤립|카네이션|부케/,'flower0'],
 [/가디건|니트|스웨터/,'cloth2'],
 [/원피스|코트|재킷|자켓|점퍼|패딩/,''],
 [/셔츠(?!.*(?:티))|블라우스|남방/,'cloth0'],
 [/저지|유니폼/,'cloth1'],
 [/스커트|치마/,'cloth3'],
 [/데님|청바지|진\s*팬츠/,'cloth4'],
 [/슬랙스|바지|팬츠|트라우저/,'cloth5'],
 [/의자|체어|소파/,'home0'],
 [/조명|스탠드|램프/,'home1'],
 [/수납장|책장|서랍|협탁|선반/,'home2'],
 [/테이블|탁자|스툴/,'home3'],
 [/헤드폰|헤드셋/,'thing0'],
 [/지갑/,'thing1'],
 [/우산/,'thing3'],
 [/말차|녹차/,'cup4'],
 [/에이드|유자|자몽|레모네이드|아이스티/,'cup3'],
 [/바닐라|카라멜|모카|초코\s*라/,'cup2'],
 [/아메리카노|콜드\s*브루|드립\s*커피|에스프레소/,'cup1'],
 [/라[테떼]|카푸치노|크림\s*커피|플랫\s*화이트/,'cup0'],
 [/감귤|오렌지|귤/,'tangerine'],
 [/두유/,'soy'],
 [/우유/,'milk'],
 [/식빵/,'bread'],
 [/상추|양상추|버터헤드|샐러드\s*채소/,'lettuce'],
 [/달걀|계란/,'eggs'],
 [/토마토(?!.*(?:모종|파스타))/,'tomato'],
 [/바나나/,'banana'],
 [/당근/,'carrot'],
 [/사과/,'apple'],
 [/휴지/,'paper'],
 [/세제/,'soap'],
 // Drawn for the blended homes.
 [/립스틱|립밤/,'lipstick'],[/틴트|립글로스/,'tint'],[/쿠션(?!\s*커버)|파운데이션|팩트/,'cushion'],[/세럼|앰플|에센스|토너|스킨|오일|클렌징/,'serum'],[/블러셔|섀도|치크/,'blush'],[/크림(?!빵|\s*(?:치즈|파스타))|로션|밤$/,'cream'],
 [/커트|헤어컷|(?:남성|여성|앞머리|레이어드)\s*컷/,'cut'],[/펌$|파마/,'perm'],[/염색|탈색|컬러링/,'dye'],[/클리닉|트리트먼트|두피/,'care']
]
// Colours an item can carry in its name ("로즈 벨벳 립스틱").
const shades:[RegExp,string][]=[[/버건디|와인/,'#6E1F33'],[/플럼|자두/,'#6B2742'],[/브릭|벽돌/,'#9E3B2B'],[/로즈|장미|장밋빛/,'#B93A50'],[/코랄|산호/,'#E26D58'],[/피치|복숭아/,'#EB9C82'],[/누드|베이지/,'#C99A7C'],[/핑크|분홍/,'#D9607F'],[/레드|빨강|빨간/,'#B3212F'],
 [/오렌지|주황|살구/,'#E8803F'],[/옐로|노랑|노란|머스타드/,'#E0AE3A'],[/민트|비취/,'#6FB8A2'],[/올리브|카키/,'#6F7040'],[/그린|초록/,'#3F8A5C'],[/하늘/,'#8FBCE0'],[/네이비|남색/,'#22345C'],[/블루(?!투스)|파랑|파란|코발트/,'#2F5FB5'],
 [/보라|라벤더|퍼플/,'#8C74BE'],[/브라운|갈색|초코|모카/,'#6F4630'],[/블랙|검정|먹빛/,'#26262A'],[/그레이|회색/,'#8A8F98'],[/화이트|아이보리|하얀/,'#F1EADB']]
export const shadeOf=(name:string)=>shades.find(([cue])=>cue.test(name))?.[1]
const tinted=/^(?:lipstick|tint|blush|dye)$/
// The drawing for one item: "photo" is a real picture, "key" tells two apart.
export function artFor(title:string,label:string,i:number){
 const rule=cues.find(([cue])=>cue.test(title))
 if(rule){
  const [,art,photo]=rule,tone=tinted.test(art)?shadeOf(title):undefined
  return art?{art,photo,tone,key:art==='bike'?art+i:art+(tone||'')}:undefined
 }
 const found=pictureFor(title,label,i)
 return found&&{key:found.src as string,photo:'scene' as const}
}
// All or none: one drawing beside two blanks, or the same drawing three times,
// reads as a mistake. Without pictures a layout sets the names as covers.
export function pictured(titles:string[],label:string){
 const list=titles.map((t,i)=>artFor(t,label,i))
 return titles.length>0&&list.every(Boolean)&&new Set(list.map(p=>p!.key)).size>titles.length/2
}
