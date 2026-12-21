import {extra} from 'studio:registry'
import {Aperture, Drama, PawPrint, Amphora, Video, AudioLines, BookOpen, Sprout, Navigation, Palette, Printer, Orbit, ShoppingBasket, Sailboat, Waves, Mountain, MoonStar, Shirt, Pickaxe, TrainFront, ReceiptText, Mail, Soup, Disc3, type LucideIcon} from 'lucide-react'
import coast from './assets/scene0.webp'
import cam from './assets/product1.webp'
import dog from './assets/dog0.webp'
import vase from './assets/clay0.webp'
import tile from './assets/clay3.webp'
import study from './assets/cam0.webp'
import field from './assets/green0.webp'
import garden from './assets/green1.webp'
import cover from './assets/book0.webp'
import glass from './assets/glass0.webp'
import cobalt from './assets/glass1.webp'
import pane from './assets/glass6.webp'
import evening from './apps/night/art0.webp'
import wave from './apps/night/art1.webp'
import forest from './apps/night/art2.webp'
import city from './apps/night/art3.webp'
type Identity=[LucideIcon,string,string,string,string,string,(string|null)?,(string|null)?,(string|null)?]
// 제품 이름 · 한 줄 가치 · 내 활동 · 받고 싶은 알림 · 첫 사용 안내 · 전용 표지
const identities:Record<string,Identity>={
 film:[Aperture,'grain.|빌림|DUPLEX','다음 여행에 어울리는 한 대','내 예약','픽업 전날 알림','카메라 두 대를 비교하고 재고가 있는 날에 픽업 시간을 골라 보세요.',coast,cam],
 stage:[Drama,'공연 일정|soundcheck|소리극장','리허설부터 무대까지, 제시간에','변경 기록','리허설 시간 변경','겹친 두 팀 중 하나를 골라 시간이나 연습실을 바꾸세요. 확정한 일정은 기록에서 되돌릴 수 있어요.'],
 walk:[PawPrint,'산책첩|내 산책 경로|오늘의 교대','다음 산책을 위해 남기는 발자국','인계 기록','산책 교대 알림','산책을 이어받을 가족을 고른 다음 위치를 얼마나 보여 줄지 정하고 짧은 메모를 남기세요.',dog,null,dog],
 clay:[Amphora,'유약일지|가마 02|유약 서랍','불과 흙이 만든 색을 기록해요','관찰 메모|온도 기록|보관 시편','가마 기록 알림','시편마다 유약 배합과 온도를 바꿔 소성 전후를 살펴보세요. 표시된 수치는 체험용이에요.',vase,null,tile],
 campus:[Video,'NOW|takt|짝꿍','각자의 책상에서 함께 보내는 시간','집중 기록','친구의 공부 초대','입장 전에 캠과 마이크 상태를 정해요. 예시 화면으로 체험하며 실제 영상과 음성은 전송하지 않아요.',study],
 audio:[AudioLines,'PULSE|소리 산책|소리의 서재','다시 듣고 싶은 순간을 모아요','소리 보관함','새 녹음 저장 알림','녹음을 시작하고 마음에 드는 구간을 잘라 저장해 보세요. 예시 소리만 사용해요.',null,null,wave],
 book:[BookOpen,'판형|골목 책보|한 줄 편지','내 책이 누군가의 다음 이야기가 돼요','교환 약속','책 교환 약속','원하는 책을 고른 뒤 내 책 한 권과 만날 날짜를 제안해 보세요.',cover,null,cover],
 garden:[Sprout,'센서 모니터|온실 일기|온실 배치도','작은 신호도 놓치지 않게','인계 일지','온실 상태 변화','상태가 달라진 구역을 누르고 담당자에게 확인할 내용을 남겨 보세요. 센서는 시뮬레이션이에요.',null,field,garden],
 route:[Navigation,'바른역|고른길|바른역','한 사람의 보폭에 맞춘 길','저장한 경로','이동 경로 변경','허용할 경사와 승강기 이용 조건을 바꿔 우회 경로를 비교하세요. 실제 길 안내에는 사용할 수 없어요.'],
 dye:[Palette,'천연색 견본첩|염료의 색상환|실타래 실험실','자연에서 길어 올린 빛깔','재료별 보관함','새 견본 저장','재료를 고르고 담근 시간과 횟수를 조절한 뒤 두 가지 결과를 비교하세요.'],
 press:[Printer,'종이와 판|인쇄실|큰글자','글자 하나부터 내 손으로','내 작업','작업 저장 알림','원하는 문구를 적고 활자 크기와 종이, 잉크를 바꿔 인쇄할 모양을 확인하세요.'],
 orbit:[Orbit,'천체 도감|별자리 지도|관측 수첩','밤하늘에 남기는 나만의 기록','관측 기록','관측 시간 알림','장소와 시각을 정하고 천체를 골라 노트를 남겨 보세요. 이 하늘은 실제 관측 대신 체험용으로 그렸어요.',null,evening],
 basket:[ShoppingBasket,'한 장 마켓|싱싱마켓|우리 집 지갑','함께 장 보고 나눠서 챙겨요','가족 공유 기록','가족 장보기 변경','필요한 물건을 추가하고 수량과 가족별 담당을 정해 보세요. 구매를 표시해도 결제되지는 않아요.'],
 sail:[Sailboat,'MARIN|연안 해도|항해 수첩','항구에서 항구로, 항적을 남겨요','항해 일지','출항 예정 알림','항로와 시간을 고른 뒤 출항 전 점검을 마치세요. 가상 항해 전용이며 실제 운항에는 사용할 수 없어요.',null,null,wave],
 tide:[Waves,'유리결|색의 도감|햇살 공방','파도가 남긴 조각으로 빛을 엮어요','나의 보관함','작품 완성 알림','바다 유리를 기록하고 도감에서 색을 골라 공방의 빈칸에 끼워 보세요. 빛에 따라 작품이 달라져요.',glass,cobalt,pane],
 mission:[Mountain,'오르미|go!go.|작은 궤도','오늘 조금씩, 내일 더 멀리','등반 기록|레이스 기록|탐사 기록','오늘의 미션','미션을 만들고 완료해 보세요. 잘못 눌렀다면 한 번 더 눌러 진행 상황을 되돌릴 수 있어요.'],
 night:[MoonStar,'잔물결|고요 주파수|저녁의 창','귀를 기울이면 가까워지는 잠','내 소리','잠들 시간 알림','편안한 풍경을 고르고 세 가지 소리를 조절하세요. 타이머를 설정하면 재생이 끝나요.',evening,null,forest],
 closet:[Shirt,'Forme.|FITT.|옷장 달력','내일 입을 옷을 미리 맞춰 봐요','나의 룩북','내일의 코디','상의와 하의를 골라 나란히 맞춰 보고, 입고 싶은 날을 지정해 룩북에 보관하세요.'],
 boulder:[Pickaxe,'CRUX|오름북|GRIP CLUB.','한 홀드씩, 내 속도로','내 등반 기록','완등 기록 알림','등반할 루트를 고르고 닿은 홀드 수를 남겨 보세요. 완등 후에는 기록을 다시 볼 수 있어요.'],
 rail:[TrainFront,'레일웨이|출발 안내|여행 노선도','내가 고른 자리에서 시작하는 여행','내 승차권','열차 출발 알림','노선과 시간을 선택하고 원하는 좌석을 눌러 승차권을 확인하세요. 실제 예약은 이루어지지 않아요.'],
 split:[ReceiptText,'같이 쓴 돈|여행 지갑|영수증','함께 쓴 돈, 깔끔한 마무리','정산 내역','정산 요청','결제한 사람과 함께 쓴 사람을 선택해 정산 금액을 확인해요. 실제 이체는 일어나지 않아요.',coast],
 post:[Mail,'Dear.|별의 편지|느린 우체국','언젠가의 나에게 건네는 안부','편지함','편지 도착 알림','편지를 쓰고 열어 볼 날을 정하세요. 이 체험에서는 실제 발송이나 예약이 되지 않아요.',null,city],
 ramen:[Soup,'면옥|골목면집|NOODLE  /  09','기다림 끝에 만나는 한 그릇','내 대기표','입장 순서 안내','가게를 고르고 인원에 맞게 줄을 서 보세요. 실제 매장에 대기 요청을 보내지 않아요.'],
 vinyl:[Disc3,'소리 서랍|레코드 숍|밤의 파형','노래에 붙여 두는 오늘의 마음','내 컬렉션','음반 소식','음반과 곡을 고른 뒤 떠오른 생각을 저장하고 컬렉션에서 다시 읽어 보세요.']
}
export function identity(key:string,v:number){
 if(extra[key]){
  const e=extra[key]
  return {Icon:e.Icon as LucideIcon,brand:String(e.brands[v]),line:e.headlines[v] as string,record:e.record as string,alert:e.alert as string,guide:e.guide as string,cover:null,shape:(key.length+v)%7}
 }
 const [Icon,names,line,record,alert,guide,...covers]=identities[key]
 const pick=(str:string)=>str.split('|')[v]||str.split('|')[0]
 const shape=(Object.keys(identities).indexOf(key)*5+[0,1,5][v])%7
 return {Icon,brand:pick(names),line,record:pick(record),alert,guide,cover:covers[v],shape}
}
