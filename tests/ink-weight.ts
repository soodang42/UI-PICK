import {test} from 'node:test'
import assert from 'node:assert/strict'
import {fitPhotoInk, photoOpacity} from '../src/composed/photoShade'

// Numerical reference vectors from training.ink_export. Independent of
// React or the browser test, which exercises how the estimates are applied.
test('caption width, size and quantile estimates match the exported weights',()=>{
 const cases=[
  [0,[[221,235,201],[87,1,175],[125,2,6]],[65,37,96,41,14,.96,.7,3],137,1],
  [1,[[190,227,90],[191,225,74],[83,223,149]],[44,62,61,80,36,.91,1.12,12],94,.74],
  [4,[[50,104,2],[52,85,109],[85,192,215]],[7,41,84,48,24,.84,1.66,6],117,.86]
 ] as const
 for(const [i,colors,[l,t,r,b,size,light,ratio,spare],tone,radius] of cases){
  const pixels=new Uint8ClampedArray(40000)
  for(let y=0;y<100;y++)for(let x=0;x<100;x++){
   pixels.set(colors[(Math.floor(x/(1+i%21))+Math.floor(y/(1+i%17)))%3],4*(100*y+x))
  }
  const predicted=fitPhotoInk(pixels,l,t,r,b,size,light,ratio,spare)
  assert.deepEqual(predicted,{opacity:tone/255,radius})
 }
})

test('unchanged calibration for unsupported or edited labels and legacy guides',()=>{
 const pixels=new Uint8ClampedArray(40000).fill(192)
 for(const [size,light,ratio,spare] of [[20,1],[12,1,.9,4],[16,.79,1,5],[18,1,NaN,3],
                                        [20,1,2.3,14],[16,1,1,21],[32,1,.9,1.5]]){
  assert.deepEqual(fitPhotoInk(pixels,0,0,48,19,size,light,ratio,spare),{
   opacity:photoOpacity(pixels,0,0,48,19,size,light),radius:1
  })
 }
})
