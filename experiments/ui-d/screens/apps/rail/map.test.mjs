// Run with node apps/rail/map.test.mjs from screens after rebuilding preview.html.
import {chromium} from 'playwright'
import assert from 'node:assert/strict'

const file=new URL('../../preview.html',import.meta.url).href
const sizes=[['ios',320,568],['android',360,640],['ios',430,932],['ios',390,844],['android',360,800],
 ['ios',375,812],['android',412,915],['android',320,640],['android',360,740]]
const id='sj-rail-03',stops=['서울','광명','천안아산','대전','동대구','부산']
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
 const page=await browser.newPage({offline:true,reducedMotion:'reduce',viewport:{width:1440,height:1140},hasTouch:true})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.setDefaultTimeout(5000)
 const phone=page.locator('.phone[data-id="'+id+'"]'),station=phone.locator('.rl-station')
 async function tap(i,k){
  // Cycle between center, dot and label to catch adjacent stations intercepting a real tap.
  const el=k===0?station.nth(i):station.nth(i).locator(k===1?'i':'b')
  const r=await el.boundingBox()
  await page.touchscreen.tap(r.x+r.width/2,r.y+r.height/2)
 }
 async function check(size,start,end){
  const result=await phone.evaluate(e=>{
   const map=e.querySelector('.rl-map'),body=e.querySelector('.rl-body')
   const buttons=Array.from(map.querySelectorAll('button'))
   const m=map.getBoundingClientRect(),boxes=buttons.map(b=>b.getBoundingClientRect()),issues=[]
   if(body.scrollHeight>body.clientHeight+1)issues.push('scroll')
   for(const [i,b] of buttons.entries()){
    const r=boxes[i]
    if(b.offsetHeight<44||b.offsetWidth<44||b.scrollWidth>b.clientWidth+1)issues.push('size '+i)
    if(r.top<m.top||r.bottom>m.bottom||r.left<m.left||r.right>m.right)issues.push('clip '+i)
    if(i&&r.top<boxes[i-1].bottom)issues.push('overlap '+i)
    for(const x of [r.left+5,r.right-5,(r.left+r.right)/2])for(const y of [r.top+5,r.bottom-5,(r.top+r.bottom)/2]){
     if(document.elementFromPoint(x,y)?.closest('button')!==b)issues.push('intercept '+i)
    }
   }
   return {issues,labels:buttons.map(b=>b.innerText)}
  })
  assert.deepEqual(result.issues,[],size+' '+start+'→'+end+' '+JSON.stringify(result.issues))
  assert.deepEqual(result.labels,stops.map((s,i)=>(i===start?'출발 · ':i===end?'도착 · ':'')+s),size)
 }
 for(const [os,w,h] of sizes){
  const size=os+' '+w+'×'+h
  await page.goto(file+'?os='+os+'&id='+id+'&w='+w+'&h='+h+'#'+id)
  await phone.waitFor()
  await page.evaluate(()=>document.fonts.ready)
  await check(size,0,5)
  let count=0
  for(let start=0;start<stops.length;start++)for(let end=0;end<stops.length;end++){
   if(start===end)continue
   await tap(end,count%3)
   await tap(start,(count+1)%3)
   await check(size,start,end)
   count++
  }
  await station.nth(2).press('Enter')
  await station.nth(4).press('Space')
  await check(size,4,2)
  await phone.getByRole('button',{name:'열차 조회',exact:true}).tap()
  assert.equal(await phone.locator('.rl-scroll h2').innerText(),'동대구 → 천안아산')
  console.log('PASS',size,count,'pairs')
 }
 assert.deepEqual(errors,[])
}finally{await browser.close()}
