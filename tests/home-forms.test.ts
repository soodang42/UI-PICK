import test from 'node:test'
import assert from 'node:assert/strict'
import {localComposition} from '../src/composed/local'
import {devicePlan,matches,finish} from '../src/composed/guide'
import {formNames,shapeOf} from '../src/composed/homeForms'
import {validPart} from '../src/composed/blend'
import type {Kind} from '../src/composed/schema'
import homes from '../src/composed/blend-homes.json'

const nouns='염색약,와인,향수,도서관,박물관,반찬,도시락,캠핑용품,장난감,가방,펜션,지하철,날씨,명상,텃밭,새 관찰,조개,우표,술집,동물병원,빨래방,주유소,온실,별자리,사물함,연습실,카약,세탁,녹음,산책,팟캐스트,LP 음반 감상,재즈 음악,클래식 음악,인디 음악,수면 음악,영화,드라마,주차장,길,버스,카페,문서 스캔,분리수거,커피,봉사활동,분실물,도자기,식권,택배 조회,음식,옷,꽃'.split(',')
const asks=['중고 거래 앱','나눔 커뮤니티 앱','길찾기 앱','택배 조회 앱','커피 원두 쇼핑몰 앱','디저트 카페 주문 앱','온라인 강의 앱','공예 클래스 앱','플레이리스트 앱','문서 스캔 앱','명상 음악 앱','수면 소리 앱','잠잘 때 듣는 음악 앱','휴식 음악 앱','노래 앱','뜨개질 기록 앱',...nouns.flatMap(n=>['앱','예약 앱','기록 앱','쇼핑몰 앱','추천 앱','찾기 앱'].map(e=>n+' '+e))]
const drafts=asks.map(ask=>({ask,plan:devicePlan(ask)})).map(d=>({...d,design:localComposition(d.ask,'app',3,d.plan)}))
// Apps made for one tool.
const tools:[string,Kind][]=[['좌석 예약 앱','seats'],['독서실 좌석 앱','seats'],['카페 빈자리 찾기 앱','seats'],['영화관 좌석 배치도 앱','seats'],['점심 메뉴 투표 앱','vote'],['여행지 투표 앱','vote'],['반장 선거 투표 앱','vote'],['회의 날짜 투표 앱','vote'],['타이머 앱','timer'],['요리 타이머 앱','timer'],['수면 타이머 앱','timer'],['스톱워치 앱','timer'],['카메라 앱','camera'],['음식 사진 카메라 앱','photo'],['영수증 카메라 앱','camera'],['사진 편집 앱','photo'],['사진 보정 필터 앱','photo'],['사진 꾸미기 앱','photo']]
const formOf=(v:(typeof drafts)[number]['design']['variants'][number])=>v.pages[0].blocks.find(b=>b.part?.form)?.part?.form

