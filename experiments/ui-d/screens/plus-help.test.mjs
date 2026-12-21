// Run after assembling the team preview. --all covers all 180 homes.
import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import {resolve,sep} from 'node:path'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'

const dirIndex=process.argv.indexOf('--dir')
const here=dirIndex<0?new URL('./',import.meta.url):pathToFileURL(resolve(process.argv[dirIndex+1])+sep)
const screens=existsSync(new URL('manifest.json',here))?here:new URL('../../experiments/ui-d/screens/',here)
const preview=new URL('preview.html',screens)
const {apps}=JSON.parse(readFileSync(new URL('manifest.json',screens),'utf8'))
const samples=[['film',0],['ward',1],['campus',2]]
const cases=process.argv.includes('--all')?apps.flatMap(a=>a.variants.map((_,v)=>[a.key,v])):samples
const matrix=[['ios',390,844],['android',360,800],['ios',320,650]]
const browser=await chromium.launch({channel:'chrome',headless:true})
const errors=[]

async function check(key,variant){
 const id=apps.find(a=>a.key===key).variants[variant]
 const [os,w,h]=matrix[variant]
 const page=await browser.newPage({offline:true,reducedMotion:'reduce',viewport:{width:1536,height:1070}})
 page.setDefaultTimeout(4300)
 page.on('pageerror',e=>errors.push([id,e.message]))
 page.on('request',q=>{if(/^https?:/.test(q.url()))errors.push([id,'external request'])})
 try{
  await page.goto(preview.href+'?os='+os+'&w='+w+'&h='+h+'&id='+id+'#'+id)
  const phone=page.locator('.phone[data-id="'+id+'"]')
  await phone.waitFor()
  await page.evaluate(()=>document.fonts.ready)
  const click=q=>phone.locator(q).first().click()
  const prefs=phone.locator('[data-story="prefs"]')
  const help=phone.locator('[data-story="help"]')
  const accessory=slot=>phone.locator('.j-body .u-accessory[data-slot="'+slot+'"]')
  async function swap(slot,n){
   const part=accessory(slot)
   const select=page.locator('.ui-edit select[data-setting="'+slot+'"]')
   if(!await page.locator('.ui-edit:visible').count())await page.getByRole('button',{name:'요소 바꾸기',exact:true}).click()
   const value=n?'sh-'+slot+'-0'+n:'original'
   await select.selectOption(value)
   assert.equal(await select.inputValue(),value)
   if(n){
    await phone.locator('.j-body .u-accessory[data-slot="'+slot+'"][data-part="'+value+'"]').waitFor()
    const overflow=await part.evaluate(el=>[el,el.closest('.j-body'),...el.querySelectorAll('button,label,h4')].some(x=>x.scrollWidth>x.clientWidth+2))
    assert.equal(overflow,false,id+' '+value+' horizontal overflow')
   }else await part.waitFor({state:'detached'})
   return part
  }
  await click('[data-account="my"]')
  await click('.mp-head [data-go="settings"]')
  await click('[data-go="flow-prefs"]')
  const original=prefs.locator('.j-card .j-line')
  await original.first().waitFor()
  const labels=await original.allInnerTexts()
  assert.equal(labels.length,3)
  const values=async rows=>rows.evaluateAll(els=>els.map(el=>el.getAttribute('aria-pressed')==='true'))
  assert.deepEqual(await values(original),[true,true,false])
  await original.first().click()
  const multi=await swap('multi',1)
  const boxes=multi.getByRole('checkbox')
  assert.deepEqual(await boxes.evaluateAll(els=>els.map(el=>el.checked)),[false,true,false])
  await multi.getByRole('checkbox',{name:labels[2],exact:true}).check()
  await swap('multi',2)
  assert.deepEqual(await values(multi.locator('.pill')),[false,true,true])
  await multi.getByRole('button',{name:'전체 해제'}).click()
  await swap('multi',3)
  assert.deepEqual(await values(multi.locator('.row')),[false,false,false])
  const topic=multi.getByRole('button',{name:labels[2],exact:true})
  await topic.click()
  assert.equal(await topic.getAttribute('aria-pressed'),'true')
  await topic.click()
  await swap('multi',0)
  assert.deepEqual(await values(original),[false,false,false])
  await original.last().click()
  await prefs.getByRole('button',{name:/방해 금지/}).click()
  await click('[data-story="quiet"] [data-qa="back"]')
  await click('[data-story="prefs"] [data-dismiss]')
  await click('[data-go="flow-prefs"]')
  await original.first().waitFor()
  assert.deepEqual(await values(original),[false,false,true])
  await click('[data-story="prefs"] [data-dismiss]')
  await click('.mp-head [data-qa="back"]')
  await click('[data-go="help"]')
  await click('[data-go="flow-help"]')
  await help.waitFor()
  const questions=help.locator('.j-card').last().locator('.j-line')
  const names=await questions.allInnerTexts()
  assert.equal(names.length,4)
  const actions=['계정 찾기','영수증 확인','수신 설정','차단 목록 열기']
  async function answer(i){
   const visible=phone.locator('[data-story="faq"] .j-note')
   await visible.waitFor()
   assert.equal(await visible.count(),1)
   assert.equal(await visible.locator('.j-line b').innerText(),actions[i])
   if(i===2){
    await visible.getByRole('button',{name:'수신 설정'}).click()
    await original.first().waitFor()
    assert.deepEqual(await values(original),[false,false,true],'FAQ must reopen the same alert preferences')
    await original.first().click()
    await click('[data-story="prefs"] [data-qa="back"]')
   }
   await click('[data-story="faq"] [data-qa="back"]')
   await help.waitFor()
  }
  const list=await swap('list',1)
  await list.locator('.row').nth(1).click()
  await answer(1)
  await swap('list',2)
  assert.equal(await list.locator('h4').innerText(),names[1])
  await list.getByRole('button',{name:'다음'}).click()
  await list.locator('.strong').click()
  await answer(2)
  await swap('list',3)
  await list.getByRole('button',{name:'4번'}).click()
  await list.locator('.strong').click()
  await answer(3)
  await swap('list',0)
  await questions.first().click()
  await answer(0)
  await help.getByRole('button',{name:'문의하기',exact:true}).click()
  await phone.locator('[data-story="support"] textarea').waitFor()
  await click('[data-story="support"] [data-dismiss]')
  await click('.mp-head [data-qa="back"]')
  await click('.mp-head [data-go="settings"]')
  await click('[data-go="flow-prefs"]')
  await original.first().waitFor()
  assert.deepEqual(await values(original),[true,false,true],'Changes made from FAQ must be saved in settings')
 }catch(e){errors.push([id,e.message.slice(0,300)])}
 finally{await page.close()}
}

try{
 for(let i=0;i<cases.length;i+=4){
  await Promise.all(cases.slice(i,i+4).map(entry=>check(...entry)))
  if((i+4)%20===0)console.log('checked',i+4,'errors',errors.length)
 }
}
finally{await browser.close()}
console.log('notification and FAQ checks',cases.length,'errors',errors.length)
if(errors.length){console.error(errors.slice(0,10));process.exitCode=1}
