import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {test} from 'node:test'
import {conceptOrder} from '../src/learned/concepts'
import {actionIds} from '../src/open/design'
import model from '../src/learned/concepts.json' with {type:'json'}
import report from '../learning/concepts/evaluation.json' with {type:'json'}

const four=['folio','grid','pulse','story']

test('all pairs of supported actions reproduce the Python rankings of all four concepts',()=>{
  assert.deepEqual(model.labels,four)
  assert.deepEqual(Object.keys(model.features),actionIds)
  const pairs:string[]=[]
  const first=new Set<string>()
  for(const [index,a] of actionIds.entries()){
    for(const b of actionIds.slice(index+1)){
      const order=conceptOrder([a,b])
      assert.deepEqual(order.slice().sort(),four)
      assert.deepEqual(conceptOrder([b,a,a]),order)
      first.add(order[0])
      pairs.push(order.join(','))
    }
  }
  assert.equal(pairs.length,153)
  assert.deepEqual([...first].sort(),four)
  assert.equal(createHash('sha256').update(pairs.join('\n')).digest('hex'),report.pair_sha256)
})

test('unknown actions are ignored, and callers cannot modify future recommendations',()=>{
  const unknown=['__proto__','toString','constructor','missing']
  assert.deepEqual(conceptOrder(unknown),four)
  assert.deepEqual(conceptOrder([...unknown,'record']),conceptOrder(['record']))
  conceptOrder([]).reverse()
  conceptOrder(['search','capture']).pop()
  assert.deepEqual(conceptOrder([]),four)
  assert.equal(conceptOrder(['search','capture']).length,4)
})

test('concept evaluation includes only labelled rows and reports structural proxy metrics',()=>{
  assert.equal(new Set([report.train.sha256,report.valid.sha256,report.test.sha256]).size,3)
  for(const split of [report.train,report.valid,report.test]){
    assert.ok(split.total>=split.with_action && split.with_action>=split.usable)
    assert.equal(Object.values(split.labels).reduce((a,b)=>a+b),split.usable)
  }
  const {confusion,labels,model:metrics,usable}=report.test
  let right=0, recall=0
  for(const [i,row] of confusion.entries()){
    const count=row.reduce((a,b)=>a+b)
    assert.equal(count,labels[model.labels[i] as keyof typeof labels])
    right+=row[i]
    recall+=row[i]/count
  }
  assert.equal(+(right/usable).toFixed(4),metrics.accuracy)
  assert.equal(+(recall/four.length).toFixed(4),metrics.balanced_accuracy)
})
