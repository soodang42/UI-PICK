import type {El, Project} from './types'

type Option={id:string;why:string}
type SetOfOptions=readonly Option[]
function choices(...pairs:[string,string][]):Option[]{
  return pairs.map(([id,why])=>({id,why}))
}

// A change of layout should keep the same task. An item can serve several
// tasks, e.g. a grid is both an image browser and a list of choices.
const posters=choices(
  ['pro-postcard','그림을 먼저 보고 눌러서 설명을 펼쳐요.'],
  ['pro-studio','선명한 배경 위에 제목과 그림을 크게 보여 줘요.'],
  ['pro-cover','잡지 표지처럼 제목이 먼저 눈에 들어와요.'],
  ['hero','대표 이미지 아래에 제목과 핵심 정보를 바로 보여 줘요.'])
const dates=choices(
  ['pro-month','한 달을 둘러보며 날짜를 골라요.'],
  ['pro-dates','이번 주를 한 줄로 보고 다른 주로 넘겨요.'])
const times=choices(
  ['pro-slots','마감된 시간과 가능한 시간을 구분해요.'],
  ['pro-wheel','한 손으로 위아래로 돌려 시간을 골라요.'],
  ['times','자주 쓰는 세 시각 중 하나를 바로 눌러요.'])
const appointments=choices(
  ['pro-week','요일과 시각이 만나는 칸을 한 번만 눌러요.'],
  ['pro-wizard','날짜와 시간을 차례로 고르고 마지막에 확인해요.'],
  ['pro-direct','원하는 날짜와 시각을 숫자로 바로 입력해요.'])
const main=choices(
  ['pro-go','화살표로 다음 행동을 또렷하게 보여 줘요.'],
  ['primary-button','가장 중요한 버튼을 색으로 강조해요.'],
  ['pro-candy','실제 키처럼 눌리는 느낌을 줘요.'],
  ['pro-aurora','반짝이는 테두리로 시선을 모아요.'],
  ['button','넓은 버튼에 동작 이름을 크게 보여 줘요.'])
const submit=choices(['loading-button','누른 자리에서 처리 중인 상태를 보여 줘요.'])
const withPrice=choices(['pro-invoice','금액을 확인하며 같은 자리에서 진행해요.'])
const secondary=choices(
  ['secondary-button','보조 행동을 주요 버튼보다 차분하게 보여 줘요.'],
  ['link','짧은 문구로 다음 화면에 가는 길을 알려요.'],
  ['button','넓은 영역 어디를 눌러도 이동해요.'])
const destructive=choices(
  ['link','취소나 거절을 덜 강조해 실수로 누를 일을 줄여요.'],
  ['primary-button','별도 확인 단계에서 마지막 결정을 강조해요.'],
  ['button','넓은 버튼에 어떤 행동인지 분명히 적어요.'])
const favorites=choices(
  ['pro-love','하트가 움직여 저장 여부를 바로 알 수 있어요.'],
  ['toggle-button','하트 옆에 관심 수를 함께 보여 줘요.'])
const keywords=choices(
  ['pro-suggest','입력하는 동안 맞는 항목만 골라 보여 줘요.'],
  ['search-bar','검색어 바로 아래에서 결과를 간단히 읽어요.'],
  ['pro-recent','전에 검색한 단어를 다시 눌러 써요.'])
const text=choices(
  ['floating-label','입력 중에도 항목 이름이 위에 남아요.'],
  ['text-field','짧은 입력에 남은 글자 수를 확인해요.'],
  ['field','한 줄짜리 칸에 바로 입력해요.'])
const addresses=choices(
  ['address-suggestions','몇 글자만 입력해 예시 주소를 골라요.'],
  ['floating-label','주소를 입력하는 동안에도 칸 이름이 보여요.'],
  ['field','주소를 한 줄에 직접 적어요.'])
const bottom=choices(
  ['pro-dock','선택한 메뉴 이름만 길게 펼쳐요.'],
  ['pro-line','표시선으로 현재 메뉴를 짚어 줘요.'],
  ['pro-bridge','자주 쓰는 추가 버튼을 가운데에 둬요.'],
  ['bottom-navigation','주요 메뉴를 아래에 나란히 둬요.'])
const side=choices(
  ['pro-rail','좁은 아이콘 열로 본문을 넓게 써요.'],
  ['sidebar','옆에 메뉴를 계속 열어 두고 이동해요.'],
  ['drawer','필요할 때만 옆에서 메뉴를 꺼내요.'])
