import {useState} from 'react'
import {ArrowRight,Check,PencilLine,Plus,X} from 'lucide-react'
import './quick-brief.css'

const colors=[
 ['블루','#3565E5'],['네이비','#253451'],['민트','#148875'],['코랄','#E36352'],
 ['옐로','#F1B644'],['라벤더','#8971DE'],['로즈','#D45B89'],['차콜','#35383F']
]
const tones=['깔끔하게','포근하게','활기차게','차분하게','고급스럽게','귀엽게']
const artStyles=['실사 사진','일러스트','3D 그래픽','이미지 없이']
function priorities(text:string){
 if(/분리\s*(?:수거|배출)|재활용|쓰레기/.test(text))return ['사진으로 품목 찾기','배출 방법 검색','우리 동네 수거일 보기']
 if(/도감|식물|새소리|버섯|별자리|관찰/.test(text))return ['대상 알아보기','관찰 기록 남기기','도감 둘러보기']
 if(/카페|커피|음식|맛집|식당|베이커리/.test(text))return ['메뉴 둘러보기','주변 매장 찾기','바로 주문하기']
 if(/운동|헬스|러닝|공부|학습|습관|플래너/.test(text))return ['오늘의 목표 보기','바로 시작하기','기록 돌아보기']
 if(/쇼핑|패션|스토어|쇼핑몰/.test(text))return ['인기 상품 보기','내 취향 추천받기','상품 검색하기']
 if(/여행|관광|나들이/.test(text))return ['여행지 찾기','일정 짜기','지도 살펴보기']
 return ['바로 시작하기','목록 둘러보기','최근 작업 이어가기']
}

