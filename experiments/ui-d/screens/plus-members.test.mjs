// Run against the built preview. Add --all-apps to check the editor against each app's MY links.
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {readFileSync} from 'node:fs'

const file=new URL(process.argv.includes('--trial')?'preview.trial.html':'preview.html',import.meta.url).href
const {apps}=JSON.parse(readFileSync(new URL('manifest.json',import.meta.url),'utf8'))
const errors=[]
const browser=await chromium.launch({channel:'chrome',headless:true})
const button=(view,name)=>view.getByRole('button',{name,exact:true})
async function exercise(key,v,os,w,h){
 const id=apps.find(a=>a.key===key).variants[v]
 const page=await browser.newPage({offline:true,reducedMotion:'reduce',viewport:w<375?{width:w,height:h}:{width:1360,height:960}})
 page.setDefaultTimeout(6000)
 page.on('pageerror',e=>errors.push(id+' '+e.message))
 page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(id+' external request')})
 const phone=page.locator('.phone[data-id="'+id+'"]')
 const stage=phone.locator('.j-view')
 const click=name=>button(stage,name).click()
 const slot=key=>stage.locator('.u-accessory[data-slot="'+key+'"]')
 async function change(key,n){
  const expected=n?'sh-'+key+'-0'+n:'original'
  await button(page,'요소 바꾸기').click()
  const select=page.locator('.ui-edit select[data-setting="'+key+'"]')
  await select.selectOption(expected)
  assert.equal(await select.inputValue(),expected)
  await button(page,'패널 닫기').click()
  if(n){
   await slot(key).waitFor()
   assert.equal(await slot(key).getAttribute('data-part'),expected)
   assert(await slot(key).evaluate(e=>[e,...e.querySelectorAll('button,.rail')].every(x=>x.scrollWidth<=x.clientWidth+2)),'horizontal overflow '+id+' '+expected)
  }else assert.equal(await slot(key).count(),0)
 }
 async function day(n){
  assert((await stage.locator('.tk-day>b').innerText()).startsWith('12월 '+n+'일 '))
 }
 try{
  await page.goto(file+'?id='+id+'&os='+os+'&w='+w+'&h='+h+'#'+id)
  await phone.locator('[data-account="my"]').first().click()
  await phone.locator('[data-flow="agenda"]').first().click()
  assert.equal(await stage.locator('.tk-month button').count(),31)
  await click('22일')
  await change('week',1)
  const week=slot('week')
  assert.equal(await week.locator('.rail button').count(),7)
  await day(22)
  await week.locator('button').filter({hasText:'23일'}).click()
  await change('week',2)
  assert.match(await week.locator('[aria-pressed=true]').innerText(),/23일/)
  await week.locator('button').filter({hasText:'24일'}).click()
  await change('week',3)
  assert.match(await week.locator('h4').innerText(),/24일/)
  await button(week,'다음').click()
  await day(24)
  await button(week,'이날 선택').click()
  await day(25)
  await click('다음 주')
  await day(31)
  assert(await button(stage,'다음 주').isDisabled())
  await click('월간 달력 보기')
  assert.equal(await stage.locator('.tk-month button').count(),31)
  await click('1일')
  await day(1)
  assert(await button(stage,'이전 주').isDisabled())
  await click('다음 날')
  assert.match(await week.locator('h4').innerText(),/2일/)
  await change('week',0)
  assert.equal(await stage.locator('.tk-month [aria-pressed=true]').innerText(),'2')
  await click('21일')
  const first=stage.locator('.tk-entry').first()
  const order=await first.locator('b').innerText()
  const done=await first.getAttribute('data-ok')
  await first.locator('button').first().click()
  await change('week',1)
  assert.equal(await first.locator('b').innerText(),order)
  assert.notEqual(await first.getAttribute('data-ok'),done)
  await stage.locator('[data-dismiss]').click()
  await phone.locator('[data-flow="teamSpace"]').first().click()
  await click('초대')
  await stage.locator('.stm-row').filter({hasText:'유리'}).click()
  await change('profile',1)
  const profile=slot('profile'),chosen=stage.locator('.plus-invite-choice b')
  assert.equal(await chosen.innerText(),'유리')
  await profile.locator('button').filter({hasText:'하람'}).click()
  await change('profile',2)
  assert.match(await profile.locator('[aria-pressed=true]').innerText(),/하람/)
  await profile.locator('button').filter({hasText:'지호'}).click()
  await change('profile',3)
  await button(profile,'다음').click()
  assert.equal(await chosen.innerText(),'지호')
  assert.equal(await profile.locator('button.row').getAttribute('aria-pressed'),'false')
  await profile.locator('button').filter({hasText:'유리'}).click()
  assert.equal(await chosen.innerText(),'유리')
  assert.equal(await profile.locator('button.row').getAttribute('aria-pressed'),'true')
  await change('profile',0)
  assert.match(await stage.locator('.stm-row[aria-pressed=true]').innerText(),/유리/)
  await click('멤버와 초대 확인')
  assert.equal(await button(stage,'초대 취소').count(),0)
  await stage.locator('.j-bar [data-qa=back]').click()
  await click('권한 고르기')
  assert.match(await stage.locator('.stm-row').innerText(),/유리/)
  await stage.locator('.j-line').filter({hasText:'댓글'}).click()
  await click('가상 초대 만들기')
  const pending=stage.locator('.j-card').filter({has:button(page,'초대 취소')})
  assert.equal(await pending.count(),1)
  assert.match(await pending.innerText(),/유리/)
  assert.match(await pending.innerText(),/댓글 권한/)
  await click('초대')
  await change('profile',2)
  assert.equal(await profile.locator('button').filter({hasText:'유리'}).count(),0)
  console.log('PASS',id,os,w,h)
 }finally{await page.close()}
}
async function coverage(os,w,h){
 const page=await browser.newPage({offline:true,reducedMotion:'reduce',viewport:{width:w,height:h}})
 page.setDefaultTimeout(4000)
 page.on('pageerror',e=>errors.push(os+' '+e.message))
 page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(os+' external request')})
 const links=[['week','agenda'],['profile','teamSpace']]
 const counts={week:0,profile:0}
 try{
  for(const [i,{key,variants}] of apps.entries()){
   if(i%10===0){
    await page.goto(file+'?os='+os+'&w='+w+'&h='+h+'&batch='+i+'#'+key)
   }else await page.selectOption('#project',key,{force:true})
   const main=page.locator('main[data-key="'+key+'"]')
   await main.waitFor()
   const phone=main.locator('.phone[data-id="'+variants[0]+'"]')
   await phone.waitFor()
   await phone.locator('[data-account=my]').first().click()
   const tools=phone.locator('[data-view=my] .mp-tools')
   await phone.locator('[data-view=my]').waitFor()
   await main.locator('button[aria-label="요소 바꾸기"]').click()
   const edit=main.locator('.ui-edit')
   await edit.waitFor()
   const applied=[]
   for(const [slot,field] of links){
    const select=edit.locator('select[data-setting="'+slot+'"]')
    const expected=await tools.locator('[data-flow="'+field+'"]').count()>0
    assert.equal(await select.count(),Number(expected),key+' '+os+' '+slot)
    if(!expected)continue
    const choices=await select.locator('option').evaluateAll(nodes=>nodes.map(n=>n.value))
    assert.deepEqual(choices,['original',...[1,2,3].map(n=>'sh-'+slot+'-0'+n)],key+' '+os+' '+slot)
    const n=counts[slot]++%3+1
    await select.selectOption(choices[n])
    applied.push([slot,field,choices[n]])
   }
   await button(page,'패널 닫기').click()
   if(!applied.length)continue
   const stage=phone.locator('.j-view')
   for(const [slot,field,part] of applied){
    await tools.locator('[data-flow="'+field+'"]').first().click()
    if(field==='teamSpace')await button(stage,'초대').click()
    const widget=stage.locator('.u-accessory[data-slot="'+slot+'"][data-part="'+part+'"]')
    await widget.waitFor()
    assert(await widget.evaluate(e=>[e,...e.querySelectorAll('button,.rail')].every(x=>x.scrollWidth<=x.clientWidth+2)),'overflow '+key+' '+part)
    await stage.locator('[data-dismiss]').click()
   }
  }
  assert.deepEqual(counts,{week:42,profile:20})
  console.log('PASS coverage',os,w,h,apps.length,counts)
 }finally{await page.close()}
}
try{
 await exercise('campus',0,'ios',390,844)
 await exercise('walk',2,'android',360,800)
 await exercise('campus',1,'ios',320,690)
 if(process.argv.includes('--all-apps')){
  await coverage('android',320,690)
  await coverage('ios',390,844)
 }
 assert.deepEqual(errors,[])
}finally{await browser.close()}
