import test from 'node:test'
import assert from 'node:assert/strict'
import {localComposition,cameraRequested,prefersComposition} from '../src/composed/local'
import {validDesign,type Variant} from '../src/composed/schema'

const kinds=(v:Variant)=>v.pages.flatMap(p=>p.blocks.map(b=>b.kind))
const layouts=(variants:Variant[])=>new Set(variants.map(v=>v.pages.map(p=>p.blocks.map(b=>b.kind).join(',')).join('/')))
const brief='친구랑 캠을 키고 공부하는 열품타 같은 웹을 만들고 싶어'
test('co-study offers distinct starting actions, preserving real camera, timer and participant controls',()=>{
 for(const surface of ['app','web','both'] as const){
  const design=localComposition(brief,surface)
  assert.ok(validDesign(design))
  assert.equal(new Set(design.variants.map(v=>v.nav)).size,3)
  assert.equal(layouts(design.variants).size,3)
  assert.equal(new Set(design.variants.map(v=>v.title)).size,3)
  const homes=design.variants.map(v=>v.pages[0].blocks)
  assert.ok(homes[0].some(b=>b.kind==='camera'))
  assert.ok(homes.some(h=>!h.some(b=>b.kind==='camera')))
  assert.equal(new Set(homes.map(h=>h.find(b=>b.kind!=='text')?.kind)).size,3)
  for(const v of design.variants){
   const blocks=v.pages.flatMap(p=>p.blocks)
   const camera=blocks.find(b=>b.kind==='camera')
   assert.ok(camera&&camera.items.length>0)
   assert.ok(blocks.some(b=>b.kind==='timer'))
   assert.equal(new Set(v.pages.map(page=>page.name)).size,v.pages.length)
   for(const link of blocks.filter(b=>b.kind==='button'))assert.ok(v.pages.some(page=>page.name===link.items[0]))
   assert.deepEqual(blocks.find(b=>b.kind==='people')?.items.map(s=>s.split('|')[0]).filter(s=>s!=='나'),camera.items)
   assert.ok(blocks.find(b=>b.kind==='invite')?.items.every(person=>!camera.items.includes(person)))
  }
 }
})

test('recognizes direct webcam intent independently from topic or device',()=>{
 for(const q of ['친구랑 캠을 켜고 공부', '캠스터디', '친구들과 얼굴을 보면서 독서', '웹캠으로 관측하고 사진도 모아 줘','화상회의','video call with friends','webcam study']){
  assert.ok(cameraRequested(q),q)
  assert.ok(prefersComposition(q),q)
 }
 assert.ok(prefersComposition('열품타 같은 앱'))
 for(const q of ['열품타 같은 앱','캠핑장 예약','캠퍼스 웹','카메라로 문서를 스캔', '카메라로 사진을 찍는 앱', '카메라를 켜지 않고 공부', '캠은 사용하지 않는 공부방','캠이 필요 없는 스터디','캠 없는 친구 공부방', '화상통화 말고 채팅', 'no camera study','친구와 캠과 마이크 없이 공부']){
  assert.equal(cameraRequested(q),false,q)
  for(const v of localComposition(q).variants)assert.ok(!kinds(v).includes('camera'),q)
 }
})

test('negated controls stay absent even when standard for the topic',()=>{
 for(const v of localComposition('친구와 캠 없이 채팅하고 타이머로 공부').variants){
  assert.ok(kinds(v).includes('timer')&&kinds(v).includes('chat'))
  assert.ok(!kinds(v).includes('camera'))
 }
 for(const v of localComposition('혼자 캠을 켜고 공부. 타이머랑 채팅은 빼고 메모만').variants){
  assert.ok(!kinds(v).some(k=>['timer','chat','people','invite'].includes(k)))
  assert.deepEqual(v.pages.flatMap(p=>p.blocks).find(b=>b.kind==='camera')?.items,['나'])
  assert.ok(kinds(v).includes('field'))
 }
})

test('honors a chosen name, duration, participant count and style across variants',()=>{
 const dark=localComposition('웹 이름: 달빛공방\n친구와 2명이서 캠스터디 45분 집중 타이머. 다크 모드, #82f4da 강조, 각진 모서리, 고정폭 글꼴')
 assert.ok(validDesign(dark))
 assert.equal(dark.name,'달빛공방')
 for(const v of dark.variants){
  assert.equal(v.accent,'#82f4da')
  assert.equal(v.round,2)
  assert.equal(v.font,'mono')
  assert.equal(v.ink,'#f8f9fe')
  assert.equal(v.pages.flatMap(p=>p.blocks).find(b=>b.kind==='timer')?.items[0],'45')
  assert.equal(v.pages.flatMap(p=>p.blocks).find(b=>b.kind==='camera')?.items.length,1)
 }
})

test('explicit layout requests change the first arrangement, not only the palette',()=>{
 const intro=localComposition(brief+' 미니멀한 격자형','web').variants[0]
 const stage=localComposition(brief+' 발표자 한 명만 크게, 왼쪽 메뉴','web').variants[0]
 const bar=localComposition(brief+' 하단 탭','app').variants[0]
 assert.equal(intro.nav,'tabs')
 assert.equal(stage.nav,'rail')
 assert.equal(bar.nav,'bar')
 assert.ok(intro.pages[0].blocks.length<stage.pages[0].blocks.length)
 assert.ok(intro.pages[0].blocks.some(b=>b.kind==='camera'&&b.span==='full'))
})

test('novel combinations, food delivery and quests retain relevant actions and valid destinations',()=>{
 for(const [q,wanted] of [
  ['빙하 두께를 기록하고 지도, 그래프와 사진으로 비교하기',['field','map','chart','photo','cards']],
  ['친구랑 캠을 켜고 도자기 만들며 서로 투표하고 채팅',['camera','vote','chat']],
  ['배달의 민족 같은 앱',['search','map','cards']],
  ['미션을 깨고 레벨을 올리는 게임형 플래너',['checklist','progress','calendar']],
  ['타이머, 투표, 시간표, 순위, 그래프, 사진, 초대, 채팅, 할일, 메모, 지도, 검색, 카드, 목록, 재생, 설정, 진도, 수량, 출석, 웹캠',['camera','counter','people','timer','field','map','vote','choice']],
 ] as const){
  const design=localComposition(q,'web')
  assert.ok(validDesign(design),q)
  assert.ok(!design.name.includes('같은'))
  assert.equal(layouts(design.variants).size,3)
  for(const v of design.variants){
   for(const kind of wanted)assert.ok(kinds(v).includes(kind),q+' · '+kind)
   for(const b of v.pages.flatMap(p=>p.blocks))if(b.kind==='button'&&b.items[0])assert.ok(v.pages.some(p=>p.name===b.items[0]))
  }
 }
})