const photos=choices(
  ['pro-gallery','여러 사진을 한눈에 보고 원하는 사진을 확대해요.'],
  ['pro-thumbnails','작은 사진을 옆으로 넘겨 고른 뒤 확대해요.'],
  ['pro-zoom','한 장을 크게 열고 세부 부분을 살펴봐요.'],
  ['carousel','한 장씩 쓸어 넘기며 사진에 집중해요.'],
  ['grid','여러 이미지를 같은 크기로 비교해요.'])
const listings=choices(
  ['list','그림과 이름을 한 줄씩 훑으며 골라요.'],
  ['grid','여러 항목을 나란히 놓고 그림으로 골라요.'],
  ['pro-thumbnails','작은 사진을 옆으로 넘겨 원하는 항목을 열어요.'],
  ['pro-products','두 열로 나눠 상품과 가격을 함께 봐요.'])
const confirmations=choices(
  ['modal','화면 가운데에서 한 번 더 확인해요.'],
  ['alert-dialog','되돌리기 어려운 결정을 눈에 띄게 경고해요.'],
  ['checklist-dialog','필수 사항을 하나씩 확인한 뒤 진행해요.'],
  ['typed-confirmation','정해진 문구를 입력해야 확정할 수 있어요.'])
const groups:SetOfOptions[]=[
  posters,dates,times,appointments,favorites,bottom,side,keywords,text,listings,photos,confirmations,
  choices(['pro-split','실행과 방식 선택을 두 칸으로 나눠요.'],['split-button','주요 행동 옆에 다른 방법을 접어 둬요.']),
  choices(['pro-fab','여러 단축 버튼을 부채처럼 펼쳐요.'],['speed-dial','더하기를 눌러 자주 쓰는 도구를 꺼내요.']),
  choices(['pro-segment','배경이 움직여 현재 선택이 잘 보여요.'],['tab-bar','나란한 탭으로 내용을 전환해요.'],['segmented-control','한 덩어리 안에서 한 가지 보기를 골라요.'],['pro-scroll-tabs','메뉴가 많아도 옆으로 밀어 찾을 수 있어요.']),
  choices(['dropdown','정렬 기준을 필요할 때만 펼쳐요.'],['pro-sort','정렬 기준을 바꾼 결과를 바로 봐요.']),
  choices(['checkbox','체크 표시로 고른 항목을 확인해요.'],['pro-chips','여러 조건을 짧은 버튼으로 조합해요.'],['multi-select-sheet','여러 항목을 고른 뒤 한꺼번에 적용해요.'],['pro-filter-sheet','조건을 펼쳐 고르고 적용하기 전에 검토해요.']),
  choices(['radio-button','보기 전체를 펼쳐 놓고 하나를 선택해요.'],['segmented-control','한 줄에서 한 가지를 빠르게 선택해요.']),
  choices(['toggle-switch','스위치 위치로 켜짐과 꺼짐을 구별해요.'],['pro-bell','알림을 켜면서 받을 시각도 골라요.']),
  choices(['pro-rating','별 개수로 만족도를 표시해요.'],['sentiment-survey','표정을 고르고 이유도 남길 수 있어요.']),
  choices(['pro-flip','사진을 뒤집어 자세한 설명을 읽어요.'],['flip-card','카드 뒷면에 추가 정보를 담아요.'],['card','사진을 누르면 같은 카드에서 정보를 펼쳐요.']),
  choices(['pro-magazine','큰 그림과 짧은 글을 한 장씩 읽어요.'],['stacked-cards','앞 카드를 밀어 다음 항목을 봐요.'],['carousel','옆으로 넘겨 다음 항목을 살펴봐요.']),
  choices(['infinite-scroll','끝까지 내리면 다음 항목이 이어져요.'],['pagination','번호를 눌러 원하는 부분으로 이동해요.']),
  choices(['pro-map-list','목록에서 고른 장소를 지도에서 확인해요.'],['pro-map','위치와 길 안내를 한 카드에서 확인해요.']),
  choices(['price-table','두 요금과 혜택을 나란히 비교해요.'],['plan-cards','요금제를 눌러 비용과 조건을 확인해요.'],['pro-compare-table','항목별 차이를 표에서 짚어 봐요.']),
  choices(['pro-checkout','주문 금액을 먼저 보고 세부 내용을 펼쳐요.'],['summary-sheet','하단 창에서 금액을 항목별로 확인해요.'],['order-review','수량을 바꿔 보며 총액을 확인해요.']),
  choices(['toast','완료 소식을 잠깐 보여 주고 닫아요.'],['snackbar','결과 안내 옆에 실행 취소를 붙여요.'],['success-state','완료 결과와 다음 행동을 화면에 남겨요.']),
  choices(['top-banner','새 소식을 상단에서 펼쳐 읽어요.'],['inline-notice','관련 작업 바로 옆에서 안내를 봐요.']),
  choices(['bottom-sheet','하단에서 선택지를 바로 눌러요.'],['searchable-sheet','목록이 길어도 검색해서 골라요.']),
  choices(['accordion','궁금한 제목만 눌러 설명을 펼쳐요.'],['expanding-sheet','아래 창을 더 펼쳐 상세 안내를 읽어요.']),
  choices(['action-sheet','여러 행동을 아래쪽 목록에서 골라요.'],['speed-dial','단축 메뉴를 열어 원하는 행동을 골라요.'],['pro-fab','둥근 버튼을 펼쳐 원하는 행동을 골라요.']),
  choices(['chat-bubbles','이전 대화 아래에 메시지를 이어 써요.'],['quoted-reply','어느 말에 답하는지 인용해 보여 줘요.']),
  choices(['step-form','한 항목씩 차근차근 작성해요.'],['compact-form','한 화면에서 여러 항목을 확인하며 적어요.']),
  choices(['skeleton','내용이 나타날 자리를 미리 짚어 줘요.'],['spinner','작은 회전 표시로 대기 중임을 알려요.']),
  choices(['progress-bar','남은 작업량을 막대 길이로 보여 줘요.'],['pro-steps','완료까지 남은 단계를 순서대로 짚어요.'],['progress-toast','작은 알림 안에서 진행량을 확인해요.']),
  choices(['onboarding-tour','첫 사용 안내를 한 장씩 넘겨 봐요.'],['feature-tour','화면 속 도구를 직접 짚어 사용법을 알려요.']),
  choices(['fade','내용이 서서히 나타나 시선이 편해요.'],['slide','내용이 들어오는 방향으로 흐름을 알려요.'],['scale','크기를 키우며 중요한 부분을 강조해요.'])
]

