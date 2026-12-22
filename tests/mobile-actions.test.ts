import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {rankCompanions,localTools} from '../src/composed/actionFit'
import {localComposition} from '../src/composed/local'
import {validComposition,pattern,type Kind,type Variant} from '../src/composed/schema'
import model from '../src/composed/action-fit.json' with {type:'json'}
import metrics from '../training/mobile_actions/metrics.json' with {type:'json'}

function generate(prompt:string){
 const design=localComposition(prompt,'app',9)
 assert.ok(validComposition({origin:'local',design,index:8}),prompt)
 return design.variants
}
function target(v:Variant){
 const cta=v.pages[0].blocks.find(b=>b.kind==='button')
 assert.ok(cta?.items[0],v.title)
 const page=v.pages.slice(1).find(p=>p.name===cta.items[0])
 assert.ok(page,cta.label)
 return [cta.label,page.blocks[0].kind] as const
}

test('action fit is grounded in the tracked topic mapping with valid probabilities',()=>{
 const bytes=readFileSync(new URL('../learning/catalog/flows.tsv',import.meta.url))
 assert.equal(createHash('sha256').update(bytes).digest('hex'),metrics.sha256)
 assert.ok(metrics.conditional.first>metrics.popularity.first)
 assert.ok(metrics.conditional.mrr>metrics.popularity.mrr)
 for(const [key,row] of Object.entries(model)){
  assert.ok(Object.hasOwn(pattern,key))
  for(const [other,p] of Object.entries(row)){
   assert.ok(Object.hasOwn(pattern,other)&&other!==key)
   assert.ok(Number.isFinite(p)&&p>0&&p<=1)
  }
 }
})

test('reranking depends on visible actions without adding new candidates',()=>{
 const allowed:Kind[]=['field','list']
 assert.deepEqual(rankCompanions(['audio'],allowed),['list','field'])
 assert.deepEqual(rankCompanions(['chart'],allowed),['field','list'])
 assert.deepEqual(rankCompanions(['camera'],allowed),allowed)
 assert.deepEqual(allowed,['field','list'])
 for(const k of Object.keys(pattern) as Kind[]){
  for(const filler of localTools([k]))assert.ok(['choice','stats','field','search','list'].includes(filler))
 }
})

test('unfamiliar collections do not acquire an invented schedule, meeting or map',()=>{
 for(const prompt of [
  '우표의 톱니와 인쇄 방식을 비교하고 내 수집 내역에 기록하는 앱',
  '구름 무늬를 모아 사진으로 비교하고 검색하고 싶은 앱',
  '산등성이 빛의 농담을 일정한 간격으로 기록하는 앱',
  '부표 소리 채집 목록을 만드는 앱. 달력만 제외',
  '혼자 쓰는 오프라인 균열 기록 앱. 지도와 달력 없이 메모도 남기고 싶어',
  '물고기 비늘 수집 앱. 일정은 필요하지 않아요',
  '낙엽을 사진으로 남기는 앱. 일정 추가는 하지 말아줘',
  '화석의 단면을 등록하고 검색, 달력이나 채팅은 빼줘',
 ])for(const v of generate(prompt)){
  const kinds=v.pages.flatMap(p=>p.blocks.map(b=>b.kind))
  assert.ok(!kinds.some(k=>['calendar','map','people','invite','chat'].includes(k)),prompt)
  assert.doesNotMatch(target(v)[0],/일정 확인|예약 날짜|날짜 선택/)
 }
})

test('compound requests land on the actual advertised action and vary when there are alternatives',()=>{
 const variants=generate('조약돌의 무늬 비교, 수집 장소 지도, 이름 검색, 사진 첨부, 메모, 목록, 날짜도 필요해')
 const requested:Kind[]=['cards','map','search','photo','field','list','calendar']
 const labels:Partial<Record<Kind,RegExp>>={cards:/비교/,map:/지도/,search:/검색/,photo:/사진/,field:/메모/,list:/모아보기/,calendar:/날짜/}
 const destinations:Kind[]=[]
 for(const v of variants){
  const kinds=v.pages.flatMap(p=>p.blocks.map(b=>b.kind))
  assert.ok(requested.every(k=>kinds.includes(k)))
  const [caption,kind]=target(v)
  assert.ok(requested.includes(kind))
  assert.match(caption,labels[kind]!)
  destinations.push(kind)
 }
 for(let i=0;i<destinations.length-2;i++)assert.ok(new Set(destinations.slice(i,i+3)).size>1)
})

test('the action for an explicit feature takes precedence over unrelated fillers',()=>{
 for(const v of generate('대나무 무늬 비교, 달력은 빼고 목록과 검색이 있는 앱')){
  const kinds=v.pages.flatMap(p=>p.blocks.map(b=>b.kind))
  assert.ok(!kinds.includes('calendar'))
  assert.ok(kinds.includes('search')&&kinds.includes('list'))
  assert.ok(['cards','list','search'].includes(target(v)[1]))
 }
 for(const v of generate('촬영 일정과 예약 날짜를 달력에서 선택하고 검색하는 앱')){
  const kinds=v.pages.flatMap(p=>p.blocks.map(b=>b.kind))
  assert.ok(kinds.includes('calendar')&&kinds.includes('search'))
 }
})
