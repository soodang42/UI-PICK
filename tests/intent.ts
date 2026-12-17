import assert from 'node:assert/strict'
import test from 'node:test'
import {readFileSync,statSync} from 'node:fs'
import {predictIntent} from '../src/learned/intent'

type Families=Record<string,Record<string,string[]>>
const read=(file:string)=>JSON.parse(readFileSync(new URL('../learning/'+file+'.json',import.meta.url),'utf8').replace(/^\uFEFF/,''))
const training:Families=read('requests')
const holdout:Families=read('holdout')
const references:{label:string;text:string;source:string}[]=read('references')
const evaluation=read('evaluation')
const flatten=(data:Families)=>Object.entries(data).flatMap(([label,groups])=>
  Object.entries(groups).flatMap(([family,items])=>items.map(text=>({label,group:label+':'+family,text}))))
const clean=(value:string)=>value.normalize('NFKC').toLowerCase().replace(/[^가-힣a-z0-9]/g,'')

test('의도 분류 · 학습과 평가의 문장 및 그룹이 겹치지 않는다',()=>{
  const train=flatten(training),exam=flatten(holdout)
  const families=new Set(train.map(r=>r.group))
  const known=new Set([...train,...references].map(r=>clean(r.text)))
  assert.equal(Object.keys(training).length,27)
  assert.deepEqual(Object.keys(holdout).sort(),Object.keys(training).sort())
  for(const groups of Object.values(training)){
    const count=Object.values(groups).flat().length
    assert.ok(count>=12&&count<=20)
  }
  assert.equal(exam.length,108)
  assert.equal(new Set(exam.map(r=>clean(r.text))).size,exam.length)
  assert.ok(exam.every(r=>!families.has(r.group)&&!known.has(clean(r.text))))
  assert.equal(train.length,evaluation.training.synthetic)
  assert.equal(references.length,evaluation.training.references)
  assert.ok(references.every(r=>r.source.startsWith('https://')&&training[r.label]))
  assert.ok(statSync(new URL('../src/learned/intent-weights.json',import.meta.url)).size<500000)
})

test('의도 분류 · 독립 평가 문장 전체에서 브라우저용 추론과 Python의 결과가 같다',()=>{
  const exam=flatten(holdout)
  assert.equal(evaluation.predictions.length,exam.length)
  let accepted=0,correct=0,top1=0
  for(const [i,r] of exam.entries()){
    const [label,confidence,ok]=evaluation.predictions[i]
    const result=predictIntent(r.text)
    assert.equal(result.label,label,r.group)
    assert.equal(result.accepted,ok,r.group)
    assert.ok(Math.abs(result.confidence-confidence)<.001,r.group)
    accepted+=Number(ok)
    correct+=Number(ok&&result.label===r.label)
    top1+=Number(result.label===r.label)
  }
  assert.equal(accepted,evaluation.holdout.accepted)
  assert.equal(correct,evaluation.holdout.accepted_correct)
  assert.equal(Number((top1/exam.length).toFixed(4)),evaluation.holdout.top1)
})

test('의도 분류 · 미등록 기호나 불명확한 입력으로 강제 분류하지 않는다',()=>{
  for(const text of ['','   ','😊','----','ＡＢＺＱ','로그인 화면','어떤 웹인지 잘 모르겠어']){
    assert.equal(predictIntent(text).accepted,false,text)
  }
  for(const [text,expected] of [['화분 물주기','care'],['차량 정비','maintenance'],['재고 관리','inventory'],['피아노 연습','practice'],['모험 퀘스트를 끝내고 레벨업','quest']]){
    const result=predictIntent(text)
    assert.ok(result.accepted&&result.label===expected,text)
  }
  assert.deepEqual(predictIntent(' ＧＲＯＣＹ! '),predictIntent('grocy'))
})
