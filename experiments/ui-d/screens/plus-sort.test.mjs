import {chromium} from 'playwright'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'

const {screens}=JSON.parse(readFileSync(new URL('./manifest.json',import.meta.url)))
const full=process.argv.includes('--all')
const file=new URL('preview.html',import.meta.url).href
const samples=['sj-app-01','sj-campus-03','sj-kiosk-02','sj-stage-01','sj-sky-03','sj-podcast-03']
const browser=await chromium.launch({channel:'chrome',headless:true})
const errors=[]
let checked=0,off=0,limited=0
try{
 for(const [i,s] of screens.entries()){
  const {id}=s
  if(!full&&!samples.includes(id)) continue
  const [os,w,h]=[['ios',390,844],['android',360,740],['ios',320,654]][i%3]
  const p=await browser.newPage({viewport:{width:1460,height:970},offline:true,reducedMotion:'reduce'})
  p.setDefaultTimeout(4800)
  p.on('pageerror',e=>errors.push([id,e.message]))
  try{
   await p.goto(file+'?os='+os+'&id='+id+'&w='+w+'&h='+h+'#'+id)
   const phone=p.locator('.phone[data-id="'+id+'"]')
   await phone.waitFor()
   await p.evaluate(()=>document.fonts.ready)
   await p.getByRole('button',{name:'요소 바꾸기',exact:true}).click()
   const sort=p.locator('.ui-edit select[data-setting="sort"]')
   const toggle=phone.locator('[data-nav-key="search"]:visible')
   if(!await sort.count()){
    assert.equal(await toggle.count(),0)
    off++; continue
   }
   await toggle.click()
   const original=phone.locator('[data-find-result] b')
   const names=await original.allTextContents()
   if(names.length<2){assert.ok(['walk','press'].includes(s.appId),id);limited++;continue}
   const ui=phone.locator('[data-slot="sort"]')
   async function design(v){
    await sort.selectOption(v?'sh-sort-0'+v:'original')
    if(!v)return ui.waitFor({state:'detached'})
    await phone.locator('[data-part="sh-sort-0'+v+'"]').waitFor()
    assert.ok(await ui.evaluate(el=>el.scrollWidth<=el.clientWidth+1))
   }
   await design(1)
   await ui.locator('select').selectOption('title')
   const ordered=names.slice().sort((a,b)=>a.localeCompare(b,'ko',{numeric:true}))
   assert.deepEqual(await original.allTextContents(),ordered)
   const saved=ordered.at(-1)
   await phone.locator('.an-row button[aria-pressed]').last().click()
   await design(2)
   assert.deepEqual(await original.allTextContents(),ordered)
   await ui.getByRole('button',{name:/저장한 항목 먼저/}).click()
   assert.equal(await original.first().textContent(),saved)
   await design(3)
   assert.equal(await ui.locator('button[aria-pressed=true]').textContent(),'저장한 항목 먼저')
   await ui.getByRole('button',{name:'기본 순서'}).click()
   assert.deepEqual(await original.allTextContents(),names)
   await design(0)
   assert.deepEqual(await original.allTextContents(),names)
   assert.equal(await phone.locator('.an-row [aria-pressed=true]').count(),1)
   checked++
  }catch(e){errors.push([id,e.message.slice(0,200)])}
  finally{await p.close()}
 }
}finally{await browser.close()}
console.log({checked,off,limited,issues:errors.length})
if(errors.length)console.log(errors.slice(0,8))
assert.equal(errors.length,0)
