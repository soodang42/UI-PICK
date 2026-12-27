import {shopPages} from './shopPages'
import {nouns,subjectOf} from './briefNouns'
import type {Detail,Rows} from './records'
import type {Block,Kind,Page,Variant} from './schema'

// "고르고 사기": apps where people browse goods, compare them and order or ask.
// The layouts below take any goods. This table only supplies samples for a
// request read on the device; an AI plan brings its own.
export const shopForms={feature:'크게 하나 + 목록',shelf:'두 줄 진열',versus:'두 개 비교'} as const
export type ShopForm=keyof typeof shopForms
export type Shop={form:ShopForm;columns:string[]}
export function validShop(s:any):s is Shop{
 return !!s&&Object.hasOwn(shopForms,s.form)&&Array.isArray(s.columns)&&s.columns.length<=3&&
  s.columns.every((c:unknown)=>typeof c==='string'&&!!c.trim()&&[...c].length<=10)
}

const store=/쇼핑몰|쇼핑\s*(?:앱|사이트|서비스)|온라인\s*(?:샵|숍|스토어)|직거래|중고\s*(?:거래|장터|마켓|[가-힣]+\s*(?:거래|판매|구매))|거래(?:하는|할|를\s*하는)?\s*(?:앱|서비스|플랫폼|장터|$)|사고\s*(?:팔|파는)|사고파/
const sale=/구매|구입|판매|주문|파는|팔고|팔\s*수|살\s*수|사는\s*(?:앱|서비스)|사고\s*싶|장바구니/
// Keeping records of past purchases, stock or deliveries is another job.
const ledger=/기록|일지|가계부|내역|현황|재고|통계|분석|추적|입찰|경매|관리|상태|영수증|수선|세탁|예약|구독|투표|정산/
const secondHand=/중고|직거래|사고\s*(?:팔|파는)|사고파|나눔|거래/
export const usedGoods=(text:string)=>secondHand.test(text)
// Shopping for groceries means picking and buying, unless a list is asked for.
export const groceries=(text:string)=>/장보기|장\s*(?:을\s*)?보는|식료품|(?:온라인|동네|신선)?\s*마트(?!폰|워치)/.test(text)&&!/스마트|목록|리스트|메모|체크|할\s*일|살\s*것|장볼|예산|비용|공유|같이|함께|가족|일정|계획/.test(text)&&!ledger.test(text)
// Following an order that was placed elsewhere is not a shop.
const follows=/배송\s*(?:중|조회|상태|추적|현황)|택배|주문.{0,12}(?:확인|조회|추적|상태)|(?:언제|어디).{0,6}(?:도착|왔)/
export function sells(text:string){return !(follows.test(text)&&!/사고|고르|골라|구매|구입|장바구니|둘러|담아/.test(text)&&!catalogue.some(([cue])=>cue.test(text)))&&(groceries(text)||store.test(text)||sale.test(text)&&!ledger.test(text))}