// Run locally. Length and formatting tell us nothing about which choices are settled.
export function quickQuestions(idea:string){
 const text=idea.normalize('NFKC').trim().replace(/\s+/g,' ')
 if(!text||/맡길|맡기|맡겨|마음대로|질문 ?(?:없이|생략|하지 ?마)|대충 ?해|상관 ?없|정한 ?(?:게|건|거|것이) ?없|(?:나머지|전부|모두|디자인)[는은를을]? ?(?:AI가? ?)?(?:정해|골라|추천해|자동)|\byou (?:decide|choose)\b/i.test(text))return
 // “알아서 정리해 주는 앱” describes the product, not a design hand-off.
 if(/알아서(?![^.!?]{0,24}(?:해 ?주는|하는|되는) ?(?:앱|웹|서비스))/.test(text))return
 // A colour can be data in the service, such as the colour recorded for a
 // collected object. Do not silently interpret that as a choice of palette.
 const paletteText=text.replace(/검색|탐색|음색|모색|이색|특색/g,'')
  .replace(/(?:색상?|색깔|컬러)(?:과|이나|,|별|별로|에 따라) ?(?:모양|크기|형태|질감|소재|분류|구분|정리|찾|비교|나누|기록|수집)/g,'')
  .replace(/(?:색상?|색깔|컬러)(?:을|를)? ?(?:기록|채집|수집|인식|측정|추출|구분|분류|판별|비교|저장|분석|감지)/g,'')
 const color=!/(?:색|컬러|팔레트|무채|흑백|모노톤|검정|검은|하얀|하양|빨강|빨간|주황|노랑|노란|연두|초록|민트|파랑|파란|하늘빛|보라|분홍|핑크|블랙|화이트|레드|오렌지|옐로|그린|블루|네이비|코랄|라벤더|로즈|차콜|베이지|아이보리|그레이|파스텔|#[\da-f]{3,8}|(?:rgb|hsl)a?\(|\b(?:red|blue|black|white|green|pink|navy|yellow|orange|purple|teal|palette|colou?rs?)\b)/i.test(paletteText)
 const mood=!/분위기|스타일|느낌|처럼|같은|감성|깔끔|심플|미니멀|차분|포근|따뜻|활기|통통|힙한|세련|고급|귀엽|귀여|귀욤|귀여운|아기자기|시크|조용|시원|모던|다크|레트로|편안|빈티지|발랄|파스텔|정갈|단순|직관|아늑|상큼|부드|우아|화려|밝은|어두운|사랑스|minimal|modern|cute|dark/i.test(text)
  && !/참고|레퍼런스|참조|닮은|비슷|풍으로|감각적|담백|산뜻|절제된|힙하게|디자인 ?[:=]|reference|inspired by|style of|similar to|like (?:the )?\w+/i.test(text)
 // A list of independent tasks does not tell us which one should lead.
 const activities=[/검색|찾기|탐색|찾아/,/예약|주문|결제/,/기록|찍어|촬영|녹음|저장/,/채팅|대화|매칭/,/편집|제작|작곡|잘라|조합/,/공유|선물|전송/,/시간표|도착|일정/,/교환|거래/]
 const prioritize=activities.filter(re=>re.test(text)).length>=3
  && !/첫 ?(?:화면|동작|행동)|홈(?: ?화면|에|은|에서)|메인 ?화면|우선|먼저|열자마자|켜자마자|들어가면|가장 중요|home ?screen|first action/i.test(text)
 const focus=prioritize||!/첫 ?(?:화면|동작|작업|행동)|처음(?:에|으로| 들어)|홈(?: ?화면|에|은|에서)|메인 ?화면|우선|먼저|열자마자|켜자마자|들어가면|바로|기록|거래|예약|주문|검색|찾기|배달|관리|타이머|일지|일기|탐색|비교|채팅|저장|지도|공유|측정|확인|작곡|연습|정리|계산|알림|만나는|판매|보관|조회|재생|교환|등록|작성|추적|분석|결제|촬영|편집|대화|매칭|체크|리뷰|인증|일정|찍어|추천받|시작하기|home ?screen|first action/i.test(text)
 // A photo can be part of the task (e.g. uploading one) without specifying
 // how the app itself should look.
 const art=!/실사|일러스트|삽화|수채화|수묵화|유화|드로잉|펜화|선화|픽셀 ?아트|사진풍|포토리얼|(?:실제|실물|필름) ?사진|[23]D ?(?:그래픽|렌더|그림|캐릭터|이미지)|illustration|photoreal|no (?:images|photos)|watercolou?r/i.test(text)
  && !/(?:이미지|사진|그림|그래픽|비주얼)(?:은|는|을|를|도|이|가|으로|로)? ?(?:없|빼|생략|쓰지|넣지|위주|스타일|느낌|중심|기반|가득|크게|사용|꾸며|넣어|채워|강조|원해|배경|말고|그려)|(?:텍스트|타이포|글자|아이콘) ?(?:만|위주)/.test(text)
 if(color||mood||focus||art)return {color,mood,focus,art}
}
type Questions=NonNullable<ReturnType<typeof quickQuestions>>
type Field=keyof Questions
type Answer={value:string,typed:boolean}
const fields={
 color:['대표 색상','대표색 직접 입력','색 이름 또는 코드'],
 mood:['디자인 분위기','참고 디자인이나 분위기 직접 입력','참고할 앱이나 느낌'],
 focus:['홈에서 먼저 할 일','첫 화면 기능 직접 입력','원하는 기능'],
 art:['이미지 스타일','이미지 스타일 직접 입력','원하는 표현 방식']
} as const

export function QuickBrief({idea,ask,finish}:{idea:string,ask:Questions,finish:(details:string)=>void}){
 const [answers,setAnswers]=useState<Partial<Record<Field,Answer>>>({})
 const value=(key:Field)=>answers[key]?.value.trim()||''
 const color=value('color'),tone=value('mood'),focus=value('focus'),art=value('art')
 const swatch=colors.find(([,hex])=>color===hex)
 const picked=/^#[a-f\d]{6}$/i.test(color)
 const details=[color&&'대표색 '+(swatch?swatch[0]+' ':'')+color+' 중심으로 색상을 조화롭게 구성해 주세요.',
  tone&&'디자인의 참고 대상이나 분위기는 “'+tone+'”입니다.',
  focus&&'홈 화면에서 가장 중요한 일은 “'+focus+'”입니다.',
  art&&'이미지 스타일은 “'+art+'”입니다.'].filter(Boolean).join('\n')

 function question(key:Field,items:string[]=[]){
  if(!ask[key])return null
  const [title,label,hint]=fields[key]
  const answer=answers[key]
  const inputId='qb-'+key
  const write=(text:string,typed=false)=>setAnswers(prev=>({...prev,[key]:{value:text,typed}}))
  const select=(text:string)=>write(value(key)===text?'':text)
  return <fieldset aria-labelledby={inputId+'-title'}>
   <div className="qb-row">
    <label id={inputId+'-title'} htmlFor={inputId}>{title}</label>
    <div className="qb-entry">
     <PencilLine size={13} aria-hidden="true"/>
     <input id={inputId} aria-label={label} placeholder={hint} autoComplete="off"
      value={answer?.typed?answer.value:''} onChange={e=>write(e.target.value,true)}/>
     {answer?.typed&&answer.value&&<button type="button" aria-label={title+' 입력 지우기'} onClick={()=>write('')}><X size={14}/></button>}
    </div>
   </div>
   {key==='color'?<div className="qb-colors">
    {colors.map(([name,hex])=><button type="button" key={name} aria-label={name} title={name}
     aria-pressed={color===hex} style={{backgroundColor:hex}} onClick={()=>select(hex)}>
      {color===hex&&<Check size={17} strokeWidth={3}/>}</button>)}
    <label title="색상표에서 선택" className={picked&&!swatch?'custom':''}
     style={{backgroundColor:picked&&!swatch?color:undefined}}>
     <Plus size={18}/><input aria-label="대표색 직접 선택" type="color" value={picked?color:'#3565E5'}
      onChange={e=>write(e.target.value.toUpperCase(),true)}/>
    </label>
   </div>:<div className={'qb-chips qb-'+key}>
     {items.map(name=><button type="button" key={name} aria-pressed={value(key)===name}
      onClick={()=>select(name)}>{name}</button>)}
   </div>}
  </fieldset>
 }

 return <form className="qb" onSubmit={e=>{e.preventDefault();if(details)finish(details)}}>
  <p>고르거나 직접 적어 주세요. 나머지는 AI가 정해요.</p>
  {question('color')}
  {question('mood',tones)}
  {question('focus',priorities(idea))}
  {question('art',artStyles)}
  <div className="qb-actions">
   <button type="button" className={details?'btn':'btn primary'} onClick={()=>finish('')}>없어요, AI에 맡길게요</button>
   <button type="submit" className={details?'btn primary':'btn'} disabled={!details}>선택 반영하기 <ArrowRight size={16}/></button>
  </div>
 </form>
}
