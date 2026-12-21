import test from 'node:test'
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {readFileSync} from 'node:fs'
const rows=JSON.parse(readFileSync(new URL('fresh-requests.json',import.meta.url)))
const url=new URL(process.env.TRIAL?'../preview.trial.html':'../preview.html',import.meta.url).href

test('원래 문장을 편집기에 넣고 추천된 실제 부품을 연다',async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true})
 const errors=[]
 try{
  const p=await browser.newPage({offline:true,reducedMotion:'reduce',viewport:{width:1420,height:960}})
  p.setDefaultTimeout(4000)
  p.on('pageerror',e=>errors.push(e.message))
  p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url().slice(0,70))})
  await p.goto(url+'#sj-keycaps-02')
  await p.getByRole('button',{name:'요소 바꾸기',exact:true}).click()
  const field=p.locator('#style-ask')
  const candidates=p.locator('.kl-pick b')
  for(const [q,action,targets] of rows){
   await field.fill(q)
   await field.press('Enter')
   await p.locator('.edit-reply').getByText(q,{exact:true}).waitFor()
   await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
   const first=(await candidates.allTextContents())[0]
   if(!targets.includes(first)||await p.locator('.kl input').first().count()===0||await p.locator('.kl input').first().inputValue()!==q){
    errors.push({targets,first,reply:(await p.locator('.edit-reply b').innerText()).slice(0,90)})
    continue
   }
   assert.equal(await p.locator('.kl-open small').innerText(),action)
   await p.locator('.kl-try').first().click()
   await p.locator('.kit-preview [data-ui-demo]').first().waitFor()
   assert.equal(await p.locator('#kit-title').innerText(),first)
   await p.getByRole('button',{name:'그대로 두기',exact:true}).click()
  }
  await field.fill('삭제한 파일을 알림 옆에서 취소할 수 있게 해 줘')
  await field.press('Enter')
  await p.locator('[data-preview=snackbar]').waitFor()
  await field.fill('하단 메뉴는 없애주세요')
  await field.press('Enter')
  await p.locator('.kl-open[aria-expanded=false]').waitFor()
  assert.equal(await candidates.count(),0)
 }finally{await browser.close()}
 assert.deepEqual(errors,[])
})