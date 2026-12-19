import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {existsSync,readFileSync} from 'node:fs'
import {test} from 'node:test'
import {visualFeatures,webAppeal,webDetails} from '../src/composed/webAppeal'
import {emptyPreference,nomination} from '../src/composed/taste'
import model from '../src/composed/web-appeal.json' with {type:'json'}

function frame(width:number,height:number,rgb:(i:number)=>number) {
  const data=new Uint8ClampedArray(width*height*4)
  for(let i=0;i<width*height;i++){
    for(let c=0;c<3;c++) data[4*i+c]=rgb(3*i+c)
    data[4*i+3]=255
  }
  return {width,height,data} as ImageData
}

test('matches Python feature vectors on landscape and portrait RGB fixtures',()=>{
  // Reference vectors from training.web_appeal.features, rounded at 1e-7.
  for (const [w,h,hash] of [
    [160,100,'c3665e32c5e588f9f88f2cea12962f233eac45fa39bb7b3128b48e500b9564dc'],
    [96,160,'c4628384d4a0c53e39b0e607eaf07f06042886cc46880412619d761eda781870']
  ] as const) {
    const img=frame(w,h,i=>(i*73+((i*31)>>7))%256)
    const f=visualFeatures(img)
    assert.equal(f.length,68)
    assert.ok(f.every(v=>Number.isFinite(v) && v>=0 && v<=1))
    assert.equal(createHash('sha256').update(f.map(v=>Math.round(v*1e7)).join(',')).digest('hex'),hash)
    if(w>h) assert.ok(Number.isFinite(webAppeal(img)))
  }
})

test('empty and transparent thumbnails do not get a preference score',()=>{
  assert.equal(webAppeal(frame(0,0,()=>0)),null)
  const blank=frame(160,100,()=>255)
  assert.equal(webAppeal(blank),null)
  const plain=visualFeatures(blank)
  blank.data.fill(0)
  assert.deepEqual(visualFeatures(blank),plain)
  assert.equal(webAppeal(blank),null)
})

test('web composition descriptors match Python without changing the mobile vector',()=>{
  const img=frame(160,100,i=>(i*73+((i*31)>>7))%256)
  const detail=webDetails(img)
  assert.equal(detail.length,107)
  // Match Python floor(v*1e7+.50001) at exact half units despite accumulation order.
  assert.equal(createHash('sha256').update(detail.map(v=>Math.floor(v*1e7+.50001)).join(',')).digest('hex'),
    'adbe47f9a709bd2fc3143b55f324078898e39ba6bbd9bd68cc60dfbc01912a3a')
  const mobile=frame(96,160,i=>i%255)
  assert.equal(visualFeatures(mobile).length,68)
  assert.equal(webAppeal(mobile),null)
})

test('first visit can use web ranking before any hearts, without forced tie breaks',()=>{
  const samples=[3,11,29,67].map(step=>{
    const img=frame(160,100,i=>(i*step)%255)
    return {base:webAppeal(img),features:visualFeatures(img)}
  })
  const profile=emptyPreference()
  const byScore=samples.sort((a,b)=>b.base!-a.base!)
  const high=byScore[0],low=byScore.at(-1)!
  assert.equal(nomination([high,high],profile),null)
  assert.deepEqual(nomination([low,high],profile),{index:1,personal:false})
  assert.equal(profile.count,0)
})

test('trained model clears the acceptance rule on both unseen partitions',()=>{
  const {train,valid,test,total}=model.report
  assert.equal(train+valid.n+test.n,total)
  assert.equal(model.accepted,[valid,test].every(m=>m.spearman>=.2 && m.rmse<m.baseline))
  assert.equal(model.schema,'web-appeal-v2')
  assert.equal(model.weights.length,175)
  for (const split of ['valid','test'] as const){
    const a=model.report[split],b=model.report.previous[split]
    assert.equal(a.n,b.n)
    assert.ok(a.spearman>b.spearman&&a.rmse<b.rmse)
  }
})

// The trainer writes only local parity fixtures; no screenshot is packaged with this test.
const local=new URL('../.local/webbeauty/',import.meta.url)
if (existsSync(new URL('parity.json',local))) {
  test('matches Python features and standardized predictions on 24 training images',()=>{
    const raw=readFileSync(new URL('parity.rgb',local))
    const {features,z}=JSON.parse(readFileSync(new URL('parity.json',local),'utf8'))
    assert.equal(z.length,24)
    for(let n=0;n<z.length;n++){
      const img=frame(160,100,i=>raw[n*48000+i])
      const all=[...visualFeatures(img),...webDetails(img)]
      assert.equal(all.length,features[n].length)
      assert.ok(all.every((v,i)=>Math.abs(v-features[n][i])<1e-9))
      const pred=webAppeal(img)
      assert.ok(pred!==null && Math.abs(pred-z[n])<1e-9)
    }
  })
}
