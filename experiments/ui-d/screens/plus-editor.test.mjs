// Exercise the editor shortcuts on actual connected screens, including locked parts.
import {chromium} from 'playwright'
import assert from 'node:assert/strict'

const file=new URL('./preview.html',import.meta.url).href
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
 for(const [viewport,os] of [[1440,'ios'],[390,'android'],[320,'ios']]){
  const p=await browser.newPage({offline:true,viewport:{width:viewport,height:viewport>800?980:810},reducedMotion:'reduce'})
  p.setDefaultTimeout(5500)
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  try{
   const id='sj-campus-01'
   await p.goto(file+'?os='+os+'&id='+id+'&w=390&h=844#'+id)
   const phone=p.locator('.phone[data-id="'+id+'"]')
   await phone.waitFor()
   await p.evaluate(()=>document.fonts.ready)
   const btn=(name,inEl=p)=>inEl.getByRole('button',{name,exact:true})
   const setting=key=>p.locator('.ui-edit select[data-setting="'+key+'"]')
   const ask=async text=>{
    const field=p.locator('#style-ask')
    await field.fill(text)
    await field.press('Enter')
    await btn('적용',p.locator('.edit-reply')).click()
   }
   await btn('요소 바꾸기').click()
   for(const [slot,label] of [['week','주간 일정'],['list','자주 묻는 질문'],['profile','초대 대상'],['multi','받을 소식'],['sort','검색 결과 정렬']]){
    await ask(label+' 4번으로 바꿔 줘')
    assert.equal(await setting(slot).inputValue(),'sh-'+slot+'-03')
    await btn(label+' 위치 보기').click()
    if(slot==='profile')await btn('초대',phone).click()
    const el=phone.locator('.u-accessory[data-slot="'+slot+'"]')
    await el.waitFor()
    assert.equal(await el.getAttribute('data-part'),'sh-'+slot+'-03')
    assert.ok(await el.evaluate(node=>node.scrollWidth<=node.clientWidth+1))
    if(slot==='week'){
     await btn('초대 대상 위치 보기').click()
     await phone.locator('[data-story=agenda]').waitFor()
     await ask('주간 일정 잠금')
     assert.ok(await setting(slot).isDisabled())
     await ask('주간 일정 잠금 해제')
     assert.ok(await setting(slot).isEnabled())
    }
    if(slot!=='sort'){
     await phone.locator('.j-view [data-qa=back]').first().click()
     if(slot==='profile')await phone.locator('.j-view [data-qa=back]').first().click()
    }
   }
   await btn('개발 지시서').click()
   const doc=await p.getByLabel('지시서 내용').inputValue()
   for(const slot of ['week','list','profile','multi','sort'])assert.ok(doc.includes('sh-'+slot+'-03'))
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true)
   assert.deepEqual(errors,[])
   console.log('PASS shortcuts, chat, locks, active screen guard, export',viewport)
  }finally{await p.close()}
 }
}finally{await browser.close()}
