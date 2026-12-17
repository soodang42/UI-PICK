import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {registerHooks} from 'node:module'
import {test} from 'node:test'

registerHooks({load(url,context,next){
  return /\.(webp|css)$/.test(url)?{shortCircuit:true,format:'module',source:'export default ""'}:next(url,context)
}})
const {learnedDecision,learnedRank}=await import('../src/learned/rank')
const read=(file:string)=>JSON.parse(readFileSync(new URL('../'+file,import.meta.url),'utf8'))

test('offline ranker reproduces Python scores, rankings and abstentions on 30 development groups',()=>{
  const inputs=read('data/day3/train.json')
  const parity=read('training/parity.json')
  assert.equal(inputs.length,30)
  assert.equal(Object.keys(parity).length,30)
  for(const row of inputs){
    const text=[row.text,...row.answered].join(' '),ids=row.candidate_ids
    const expected=parity[row.project_id]
    const actual=learnedDecision(text,ids.slice())
    assert.equal(actual.reason,expected.reason,row.project_id)
    assert.equal(actual.applied,actual.reason==='ranked')
    assert.deepEqual(actual.ids,expected.ids,row.project_id)
    assert.deepEqual(learnedRank(text,ids.slice()),expected.ids)
    for(const [i,score] of actual.scores.entries()){
      assert.ok(Math.abs(score-expected.scores[i])<1e-8,row.project_id+' '+ids[i])
    }
  }
})

test('ranking never creates, discards, mutates or silently migrates unknown UI IDs',()=>{
  const ids=['alert-dialog','unregistered','toast','spinner','toast','modal']
  const before=ids.slice()
  const result=learnedRank('잠깐 떴다 사라지는 토스트 메시지',ids)
  assert.equal(result[0],'toast')
  assert.equal(result[1],'unregistered')
  assert.deepEqual(result.slice().sort(),before.slice().sort())
  assert.deepEqual(ids,before)
  assert.deepEqual(learnedRank('토스트',[]),[])
  assert.deepEqual(learnedRank('토스트',['toast']),['toast'])
  assert.deepEqual(learnedRank('검색창',['legacy','legacy2']),['legacy','legacy2'])
})

test('no evidence keeps the input order and near ties are stable',()=>{
  const ids=['accordion','pro-month','flip-card','pro-products']
  for(const input of ['', '  ', '🧸','☀️🍰','되','zzwvwzzwvw']){
    const result=learnedDecision(input,ids)
    assert.deepEqual(result.ids,ids)
    assert.equal(result.applied,false)
  }
  const result=learnedDecision('월간 달력',ids)
  assert.equal(result.ids[0],'pro-month')
  const zeroes=ids.filter((_,i)=>result.scores[i]===0)
  assert.ok(zeroes.length>=2)
  assert.deepEqual(result.ids.filter(id=>zeroes.includes(id)),zeroes)
})
