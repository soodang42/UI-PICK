import {pictureFor} from './mediaTopics'
// Which drawing suits an item, by its name. Kept apart from the drawings so
// that a layout can be chosen without loading them.
type Cue=[cue:RegExp,key:string,photo?:'product'|'scene'|'goods']
const cues:Cue[]=[
 // Pictures the team made. "goods" stand on a plain cream ground.
 [/백팩|배낭|책가방/,'bagPack','goods'],[/크로스백|숄더백|메신저백/,'bagCross','goods'],[/에코백|천\s*가방/,'bagEco','goods'],[/토트백|핸드백|서류\s*가방/,'bagTote','goods'],
 [/러닝화|운동화|워킹화/,'shoeRun','goods'],[/로퍼|구두|옥스퍼드/,'shoeLoafer','goods'],[/부츠|워커/,'shoeBoot','goods'],[/샌들|슬리퍼/,'shoeSandal','goods'],[/스니커즈|캔버스화|단화/,'shoeCanvas','goods'],
 [/소금빵/,'breadSalt','goods'],[/깜빠뉴|캄파뉴|바게트|호밀빵|사워도우/,'breadCampagne','goods'],[/식빵(?!\s*\d+장)/,'breadLoaf','goods'],[/케이크(?!\s*(?:만들|수업|클래스))/,'breadCake','goods'],[/쿠키|르뱅/,'breadCookie','goods'],
 // Things people book.
 [/강변\s*풋살장/,'pitchA'],[/실내\s*풋살장/,'pitchB'],[/옥상\s*풋살장/,'pitchC'],[/실내\s*농구장/,'hallA'],[/체육관\s*농구\s*코트/,'hallB'],[/강변\s*농구장/,'hallC'],[/(?:^|\s)1번\s*배드민턴/,'netA'],[/(?:^|\s)2번\s*배드민턴/,'netB'],[/창가\s*배드민턴/,'netC'],
 [/내과/,'stetho'],[/피부과?\s*진료/,'skin'],[/건강\s*검진/,'checkup'],[/접종|백신/,'vaccine'],[/정기\s*검진|구강\s*검진/,'tooth'],[/스케일링/,'scaling'],[/충치/,'cavity'],
 [/젤\s*제거|네일\s*제거/,'remover'],[/손톱\s*케어|네일\s*케어|발\s*관리/,'hand'],[/젤\s*네일|네일\s*아트/,'gel'],[/스톤|전신\s*(?:마사지|관리)/,'stones'],[/아로마|오일\s*(?:마사지|관리)/,'oil'],[/어깨|부분\s*(?:마사지|관리)/,'towels'],
 [/전체\s*미용|하루\s*돌봄/,'dog'],[/반나절\s*돌봄/,'paw'],[/목욕까지/,'bath'],[/발톱/,'paw'],[/목욕.*털|털.*목욕|위생\s*목욕/,'bath'],[/텐트\s*자리|오토\s*캠핑|캠핑\s*자리/,'tent'],[/글램핑/,'glamp'],[/카라반|캠핑카/,'camper'],
 [/자유\s*이용/,'dumbbell'],[/개인\s*수업/,'kettle'],[/그룹\s*수업/,'group'],[/요가\s*(?:수업|클래스)/,'yoga'],[/필라테스\s*(?:수업|클래스)/,'pilates'],[/스피닝/,'spin'],
 [/2인실/,'room2'],[/4인실/,'room4'],[/(?:8|10)인실/,'room8'],[/대면\s*상담/,'talk'],[/화상\s*상담/,'videocall'],[/전화\s*상담/,'phone'],[/손\s*세차/,'carwash'],[/실내\s*(?:청소|세차)/,'carseat'],[/광택|코팅/,'carshine'],
 [/증명\s*사진/,'idphoto'],[/프로필\s*(?:사진|촬영)/,'profile'],[/가족\s*사진/,'family'],[/강릉행/,'trainA'],[/부산행/,'trainB'],[/여수행/,'trainC'],[/제주행/,'planeA'],[/오사카행/,'planeB'],[/타이베이행/,'planeC'],
 [/창이\s*넓은\s*카페/,'cafeA'],[/찻집/,'cafeB'],[/마당이\s*있는\s*카페/,'cafeC'],[/하드\s*코트/,'fieldHard'],[/클레이\s*코트/,'fieldClay'],[/실내.*\d번\s*코트/,'fieldIn'],
 [/테니스장/,'courtTennis','scene'],[/풋살|축구장/,'courtFutsal','scene'],[/농구|배드민턴|체육관/,'courtIndoor','scene'],[/헬스장|피트니스/,'courtGym','scene'],
 [/한옥/,'stayHanok','scene'],[/바닷가.*(?:별채|숙소|펜션|방)|오션\s*뷰|바다.*(?:숙소|객실|방)/,'staySea','scene'],[/다락/,'stayAttic','scene'],[/펜션|독채/,'stayPension','scene'],[/호텔|객실|스위트/,'stayHotel','scene'],
 [/국숫집|국수집|칼국숫집|라멘집/,'placeNoodle','scene'],[/분식집/,'placeSnack','scene'],[/레스토랑|비스트로|다이닝|양식당/,'placeRestaurant','scene'],[/식당|한식집|밥집|한정식/,'placeKorean','scene'],
 [/막국수|비빔국수|쫄면/,'foodNoodle','scene'],[/치킨.*덮밥|닭.*덮밥/,'foodRice','scene'],[/찌개/,'foodStew','scene'],[/떡볶이/,'foodTteok','scene'],[/김밥/,'foodGimbap','scene'],[/샐러드(?!\s*(?:채소|파스타|드레싱))/,'foodSalad','scene'],[/피자/,'foodPizza','scene'],[/버거/,'foodBurger','scene'],
 [/경차/,'autoA'],[/SUV|승합차/i,'autoB'],[/전기차|세단|승용차/,'autoC'],
 [/자전거|바이크/,'bike'],
 [/이안|중형.*카메라/,'camera2','product'],
 [/(?:소형|자동|콤팩트|컴팩트|미니).*카메라|카메라.*(?:소형|자동)/,'camera1','product'],
 [/카메라/,'camera0','product'],
 [/데이지|해바라기|프리지어|노란.*꽃/,'flower1'],
 [/코스모스|라일락|라벤더\s*꽃|보라.*꽃/,'flower2'],
 [/안개꽃|흰.*(?:꽃|튤립|장미)|하얀.*꽃/,'flower3'],
 [/꽃다발|작약|장미|튤립|카네이션|부케/,'flower0'],
 [/가디건|니트|스웨터/,'cloth2'],
 // Everyday goods, drawn.
 [/이어폰|이어버드/,'earbuds'],[/텀블러/,'tumbler'],[/물병|보틀/,'bottle'],[/스마트\s*워치/,'smartwatch'],[/손목\s*시계/,'watch'],[/머그/,'mug'],[/캔들|향초/,'candle'],[/디퓨저/,'diffuser'],[/향수/,'perfume'],
 [/노트북(?!\s*(?:가방|거치대|파우치|자리))/,'laptop'],[/키보드/,'keyboard'],[/무선\s*마우스|게이밍\s*마우스/,'mouse'],[/스마트폰|휴대폰(?!\s*케이스)/,'smartphone'],[/보조\s*배터리/,'powerbank'],[/충전기/,'charger'],[/스피커/,'speaker'],
 [/모자|볼캡|비니/,'cap'],[/양말/,'socks'],[/후드|맨투맨/,'hoodie'],[/(?:트렌치|울|롱|더플|모직|캐시미어|겨울)\s*코트|재킷|자켓|점퍼|패딩/,'coat'],[/원피스/,'dress'],[/선글라스/,'glasses'],[/담요|블랭킷|수건|타월/,'blanket'],
 [/다이어리|(?:줄|무지|가죽|미니)\s*노트(?!북)/,'notebook'],[/샴푸|바디\s*워시|핸드\s*워시/,'shampoo'],[/원두/,'beans'],[/인형/,'doll'],[/비누/,'soapbar'],[/랜턴/,'lantern'],[/침낭/,'sleepingbag'],[/\d인용\s*텐트|캠핑\s*텐트/,'tent'],
 [/사료/,'petfood'],[/(?:바스락|강아지|고양이|반려|삑삑|터그|노즈).*장난감/,'pettoy'],[/방석/,'petbed'],[/몬스테라|(?:미니|공기\s*정화|다육이?)\s*(?:화분|식물)/,'plant'],
 [/코트/,''],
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
 [/립스틱|립밤/,'lipstick'],[/틴트|립글로스/,'tint'],[/쿠션(?!\s*커버)|파운데이션|팩트/,'cushion'],[/세럼|앰플|에센스|토너|스킨|오일|클렌징/,'serum'],[/블러셔|섀도|치크/,'blush'],[/크림(?!빵|\s*(?:치즈|파스타))|로션|(?:멀티|보습|진정|수분|시카|페이스|바디|풋|핸드)\s*밤$/,'cream'],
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

// Goods on sale never go without a picture: a kind of thing, then what the shop
// sells, then a plain package. Only shops use these, where a "book" is a book.
type Stock=[cue:RegExp,art:string|string[]]
// Made things that carry the name of what is in them.
const made:Stock[]=[[/주스|착즙|(?:사과|배|양파|포도)즙|식혜|콤부차|와인|맥주|막걸리|소주|탄산수|생수|사이다|콜라/,'juice'],[/잼|(?:^|\s)꿀|청$|피클|김치|장아찌|고추장|된장|쌈장|소스$|버터$|치즈$|요거트|요구르트/,'jar'],[/칩|과자|스낵|젤리|사탕|초콜릿|견과|아몬드|시리얼|그래놀라|라면|파스타면/,'snack'],[/아이스크림|젤라또/,'icecream'],[/(?:폰|휴대폰|핸드폰|아이폰|갤럭시)\s*케이스/,'phonecase'],[/(?:쿠션|베개)\s*커버|베개|(?:소파|등받이|거실|리넨|린넨|허리)\s*쿠션/,'pillow'],[/칫솔/,'toothbrush'],[/장난감|블록|레고|퍼즐/,'toy']]
const stock:Stock[]=[[/책상|데스크/,'home3'],[/키링|열쇠고리|키홀더/,'keyring'],[/(?:^|\s)LP|음반|앨범|레코드|바이닐|\d집/i,'record'],[/책(?!상|장|갈피)|소설|산문|시집|에세이|만화|잡지|교재|서적|도서|입문|원론|개론|이해$|이야기$/,'paperback'],[/반지|귀걸이|귀고리|이어링|피어싱/,'ring'],[/목걸이|팔찌|네크리스|주얼리|액세서리|펜던트/,'necklace'],
 [/노트|수첩|플래너|메모지/,'notebook'],[/볼펜|연필|만년필|펜$|필통|문구|형광펜|색연필|붓/,'pen'],[/엽서|스티커|카드(?!\s*지갑)|포스터|사진집|티켓|우표/,'card'],[/피규어|굿즈|프라모델/,'figure'],[/게임|콘솔|닌텐도|플레이스테이션|조이스틱|컨트롤러/,'game'],
 [/낚싯대|낚시|릴$/,'rod'],[/기타(?=$|\s)|우쿨렐레|바이올린|악기/,'guitar'],[/(?:농구|축구|배구|야구|테니스)\s*공|볼$|스포츠\s*용품/,'ball'],[/덤벨|아령|바벨|케틀벨|운동\s*기구/,'dumbbells'],[/영양제|비타민|유산균|오메가|홍삼|단백질|프로틴|건강\s*식품/,'pills'],
 [/쌀|현미|잡곡|곡물|콩|밀가루|귀리/,'grain'],[/삼겹살|소고기|돼지고기|한우|목살|등심|닭가슴살|닭고기|정육|고기/,'meat'],[/연어|고등어|생선|오징어|새우|회$|수산물|해산물|참치|갈치/,'fish'],[/딸기|체리|블루베리|포도|복숭아|망고|키위|수박|참외|과일/,'berry'],[/시금치|대파|쪽파|배추|깻잎|브로콜리|오이|나물|채소|야채|농산물/,'greens'],[/감자|고구마/,'root'],[/양파|마늘/,'onion'],[/버섯/,'mushroom'],[/두부/,'tofu'],
 [/도시락|반찬|밀키트|정식|세트\s*메뉴/,'lunchbox'],[/덮밥|볶음밥|비빔밥|국밥|밥(?!솥|그릇)|죽$|국수|우동|라멘|파스타|냉면|짬뽕|짜장|탕$|국$/,'ricebowl'],[/접시|플레이트|찻잔|식기/,'plate'],[/그릇|사발|볼$|대접|도자기|화병|꽃병/,'bowl'],[/프라이팬|냄비|팬$|주방/,'pan'],[/수저|숟가락|포크|나이프|커트러리|식칼/,'cutlery'],
 [/드라이어|고데기/,'dryer'],[/가습기|공기\s*청정기|제습기|선풍기|밥솥|에어프라이어|토스터|청소기|가전/,'appliance'],[/태블릿|아이패드|모니터|전자책\s*리더|전자\s*(?:기기|제품)/,'tablet'],[/공구|드라이버|망치|드릴|렌치|부품/,'tools'],[/이불|침구|커튼|러그|매트|행주|앞치마|원단|패브릭|손수건|스카프|목도리|머플러/,'cloth'],[/마스크|팩$/,'mask'],
 [/코트/,'coat'],[/화분|식물|모종|묘목|허브/,'plant'],[/컵|잔$/,'mug'],[/시계/,'watch'],[/화장품|스킨\s*케어|뷰티/,['serum','cream','lipstick']],[/신발/,['shoeRun','shoeLoafer','shoeCanvas']],[/가방/,['bagPack','bagCross','bagEco']],[/(?:^|\s)옷|의류|패션|상의|하의|빈티지/,['cloth2','cloth0','cloth4']],[/가구|인테리어/,['home0','home1','home2']],[/꽃|플라워/,['flower0','flower1','flower2']],[/반려/,['petfood','pettoy','petbed']],[/식료품|장보기|마트|먹거리|식품|농산/,'hamper'],[/생활\s*용품|욕실/,['shampoo','blanket','soapbar']]]
const paints=['#E07A5F','#3D8C80','#E9B44C','#5E7FB8','#9A7BBF','#D9809A'],plain=['present','paperbag','tin']
export type Shown={art?:string;src?:string;tone?:string;photo?:'product'|'scene'|'goods';key:string;again:number}
// What a shop sells, in a word that has a picture: as it is called, or else as
// the request puts it.
export function wareOf(noun:string,text:string){
 for(const s of [noun,text])for(const [cue,art] of [...made,...cues,...stock]){const m=art.length&&cue.exec(s);if(m&&m[0].trim())return m[0].trim().slice(0,20)}
}
// Two of the same drawing are told apart by colour, or by how they lie.
export function stocked(titles:string[],sells=''):Shown[]{
 const seen:Record<string,number>={}
 const look=(list:Stock[],text:string,i:number)=>{const art=list.find(([cue])=>cue.test(text))?.[1];return art&&{art:typeof art==='string'?art:art[i%art.length]}}
 // A topic photo is only a guess, so it comes after what the name says.
 const drawn=(text:string,i:number)=>{const found=artFor(text,'',i);return found?.art?found:undefined}
 return titles.map((title,i)=>{
  const own=look(made,title,i)||drawn(title,i)||look(stock,title,i)||(sells?look(made,sells,i)||drawn(sells,i)||look(stock,sells,i):undefined)||artFor(title,sells,i)||{art:plain[i%plain.length]}
  const tone='tone' in own&&own.tone||shadeOf(title)||(own.art==='berry'?/포도|블루베리/.test(title)?'#6A4C9C':/망고|참외/.test(title)?'#EBB03F':'#D8495A':paints[i%paints.length]),rule='art' in own&&own.art?cues.find(c=>c[1]===own.art):undefined
  const art='art' in own?own.art:undefined,photo='photo' in own?own.photo:rule?.[2],same=art||('key' in own?own.key:''),again=seen[same]||0
  seen[same]=again+1
  return {art,photo,tone:'tone' in own?own.tone||(tinted.test(art||'')?tone:undefined):tone,...(art?{}:{src:same}),key:same+i,again}
 })
}
