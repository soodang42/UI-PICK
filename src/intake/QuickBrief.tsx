import {useState} from 'react'
import {ArrowRight,Check,Plus,X} from 'lucide-react'
import './quick-brief.css'

const colors=[
 ['블루','#3565E5'],['네이비','#253451'],['민트','#148875'],['코랄','#E36352'],
 ['옐로','#F1B644'],['라벤더','#8971DE'],['로즈','#D45B89'],['차콜','#35383F']
]
const tones=['깔끔하게','포근하게','활기차게','차분하게','고급스럽게','귀엽게']
function priorities(text:string){
 if(/분리\s*(?:수거|배출)|재활용|쓰레기/.test(text))return ['사진으로 품목 찾기','배출 방법 검색','우리 동네 수거일 보기']
 if(/도감|식물|새소리|버섯|별자리|관찰/.test(text))return ['대상 알아보기','관찰 기록 남기기','도감 둘러보기']
 if(/카페|커피|음식|맛집|식당|베이커리/.test(text))return ['메뉴 둘러보기','주변 매장 찾기','바로 주문하기']
 if(/운동|헬스|러닝|공부|학습|습관|플래너/.test(text))return ['오늘의 목표 보기','바로 시작하기','기록 돌아보기']
 if(/쇼핑|패션|스토어|쇼핑몰/.test(text))return ['인기 상품 보기','내 취향 추천받기','상품 검색하기']
 if(/여행|관광|나들이/.test(text))return ['여행지 찾기','일정 짜기','지도 살펴보기']
 return ['바로 시작하기','목록 둘러보기','최근 작업 이어가기']
}

// Keep detailed briefs and explicit requests for automatic choices on the direct path.
export function quickQuestions(idea:string){
 const text=idea.trim()
 if(!text||text.length>60||/\n|알아서|맡길|맡기|맡겨|마음대로|질문\s*없이|대충\s*해|상관없/.test(text))return
 const core=text.replace(/(만들어|만들고|만들자|제작해|부탁해|디자인해|필요해|하고\s*싶).*/,'')
  .replace(/(?:모바일|아이폰|안드로이드|앱|어플리케이션|어플|웹사이트|웹페이지|홈페이지|사이트|웹|서비스|\b(?:app|website|web)\b)(?:을|를|으로|이|가|과|도)?/gi,' ')
  .replace(/[.,!?~]/g,'').trim()
 if(core.replace(/\s/g,'').length>14||core.split(/\s+/).length>=4||/남기|모아|기록하|할 수 있|하는|보여주|찍어|켜고|키고|고르는/.test(core))return
 const color=!/(?:색|컬러|팔레트|무채|흑백|모노톤|검정|검은|하얀|하양|빨강|빨간|주황|노랑|노란|연두|초록|녹색|민트|파랑|파란|하늘빛|보라|분홍|핑크|블랙|화이트|레드|오렌지|옐로|그린|블루|네이비|코랄|라벤더|로즈|차콜|베이지|아이보리|회색|그레이|#[\da-f]{3,8}|\b(?:red|blue|black|white|green|pink)\b)/i.test(text.replace(/검색|탐색/g,''))
 const mood=!/분위기|스타일|느낌|처럼|같은|감성|깔끔|심플|미니멀|차분|포근|따뜻|활기|통통|힙한|세련|고급|귀엽|귀여|귀욤|귀여운|아기자기|시크|조용|시원|모던|다크|레트로|편안|빈티지|발랄|파스텔|정갈|단순|직관|아늑|상큼|부드|우아|화려|밝은|어두운|사랑스|minimal|modern|cute|dark/i.test(text)
 const focus=!/첫\s*화면|메인|중심|우선|바로|기록|거래|예약|추천|주문|검색|찾기|배달|관리|타이머|일지|일기|탐색|비교|채팅|저장|지도|공유|측정|확인|작곡|연습|정리|계산|알림|만나는|판매|보관|조회|재생|교환|등록|작성|추적|분석|결제|촬영|편집|대화|매칭|체크|리뷰|인증|기능|일정/.test(text)
 if(color||mood||focus)return {color,mood,focus}
}
type Questions=NonNullable<ReturnType<typeof quickQuestions>>
export function QuickBrief({idea,ask,finish}:{idea:string,ask:Questions,finish:(details:string)=>void}){
 const [color,setColor]=useState(''),[tone,setTone]=useState(''),[focus,setFocus]=useState(''),[custom,setCustom]=useState('')
 const swatch=colors.find(([,hex])=>color===hex)
 const action=focus||custom.trim()
 const details=[color&&'대표색 '+(swatch?swatch[0]+' ':'')+color+' 중심으로 색상을 조화롭게 구성해 주세요.',
  tone&&'전체 분위기는 '+tone+' 표현해 주세요.',action&&'홈 화면에서 가장 중요한 일은 “'+action+'”입니다.'].filter(Boolean).join('\n')
 function choices(items:string[],value:string,set:(v:string)=>void){
  return <div className="qb-chips">{items.map(name=><button key={name} aria-pressed={value===name} onClick={()=>set(value===name?'':name)}>{name}</button>)}</div>
 }
 return <div className="qb">
  <p>원하는 것만 고르면 나머지는 AI가 정해요.</p>
  {ask.color&&<fieldset><legend>어떤 색을 주로 쓸까요?{color&&<button className="qb-reset" aria-label="대표색 선택 해제" onClick={()=>setColor('')}>{swatch?.[0]} {color}<X size={13}/></button>}</legend>
   <div className="qb-colors">{colors.map(([name,hex])=>
    <button key={name} aria-label={name} title={name} aria-pressed={hex===color} style={{backgroundColor:hex}} onClick={()=>setColor(color===hex?'':hex)}>
     {color===hex&&<Check size={18} strokeWidth={3}/>}</button>)}
    <label title="직접 선택" className={color&&!swatch?'custom':''} style={{backgroundColor:!swatch&&color||undefined}}>
     <Plus size={17}/><input aria-label="대표색 직접 선택" type="color" value={color||'#3565E5'} onChange={e=>setColor(e.target.value.toUpperCase())}/>
    </label>
   </div>
  </fieldset>}
  {ask.mood&&<fieldset><legend>어떤 분위기가 좋으세요?</legend>{choices(tones,tone,setTone)}</fieldset>}
  {ask.focus&&<fieldset><legend>홈에서 가장 먼저 무엇을 하고 싶으세요?</legend>
   {choices(priorities(idea),focus,v=>{setFocus(v);setCustom('')})}
   <input className="qb-own" aria-label="첫 화면 기능 직접 입력" placeholder="원하는 기능 직접 적기" value={custom} onChange={e=>{setFocus('');setCustom(e.target.value)}}/>
  </fieldset>}
  <div className="qb-actions">
    <button className="btn" onClick={()=>finish('')}>AI에게 맡기기</button>
    <button className="btn primary" disabled={!details} onClick={()=>finish(details)}>선택 반영하기 <ArrowRight size={16}/></button>
  </div>
 </div>
}
