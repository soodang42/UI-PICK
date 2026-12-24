// No API calls. Checks the three-choice flow requested in the day 11 handoff.
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
const browser=await chromium.launch({headless:true,channel:'chrome'})
const errors=[]
const prompt='동네 철새 관찰 모임에서 발견한 새를 사진과 메모로 기록하고, 날짜별로 검색하고 지도에 위치를 표시하고 싶어. 채팅은 빼 줘.'
const state=()=>JSON.parse(localStorage.getItem('uipick.v1.projects'))[0]
const elements=p=>p.screens.find(s=>s.id==='home').elements
const action=p=>elements(p).find(e=>e.block?.kind==='button')
const color='#7032b4'
try{
 for(const device of ['iOS','Android']){
  const page=await browser.newPage({offline:true,viewport:{width:1510,height:940},reducedMotion:'reduce'})
  page.setDefaultTimeout(9000)
  page.on('pageerror',e=>errors.push(e.message))
  await page.route(/^https?:/,route=>{errors.push('unexpected network request');return route.abort()})
  const btn=(name,scope=page)=>scope.getByRole('button',{name,exact:true}).first()
  const home=page.locator('.ed-center .ed-phone-wrap .ph-frame[data-screen=home]')
  try{
   await page.goto(new URL('../dist/index.html',import.meta.url).href)
   await page.getByLabel('사용할 휴대폰').selectOption(device)
   await page.getByLabel('서비스 아이디어').fill(prompt)
   await btn('시안 만들기').click()
   const cards=page.locator('.cg-option')
   await cards.nth(2).waitFor()
   assert.equal(await cards.count(),3)
   const names=await cards.locator('.cg-name strong').allTextContents()
   assert.equal(new Set(names).size,3)
   await btn('이걸로 시작',cards.first()).click()
   await home.waitFor()
   const before=await page.evaluate(state)
   assert.equal(before.device,device)
   for(const variant of before.composed.design.variants){
    const tools=variant.pages.flatMap(p=>p.blocks.map(b=>b.kind))
    for(const k of ['field','photo','search','map'])assert.ok(tools.includes(k),k+' missing')
    assert.ok(!tools.includes('chat'))
   }
   assert.ok(action(before)?.target)
   await page.getByLabel('디자인 변경 대화').first().fill('현재 화면의 버튼 색상을 '+color+'로 바꿔 줘')
   await btn('변경 제안 보기').click()
   await btn('1개 적용',page.locator('.dr-resolution')).click()
   await page.waitForFunction(c=>localStorage['uipick.v1.projects'].includes(c),color)
   assert.equal(action(await page.evaluate(state)).style.bg,color)
   const lib=page.locator('.ed-left')
   await btn('요소 추가',lib).click()
   await lib.getByLabel('UI 요소 검색').fill('주요 버튼')
   await btn('주요 버튼 추가',lib).click()
   await home.locator('.ld-kind-primary-button .ld-primary').first().waitFor()
   const added=await page.evaluate(state)
   assert.equal(elements(added).length,elements(before).length+1)
   await btn('실행',page.locator('.ed-switch')).click()
   await home.locator('[data-element="'+action(before).id+'"] button').first().click()
   await page.locator('.ed-center .ph-frame[data-screen="'+action(before).target+'"]').first().waitFor()
   await page.reload()
   await page.locator('.editor').waitFor()
   const again=await page.evaluate(state)
   assert.equal(again.id,before.id)
   assert.equal(elements(again).length,elements(added).length)
   assert.equal(action(again).style.bg,color)
   assert.equal(action(again).target,action(before).target)
   await btn('내보내기').click()
   await btn('개발 지시서 · 백업').click()
   const [file]=await Promise.all([page.waitForEvent('download'),btn('TXT').click()])
   const chunks=[]
   for await(const chunk of await file.createReadStream())chunks.push(chunk)
   const brief=Buffer.concat(chunks).toString('utf8')
   assert.ok(brief.includes(action(before).label))
   assert.ok(brief.includes('주요 버튼'))
   assert.deepEqual(errors,[])
   console.log(device,names,'chat, insert, run, route, reopen passed')
  }catch(error){
   console.error((await page.locator('body').innerText()).slice(-280),errors)
   throw error
  }finally{await page.close()}
 }
}finally{await browser.close()}
