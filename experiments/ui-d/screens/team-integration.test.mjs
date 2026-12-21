import {chromium} from 'playwright'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {readFileSync,mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
import {controls} from './part-controls.mjs'

process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const manifest=JSON.parse(readFileSync('manifest.json','utf8'))
const catalog=JSON.parse(readFileSync('../parts/catalog.json','utf8')).items
assert.equal(manifest.parts,'team','먼저 팀 부품으로 빌드하세요')
const base=pathToFileURL(resolve('preview.html')).href
const registry=new Map(catalog.map(x=>[x.id,x]))
const errors=[]
const browser=await chromium.launch({channel:'chrome',headless:true})
const cases=[]
const archive=process.argv.includes('--evidence')?resolve('../../../.local/app-evidence'):null
if(archive)mkdirSync(archive,{recursive:true})
for(const slot of manifest.slots) {
 const {screenId,slotId,family,partId,baseId}=slot
 assert.equal(slotId,screenId+'-'+family)
 assert.equal(registry.get(partId)?.baseId,baseId)
 assert.equal(registry.get(partId)?.family,family)
}
async function one(key,id,os,w,h){
 const page=await browser.newPage({offline:true,viewport:{width:1440,height:980},reducedMotion:'reduce'})
 try{
  page.setDefaultTimeout(4500)
  page.on('pageerror',e=>errors.push(id+' '+e.message))
  page.on('request',q=>{if(/^https?:/.test(q.url()))errors.push('external request')})
  await page.goto(base+'?os='+os+'&id='+id+'&w='+w+'&h='+h+'#'+id)
  const phone=page.locator('.phone[data-id="'+id+'"]')
  await phone.waitFor()
  await page.evaluate(()=>document.fonts.ready)
  const click=q=>phone.locator(q).first().click()
  const open=()=>page.getByRole('button',{name:'요소 바꾸기'}).click()
  const row=key==='film'?'1':'0-930'
  const target=key==='film'?'Mio 28':'15:30'
  if(key==='film'){
   await click('[data-fi=compare]')
   await click('[data-fi=period]')
   await click('[data-date="12"]')
   await click('[data-days="2"]')
   await click('[data-fi=apply]')
   await phone.locator('.fi-pair button').first().click()
   await click('[data-pick="0"]')
  }else{
   await click('[data-qa=start]')
   await click('[data-qa=adjust]')
   await click('.st-pills button:first-child')
  }
  await click('[data-row="'+row+'"]')
  const {action,cancel,dialog}=controls(phone)
  await open()
  const select=f=>page.locator('.ui-edit select[aria-label="'+f+'"]')
  async function ensure(family,index){
   const current=phone.locator('[data-slot="'+family+'"]:visible').last()
   const token=family==='table'?'비교표':'주요 버튼'
   await select(token).selectOption({index})
   const partId=await select(token).inputValue()
   const record=registry.get(partId)
   const slot=manifest.slots.find(x=>x.screenId===id&&x.family===family)
   assert.equal(await current.getAttribute('data-base-id'),slot.baseId)
   assert.equal(await current.getAttribute('data-slot-id'),slot.slotId)
   assert.equal(record.baseId,slot.baseId)
   assert.equal(await current.locator('[data-part]').getAttribute('data-part'),partId)
   const style=await current.evaluate(el=>{
    const parent=getComputedStyle(el.closest('.phone')),inner=getComputedStyle(el.querySelector('.uid-parts'))
    const val=(style,key)=>style.getPropertyValue(key).trim()
    const grid=el.querySelector('.up-grid')
    return [parent.fontFamily,inner.fontFamily,val(parent,'--ui-radius'),val(inner,'--p-r'),val(parent,'--ui-accent'),val(inner,'--p-ac'),grid?grid.scrollWidth-grid.clientWidth:0]
   })
   for(let i=0;i<6;i+=2){assert.ok(style[i]);assert.equal(style[i],style[i+1],id+' '+partId+' '+style)}
   if(index===1&&family==='table')assert.ok(style[6]<=1,id+' '+style[6]+'px hidden')
   assert.equal(await phone.locator('[data-row="'+row+'"]').getAttribute('aria-pressed'),'true')
   assert.ok((await phone.innerText()).includes(target))
   if(key==='film')assert.match(await phone.innerText(),/28,000원/)
  }
  let size
  async function capture(stage){
   if(!archive)return
   const group=key==='film'?'table':'button'
   await phone.locator('[data-slot="'+group+'"]:visible').last().evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}))
   await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))))
   const bytes=await phone.screenshot({path:resolve(archive,id+'-'+os+'-'+stage+'.png'),animations:'disabled'})
   const bounds=[bytes.readUInt32BE(16),bytes.readUInt32BE(20)]
   if(size)assert.deepEqual(bounds,size)
   size=bounds
  }
  await capture('before')
  for(const i of [1,2,0]){
   await ensure('table',i);await ensure('button',i)
   if(i===1)await capture('after')
  }
  const family=key==='film'?'비교표':'주요 버튼'
  const lock=page.locator('button[title="'+family+' 잠금"]')
  const swap=select(family),before=await swap.inputValue()
  await swap.selectOption({index:1})
  const chosen=await swap.inputValue()
  await lock.click()
  const undo=page.locator('.ui-undo')
  assert.ok(await swap.isDisabled()&&await undo.isDisabled())
  assert.equal(await swap.inputValue(),chosen)
  await lock.click()
  await undo.click()
  assert.equal(await swap.inputValue(),before)
  assert.equal(await phone.locator('[data-row="'+row+'"]').getAttribute('aria-pressed'),'true')
  await swap.selectOption({index:1})
  await lock.click()
  if(key==='stage'){
   for(const i of [0,1,2]){
    await select('확인창').selectOption({index:i})
    await action()
    await dialog.waitFor()
    assert.equal(await dialog.count(),1)
    assert.match(await dialog.innerText(),/새벽열차/)
    const bb=await phone.boundingBox(),box=await dialog.boundingBox()
    assert.ok(box.x>=bb.x-1&&box.y>=bb.y-1&&box.x+box.width<=bb.x+bb.width+1&&box.y+box.height<=bb.y+bb.height+1,'outside phone')
    assert.equal(await phone.locator('.st-layer').last().evaluate(n=>getComputedStyle(n).visibility),'visible')
    await cancel()
   }
  }else{
   await action()
   await click('[data-qa=back]')
   assert.equal(await phone.locator('[data-row="'+row+'"]').getAttribute('aria-pressed'),'true')
  }
  const sibling=manifest.apps.find(a=>a.key===key).variants.find(x=>x!==id)
  await page.goto(base+'?os='+os+'&id='+sibling+'#'+sibling)
  await open()
  assert.equal(await swap.inputValue(),before)
  assert.ok(await swap.isEnabled())
  await page.goto(base+'?os='+os+'&id='+id+'#'+id)
  await open()
  assert.equal(await swap.inputValue(),chosen)
  assert.ok(await swap.isDisabled())
  cases.push([id,os,w])
 }finally{await page.close()}
}
try{
 await Promise.all([['ios',390,844],['android',360,800]].map(async dims=>{
  for(const key of ['stage','film']) for(const id of manifest.apps.find(a=>a.key===key).variants)
    try{await one(key,id,...dims)}catch(e){errors.push([id,dims[0],e.stack.slice(0,440)])}
 }))
}finally{await browser.close()}
console.log(cases.length+' integrated journeys · '+manifest.slots.length+' slots · '+errors.length+' issues')
if(errors.length){console.error(errors.slice(0,4));process.exitCode=1}
