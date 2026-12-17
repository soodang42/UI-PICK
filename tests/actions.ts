import assert from 'node:assert/strict'
import {readFileSync,statSync} from 'node:fs'
import test from 'node:test'
import {predictActions} from '../src/learned/actions'
import model from '../src/learned/actions-model.json' with {type:'json'}

const read=(name:string)=>readFileSync(new URL('../learning/actions/'+name,import.meta.url),'utf8')
const evaluation=JSON.parse(read('evaluation.json'))
const rows=(name:string)=>{
  let topic=''
  return read(name).split(/\r?\n/).flatMap(line=>{
    if(!line.trim())return []
    if(line.startsWith('# ')){topic=line.slice(2);return []}
    const [tags,...rest]=line.split(' ')
    return [{topic,text:rest.join(' '),labels:tags==='-'?[]:tags.split('+')}]
  })
}
const train=rows('train.txt')
const held=rows('unseen.txt')
const clean=(s:string)=>s.normalize('NFKC').toLowerCase().replace(/[^가-힣a-z0-9]/g,'')

test('동작 분류 · 학습과 평가 주제 및 문장 분리',()=>{
  const topics=new Set(train.map(row=>row.topic))
  assert.equal(topics.size,evaluation.training.groups)
  assert.equal(train.length,evaluation.grouped_cv.actions.requests)
  assert.equal(new Set(held.map(r=>r.topic)).size,evaluation.holdout.groups)
  assert.ok(held.every(r=>r.topic&&!topics.has(r.topic)))
  const all=train.concat(held)
  assert.equal(new Set(all.map(r=>clean(r.text))).size,all.length)
  assert.equal(new Set(model.labels).size,18)
  assert.ok(all.every(r=>r.text&&r.labels.every(k=>model.labels.includes(k))))
  assert.equal(Object.keys(model.terms).length,evaluation.training.features)
  assert.ok(statSync(new URL('../src/learned/actions-model.json',import.meta.url)).size<100000)
})

test('동작 분류 · 독립 평가의 순서와 전체 결과가 Python의 측정치와 일치',()=>{
  assert.equal(held.length,evaluation.predictions.length)
  let tp=0,predicted=0,actions=0,exact=0
  for(const [index,row] of held.entries()){
    const ids=predictActions(row.text)
    assert.deepEqual(ids,evaluation.predictions[index],row.text)
    const matched=ids.filter(id=>row.labels.includes(id)).length
    actions+=row.labels.length
    predicted+=ids.length
    tp+=matched
    exact+=Number(matched===ids.length&&matched===row.labels.length)
  }
  assert.deepEqual({requests:held.length,exact,actions,predicted,
    recall:+(tp/actions).toFixed(4), precision:+(tp/predicted).toFixed(4),
    f1:+(2*tp/(actions+predicted)).toFixed(4)},evaluation.holdout.actions)
})

test('동작 분류 · 반복, 복합 동작, 제외한 기능과 보류',()=>{
  for(const s of ['','👋','ＡＢＣ','임의의 앱','버튼 하나 그려줘','결제랑 채팅은 빼줘','지도와 알림 제외']){
    assert.deepEqual(predictActions(s),[],s)
  }
  assert.deepEqual(predictActions('지도만 보여줘, 결제 기능은 필요 없어'),['map'])
  assert.deepEqual(predictActions('알림 없이 시간 재기'),['timer'])
  assert.deepEqual(predictActions('촬영 및 사진 첨부'),['capture'])
  assert.deepEqual(predictActions('결제는 빼고 타이머랑 체크리스트').sort(),['checklist','timer'])
  assert.deepEqual(predictActions('익명 투표 후 결과를 공유').sort(),['share','vote'])
  assert.deepEqual(predictActions('지도로 확인하고 기록하는 앱').sort(),['map','record'])
  assert.deepEqual(predictActions('투표 '.repeat(200)),['vote'])
})