test('every added home comes out for some request, in its own shape and colours',()=>{
 const seen=new Set<string>(),forms=new Set<string>()
 for(const {design} of [...drafts,...tools.map(([ask])=>({design:localComposition(ask,'app',3,devicePlan(ask))}))])for(const v of design.variants){const form=formOf(v);if(!form)continue;forms.add(form);homes.filter(h=>h.theme.bg===v.bg&&h.theme.accent===v.accent).forEach(h=>seen.add(h.screen))}
 assert.deepEqual(formNames.filter(f=>!forms.has(f)),[])
 // 46 homes share 44 shapes: the three tide homes are one shape in three colours.
 assert.ok(homes.filter(h=>/^sj-tide-0[123]$/.test(h.screen)).every(h=>seen.has(h.screen)))
})
test('three drafts never repeat a shape, and the same request gives the same drafts',()=>{
 for(const {ask,plan,design} of drafts){const used=design.variants.map(formOf).filter(Boolean);assert.equal(new Set(used).size,used.length,ask)
  if(ask.length<7)assert.deepEqual(localComposition(ask,'app',3,plan),design,ask)}
})
test('a home opened on its rows keeps every tool asked for and nothing else',()=>{
 for(const {ask,plan,design} of drafts)for(const v of design.variants)if(v.pages[0].blocks.some(b=>b.part?.view==='browse'))assert.ok(matches(v,plan),ask)
})
test('shapes meant for one kind of app stay there',()=>{
 for(const {ask,design} of drafts)for(const v of design.variants)for(const b of v.pages[0].blocks){const form=b.part?.form;if(!form)continue
  assert.ok(shapeOf(form).of.includes(b.part!.view),ask+' '+form)
  if(form==='seek')assert.ok(!v.pages[0].blocks.some(x=>x.part?.view==='find'),ask)}
 const first=(ask:string)=>formOf(finish(ask,devicePlan(ask),localComposition(ask,'app',3,devicePlan(ask))).design.variants[0])
 assert.deepEqual(['녹음 앱','온실 관리 앱','사물함 예약 앱','연습실 예약 앱','산책 기록 앱','분리수거 안내 앱','봉사활동 모집 앱','분실물 찾기 앱'].map(first),['recorder','zones','lockers','floor','trail','tints','cause','seek'])
})
test('an app made for one tool opens on it, three ways, with nothing missing or added',()=>{
 for(const [ask,kind] of tools){const plan=devicePlan(ask),{variants}=finish(ask,plan,localComposition(ask,'app',3,plan)).design,parts=variants.map(v=>v.pages[0].blocks.find(b=>b.part?.view==='tool'))
  assert.ok(parts.every(b=>b&&(b.kind===kind||kind==='camera'&&b.kind==='photo')),ask);assert.equal(new Set(parts.map(b=>b!.part!.form)).size,3,ask)
  assert.ok(variants.every(v=>matches(v,plan)),ask);assert.equal(new Set(variants.map(v=>v.title)).size,3,ask)
  for(const v of variants){const names=v.pages.map(p=>p.name);assert.equal(new Set(names).size,names.length,ask);for(const b of v.pages.flatMap(p=>p.blocks))if(b.kind==='button')assert.ok(names.includes(b.items[0]),ask+' '+b.items[0])}}
 // A call, a study room and a shop are not made for the tool.
 for(const ask of ['화상 스터디 앱','영상 통화 앱','중고 카메라 거래 앱','집중 타이머 앱','사진 일기 앱','친구랑 캠 켜놓고 공부하는 앱을 만들고 싶어. 타이머, 채팅방, 친구 초대, 공부 통계가 필요해.','한정판 중고 카메라를 비교한 뒤 최고가를 보면서 직접 입찰하게 해줘.','집에 두고 온 반려견의 소식을 가상 카메라로 보고 움직인 순간을 저장해요.'])assert.ok(localComposition(ask,'app',3,devicePlan(ask)).variants.every(v=>!v.pages[0].blocks.some(b=>b.part?.view==='tool')),ask)
 // A review that wants another tool first does not bring back the plain home.
 const ask='점심 메뉴 투표 앱',plan=devicePlan(ask),draft=localComposition(ask,'app',3,plan),notes=[0,1,2].map(()=>({promote:'field',reason:'기록부터 봐요'}))
 assert.ok(finish(ask,plan,draft,{best:1,notes} as any).design.variants.every(v=>v.pages[0].blocks.some(b=>b.part?.view==='tool')))
})
test('an unknown shape is refused',()=>{
 assert.ok(validPart({view:'browse',form:'snap'},'list'))
 assert.ok(validPart({view:'tool',form:'ballot'},'vote'));assert.ok(!validPart({view:'tool',form:'ballot'},'timer'));assert.ok(!validPart({view:'tool'},'vote'))
 assert.ok(!validPart({view:'browse'},'list'));assert.ok(!validPart({view:'browse',form:'nope'},'list'))
})
