import {briefReview} from '../src/composed/briefReview'
import {toHsl} from '../src/composed/colors'
import {strict as assert} from 'node:assert'
import {test} from 'node:test'
import {localComposition} from '../src/composed/local'
import {validComposition} from '../src/composed/schema'
import {carry,devicePlan,finish,isPlan,isReview,matches,mixDesign,parseMix,snapshot,type StudioPlan,type Tool} from '../src/composed/guide'

// Human-authored plans isolate the engine from provider accuracy and cost.
import {cases} from './fixtures/guide'
function plan([purpose,subject,required,excluded]:typeof cases[number]):StudioPlan{
 return {purpose,subject,required,excluded,style:'파란색 고딕',audience:'대학생',examples:['가','나','다'],details:[],unsupported:[]}
}
test('ten approved plans, nine drafts each',()=>{
 let hits=0
 for(const [n,row] of cases.entries()){
  const p=plan(row),text=p.purpose
  const raw=localComposition(text,'app',9)
  if(raw.variants.every(v=>{
   const card=snapshot(v,0)
   return p.required.every(k=>card.tools.includes(k))&&p.excluded.every(k=>!card.tools.includes(k))&&(p.required[0]!=='seats'||card.home[0]==='seats')
  }))hits++
  if(n<3)assert.equal(new Set(raw.variants.map(v=>v.title)).size,9)
  if(n<3)for(const v of raw.variants){
   assert.equal(snapshot(v,0).home[0],'seats')
   assert.ok(!snapshot(v,0).tools.includes('timer'))
  }
  assert.ok(isPlan(devicePlan(text)),text)
  assert.ok(isPlan(p))
  const d=localComposition(text,'app',9,p)
  assert.equal(finish(text,p,d).count,0)
  assert.ok(validComposition({origin:'local',design:d,index:0}))
  for(const v of d.variants){
   assert.ok(matches(v,p))
   assert.equal(v.font,'sans')
   // Blended homes keep to the family of the colour asked for.
   const [hue,sat]=toHsl(v.accent);assert.ok(hue>205&&hue<235&&sat>.4,v.accent)
  }
 }
 assert.equal(hits,cases.length)
 console.log('Required/excluded checks, device',hits,'/10, human plans 10/10')
})
test('every named colour reaches the drafts',()=>{
 for(const [name,from,to] of [['분홍색',310,350],['핑크색',310,350],['주황색',10,40],['하늘색',200,235],['연두색',90,160],['청록색',160,190]] as const)for(const v of localComposition(name+' 가계부','app',9,devicePlan(name+' 가계부')).variants.slice(0,3)){
  const hue=toHsl(v.accent)[0];assert.ok(hue>=from&&hue<=to,name+' '+v.accent)
 }
})
test('negative clauses stay in their sentence and explicit limits survive',()=>{
 for(const text of ['운동 횟수와 진행률만 표시해. 시간은 재지 마','횟수와 진행률만 보여줘! 타이머는 생략해']){
  const p=devicePlan(text)
  assert.deepEqual(p.required,['counter','progress'])
  assert.ok(p.excluded.includes('timer'))
  for(const v of localComposition(text,'app',9).variants)assert.deepEqual(snapshot(v,0).tools.sort(),['counter','progress'])
 }
 const p=devicePlan('지도를 검색하고 목록에 저장해 줘. 광고는 빼 줘')
 assert.ok(p.required.includes('list'))
 for(const font of ['serif','sans','mono']){
  const text='책 목록을 기록해. 서체는 '+font+'로 해 줘'
  const p=devicePlan(text)
  for(const v of localComposition(text,'app',9,p).variants)assert.equal(v.font,font)
 }
 const team=localComposition('회원 명단과 참석률을 보여 줘. 초대는 제외해','app',9)
 for(const v of team.variants){
  const blocks=v.pages.flatMap(page=>page.blocks)
  assert.ok(blocks.some(b=>b.kind==='stats'&&b.label==='참석률'&&b.items.some(s=>s.includes('%'))))
  assert.ok(blocks.some(b=>b.kind==='people'))
  assert.ok(!blocks.some(b=>b.kind==='invite'))
 }
})
test('replace only a failed draft, never add an excluded tool',()=>{
 const p=plan(cases[3]),text=p.purpose
 const d=localComposition(text,'app',9,p)
 d.variants[3].pages[0].blocks.push({kind:'chat',span:'full',label:'대화',items:[]})
 const out=finish(text,p,d)
 assert.equal(out.count,1)
 assert.ok(out.design.variants.every(v=>matches(v,p)))
 assert.equal(out.design.variants[0],d.variants[0])
 const notes=d.variants.map((_,i)=>({slot:i+1,reason:'투표로 일정을 결정해요.',promote:'keep' as const}))
 assert.ok(!isReview({best:2,notes:[{...notes[0],promote:'chat'},...notes.slice(1)]},p))
 const reviewed=finish(text,p,out.design,{best:2,notes:[{...notes[0],promote:'vote'},...notes.slice(1)]})
 assert.equal(reviewed.count,1)
 assert.ok(snapshot(reviewed.design.variants[0],0).home.includes('vote'))
 assert.equal(reviewed.best,1)
})
test('requested details reach the rows of every draft',()=>{
 const d=(name:string,values:string[],badge=false)=>({name,values,badge})
 const base={style:'',audience:'일반 사용자',excluded:[],unsupported:[]}
 const plans:StudioPlan[]=[
  {...base,purpose:'노트북 비교',subject:'노트북',required:['cards','list'],examples:['울트라 14','라이트 15','프로 16'],details:[d('가격',['129만 원','99만 원','210만 원']),d('무게',['1.2kg','1.5kg','1.9kg'])]},
  {...base,purpose:'회비 납부 확인',subject:'회비',required:['list','choice'],examples:['김다은','이우진','박지윤'],details:[d('납부 여부',['납부','미납','납부'],true)]},
  {...base,purpose:'좌석과 요금 확인',subject:'스터디 카페',required:['seats','list'],examples:['1시간권','3시간권','종일권'],details:[d('요금',['2,000원','5,000원','12,000원'])]},
  {...base,purpose:'업무 확인',subject:'업무',required:['calendar','search'],examples:['기획안','견적서','회의록'],details:[d('담당자',['담당 지윤','담당 우진','담당 다은']),d('마감일',['내일 마감','3일 뒤 마감','다음 주 마감']),d('상태',['진행 중','대기','완료'],true)]}
 ]
 for(const p of plans){
  assert.ok(isPlan(p),p.subject)
  const design=localComposition(p.purpose,'app',9,p)
  const out=finish(p.purpose,p,design)
  assert.equal(out.count,0,p.subject)
  assert.ok(validComposition({origin:'local',design:out.design,index:0}))
  assert.equal(new Set(out.design.variants.map(v=>v.title)).size,9)
  // Parts alone are not enough: a list without the details is rejected.
  const bare=structuredClone(out.design.variants[0])
  for(const page of bare.pages)for(const b of page.blocks)b.items=b.items.map(s=>s.split('|')[0])
  assert.ok(!matches(bare,p),p.subject)
 }
 assert.ok(!isPlan({...plans[0],required:['chart']}))
 assert.ok(!isPlan({...plans[0],details:[...plans[0].details,d('무게',['1','2','3'])]}))
 assert.ok(!isPlan({...plans[3],details:plans[3].details.map(x=>({...x,badge:true}))}))
 assert.deepEqual(carry({...plans[0],required:['chart']}).required,['chart','list'])
})
test('the device plan names the details it read',()=>{
 const dues=devicePlan('동아리 회비를 누가 냈는지 보고 싶어.')
 assert.deepEqual(dues.details.map(d=>[d.name,d.badge]),[['납부 여부',true]])
 const room=devicePlan('회의실이 비었는지, 몇 분 뒤에 끝나는지 보고 싶어.')
 assert.deepEqual(room.details.map(d=>d.name),['남은 시간','사용 여부'])
 for(const p of [dues,room]){assert.ok(isPlan(p));assert.equal(finish(p.purpose,p,localComposition(p.purpose,'app',9,p)).design.variants.length,9)}
})
test('2+5+7 keeps base actions and original drafts',()=>{
 const d=localComposition(cases[1][0],'app',9,plan(cases[1]))
 const parsed=parseMix('2번 시안의 좌석 배치도는 유지하고, 5번 시안의 하단 메뉴랑 7번 시안의 색상을 적용해 줘.',9)
 assert.deepEqual(parsed,{base:1,menu:4,palette:6})
 const mixed=mixDesign(d,{base:1,menu:4,palette:6})
 assert.equal(d.variants.length,9)
 assert.ok(validComposition({origin:'local',design:mixed,index:9}))
 const v=mixed.variants[9]
 assert.equal(v.pages,d.variants[1].pages)
 assert.equal(v.accent,d.variants[6].accent)
 assert.equal(v.suggestedDock,d.variants[4].suggestedDock)
})

