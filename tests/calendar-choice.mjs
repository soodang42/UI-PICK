import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {chromium} from 'playwright'

// Run after node build.mjs. Compare two calendars in the gallery, start with one, book, reopen the
// saved project in a clean browser and use the exported HTML.
const url=new URL('../dist/index.html',import.meta.url).href
const browser=await chromium.launch({executablePath:process.env.UIPICK_CHROMIUM,channel:'chrome'})
const shots=process.env.SHOTS
const stored=()=>JSON.parse(localStorage['uipick.v1.projects']||'[]')
async function open(size,errors){
 const context=await browser.newContext({offline:true,viewport:size,reducedMotion:'reduce',acceptDownloads:true})
 const page=await context.newPage()
 page.setDefaultTimeout(9000)
 page.on('pageerror',e=>errors.push(e.message))
 page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
 return page
}
const without=(project,id)=>JSON.stringify(project.screens.map(s=>s.elements.map(e=>e.id===id?{...e,block:{...e.block,month:undefined}}:e)))
async function journey(name,size){
 const errors=[],page=await open(size,errors),mobile=size.width<760
 const button=(label,within=page)=>within.getByRole('button',{name:label,exact:true})
 const shot=async n=>{if(shots)await page.screenshot({path:shots+'/'+name+'-'+n+'.png'})}
 await page.goto(url)
 await page.getByLabel('서비스 아이디어',{exact:true}).fill('미용실 예약')
 await button('시안 만들기').click()
 const cards=page.locator('.cg-option'),card=cards.first()
 await card.waitFor()
 const others=()=>cards.evaluateAll(list=>list.slice(1).map(e=>e.querySelector('.cg-scene').innerText))
 const words=()=>card.locator('.cg-scene .co-block:not([data-kind=calendar])').allInnerTexts()
 const rest=await others(),same=await words()
 assert.equal(await card.locator('.cg-scene .op-month').count(),0)
 await shot('gallery')
 await button('두 방식 나란히 써 보기',card).click()
 const strip=page.locator('.pc-card[data-form=strip]'),month=page.locator('.pc-card[data-form=month]')
 const tab=async label=>{if(mobile)await page.locator('.pc-tabs').getByRole('button',{name:label}).click()}
 await shot('compare')
 // Choose on one side and see it on the other.
 await tab('월간 달력')
 await button('다음 달',month).click()
 await month.locator('.op-days button:not(:disabled)').nth(11).click()
 await month.locator('.op-hours button:not(:disabled)').first().click()
 const picked=await month.locator('.op-days [aria-pressed=true]').getAttribute('aria-label')
 const time=await month.locator('.op-hours [aria-pressed=true]').innerText()
 await shot('month')
 await tab('가로 날짜 선택')
 assert.equal(await strip.locator('.op-week [aria-pressed=true]').count(),1)
 assert.equal(await strip.locator('.op-hours [aria-pressed=true]').innerText(),time)
 const label=await strip.locator('.op-em').innerText()
 assert.match(label,/^\d+월 \d+일 \(.\) 오[전후] .+ 예약하기$/)
 await tab('월간 달력')
 await button('이 방식으로 바꾸기',month).click()
 await page.locator('.pc').waitFor({state:'detached'})
 // Still in the gallery: only this draft's calendar changed, with the choice kept.
 assert.equal(await card.locator('.cg-scene .op-month').count(),1)
 assert.equal(await card.locator('.cg-scene .op-em').innerText(),label)
 assert.deepEqual(await words(),same)
 assert.deepEqual(await others(),rest)
 await shot('applied')
 await button('직접 체험',card.locator('.cg-buttons')).click()
 const live=page.locator('.cg-try')
 await button('가로 날짜 선택',live).click()
 assert.equal(await live.locator('.op-week.op-days,.op-month').count(),0)
 assert.equal(await live.locator('.op-em').innerText(),label)
 await button('월간 달력',live).click()
 await shot('try')
 await button('이걸로 시작',live).click()
 const canvas=page.locator('.ph-edit .co-block[data-kind=calendar]')
 await canvas.waitFor()
 assert.equal(await canvas.locator('.op-month').count(),1)
 assert.equal(await canvas.locator('.op-em').innerText(),label)
 await page.waitForFunction(()=>JSON.parse(localStorage['uipick.v1.projects']||'[]')[0]?.screens.some(s=>s.elements.some(e=>e.block?.month)))
 const after=(await page.evaluate(stored))[0]
 // The editor offers the same choice, and it changes nothing else.
 await canvas.click()
 if(mobile)await page.locator('.ed-mobile').getByRole('button',{name:'레이어'}).click()
 const panel=page.locator('.ed-right .pc-forms')
 const calendar=after.screens.flatMap(s=>s.elements).find(e=>e.block?.month)
 const form=month=>page.waitForFunction(([id,month])=>JSON.parse(localStorage['uipick.v1.projects'])[0].screens.flatMap(s=>s.elements).some(e=>e.id===id&&!!e.block.month===month),[calendar.id,month])
 await button('가로 날짜 선택',panel).click();await form(false)
 assert.equal(without((await page.evaluate(stored))[0],calendar.id),without(after,calendar.id))
 await button('월간 달력',panel).click();await form(true)
 if(mobile)await page.locator('.ed-mobile').getByRole('button',{name:'캔버스'}).click()
 // Book in the running app.
 await button('실행').click()
 const block=page.locator('.co-block[data-kind=calendar]').last()
 await block.locator('.op-em').scrollIntoViewIfNeeded()
 assert.equal(await block.locator('.op-em').innerText(),label)
 const cut=await block.locator('button').evaluateAll(l=>l.filter(e=>e.scrollWidth>e.clientWidth+1).map(e=>e.innerText))
 assert.deepEqual(cut,[],'clipped buttons')
 await block.locator('.op-em').click()
 const booked=page.locator('.op-booked')
 const text=await booked.innerText()
 assert.ok(text.includes(label.slice(0,label.indexOf(')')+1))&&text.includes(time),text)
 assert.match(text,/시연용/)
 await shot('booked')
 await button('날짜·시간 바꾸기',booked).click()
 assert.equal(await block.locator('.op-em').innerText(),label)
 // Save the project and the HTML.
 await button('내보내기').first().click()
 const saved=page.waitForEvent('download')
 await page.locator('.deliver-save button').click()
 const file=await saved
 const html=await file.path()
 await button('개발 지시서 · 백업').click()
 const [json]=await Promise.all([page.waitForEvent('download'),button('JSON').click()])
 const project=await readFile(await json.path())
 const result={project,name:file.suggestedFilename(),html:await readFile(html),errors}
 await page.context().close()
 // Reopen in a clean browser.
 const again=await open(size,errors)
 await again.goto(url)
 await again.evaluate(()=>localStorage.clear())
 await again.getByRole('button',{name:/내 프로젝트/}).first().click()
 await again.locator('input[type=file]').first().setInputFiles({name:'project.json',mimeType:'application/json',buffer:project})
 await again.waitForFunction(()=>JSON.parse(localStorage['uipick.v1.projects']||'[]').some(p=>p.screens.some(s=>s.elements.some(e=>e.block?.month))))
 const reopened=(await again.evaluate(stored)).find(p=>p.screens.some(s=>s.elements.some(e=>e.block?.month)))
 assert.deepEqual(reopened.screens.map(s=>s.elements.map(e=>[e.block?.kind,e.block?.month,e.action,e.target])),
  after.screens.map(s=>s.elements.map(e=>[e.block?.kind,e.block?.month,e.action,e.target])))
 await again.context().close()
 return result
}
async function player({html,name,errors}){
 assert.match(name,/\.html$/)
 const page=await open({width:390,height:844},errors)
 await page.setContent(html.toString('utf8'))
 const block=page.locator('.co-block[data-kind=calendar]').first()
 await block.locator('.op-month').waitFor()
 await block.locator('.op-em').click()
 assert.match(await page.locator('.op-booked').innerText(),/시연용/)
 await page.context().close()
}
try{
 const runs=await Promise.all([journey('wide',{width:1440,height:900}),journey('phone',{width:390,height:844})])
 await Promise.all(runs.map(player))
 for(const run of runs)assert.deepEqual(run.errors,[])
 console.log('PASS compare, apply, book, reopen and export calendars; saved as '+runs[0].name)
}finally{await browser.close()}
