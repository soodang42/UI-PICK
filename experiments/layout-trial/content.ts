import type {Picture} from './pictures'
// What a request has to supply. Layouts never contain words of their own app.
export type Item={name:string;detail:string;price:string;state?:string;group:string;facts:{value:string;size?:number}[];art:Picture}
export type Content={request:string;brand:string;headline:[string,string];listTitle:string;shelfTitle:string;compareTitle:string
 facts:string[];action:string;tabs:string[];items:Item[];tone:[string,string,string]}
const cloth=(value:number):Picture=>({kind:'cloth',value}),bike=(value:string):Picture=>({kind:'bike',value}),cup=(value:number):Picture=>({kind:'cup',value})
export const contents:Content[]=[
 {request:'옷 쇼핑몰 앱을 만들고 싶어',brand:'데일리핏',headline:['오늘 입기 좋은','편안한 한 벌'],listTitle:'이번 주 인기 옷',shelfTitle:'새로 들어온 옷',compareTitle:'둘 중 뭐가 좋을까?',
  facts:['가격','두께','핏','남은 사이즈'],action:'장바구니 담기',tabs:['홈','검색','찜','주문','MY'],tone:['#9a3f2b','#2c4a7c','#c9f26b'],items:[
  {name:'리브 가디건',detail:'포근한 니트 · S–L',price:'49,000원',state:'인기',group:'상의',facts:[{value:'49,000원',size:70},{value:'도톰함',size:80},{value:'여유핏'},{value:'S · M · L'}],art:cloth(2)},
  {name:'포플린 셔츠',detail:'얇은 면 · M–XL',price:'39,000원',state:'신상',group:'상의',facts:[{value:'39,000원',size:55},{value:'얇음',size:30},{value:'기본핏'},{value:'M · XL'}],art:cloth(0)},
  {name:'워시드 데님',detail:'일자핏 · 26–32',price:'59,000원',group:'하의',facts:[{value:'59,000원',size:84},{value:'보통',size:60},{value:'일자핏'},{value:'26 · 28 · 30'}],art:cloth(4)},
  {name:'플리츠 스커트',detail:'미디 길이 · S–M',price:'45,000원',group:'하의',facts:[{value:'45,000원',size:64},{value:'얇음',size:35},{value:'A라인'},{value:'S · M'}],art:cloth(3)}]},
 {request:'중고 자전거 거래 앱을 만들고 싶어',brand:'다시페달',headline:['우리 동네에서','다시 달릴 자전거'],listTitle:'가까운 자전거',shelfTitle:'동네 자전거',compareTitle:'어떤 걸 탈까요?',
  facts:['가격','사용 기간','상태','거리'],action:'채팅으로 문의',tabs:['홈','검색','채팅','판매','MY'],tone:['#0e674d','#3748b5','#ffb84d'],items:[
  {name:'시티 바이크 7단',detail:'망원동 · 500m',price:'120,000원',state:'상태 좋음',group:'생활용',facts:[{value:'120,000원',size:42},{value:'8개월',size:28},{value:'상태 좋음'},{value:'500m'}],art:bike('#e8562f')},
  {name:'클래식 로드',detail:'합정동 · 1.2km',price:'280,000원',state:'정비 완료',group:'로드',facts:[{value:'280,000원',size:88},{value:'1년 6개월',size:60},{value:'정비 완료'},{value:'1.2km'}],art:bike('#2f6fb5')},
  {name:'접이식 미니',detail:'상수동 · 900m',price:'95,000원',state:'생활 흠집',group:'생활용',facts:[{value:'95,000원',size:34},{value:'2년',size:78},{value:'생활 흠집'},{value:'900m'}],art:bike('#3c8f63')},
  {name:'투어링 24단',detail:'서교동 · 1.8km',price:'210,000원',state:'상태 좋음',group:'로드',facts:[{value:'210,000원',size:66},{value:'1년',size:40},{value:'상태 좋음'},{value:'1.8km'}],art:bike('#c79a2b')}]},
 {request:'카페 주문 앱을 만들고 싶어',brand:'한모금',headline:['지금 주문하면','8분 뒤에 받아요'],listTitle:'자주 찾는 메뉴',shelfTitle:'오늘의 메뉴',compareTitle:'오늘은 어떤 걸로?',
  facts:['가격','카페인','온도','양'],action:'주문 담기',tabs:['홈','메뉴','담은 메뉴','주문','MY'],tone:['#b0411f','#175e53','#ff9c5b'],items:[
  {name:'솔티 크림 라떼',detail:'짭짤한 크림 · 아이스',price:'5,700원',state:'추천',group:'커피',facts:[{value:'5,700원',size:80},{value:'보통',size:55},{value:'아이스만'},{value:'355ml'}],art:cup(0)},
  {name:'아메리카노',detail:'고소한 원두 · 아이스',price:'3,700원',group:'커피',facts:[{value:'3,700원',size:45},{value:'많음',size:85},{value:'따뜻 · 아이스'},{value:'355ml'}],art:cup(1)},
  {name:'유자 에이드',detail:'상큼한 유자 · 탄산',price:'4,500원',group:'커피 외',facts:[{value:'4,500원',size:60},{value:'없음',size:2},{value:'아이스만'},{value:'473ml'}],art:cup(3)},
  {name:'말차 라떼',detail:'진한 말차 · 우유',price:'4,900원',group:'커피 외',facts:[{value:'4,900원',size:66},{value:'조금',size:30},{value:'따뜻 · 아이스'},{value:'355ml'}],art:cup(4)}]}
]