type Goods=[cue:RegExp,name:string,subject:string,titles:[string,string,string],details:[name:string,values:[string,string,string],badge?:true][]]
const price=(a:string,b:string,c:string):[string,[string,string,string]]=>['가격',[a+'원',b+'원',c+'원']]
const catalogue:Goods[]=[
 [/(?<!오)카메라|필카/,'다음 셔터','중고 카메라',['수동 필름 카메라','은색 소형 카메라','이안 반사식 카메라'],[price('180,000','95,000','240,000'),['거리',['500m','1.2km','900m']],['상태',['상태 좋음','거의 새것','생활 흠집'],true]]],
 [/자전거|로드\s*바이크/,'다시페달','자전거',['7단 시티 자전거','클래식 로드 자전거','접이식 미니 자전거'],[price('120,000','280,000','95,000'),['거리',['500m','1.2km','900m']],['상태',['상태 좋음','정비 완료','생활 흠집'],true]]],
 [/중고차|자동차(?!\s*용품)/,'다음 차','중고차',['가벼운 경차','온 가족 SUV','조용한 전기차'],[price('6,900,000','18,500,000','24,000,000'),['달린 거리',['32,000km','48,000km','15,000km']],['상태',['무사고','정비 완료','무사고'],true]]],
 [/신발|운동화|스니커즈|구두|부츠/,'한 켤레','신발',['데일리 러닝화','가죽 로퍼','캔버스 스니커즈'],[price('89,000','129,000','59,000'),['남은 사이즈',['240~250','235~260','230~270']],['종류',['운동화','구두','운동화'],true]]],
 [/가방|백팩|핸드백|에코백/,'들고 나가기','가방',['가벼운 백팩','미니 크로스백','코튼 에코백'],[price('69,000','49,000','19,000'),['크기',['20L','4L','12L']],['종류',['백팩','크로스백','에코백'],true]]],
 [/(?:^|[^가-힣])옷|의류|패션|셔츠|바지|원피스|여성복|남성복|아동복/,'데일리핏','옷',['리브 가디건','포플린 셔츠','워시드 데님'],[price('49,000','39,000','59,000'),['핏',['여유핏','기본핏','일자핏']],['분류',['상의','상의','하의'],true]]],
 [/립스틱|틴트|립밤/,'오늘의 색','립스틱',['로즈 벨벳 립스틱','브릭 레드 립스틱','코랄 노을 립스틱'],[price('24,000','22,000','18,000'),['질감',['벨벳 매트','새틴','촉촉함']],['피부 톤',['쿨톤','웜톤','모든 톤'],true]]],
 [/스킨\s*케어|기초\s*화장|수분\s*크림|세럼/,'맑은 날','스킨케어',['수분 진정 크림','맑은 장미 세럼','약산성 클렌징 폼'],[price('28,000','38,000','14,000'),['용량',['50ml','30ml','150ml']],['피부 타입',['건성','모든 피부','지성'],true]]],
 [/화장품|코스메틱|뷰티|메이크업/,'맑은 날','화장품',['로즈 벨벳 립스틱','물빛 글로우 틴트','데일리 톤 쿠션'],[price('24,000','16,000','32,000'),['용량',['3.5g','4ml','15g']],['종류',['립','립','베이스'],true]]],
 [/비누|캔들|디퓨저|향초/,'향을 담은 집','수제 향기 소품',['라벤더 비누','시트러스 캔들','우디 디퓨저'],[price('9,000','24,000','32,000'),['용량',['100g','200g','150ml']],['향',['꽃향','과일향','나무향'],true]]],
 [/(?:계절\s*)?꽃(?!게|무늬)|플라워|화훼/,'한 아름','꽃다발',['분홍 작약 꽃다발','노란 데이지 꽃다발','보라 코스모스 꽃다발'],[price('45,000','32,000','38,000'),['크기',['중간','작음','중간']],['어울리는 날',['기념일','생일','축하'],true]]],
 [/케이크|디저트|쿠키|과자/,'달콤한 오후','디저트',['딸기 생크림 케이크','초코칩 쿠키','바삭한 소금빵'],[price('7,500','3,500','3,200'),['크기',['한 조각','한 개','한 개']],['종류',['케이크','쿠키','빵'],true]]],
 [/빵집|베이커리|제과|(?:^|[^가-힣])빵|케이크|디저트/,'갓 구운','빵',['바삭한 소금빵','무화과 깜빠뉴','달콤한 밤식빵'],[price('3,200','7,800','6,500'),['나오는 시간',['오전 9시','오전 10시','오전 11시']],['종류',['식사빵','식사빵','간식빵'],true]]],
 [/버거|피자|패스트푸드/,'바로 한입','메뉴',['수제 치즈버거','페퍼로니 피자','아보카도 샐러드'],[price('9,500','18,900','8,500'),['걸리는 시간',['20분','30분','15분']],['종류',['버거','피자','샐러드'],true]]],
 [/분식|떡볶이|김밥/,'매콤한 오후','메뉴',['매콤 떡볶이','든든한 김밥','비빔 막국수'],[price('6,500','4,500','9,000'),['걸리는 시간',['20분','15분','25분']],['맵기',['매움','안 매움','조금 매움'],true]]],
 [/도시락|덮밥|찌개|한식|백반/,'든든한 한 끼','메뉴',['숯불 치킨 덮밥','돼지고기 김치찌개','아보카도 샐러드'],[price('9,500','10,000','8,500'),['걸리는 시간',['25분','30분','15분']],['종류',['밥','찌개','샐러드'],true]]],
 [/카페|커피|음료|테이크\s*아웃/,'한모금','카페 메뉴',['솔티 크림 라테','아이스 아메리카노','유자 에이드'],[price('5,700','3,700','4,500'),['카페인',['보통','많음','없음']],['종류',['커피','커피','음료'],true]]],
 [/과일/,'한바구니','과일',['제주 감귤 1kg','아삭한 사과 3개','완숙 바나나 한 송이'],[price('6,900','8,900','4,300'),['맛',['새콤달콤','아삭함','부드러움']],['배송',['내일 아침','오늘 저녁','내일 아침'],true]]],
 [/채소|농산물|텃밭/,'밭에서 바로','농산물',['방울토마토 500g','흙당근 500g','버터헤드 상추'],[price('5,100','2,500','3,200'),['산지',['충남 부여','제주 구좌','경기 이천']],['수확',['오늘 수확','어제 수확','오늘 수확'],true]]],
 [/장보기|식료품|마트|신선\s*식품|반찬\s*가게/,'한바구니','식료품',['제주 감귤 1kg','방울토마토 500g','아침 식빵 6장'],[price('6,900','5,100','4,200'),['배송',['내일 아침','오늘 저녁','내일 아침']],['분류',['과일','채소','빵'],true]]],
 [/가구|인테리어|의자|책상|소파/,'다음 집','가구',['라운지 의자','스탠드 조명','원목 수납장'],[price('89,000','45,000','120,000'),['크기',['폭 72cm','높이 48cm','폭 90cm']],['공간',['거실','침실','거실'],true]]],
 [/캠핑|등산\s*(?:용품|장비)|아웃도어/,'숲으로','캠핑용품',['2인용 텐트','충전식 랜턴','사계절 침낭'],[price('159,000','32,000','78,000'),['무게',['2.4kg','350g','1.1kg']],['종류',['텐트','조명','침구'],true]]],
 [/전공\s*(?:책|서적|서|교재)|교재|교과서/,'북마켓','전공책',['디자인의 이해','자료구조 입문','경제학 원론'],[price('12,000','15,000','18,000'),['거리',['350m','800m','1.2km']],['상태',['필기 없음','필기 조금','거의 새것'],true]]],
 [/(?:^|[^가-힣])책|도서|서점|만화/,'건넨 책','책',['단편소설 모음집','작은 여행 산문','우주 과학 입문'],[price('9,000','11,000','14,000'),['쪽수',['240쪽','180쪽','320쪽']],['분야',['소설','에세이','과학'],true]]],
 [/식물|화분|묘목|다육/,'잎사이','식물',['몬스테라 화분','온실 허브 모종','방울토마토 모종'],[price('24,000','6,000','3,500'),['물 주기',['주 1회','주 2회','매일']],['햇빛',['반그늘','햇빛','햇빛'],true]]],
 [/도자기|그릇|식기/,'흙과 물','그릇',['청록 사발','초벌 그릇','청자유 시편 접시'],[price('38,000','22,000','31,000'),['크기',['지름 14cm','지름 12cm','지름 18cm']],['쓰임',['밥그릇','소품','접시'],true]]],
 [/전자\s*(?:기기|제품)|헤드폰|이어폰|노트북|휴대폰|핸드폰|스마트폰/,'켜는 순간','전자기기',['블루투스 헤드폰','13인치 노트북','무선 충전기'],[price('89,000','650,000','25,000'),['사용 기간',['3개월','1년','새 상품']],['종류',['음향','컴퓨터','주변기기'],true]]],
 [/반려(?:동물|견|묘)?\s*용품|사료|펫\s*(?:샵|숍|용품)/,'꼬리상점','반려용품',['연어 사료','바스락 장난감','푹신한 방석'],[price('32,000','8,000','27,000'),['크기',['2kg','한 손 크기','60cm']],['종류',['먹거리','놀이','생활'],true]]]
]
const anything:Goods=[/$/,'고르는 재미','상품',['블루투스 헤드폰','가죽 카드 지갑','가벼운 자동 우산'],[price('89,000','35,000','18,000'),['거리',['350m','800m','1.2km']],['상태',['거의 새것','상태 좋음','생활 흠집'],true]]]
const vague=/^(?:중고|수제|거래|직거래|판매|구매|구입|주문|쇼핑|쇼핑몰|온라인|마켓|장터|상품|물건|제품|스토어|가게|매장|배달|장바구니|상점|플랫폼|물품|용품|비교)$/

