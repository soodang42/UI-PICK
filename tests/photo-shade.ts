import test from 'node:test'
import assert from 'node:assert/strict'
import {photoOpacity} from '../src/composed/photoShade'

test('caption regression preserves dark artwork and matches the measured lightness and type scale',()=>{
 const shade=(tone:number,size=16,text=1)=>photoOpacity(new Uint8ClampedArray(40000).fill(tone),0,0,40,25,size,text)
 assert(shade(22)<.04)
 assert(shade(70)<shade(170))
 assert(shade(170)<shade(255))
 assert(shade(255)>shade(255,32))
 assert(shade(180,16,.84)>shade(180,16,1))
 assert(shade(255)>.55&&shade(255)<.65)
 assert.equal(shade(255,14,NaN),1-90/255)
})

test('bright paper outside the caption does not change the shade',()=>{
 const pixels=new Uint8ClampedArray(40000).fill(24)
 const opacity=()=>photoOpacity(pixels,0,0,30,12,15,1)
 const before=opacity()
 pixels.fill(255,12*100*4)
 assert.equal(opacity(),before)
 pixels.fill(255,0,100*4)
 assert(opacity()>before+.3)
})
