import assert from 'node:assert/strict'
import test from 'node:test'
import {registerHooks} from 'node:module'
import {readFileSync} from 'node:fs'
import {directory,easyName} from '../src/library/directory'
import type {SearchInput} from '../src/library/search'
import type {WebSection} from '../src/types'
import {structureKey,countCatalog} from '../src/library/counts'
import {searchCatalog,describePattern,coreIds,features,registeredIds} from '../src/library/search'
import {items} from '../src/library/catalog'

registerHooks({load(url,context,next){
 return /\.(webp|css)$/.test(url)?{shortCircuit:true,format:'module',source:'export default ""'}:next(url,context)
}})
const {extras}=await import('../src/visuals/catalog')
const {makeProject}=await import('../src/data')
const {startDesign,readBackup}=await import('../src/project/model')
const {forSharing,projectJSON}=await import('../src/export/privacy')
const {makePrompt,serializePrompt}=await import('../src/export/prompt')
const catalog=[...items,...extras]
const search=(input:SearchInput)=>searchCatalog(catalog,input)
const ids=(input:SearchInput)=>search(input).results.map(r=>r.item.id)

// Ten pairs for development only. Each row fixes the expected first result,
// the minimum number of distinct layouts or the expected reason for refusal.
// Do not sample these rows for either training or the held-out evaluation.
type Case=[SearchInput,string,number]
const development:Case[]=[
 [{query:'미용 예약',device:'iOS'},'pro-dates',4],
 [{query:'예약 없이 미용 사진 구경',device:'iOS'},'pro-gallery',4],
 [{query:'아래에서 올라오는 창',device:'Android'},'bottom-sheet',3],
 [{query:'잠깐 떴다가 사라지는 안내',device:'Android'},'toast',1],
 [{query:'실수로 지워도 되돌리기',surface:'web',requiredActions:['되돌리기']},'snackbar',1],
 [{query:'삭제 전에 다시 확인',surface:'web',requiredActions:['삭제 확인']},'alert-dialog',3],
 [{query:'휴대폰에서 날짜 고르기',surface:'web',device:'mobile'},'pro-dates',4],
 [{query:'휴대폰에서 시간 고르기',surface:'web',device:'mobile'},'pro-slots',3],
 [{query:'사진을 옆으로 넘기기',device:'Android'},'carousel',2],
 [{query:'사진을 크게 확대',device:'Android'},'pro-zoom',1],
 [{query:'검색어 자동완성',surface:'web',device:'desktop'},'pro-suggest',1],
 [{query:'최근에 찾은 검색 기록',surface:'web',device:'desktop'},'pro-recent',1],
 [{query:'손가락으로 밀어서 확정',device:'iOS'},'slide-to-confirm',1],
 [{query:'길게 누르기',surface:'web',device:'desktop'},'현재 기기',0],
 [{query:'채팅에서 답장하기',surface:'web',device:'tablet'},'quoted-reply',2],
 [{query:'채팅 메시지 전송 실패',surface:'web',device:'tablet'},'retry-message',1],
 [{query:'가격 비교',surface:'web',role:'customer'},'price-table',2],
 [{query:'관리자가 여러 건을 한 번에 처리',surface:'web',role:'admin'},'batch-inbox',1],
 [{query:'인터넷 연결이 끊겼을 때',device:'Android'},'offline-state',1],
 [{query:'실시간 홀로그램 통화',device:'Android'},'일치하는 표현',0]
]
test('개발 전용 10쌍 20건 · 기대 후보, 중복 없는 대안, 빈 결과 사유',()=>{
 assert.equal(development.length,20)
 for(const [input,expected,min] of development){
  const {results,emptyReason}=search(input)
  console.log(input.query,'→',results.map(h=>h.item.id).join(', ')||emptyReason)
  assert.equal(new Set(results.map(h=>h.structure)).size,results.length)
  if(!min){
   assert.equal(results.length,0)
   assert.ok(emptyReason.includes(expected),input.query)
   continue
  }
  assert.equal(results[0]?.item.id,expected,input.query)
  assert.ok(results.length>=min,input.query)
  assert.equal(emptyReason,'')
  assert.ok(results.every(h=>h.reason&&registeredIds.includes(h.item.id)))
 }
})

test('핵심 50개와 전체 140개 · 분류, 실행 ID, 한영 명칭, 대체 구조, 기기 지원',()=>{
 assert.equal(coreIds.length,50)
 assert.equal(new Set(coreIds.map(structureKey)).size,50)
 assert.equal(features.length,18)
 assert.deepEqual(new Set(coreIds.map(id=>describePattern(id)?.feature)),new Set(features))
 assert.deepEqual([...registeredIds].sort(),catalog.map(i=>i.id).sort())
 assert.deepEqual(countCatalog(catalog),{registered:140,structures:121,patterns:62})
 for(const item of catalog){
  const meta=describePattern(item.id)!
  assert.ok([item.alias,item.name,item.en,item.description,item.use,item.pro,item.con,item.access,item.warning,
   meta.feature,...meta.actions].every(s=>s.trim()),item.id)
  assert.ok(meta.styles.length&&meta.audience.length&&meta.devices.length)
  assert.equal(ids({query:item.id})[0],item.id)
  for(const query of [item.name,item.en,easyName(item)])assert.ok(ids({query,dedupe:false}).includes(item.id),query)
  for(const id of meta.alternatives){
   assert.ok(registeredIds.includes(id))
   assert.notEqual(structureKey(id),structureKey(item.id))
   assert.equal(describePattern(id)?.actions[0],meta.actions[0])
  }
 }
 for(const device of ['iOS','Android','mobile','tablet','desktop'] as const){
  const surface=['iOS','Android'].includes(device)?'app':'web'
  const eligible=device==='desktop'?137:140
  assert.equal(ids({query:'',surface,device,dedupe:false}).length,eligible)
  assert.equal(ids({query:'',surface,device}).length,eligible-19)
 }
})
test('서버 인계용 UI 데이터가 실행 목록과 일치한다',()=>{
 assert.deepEqual(JSON.parse(readFileSync('data/ui-catalog.json','utf8')),directory(catalog),'pnpm catalog로 데이터 파일도 갱신해 주세요.')
 for(const query of ['목록','카드','버튼','날짜','검색','팝업','이동','입력'])assert.ok(ids({query}).length>=4,query)
})