test('a document heading and internal reservation check do not define the app',()=>{
 const brief='HS 프로젝트학기제 / 앱 기획서\n포링 PORING\n포토카드와 굿즈를 교환하는 앱. 행사 현장 및 온라인 등록, 1:1과 3인 순환 교환, 채팅.\n구현 계획\n서버는 중복 예약을 검사한다. 배송 조회는 후속 개발 범위다.'
 const approved=devicePlan(brief)
 assert.ok(isPlan(approved))
 assert.ok(!approved.required.includes('calendar'))
 for(const plan of [undefined,approved]){
  const draft=localComposition(brief,'app',3,plan)
  assert.equal(draft.name,'포링')
  assert.equal(new Set(draft.variants.map(v=>v.title)).size,3)
  for(const variant of draft.variants){
   assert.ok(!snapshot(variant,0).tools.includes('calendar'))
   assert.ok(variant.pages.some(page=>page.blocks.some(block=>block.label==='3인 순환 교환')))
   assert.ok(variant.pages.some(page=>page.name==='등록'))
  }
  if(plan)assert.deepEqual(finish(brief,plan,draft).design,draft)
 }
 const booking=localComposition('미용실 앱 기획서\n주요 기능\n날짜와 시간을 골라 미용실을 예약해요.\n구현 계획\n서버에서 예약 중복과 결제를 검사한다.')
 assert.ok(booking.variants.every(v=>snapshot(v,0).tools.includes('calendar')))
})

