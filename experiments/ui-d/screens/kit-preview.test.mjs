import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import {chromium} from 'playwright'
import {entries} from './ranker/model.ts'
import {resolve} from 'node:path'

const url=new URL(process.env.TRIAL?'preview.trial.html':'preview.html',import.meta.url).href
test('A private tryout can be dismissed, applied, compared, and locked without touching existing values',async()=>{
 const browser=await chromium.launch({channel:'chrome'})
 const errors=[]
 try{
  const p=await browser.newPage({offline:true,viewport:{width:1420,height:980},reducedMotion:'reduce'})
  p.setDefaultTimeout(4200)
  p.on('pageerror',e=>errors.push(e.message))
  p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url().slice(0,90))})
  await p.goto(url+'?os=ios#sj-keycaps-02')
  const btn=name=>p.getByRole('button',{name,exact:true})
  const dialog=p.locator('.kit-preview')
  const home=p.locator('.phone:visible')
  const trigger=id=>p.locator('[data-preview="'+id+'"]').click()
  const settings=()=>p.evaluate(()=>localStorage.getItem('studio4.styles'))
  await btn('요소 바꾸기').click()
  await p.locator('.kl-open').click()
  await p.locator('.kl select').selectOption({label:'목록 탐색'})
  const before=await settings()
  await trigger('pro-products')
  await dialog.locator('.ex-row button').click()
  assert.equal(await dialog.locator('.ex-row button').getAttribute('aria-pressed'),'true')
  await btn('다음 요소').click()
  await btn('이전 요소').click()
  await dialog.locator('[data-ui-demo=pro-products]').waitFor()
  await btn('그대로 두기').click()
  assert.equal(await settings(),before)
  await trigger('pro-products')
  await dialog.locator('.kp-apply').click()
  await home.locator('.ex-row button').click()
  const changed=await settings()
  assert.notEqual(changed,before)
  await trigger('pro-map-list')
  await p.keyboard.press('Escape')
  assert.equal(await settings(),changed)
  assert.equal(await home.locator('.ex-row button').getAttribute('aria-pressed'),'true')
  await p.locator('[title="홈 바로가기 잠금"]').click()
  await trigger('pro-gallery')
  assert.equal(await dialog.locator('.kp-apply').isDisabled(),true)
  await btn('체험 닫기').click()
  await p.locator('[title="홈 바로가기 잠금"]').click()
  await trigger('pro-gallery')
  await btn('이걸로 교체').click()
  await home.locator('[data-ui-demo=pro-gallery]').waitFor()
  assert.equal(await p.locator('[data-kit-item]').count(),1)
  for(const name of ['pro-month','waiting-queue','pro-products']){
   if(!process.env.SHOTS)break
   const item=entries.find(e=>e.id===name)
   await p.locator('.kl select').selectOption({label:item.actions[0]})
   await trigger(name)
   await dialog.screenshot({path:resolve(process.env.SHOTS,name+'.png')})
   await btn('체험 닫기').click()
  }
  for(const height of [620,694]){
  await p.setViewportSize({width:320,height})
  if(!await p.locator('.kl-open').isVisible())await btn('요소 바꾸기').click()
  if(!await p.locator('.kl select').isVisible())await p.locator('.kl-open').click()
  for(const action of new Set(entries.map(c=>c.actions[0]))){
    await p.locator('.kl select').selectOption({label:action})
    const items=entries.filter(c=>c.actions.includes(action))
    await trigger(items[0].id)
    for(const item of items){
     const demo=dialog.locator('[data-ui-demo="'+item.id+'"]')
     await demo.waitFor()
     if(item.id.endsWith('sheet')){
       await demo.locator('.kd-choice-line button').click()
       await demo.locator('.kd-sheet').waitFor()
     }
     const fit=await dialog.evaluate(d=>{
       const content=d.querySelector('.kp-viewport')
       const bounds=d.getBoundingClientRect()
       const action=content.querySelector('.kd-sheet .kd-apply,.kd-action-row>.kd-apply,.kd-choice-line button')
       const clipped=action?action.getBoundingClientRect().bottom-content.getBoundingClientRect().bottom:0
       return [Math.max(d.scrollWidth-d.clientWidth,content.scrollWidth-content.clientWidth),bounds.right-innerWidth,bounds.bottom-innerHeight,clipped]
     })
     if(fit.some(x=>x>2))errors.push([height,item.id,fit])
     await btn('다음 요소').click()
    }
    await btn('체험 닫기').click()
  }
  }
 }finally{await browser.close()}
 assert.deepEqual(errors,[])
})
