// Leakage check for whole requests, not a claim of independent vocabulary.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {entries} from './model.ts'
const read=name=>JSON.parse(readFileSync(new URL(name+'.json',import.meta.url),'utf8'))
const normalize=q=>q.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'')
const sources=['utterances','paraphrases','spoken','scenes','compact','natural']
const train=new Set()
for(const [index,file] of sources.entries()){
 const data=read(file)
 assert.equal(Object.keys(data).length,entries.length)
 let count=0
 for(const {id,name} of entries){
  const rows=data[index?id:name]
  assert.equal(rows.length,[6,6,9,8,10,10][index])
  for(const q of rows){
   const key=normalize(q)
   assert.ok(key.length>=3)
   train.add(key)
   count++
  }
 }
 console.log(file,count)
}
const tests=new Set()
for(const suite of ['blind','final','unseen','holdout','external','field26','dialog','field27','mix28']){
 const rows=read('compound-'+suite)
 const ids=new Set()
 for(const [q,expected] of rows){
  const key=normalize(q)
  assert.ok(!train.has(key),'Exact training overlap '+suite)
  assert.ok(!tests.has(key),'Repeated benchmark request '+suite)
  tests.add(key)
  for(const [action,...names] of expected){
   for(const name of names){
    const item=entries.find(e=>e.name===name)
    assert.ok(item?.actions.includes(action))
    ids.add(item.id)
   }
  }
 }
 console.log(suite,rows.length,'labels',ids.size)
}
console.log({uniqueTraining:train.size,distinctRequests:tests.size})