test('structural document analysis works across domains and keeps scope exclusions',()=>{
 const cases=[
  {
   text:`책갈피 앱 기획서
1. 기획 배경
경쟁 서비스는 좌석 예약과 실시간 채팅으로 수익을 낸다.
2. 서비스 목적
읽은 책을 기록하고 다시 찾아보는 개인 독서 기록 앱.
3. 주요 기능
책 목록과 제목 검색, 독서 메모 입력.
4. 향후 계획
미용실 예약
5. 기술 스택
DB에 약속과 배송 상태를 저장한다.
6. 디자인 방향
차분한 보라색`, name:'책갈피', expected:['search','field'], absent:['calendar','chat'],
  },
  {
   text:`동네마당 서비스 기획서
서비스 목적: 이웃이 동네 소식과 게시글을 찾아보고 의견을 나누는 앱.
사용자 흐름: 게시글 목록을 검색하고 메시지로 대화한다.
경쟁사 분석
공연 티켓을 날짜별로 예약하는 서비스.
구현 범위
게시글 목록과 검색, 채팅.
제외 범위
좌석 배치도`, name:'동네마당', expected:['search','chat'], absent:['calendar','seats'],
  },
  {
   text:`손길 앱 기획서
서비스 목적: 손님이 미용실 예약을 잡는다.
홈 화면: 날짜와 시간을 골라 예약하기.
MVP
미용실 예약과 내 예약 목록.
후속 개발
게임 점수 통계와 음악 재생.`, name:'손길', expected:['calendar'], absent:['audio','stats'],
  },
 ]
 for(const {text,name,expected,absent} of cases){
  const plan=devicePlan(text)
  assert.ok(isPlan(plan),name)
  for(const kind of expected)assert.ok(plan.required.includes(kind as Tool),name+' '+kind)
  for(const kind of absent)assert.ok(!plan.required.includes(kind as Tool),name+' '+kind)
  const draft=localComposition(text)
  assert.equal(draft.name,name)
  assert.equal(new Set(draft.variants.map(v=>v.title)).size,3,name)
  for(const variant of draft.variants){
   const {tools}=snapshot(variant,0)
   if(name==='손길'){
    assert.ok(tools.includes('calendar'))
    assert.ok(variant.pages.flatMap(page=>page.blocks).some(block=>block.items.some(item=>item.includes('커트'))))
   }
   for(const kind of absent)assert.ok(!tools.includes(kind as Tool),name+' rendered '+kind)
  }
 }
})

