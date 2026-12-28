// node tests/studio-insert.mjs · offline, scoped to an isolated copy of dist/index.html
// Verify inserted components in flow and on a synthetic absolute-layer page.
// studio-edit-transfer.mjs covers the ZIP containers. This checks rendered styles and controls.
import {strict as assert} from 'node:assert'
import {copyFileSync,existsSync,mkdirSync,mkdtempSync,realpathSync,rmSync} from 'node:fs'
import {dirname,join} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {chromium} from 'playwright'

const button=(scope,name)=>scope.getByRole('button',{name,exact:true})
const brief='친구랑 캠 켜놓고 공부하는 앱을 만들고 싶어. 타이머, 채팅방, 친구 초대, 공부 통계가 필요해.'
const root=fileURLToPath(new URL('../.local/test-studio/',import.meta.url))
mkdirSync(root,{recursive:true})
const dir=mkdtempSync(join(root,'insert-'))
const privateDir=realpathSync(dir)
const app=join(dir,'studio.html')
const errors=[]
const browser=await chromium.launch({headless:true,...(existsSync(chromium.executablePath())?{}:{channel:'chrome'})})
try{
 copyFileSync(new URL('../dist/index.html',import.meta.url),app)
 const context=await browser.newContext({offline:true,serviceWorkers:'block',acceptDownloads:true,reducedMotion:'reduce',viewport:{width:1590,height:919}})
 context.setDefaultTimeout(8000)
 await context.route(/^https?:/,route=>{errors.push('unexpected network request');return route.abort()})
 context.on('page',tab=>tab.on('pageerror',error=>errors.push(error.message)))
 const page=await context.newPage()
 await page.goto(pathToFileURL(app).href)
 await page.getByLabel('서비스 아이디어',{exact:true}).fill(brief)
 await button(page,'시안 만들기').click();await button(page,'없어요, AI에 맡길게요').click()
 await button(page,'이걸로 시작').first().click()
 await page.locator('.editor').waitFor()
 await page.evaluate(()=>document.fonts.ready)
 assert.equal(await page.locator('.dr-log .dr-ask').first().textContent(),brief)

 const editor=page.locator('.ed-center .ed-phone-wrap')

 const right=page.locator('.ed-right')
 const lib=page.locator('.ed-left')
 const add=async name=>{
  await lib.getByLabel('UI 요소 검색').fill(name)
  await button(lib,name+' 추가').click()
  await editor.locator('.ph-el[data-selected=true]').waitFor()
 }
 const capture=async view=>{
  await view.locator('.ld-kind-primary-button .ld-primary').waitFor()
  await view.locator('.ld-kind-price-table table').waitFor()
  return view.evaluate(root=>{
   const style=selector=>{
    const css=getComputedStyle(root.querySelector(selector))
    return {bg:css.backgroundColor,color:css.color,radius:css.borderTopLeftRadius,font:css.fontFamily.split(',')[0]}
   }
   return {button:style('.ld-kind-primary-button .ld-primary'),table:style('.ld-kind-price-table .ldx-box'),
    chip:style('.ld-kind-price-table .ldx-chips [aria-pressed=true]')}
  })
 }
 const changeAppearance=async key=>{
  await button(right.locator('.ed-tabs'),'앱 스타일').click()
  await right.locator('summary').filter({hasText:'글꼴과 모서리'}).evaluate(el=>{el.parentElement.open=true})
  await right.getByLabel('전체 글꼴',{exact:true}).selectOption({label:'궁서'})
  await right.locator('#all-radius').press(key)
  await button(right.locator('.ed-tabs'),'레이어·속성').click()
 }

 await button(lib,'요소 추가').click()
 await add('주요 버튼')
 await add('가격 비교표')
 const original=await capture(editor)
 const accent=await editor.locator('.ph-frame').evaluate(el=>{
  const hex=getComputedStyle(el).getPropertyValue('--co-accent').trim()
  return 'rgb('+hex.slice(1).match(/../g).map(c=>parseInt(c,16)).join(', ')+')'
 })
 await changeAppearance('Home')
 const square=await capture(editor)
 await changeAppearance('End')
 const round=await capture(editor)
 assert.equal(round.button.font,'Gungsuh')
 assert.equal(round.table.font,'Gungsuh')

 // Model the provider's 360-unit layout without making any API requests.
 await page.evaluate(()=>{
  const key='uipick.v1.projects'
  const [p]=JSON.parse(localStorage.getItem(key))
  const draft=p.composed, design=draft.design.variants[draft.index]
  draft.origin='ai'
  const screen=p.screens.find(s=>s.id==='home')
  const item=screen.elements[0]
  item.block.plane={x:20,y:30,w:314,h:70,fill:'none',end:'none',radius:0,stroke:'none',edge:0,color:design.ink,size:26,weight:700,align:'l',icon:'',paths:[]}
  design.canvas={height:810,nav:{height:62,inset:10,bottom:10,radius:16,top:false,fill:design.bg,stroke:'none',active:design.accent,ink:design.ink,selected:design.ink,size:12,icon:24,gap:4,weight:600,positions:[],widths:[],lifts:[],corners:[],labels:[],icons:[],inline:[]}}
  screen.elements=[item]
  design.pages[0].blocks=[item.block]
  localStorage.setItem(key,JSON.stringify([p]))
 })
 await page.reload()
 await editor.locator('.ph-scroll[data-canvas] [data-plane]').waitFor()

 await button(lib,'요소 추가').click()
 await add('주요 버튼')
 await add('가격 비교표')
 const before=await capture(editor)
 const table=editor.locator('.ld-kind-price-table')
 await table.scrollIntoViewIfNeeded()
 assert.ok(await table.evaluate(node=>{
  const box=node.getBoundingClientRect(),viewport=node.closest('.ph-scroll')
  const first=viewport.querySelector('[data-plane]').getBoundingClientRect()
  return box.top>=first.bottom&&viewport.scrollHeight>viewport.clientHeight
 }),'added control must be reachable below the existing artwork')
 await button(page,'내보내기').click()
 await page.locator('.deliver-choice').filter({hasText:'바로 실행하는 HTML'}).click()
 const [download]=await Promise.all([page.waitForEvent('download'),page.locator('.deliver-save button').click()])
 const html=join(dir,'inserted.html')
 await download.saveAs(html)
 const tab=await context.newPage()
 await tab.setViewportSize({width:390,height:844})
 await tab.goto(pathToFileURL(html).href)
 const frame=tab.locator('.ph-frame')
 await frame.locator('.ph-scroll[data-canvas]').waitFor()
 assert.deepEqual(await capture(frame),before,'inserted styles must survive export')
 // The runnable HTML carries the app runtime, so the billing switch works.
 const price=frame.locator('.ld-kind-price-table table')
 const monthly=await price.innerText()
 await frame.locator('.ld-kind-price-table .ldx-chips button').last().click()
 assert.notEqual(await price.innerText(),monthly,'billing period switch')
 assert.deepEqual(errors,[])
 assert.equal(original.button.bg,accent,'button uses the app accent')
 assert.equal(original.chip.bg,accent,'table uses the app accent')
 assert.notEqual(square.button.radius,round.button.radius,'button reacts to app corner changes')
 assert.notEqual(square.table.radius,round.table.radius,'table reacts to app corner changes')
 console.log('PASS inserted component styles, synthetic canvas, exported controls')
}finally{
 await browser.close()
 // Only the fresh, private directory created by mkdtempSync above.
 assert.equal(realpathSync(dir),privateDir)
 assert.equal(dirname(privateDir),realpathSync(root))
 rmSync(dir,{recursive:true})
}