// "A shopping app" that does not say what it sells.
export const sellsAnything=(text:string)=>goodsFor(text)?.name===anything[1]
export type GoodsTopic={name:string;subject:string;examples:string[];used:boolean;rows:Rows}
// Delivery alone keeps its own food samples; flowers or groceries do not.
export function goodsFor(text:string,asked?:Rows):GoodsTopic|undefined{
 const known=catalogue.find(([cue])=>cue.test(text))
 if(!sells(text)&&!(known&&/배달/.test(text)&&!ledger.test(text)))return
 if(!known&&/배달|배민|요기요|음식|식당|티켓|입장권|항공권|기차표/.test(text))return
 const used=secondHand.test(text)
 let goods=known
 if(!goods){
  const subject=subjectOf(nouns(text).map(s=>s.replace(/(?:앱|어플)$/,'').replace(/(?:쇼핑몰|거래|판매|구매|주문)$/,'')).filter(s=>s.length>1&&!vague.test(s)))
  goods=subject?[anything[0],subject+(used?' 장터':' 상점'),subject,[subject+' 기본형',subject+' 소형',subject+' 대형'],[price('24,000','18,000','35,000'),...anything[4].slice(1)]]:anything
 }
 const [,name,kind,examples,own]=goods,noun=used?kind:kind.replace(/^중고 /,'')
 const samples=own.filter(([key])=>used||known||key==='가격').map(([name,values,badge])=>({name,values:[...values],badge:!!badge}))
 if(!used&&!known)samples.push({name:'별점',values:['4.8점','4.6점','4.9점'],badge:false})
 // Whatever the request asked to see comes first, then what helps to choose.
 const wanted=(asked?.columns||[]).slice(0,3)
 const columns:Detail[]=wanted.slice()
 for(const d of samples)if(columns.length<3&&!columns.some(x=>x.name===d.name||d.badge&&x.badge))columns.push(d)
 const badge=columns.find(d=>d.badge),shown=columns.filter(d=>d!==badge)
 const subject=used&&!/^중고/.test(noun)&&/중고/.test(text)&&noun!=='전공책'?'중고 '+noun:noun
 return {name,subject,used,examples:[...examples],
  rows:{exact:true,subject,columns,details:[0,1,2].map(i=>shown.map(d=>d.values[i]).join(' · ')),states:badge?.values.slice()||[]}}
}