const has=(options:SetOfOptions,id:string)=>options.some(item=>item.id===id)
function candidates(p:Project,el:El):SetOfOptions{
  const id=el.type
  if(id.startsWith('app-')||id.startsWith('fix-'))return []
  // Native demo inputs do not update the booking. Upgrade them one way only.
  if(id==='date-picker')return dates
  if(id==='time-picker')return times
  if(id==='address-suggestions')return addresses
  if(id==='field'||id==='floating-label'||id==='text-field'){
    if(el.id==='address'||/배송지|주소/.test(el.label))return addresses
    if(el.id==='search'||/검색|찾기|찾아|찾는/.test(el.label))return keywords
    return text
  }
  if(has(main,id)||has(secondary,id)||has(withPrice,id)||has(submit,id)||has(favorites,id)){
    if(el.action==='cancel'||el.action==='reject'||el.id==='cancel'||el.id==='reject'||/취소|거절|삭제|해지/.test(el.label))return destructive
    if(has(favorites,id)||el.id==='save'||/좋아요|관심|찜|즐겨찾기/.test(el.label)&&el.action!=='navigate')return favorites
    if(el.action==='navigate'||id==='link')return [...secondary,...main]
    if(el.action==='approve')return [...main,...submit]
    const price=['book','pet'].includes(p.kind)&&(/구매|결제|주문|장바구니/.test(el.label)||el.action==='request')
    return [...main,...submit,...(price?withPrice:[])]
  }
  if(id==='pro-daynight')return choices(['toggle-switch','스위치 하나로 두 상태를 전환해요.'])
  if(id==='bottom-sheet'&&/시간|시각/.test(el.label))return times
  return groups.filter(group=>has(group,id)).flat()
}

// Keep the applied design in its normal slot so a click never swaps the
// card under the pointer with the previously applied design.
export function designChoices(p:Project,el:El):Option[]{
  const seen=new Set<string>()
  const linked=!!el.overlay||!['none','demo'].includes(el.action)
  const options=candidates(p,el).filter(({id})=>{
    if(seen.has(id))return false
    seen.add(id)
    if(id===el.type)return true
    if(linked&&(id==='hero'||id==='secondary-button'))return false
    if(el.action==='none'&&!el.overlay&&(id==='button'||id==='link'))return false
    if(id==='snackbar'&&!p.rules.reversible)return false
    return true
  })
  return options.some(o=>o.id!==el.type)?options:[]
}