test('허위·미연결 ID, 복제, 필수 동작 누락을 걸러내고 모호한 표현을 되묻는다',()=>{
 const unlinked={...items[2],implemented:false}
 const itemsToCheck=[{...items[0],id:'not-a-renderer'},items[0],items[0],items[1],unlinked]
 assert.equal(searchCatalog(itemsToCheck,{query:''}).results.length,1)
 assert.equal(searchCatalog(itemsToCheck,{query:'',dedupe:false}).results.length,2)
 assert.match(searchCatalog(itemsToCheck.slice(0,1),{query:''}).emptyReason,/등록/)
 assert.match(search({query:'팝업',requiredActions:['되돌리기','재입력']}).emptyReason,/필수/)
 assert.match(search({query:'팝업',feature:'사용자 평가'}).emptyReason,/필터/)
 assert.ok(search({query:'팝업'}).clarify.includes('아래에서 올라오는 창'))
 assert.equal(ids({query:'한 달 달력에서 날짜 고르기',surface:'web',device:'mobile'})[0],'pro-month')
 for(const query of ['팝업','취소','메뉴','알림','사진','예약','선택','검색','버튼','카드','확인']){
  for(const question of search({query}).clarify)assert.ok(ids({query:question}).length,question)
 }
 assert.deepEqual(ids({query:'',requiredActions:['삭제 확인','재입력']}),['typed-confirmation'])
 assert.ok(!describePattern('snackbar')!.alternatives.includes('toast'))
})

test('프로젝트 목적과 이용자에 맞춰 후보 순서가 달라진다',()=>{
 const first=(idea:string,role?:SearchInput['role'])=>search({query:'',role,project:makeProject(idea),limit:4}).results
 const booking=first('방문 일정을 정하고 미용 예약')
 const gallery=first('예약 없이 미용 사진을 구경하는 포트폴리오')
 assert.equal(booking[0].feature,'날짜와 시간')
 assert.ok(gallery.every(hit=>hit.feature!=='날짜와 시간'))
 assert.ok(first('서비스 이용','admin').every(h=>describePattern(h.item.id)?.audience.includes('관리자')))
 assert.ok(first('서비스 이용','customer').every(h=>!describePattern(h.item.id)?.audience.includes('관리자')))
 assert.ok(first('어르신을 위한 서비스').every(h=>describePattern(h.item.id)?.audience.includes('고령층')))
})

test('웹 UI의 문구·설정을 백업하고 선택한 원문을 내보내기에서 제외한다',()=>{
 const secret='비공개-초안-98'
 const p=startDesign({...makeProject(secret),typedIdea:secret},'both')
 const page=p.web!.pages[0]
 const s:WebSection={id:'block1',kind:'pattern',title:'검토',body:'',
  pattern:{id:'control1',label:secret,type:'modal',action:'demo',variant:'Pastel',placement:'위',style:{motion:'바운스',scale:125}}}
 page.sections.push(s)
 const copy=readBackup(projectJSON(p))
 assert.deepEqual(copy.web,p.web)
 assert.ok(copy.graph?.some(e=>e.element==='control1'&&e.action==='demo'))
 assert.doesNotMatch(projectJSON(forSharing(copy,false,new Set())),/비공개-초안-98/)
 const spec=serializePrompt(makePrompt(copy,'Flutter','','Codex'),true)
 for(const part of ['modal','Pastel','위','바운스','125%'])assert.ok(spec.includes(part),part)
 for(const patch of [{type:'missing'},{variant:'pro-fab'},{action:'request'},{style:{scale:-1}},{style:{motion:5}},{label:{}}]){
  const invalid=structuredClone(p)
  Object.assign(invalid.web!.pages[0].sections.at(-1)!.pattern!,patch)
  assert.throws(()=>readBackup(projectJSON(invalid)),/웹 UI/)
 }
 page.sections.push({...s,id:'block2'})
 assert.throws(()=>readBackup(projectJSON(p)),/웹 UI 번호/)
})

test('원문 제외 시 웹 소개로 합쳐지거나 잘린 첨부 문장도 제거한다',()=>{
 const text=['첫 번째 소개 문장','감춰야할문장-A','감춰야할문장-B','나머지'.repeat(90)].join('\n')
 const p=startDesign({...makeProject(text),typedIdea:'',attachments:[{text,name:'brief.md'}]},'web')
 const shared=forSharing(p,false,new Set())
 assert.match(projectJSON(p),/감춰야할문장-A 감춰야할문장-B/)
 assert.doesNotMatch(projectJSON(shared),/감춰야할문장/)
 assert.doesNotMatch(serializePrompt(makePrompt(shared,'React','','Codex'),true),/감춰야할문장/)
})