// Values of one column with a common unit can stand on one axis.
export function measure(values:string[]){
 const parts=values.map(v=>/^\D{0,4}([\d,]+(?:\.\d+)?)\s*(원|점|m|km|g|kg|ml|L|쪽|분|개월|cm)$/.exec(v.trim()))
 if(!parts.length||!parts.every(Boolean))return
 const scale:Record<string,[string,number]>={m:['m',1],km:['m',1000],g:['g',1],kg:['g',1000],ml:['ml',1],L:['ml',1000]}
 const read=parts.map(p=>{const [unit,by]=scale[p![2]]||[p![2],1];return {unit,n:Number(p![1].replaceAll(',',''))*by}})
 if(read.some(r=>r.unit!==read[0].unit))return
 const top=Math.max(...read.map(r=>r.n))
 return top>0?read.map(r=>Math.max(4,Math.round(r.n/top*100))):undefined
}

const order:ShopForm[]=['feature','shelf','versus']
const about:Record<ShopForm,[title:string,reason:string]>={
 feature:['추천 하나 크게 보기','추천 상품을 크게 보여 주고 다른 상품도 바로 바꿔 볼 수 있어요.'],
 shelf:['한눈에 둘러보기','상품을 두 줄로 놓고 종류별로 골라 볼 수 있어요.'],
 versus:['두 개 놓고 비교','두 상품의 정보를 같은 줄에서 비교하고 고를 수 있어요.']
}
type Setup={name:string;text:string;subject:string;used:boolean;columns:Detail[];kinds:Kind[];block:(kind:Kind)=>Block}
// Turn one of the first three drafts into a shop home. Every tool the draft
// had stays reachable; nothing outside its list is added.
export function shopHome(view:Variant,slot:number,s:Setup):Variant{
 const form=order[slot],kind=(['cards','list'] as const).find(k=>s.kinds.includes(k))
 if(!form||!kind)return view
 const lead=s.block(kind),columns=[...s.columns.filter(d=>!d.badge),...s.columns.filter(d=>d.badge)].map(d=>d.name.trim())
 // Without anything to compare, the draft keeps the engine's own layout.
 if(lead.items.length<2||form==='versus'&&!columns.length)return view
 const rest=s.kinds.filter(k=>k!==kind)
 const names:Partial<Record<Kind,string>>={search:'검색',chat:'채팅',list:s.used?'찜':'장바구니',cards:'둘러보기',photo:'판매하기',field:'글쓰기',map:'지도',choice:'조건',calendar:'일정'}
 const others=(skip:Kind[],most:number)=>{
  const list:Page[]=[]
  for(const k of rest){
   if(skip.includes(k))continue
   const block=s.block(k)
   if(list.length===most)list[most-1].blocks.push(block)
   else list.push({name:names[k]||block.label.slice(0,28),blocks:[block]})
  }
  return list
 }
 const sale=shopPages({text:s.text,noun:s.subject,used:s.used,kinds:s.kinds,look:'plain',block:s.block},'상품 홈',others),pages=sale||others([],4)
 const seen=new Set(['상품 홈'])
 for(const p of pages){while(seen.has(p.name))p.name+=' 보기';seen.add(p.name)}
 const label={feature:'오늘의 추천',shelf:s.subject+' 둘러보기',versus:s.subject+' 비교'}[form]
 const blocks:Block[]=[{...lead,label,look:undefined,shop:{form,columns}}]
 if(form!=='shelf')blocks.unshift({kind:'text',label:s.name,span:'full',items:[]})
 // Each home leads on to what follows from its way of looking.
 const steps={feature:['장바구니','찜','검색'],shelf:['검색','장바구니','찜'],versus:['채팅','장바구니','찜','검색']}[form]
 const target=sale?.[0]||steps.map(name=>pages.find(p=>p.name===name)).find(Boolean)||pages[0]
 if(target)blocks.push({kind:'button',span:'full',look:form==='shelf'?'contour':'plain',items:[target.name],
  label:sale?'상품 자세히 보기':({'채팅':'채팅으로 문의하기','장바구니':'장바구니 보기','찜':'찜한 상품 보기','검색':'상품 검색하기'} as Record<string,string>)[target.name]||target.name+' 열기'})
 const tabIcons:Record<string,string>={}
 for(const p of pages){const icon=({'찜':'heart','장바구니':'bag'} as Record<string,string>)[p.name];if(icon)tabIcons[p.name]=icon}
 const [title,reason]=about[form]
 return {...view,title,reason,pages:[{name:'상품 홈',blocks},...pages],...(Object.keys(tabIcons).length?{tabIcons}:{})}
}
