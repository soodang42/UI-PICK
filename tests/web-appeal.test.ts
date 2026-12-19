import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {existsSync,readFileSync} from 'node:fs'
import {test} from 'node:test'
import {visualFeatures,webAppeal} from '../src/composed/webAppeal'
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

test('trained model clears the acceptance rule on both unseen partitions',()=>{
  const {train,valid,test,total}=model.report
  assert.equal(train+valid.n+test.n,total)
  assert.equal(model.accepted,[valid,test].every(m=>m.spearman>=.2 && m.rmse<m.baseline))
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
      assert.ok(visualFeatures(img).every((v,i)=>Math.abs(v-features[n][i])<1e-9))
      const pred=webAppeal(img)
      assert.ok(pred!==null && Math.abs(pred-z[n])<1e-9)
    }
  })
}
