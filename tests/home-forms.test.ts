import test from 'node:test'
import assert from 'node:assert/strict'
import {localComposition} from '../src/composed/local'
import {devicePlan,matches,finish} from '../src/composed/guide'
import {formNames,shapeOf} from '../src/composed/homeForms'
import {validPart} from '../src/composed/blend'
import homes from '../src/composed/blend-homes.json'

const nouns='염색약,와인,향수,도서관,박물관,반찬,도시락,캠핑용품,장난감,가방,펜션,지하철,날씨,명상,텃밭,새 관찰,조개,우표,술집,동물병원,빨래방,주유소,온실,별자리,사물함,연습실,카약,세탁,녹음,산책,팟캐스트,LP 음반 감상,재즈 음악,클래식 음악,인디 음악,수면 음악,영화,드라마,주차장,길,버스,카페,문서 스캔,분리수거,커피,봉사활동,분실물,도자기,식권,택배 조회,음식,옷,꽃'.split(',')
const asks=['중고 거래 앱','나눔 커뮤니티 앱','길찾기 앱','택배 조회 앱','커피 원두 쇼핑몰 앱','디저트 카페 주문 앱','온라인 강의 앱','공예 클래스 앱','플레이리스트 앱','문서 스캔 앱','명상 음악 앱','수면 소리 앱','잠잘 때 듣는 음악 앱','휴식 음악 앱','노래 앱','뜨개질 기록 앱',...nouns.flatMap(n=>['앱','예약 앱','기록 앱','쇼핑몰 앱','추천 앱','찾기 앱'].map(e=>n+' '+e))]
const drafts=asks.map(ask=>({ask,plan:devicePlan(ask)})).map(d=>({...d,design:localComposition(d.ask,'app',3,d.plan)}))
const formOf=(v:(typeof drafts)[number]['design']['variants'][number])=>v.pages[0].blocks.find(b=>b.part?.form)?.part?.form

test('every added home comes out for some request, in its own shape and colours',()=>{
 const seen=new Set<string>(),forms=new Set<string>()
 for(const {design} of drafts)for(const v of design.variants){const form=formOf(v);if(!form)continue;forms.add(form);homes.filter(h=>h.theme.bg===v.bg&&h.theme.accent===v.accent).forEach(h=>seen.add(h.screen))}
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
test('an unknown shape is refused',()=>{
 assert.ok(validPart({view:'browse',form:'snap'},'list'))
 assert.ok(!validPart({view:'browse'},'list'));assert.ok(!validPart({view:'browse',form:'nope'},'list'))
})
