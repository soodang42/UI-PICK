// Train a standalone logistic classifier for possible cuts in Korean UI requests.
// Ground truth is the join position between independently sampled requests. Cuts
// inside one request (including lists and compound predicates) are negatives.
import {readFileSync,writeFileSync} from 'node:fs'
import {build} from 'esbuild'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
import {entries} from './model.ts'
const here=file=>new URL(file,import.meta.url)
const {outputFiles}=await build({entryPoints:[fileURLToPath(here('multi-features.ts'))],bundle:true,write:false,format:'esm'})
const {boundaryFeatures,scoreCut}=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].contents).toString('base64'))
const corpus=JSON.parse(readFileSync(here('utterances.json'),'utf8'))
const words=entries.map(e=>e.name)
assert.equal(words.length,Object.keys(corpus).length)
const samples=[
 '달력','예약일 선택','다음 달 날짜','한 주 달력','주간 시간표','생년월일 입력','날짜 고르기',
 '로딩 표시','진행률','대기 번호','남은 순서','처리 단계','전송 상황','업로드 진행바','로딩 스피너',
 '저장 완료 알림','상단 공지','오류 안내','신청 결과','잠깐 뜨는 메시지','취소 가능한 알림','복사 성공 문구',
 '취소 버튼','주문 단추','결제 버튼','저장 버튼','연타 방지 버튼','실행 버튼','새 글 쓰는 동그란 버튼',
 '아래 메뉴','하단 탭','왼쪽 메뉴','접히는 메뉴','탭 바','옆에서 꺼내는 메뉴',
 '필터 시트','공유 창','아래 선택창','하단 옵션','검색 시트','여러 조건 필터','선택한 금액 합계',
 '사진 격자','세로 리스트','좌우로 넘기는 썸네일','지도와 목록','상품 목록','가격 비교','두 칸 격자',
 '질문 답변','FAQ 펼치기','상세 정보','길 안내 카드','작은 프로필','뒤집는 낱말 카드','상세 보기'
]
const single=[
 '아래에서 시간과 요일을 골라서 넣어 줘','하단에 여러 개를 선택하고 적용해 줘','아래에서 여러 개 고르고 확인','사진이랑 설명을 한 카드에 붙여 줘',
 '준비가 끝나면 알려 줘','항목을 지우고 되돌릴 수 있게 해 줘','왼쪽은 실행하고 오른쪽 화살표는 방식을 바꿔 줘',
 '날짜를 정하고 시간을 선택해 줘','홈, 설정, 알림 메뉴를 바닥에 붙여 줘','날짜를 찍고 나서 몇 시인지 입력하기',
 '지도를 보면서 가게 목록을 눌러 볼래','메뉴에서 고른 것만 길어지고 나머지는 그대로','알림의 글씨만 키우고 색을 바꿔 줘',
 '제목을 누르면 답이 펼쳐지고 또 누르면 닫히게','저장 버튼을 누르면 안에서 원이 돌게','사진, 글, 아이콘을 하나로 묶어 줘',
 '이름을 입력하고 창에서 고르게','목록과 지도를 한 화면에 보여 줘','자리만 회색이고 사진이 오면 채워지게',
 '사진이랑 가격을 두 개씩 놓고 비교하기','달력에서 날짜와 시간을 골라 줘','화면을 이동하지 않고 전송 완료를 알려 줘',
 '순번과 앞사람 수를 보여 줘','답을 뒷면에 숨기고 누르면 뒤집어 줘','표지에는 제목과 사진만 크게 써 줘',
 '결제 버튼에서 화살표를 누르면 방법을 선택','질문 하나를 누르면 바로 밑에 답변','생일을 적고 잘못 적은 값을 표시해 줘',
 '날짜 선택 버튼을 눌렀을 때 달력에서 원하는 날을 찍게','결제 버튼의 문구를 바꾸고 폰트를 키워 줘',
 '요일을 가로로, 시간을 세로로 보여 줘','질문은 앞면, 답변은 뒷면에 표시해 줘','가격과 조건을 고르고 적용하기'
]
const cases=[
 ['저장과 취소 버튼','저장','취소 버튼'],['확인 및 취소 단추','확인','취소 단추'],
 ['결제 버튼을 누르면 결과를 알려줘','결제 버튼을 누르면','결과를 알려줘'],
 ['전송 버튼 누르면 로딩 표시를 보여줘','전송 버튼 누르면','로딩 표시를 보여줘']
]
const subjects=['수업','상품','예약','모임','신청','클래스','앨범','주문','뉴스','일정','입장','산책','결제','관람','배송','게시물']
const joins=['-',' - ','과 ','와 ','랑 ','이랑 ','하고 ',' 및 ', ', ', ', ', ' / ',' + ','·',' 그리고 ',' 또 ','도 넣고 ','을 만들고 ','도 붙이고 ','은 두고 ','도 보여 주고 ','을 띄우고 ','을 배치하고 ','이 필요하고 ','이 보이게 하고 ','가 있으면 좋겠고 ','도 넣어 줘. ','을 추가해 줘\n','을 빼고 ',' 대신 ',' 말고 ','도 넣어 주고, ','을 보여 주고 나서 ',' 부탁해요. 그리고 ','을 달고 ','을 보여 주며 ','도 표시하고 ','은 삭제하고 ',' 보여줘 ','도 해줘 ']
const ends=['',' 추가','도 같이 넣어 줘','까지 필요해요','을 보여 주세요',' 만들어줘',' 부탁해','도 달아 줘','과 다른 기능','도 빼줘','만 지워 줘','도 추천해 주세요']
const withVerb=['선택하고 ','고르고 ','펼치고 ','표시하고 ','담고 ','보여주고 ','넣고 ','띄우고 ','알려주고 ','고르게 하고 ']
const makeRand=start=>{let seed=start;return n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return Math.floor(seed/4294967296*n)}}
// Conjugate the existing training corpus as predicates. A new user's
// descriptions, history and development / evaluation packs are not read.
function connect(text){
 for(const [re,end] of [
   [/(?:주세?요|줘|줘요)$/,'주고'],[/싶어(?:요)?$/,'싶고'],[/좋겠어(?:요)?$/,'좋겠고'],
   [/게$/,'게 하고'],[/기$/,'기로 하고'],[/해(?:요)?$/,'하고'],
   [/어야[해돼]$/,'게 하고'],[/도록$/,'도록 하고']
 ])if(re.test(text))return text.replace(re,end)
 return text+'도 필요하고'
}
function data(test){
 const rand=makeRand(test?4321:105)
 const pick=arr=>arr[rand(arr.length)]
 const split=arr=>arr.filter((_,i)=>(i%6===5)===test)
 const phrases=words.flatMap(w=>split(corpus[w]))
 const nouns=[...split(words),...split(samples)]
 const intro=split(subjects)
 const one=split(single)
 const rows=new Map()
 function add(text,gaps=[]){
  const str=text.trimEnd()
  if(!rows.has(str))rows.set(str,gaps)
 }
 for(const phrase of [...phrases,...nouns,...one])add(phrase)
 for(const s of intro){
  for(const phrase of one)add(s+' 화면은 '+phrase)
  for(const [text,a,b] of split(cases))add(s+' '+text,[[s.length+1+a.length,s.length+1+text.length-b.length]])
  for(const n of nouns){
   const subject=s+' '+n
   add(subject+' 표시하고 싶어요')
   add(subject+' 추가하고 크기도 조금 크게')
   add(subject+'을 누르면 열리고 다시 누르면 닫히게')
   add(subject+'의 글씨랑 여백만 조절해 줘')
  }
 }
 for(const noun of nouns){
  for(const conj of ['과 ','와 ','랑 ','이랑 ','하고 ',' 및 ',', ','을 넣고 ','이 보이고 ',' 보여주고 ','을 보여 주고 ',' 올리고 ','을 고른 뒤 ','을 골라서 ']){
   const tail=pick(nouns)
   if(noun===tail)continue
   add(noun+conj+tail+'도 넣어줘',[[noun.length,noun.length+conj.length]])
  }
 }
 for(const topic of intro){
  for(const first of ['확인','제출','결제','저장','신청','등록']){
   const prefix=topic+' '+first
   add(prefix+'과 취소 버튼을 만들어 줘',[[prefix.length,prefix.length+1]])
   const click=prefix+' 버튼을 누르면'
   const rest=pick(['전송 성공 알림','저장 완료 메시지','진행 상황 표시','완료 토스트','처리 결과 안내','로딩 스피너'])
   add(click+' '+rest+'도 필요해요',[[click.length,click.length+1]])
   add(click+' 전송 중에는 중복으로 못 누르게 해줘')
  }
 }
 // Unlabelled menu choices, form fields and document fields are often
 // enumerated in one component. Include them both alone and between requests.
 const listed=[]
 for(const topic of intro){
  for(let j=0;j<22;j++){
   const list=(words,first=pick(['이랑 ','과 ','랑 ',', ']))=>pick(words)+first+pick(words)+', '+pick(words)
   listed.push(
    topic+' 앱은 '+list(['홈','안내','지도','소개','일정','검색','소식','내 정보','예약'])+' 메뉴를 아래쪽에 붙여 줘',
    topic+'을 누르면 '+list(['열기','즐겨찾기','저장하기','내보내기','초대하기','공유','리뷰 쓰기'])+' 중 하나를 선택하게',
    topic+'에 '+list(['이미지','아이콘','가격','내용','설명','사진','날짜','이름'])+' 같이 여러 정보를 한 카드에 묶어 줘'
   )
  }
 }
 for(const item of listed)add(item)
 for(let i=0;i<(test?650:3600);i++){
  const left=connect(pick(rand(7)?phrases:listed))
  const right=pick(rand(8)?phrases:listed)
  const sep=pick([', ',' ', ' ', ', ','요. '])
  add(left+sep+right,[[left.length,left.length+sep.length]])
 }
 for(let k=0;k<(test?1650:8500);k++){
  const count=2+rand(5)
  const compact=rand(6)===0
  const gaps=[]
  let text=rand(4)===0?pick(intro)+' 앱에 ':''
  function append(value){text+=compact?value.replace(/ /g,''):value}
  const natural=rand(3)===0
  for(let i=0;i<count;i++){
   if(i){
    const pos=text.length
    if(natural)append(pick(['. ',' 그리고 ','\n',' 그리고 ','; ',', ',' 추가로 ',' 또 ']))
    else append(rand(8)?pick(joins):' '+pick(withVerb))
    gaps.push([pos,text.length])
   }
   append(natural?pick(rand(5)?phrases:one):pick(nouns))
  }
  if(!natural)append(pick(ends))
  add(text,gaps)
 }
 if(!test){
  // Include conversational requests for two independently actionable controls.
  // Sample both a compact noun list and paired descriptions, including controls
  // at the beginning of a clause and descriptions with no UI label.
  const extra=JSON.parse(readFileSync(here('paraphrases.json'),'utf8'))
  const casual=entries.flatMap(({id})=>split(extra[id]))
  for(const t of casual)add(t)
  const short=casual.map(t=>t.replace(/(해요|어요|아요|예요|여요|돼요|요)$/,''))
  for(let i=0;i<5400;i++){
   const a=pick(i%2?nouns:short)
   const b=pick(i%3?casual:nouns)
   if(a===b)continue
   const sep=pick([', ', ' / ', ' 그리고 ', '이랑 ', '하고 ', '와 ', '랑 ', '과 ', '도 넣고 ', '도 추가하고 '])
   add(a+sep+b,[[a.length,a.length+sep.length]])
  }
 }
 return rows
}
function examples(rows){
 const counts=new Map()
 let total=0,yes=0
 for(const [text,gaps] of rows){
  for(const {start,end,x} of boundaryFeatures(text)){
   const key=x.join('')
   if(!counts.has(key))counts.set(key,{x,n:0,y:0})
   const batch=counts.get(key)
   const label=Number(gaps.some(([a,b])=>a<=start&&end<=b))
   batch.n++
   batch.y+=label
   total++
   yes+=label
  }
 }
 console.log({training:rows.size,candidates:total,positive:yes})
 return [...counts.values()]
}
// Full-batch Adam. The input is tiny, fixed-width and contains binary features.
function fit(batches){
 const d=batches[0].x.length
 const w=Array(d).fill(0),m=w.slice(),v=w.slice()
 for(let t=1;t<=220;t++){
  const g=w.map(x=>1.5*x)
  for(const {n,y,x} of batches){
   const error=n/(1+Math.exp(-scoreCut(x,w)))-y
   for(let i=0;i<d;i++)if(x[i])g[i]+=error
  }
  for(let i=0;i<d;i++){
   m[i]=.9*m[i]+.1*g[i]
   v[i]=.999*v[i]+.001*g[i]**2
   w[i]-=.15*(m[i]/(1-.9**t))/(Math.sqrt(v[i]/(1-.999**t))+1e-8)
  }
 }
 return w.map(x=>+x.toFixed(6))
}
function validate(rows,weights){
 const groups=Array.from({length:4},()=>({n:0,hard:0,all:0,learned:0}))
 let correct=0,expected=0,found=0
 for(const [text,gaps] of rows){
  const cuts=[...boundaryFeatures(text)]
  const group=groups[Math.min(3,gaps.length)]
  group.n++
  for(const [key,fn] of Object.entries({
    hard:c=>['break','also'].includes(c.kind),all:()=>true,learned:c=>scoreCut(c.x,weights)>=0
  })){
   const picked=cuts.filter(fn)
   const tp=gaps.filter(([a,b])=>picked.some(c=>a<=c.start&&c.end<=b)).length
   if(tp===gaps.length&&tp===picked.length)group[key]++
   if(key==='learned'){correct+=tp;expected+=gaps.length;found+=picked.length}
  }
 }
 console.table(groups)
 console.log({correct,expected,found,precision:correct/found,recall:correct/expected})
}
const train=data(false),weights=fit(examples(train))
if(process.argv.includes('--validate')){
 const held=data(true)
 for(const row of train.keys())held.delete(row)
 validate(held,weights)
}
const source='// Generated by learn-multi.mjs. Feature order is defined in multi-features.ts.\nexport const boundaryWeights='+JSON.stringify(weights)+'\n'
if(process.argv.includes('--write'))writeFileSync(here('multi-model.ts'),source)
if(process.argv.includes('--check'))assert.equal(readFileSync(here('multi-model.ts'),'utf8').replaceAll('\r\n','\n'),source)