test('document review identifies independent services, concrete conflicts and missing purpose',()=>{
 const mixed=`# 책장 앱 기획서
Ⅰ. 서비스 목적
읽은 책을 기록한다.
② 주요 기능
책 제목 검색과 채팅을 제공한다.
## 제외 범위
채팅.
## 후속 개발
결제를 개발한다.
# 동네길 앱 기획서
서비스 목적: 지도에서 가까운 산책로를 찾는다.
MVP: 산책로 지도와 검색.`
 const sources=briefReview('',[{name:'통합안.txt',text:mixed}])
 assert.deepEqual(sources.map(item=>item.label),['책장','동네길'])
 assert.deepEqual(sources[0].conflicts,['chat'])
 assert.deepEqual(sources[1].conflicts,[])
 assert.ok(!sources[0].input.includes('동네길'))
 assert.ok(briefReview('',[{name:'기술.txt',text:'상자 앱 기획서\n기술 스택\nReact\n구현 계획\n서버에서 결제 데이터를 저장한다.'}])[0].missingPurpose)
 const future=briefReview('',[{name:'범위.txt',text:'책장 앱 기획서\n목적: 책 목록을 보고 채팅한다.\n후속 개발\n채팅 알림을 추가한다.'}])
 assert.deepEqual(future[0].conflicts,[])
})

test('long mixed-format plans keep competitor references and repeated page headers out of the MVP',()=>{
 const header='산책길 서비스 기획서'
 const notes=Array.from({length:180},(_,i)=>'경쟁사 사례 '+i+' — 판매, 예약, 채팅 및 음악 재생.').join('\n')
 const text=header+'\nⅠ. 시장 조사\n'+notes+'\n'+header+'\n② 서비스 목적: 지도에서 산책로를 찾습니다.\n3) MVP\n지도와 장소 검색.\n향후 계획\n채팅과 결제를 추가합니다.'
 const sources=briefReview('',[{name:'장문.md',text}])
 assert.equal(sources.length,1)
 assert.deepEqual(sources[0].conflicts,[])
 const plan=devicePlan(text)
 assert.ok(plan.required.includes('map'))
 assert.ok(plan.required.includes('search'))
 assert.ok(!plan.required.includes('calendar'))
 assert.ok(!plan.required.includes('chat'))
 assert.ok(!plan.required.includes('audio'))
})

test('review distinguishes an excluded app feature from an exception in one workflow',()=>{
 const text=`교환장 앱 기획서
서비스 목적: 행사에서 굿즈를 교환한다.
주요 기능
굿즈를 등록하고, 지도에서 만날 곳을 확인하고, 채팅한다.
현장 등록 전에 위치를 인증하고, 온라인 등록에서는 위치 인증과 지도 표시를 생략한다.
교환 완료 상태와 관심 행사 현황을 보여 준다.
이번 시안에는 결제·정산을 넣지 않는다. QR 인증은 교환 완료의 필수 단계에서 제외한다.`
 const read=(input:string)=>briefReview('',[{name:'교환장.txt',text:input}])[0].conflicts
 assert.deepEqual(read(text),[])
 assert.deepEqual(read(text+'\n제외 범위\n지도와 채팅'),['map','chat'])
})
