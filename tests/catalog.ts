import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {lookupCatalog,inferCatalog} from '../src/learned/catalog'
import {isAction} from '../src/open/design'

const raw=readFileSync(new URL('../src/learned/catalog-weights.json',import.meta.url))
const weights=JSON.parse(raw.toString('utf8'))
const metrics=JSON.parse(readFileSync(new URL('../learning/catalog/metrics.json',import.meta.url),'utf8'))

test('공개 앱 보조 모델 · 번들과 학습 보고서가 일치하고 모든 동작을 편집기가 지원한다',()=>{
  assert.equal(createHash('sha256').update(raw).digest('hex'),metrics.production.sha256)
  assert.equal(metrics.production.bytes,raw.length)
  assert.ok(raw.length<1500000)
  assert.equal(metrics.evaluation.train+metrics.evaluation.test,metrics.production.rows)
  assert.equal(metrics.sources.reduce((s:number,r:{added:number})=>s+r.added,0),metrics.production.rows)
  assert.equal(weights.margin,metrics.evaluation.calibration.threshold)
  assert.equal(weights.topics.length,metrics.production.totalTopics)
  assert.equal(weights.topics.length,weights.bias.length)
  for(const [category,actions] of weights.topics){
    assert.ok(category.length>0&&category.length<=32)
    assert.ok(actions.length>=3&&actions.every(isAction),category)
    assert.equal(actions.length,new Set(actions).size)
  }
  assert.equal(Object.keys(weights.terms).length,metrics.production.terms)
  assert.equal(Object.keys(weights.references).length,metrics.production.referenceHashes)
  for(const [key,value] of Object.entries(weights.references)){
    assert.match(key,/^[a-f0-9]{1,8}$/)
    assert.ok(weights.topics[Number(value)])
  }
  for(const [key,values] of Object.entries(weights.terms) as [string,number[]][]){
    assert.match(key,/^[a-f0-9]{1,8}$/)
    assert.ok(values.length%2===1&&values[0]>0)
    for(let i=1;i<values.length;i+=2)assert.ok(weights.topics[values[i]]&&Number.isInteger(values[i+1]))
  }
})

test('공개 앱 참조 · 정확한 이름, 별칭, 공백, 한국어 조사와 대소문자 처리',()=>{
  for(const [text,category] of [
    ['나는 AntennaPod 같은 앱을 만들고 싶어','팟캐스트'],['ORGANIC MAPS처럼','지도'],
    ['“NewPipe” 같은 웹사이트','온라인 미디어'],['Joplin','메모'],['Thunderbird하고 비슷한 앱','이메일'],
    ['Transportr 같은 사이트','대중교통'],['Tusky','소셜'],['AnkiDroid','과학·교육'],['VLC','미디어 재생'],
    ['K-9 Mail을 참고해줘','이메일'],['Loop Habit Tracker','습관'],['Librera Reader','전자책']
  ])assert.equal(lookupCatalog(text)?.category,category,text)
  const ref=lookupCatalog('NewPipe')!
  ref.actions.splice(0)
  assert.ok(lookupCatalog('NewPipe')!.actions.length>=3)
  for(const text of ['', '123', 'zzprqt', 'VLC는 필요 없어요', '나만의 팟캐스트 플레이어', 'UnofficialNewPipe', 'NewPipe2z처럼', 'xyz'.repeat(100000)])assert.equal(lookupCatalog(text),undefined)
})

test('공개 앱 설명 · 별칭 조회와 별도, Python과 동일한 양자화 점수와 판단 보류',()=>{
  const queries:[string,string,number][]=[
    ['gps navigation map','지도',.75365913],['bus transport public','대중교통',.41963341],
    ['voice recorder','녹음',.60073622],['podcast player','팟캐스트',.44347778],
    ['scientific calculator','계산',.46085146],['sudoku puzzle','퍼즐',.81419375],
    ['weather forecast','날씨',.66571664],['dictionary translate','번역·사전',.56850046],
    ['social network','소셜',.59594486],['file explorer','파일 관리',.50556443],
  ]
  for(const [text,category,confidence] of queries){
    const prediction=inferCatalog(text)
    assert.equal(prediction?.category,category,text)
    assert.ok(Math.abs(prediction!.confidence-confidence)<.0000001)
  }
  for(const text of ['streaming video','zapqza','', '한국어로만 쓴 미지의 아이디어'])assert.equal(inferCatalog(text),undefined)
})

test('한국어 연결어 · 비슷한 표현과 처음 보는 제목의 용도 단서',()=>{
  for(const [text,category] of [
    ['보송보송이라는 서비스에서 오늘 우산을 챙겨야 할지 알려줘','날씨'],
    ['가장 가까운 버스 정류장을 찾고 싶어','대중교통'],
    ['해외여행 중에 표지판을 번역하고 싶어','번역·사전'],
    ['실험실에서 쓸 단위 변환 앱','단위 변환'],
    ['부품 파일을 정리할 파일 탐색기','파일 관리'],['내 기기끼리 파일을 보내는 파일 공유 화면','파일 전송']
  ])assert.equal(inferCatalog(text)?.category,category,text)
})
