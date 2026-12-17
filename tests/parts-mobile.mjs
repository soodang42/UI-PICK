import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'

// Run from UI-PICK. --preview emits captures in memory, without writing files.
const browser=await chromium.launch({channel:'chrome',headless:true})
const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,offline:true})
const page=await context.newPage()
const touch=await context.newCDPSession(page)
page.setDefaultTimeout(4800)
const issues=[]
page.on('pageerror',e=>issues.push(e.message))
page.on('console',e=>{if(e.type()==='error')issues.push(e.text().slice(0,180))})
page.on('request',r=>{if(/^https?:/.test(r.url()))issues.push(r.url())})
const edit=page.locator('.ph-edit[data-screen="app-cards"]')
const run=page.locator('.ph-run[data-screen="app-cards"]')
const part=name=>edit.locator('[data-card-part="'+name+'"]')
const frame=name=>edit.locator('.part-box[data-part="'+name+'"]')
const panel=page.locator('.part-panel:visible')
const nav=name=>page.locator('.ed-mobile').getByRole('button',{name,exact:true})
const saved=()=>page.evaluate(()=>{
  const p=JSON.parse(localStorage.getItem('uipick.v1.projects'))[0]
  return p.screens.find(s=>s.id==='app-cards').elements.find(e=>e.type==='app-cards-poster')
})
async function snap(label){
  if(process.argv.includes('--preview')){
    await page.waitForTimeout(230)
    console.log('MOBILE_'+label+'='+(await page.screenshot({type:'jpeg',quality:84})).toString('base64'))
  }
}
async function point(locator){
  await locator.waitFor()
  const b=await locator.boundingBox()
  assert.ok(b&&b.width>0&&b.height>0)
  const x=b.x+b.width/2,y=b.y+b.height/2
  assert.ok(x>0&&x<390&&y>0&&y<844,'Control center outside touch viewport '+JSON.stringify(b))
  return {x,y}
}
async function tap(locator){
  const {x,y}=await point(locator)
  await page.touchscreen.tap(x,y)
}
// Playwright touchscreen.tap cannot drag. Send native Chrome touch input to
// this page only, preserving hit testing, scroll interception and pointer capture.
async function swipe(locator,dx,dy){
  const {x,y}=await point(locator)
  const send=(type,t)=>touch.send('Input.dispatchTouchEvent',{type,touchPoints:t==null?[]:[{id:1,x:x+dx*t,y:y+dy*t}]})
  await send('touchStart',0)
  try{
    for(let i=1;i<=10;i++)await send('touchMove',i/10)
  }finally{await send('touchEnd')}
  await page.waitForTimeout(160)
}
const shift=async(name,expected)=>{
  await page.waitForFunction(({name,expected})=>{
    const p=JSON.parse(localStorage.getItem('uipick.v1.projects'))[0]
    const el=p.screens.find(s=>s.id==='app-cards').elements.find(e=>e.type==='app-cards-poster')
    return Object.entries(expected).every(([k,v])=>el.parts?.['poster.'+name]?.[k]===v)
  },{name,expected},{timeout:2000})
}
async function geometry(root){
  return root.locator('.pcs-poster').evaluate(node=>{
    const r=node.getBoundingClientRect(),zoom=r.width/parseFloat(getComputedStyle(node).width)
    function bounds(s){
      const b=node.querySelector(s).getBoundingClientRect()
      return [b.x-r.x,b.y-r.y,b.width,b.height].map(v=>v/zoom)
    }
    return {heart:bounds('.pcs-fav'),title:bounds('.pcs-title'),cover:bounds('.pcs-cover')}
  })
}
function close(actual,expected){
  assert.ok(actual.every((x,i)=>Math.abs(x-expected[i])<1.6),actual+' / '+expected)
}
let step='project'
try{
  await page.goto(pathToFileURL('UI-PICK-Demo.html').href)
  await page.locator('.pk-photo-idea').tap()
  await page.getByRole('button',{name:'디자인 시작',exact:true}).tap()
  await page.locator('.fl-card[data-page="app-cards"] .fl-edit').tap()
  await edit.locator('.pcs-cover').waitFor()
  await page.evaluate(()=>document.fonts.ready)
  await tap(edit.locator('.pcs-cover'))
  await edit.locator('.ph-el[data-selected=true]:has(.pcs-poster)').waitFor()
  const initial=await saved()
  const before=await geometry(edit)
  step='heart tap'
  await tap(part('heart'))
  await frame('heart').waitFor()
  assert.equal(await part('heart').getAttribute('data-edit-part'),'active')
  step='touch drag'
  await swipe(part('heart'),-52,44)
  const moved=(await saved()).parts?.['poster.heart']
  assert.ok(moved&&moved.x<-20&&moved.y>20,JSON.stringify(moved))
  assert.equal(moved.scale??100,100)
  step='touch resize'
  await swipe(frame('heart').locator('.part-grip'),10,10)
  const heart=(await saved()).parts['poster.heart']
  assert.ok(heart.scale>110,JSON.stringify(heart))
  assert.equal(heart.x,moved.x)
  assert.equal(heart.y,moved.y)
  const resized=await geometry(edit)
  close(resized.cover,before.cover)
  close(resized.title,before.title)
  close(resized.heart.slice(2),before.heart.slice(2).map(n=>n*heart.scale/100))
  await snap('HEART')
  step='properties'
  await nav('속성').tap()
  await panel.locator('[data-pick="title"]').tap()
  assert.equal(await panel.locator('[data-pick="title"]').getAttribute('aria-pressed'),'true')
  const title='Blue Star'
  step='copy input'
  const input=panel.getByLabel('부분 문구',{exact:true})
  await input.tap()
  await input.fill(title)
  await shift('title',{text:title})
  await snap('TEXT')
  step='touch nudge'
  await panel.locator('.part-move button[title^="위"][title$="5px"]').tap()
  await shift('title',{y:-5})
  await nav('화면').tap()
  await frame('title').waitFor()
  step='unmodified arrow'
  await page.keyboard.press('ArrowRight')
  await shift('title',{x:1,y:-5,text:title})
  const edited=await saved()
  assert.deepEqual(edited.parts['poster.heart'],heart)
  assert.equal(edited.label,initial.label)
  assert.equal(edited.target,'app-carddetail')
  assert.deepEqual(edited.style,initial.style)
  const final=await geometry(edit)
  close(final.heart,resized.heart)
  close(final.cover,before.cover)
  assert.equal(await part('title').innerText(),title)
  await snap('TITLE')
  step='run'
  await page.locator('.ed-switch').getByRole('button',{name:'실행',exact:true}).tap()
  await run.locator('.pcs-fav').waitFor()
  assert.equal(await run.locator('.part-grip,.part-box').count(),0)
  assert.equal(await run.locator('.pcs-title').innerText(),title)
  const geometryRun=await geometry(run)
  for(const k of ['heart','title','cover'])close(geometryRun[k],final[k])
  await tap(run.locator('.pcs-fav'))
  assert.equal(await run.locator('.pcs-fav').getAttribute('aria-pressed'),'true')
  await tap(run.locator('.pcs-title'))
  await page.locator('.ph-run[data-screen="app-carddetail"]').waitFor()
  assert.deepEqual((await saved()).parts,edited.parts)
  assert.deepEqual(issues,[])
  console.log('PASS Chrome mobile 390×844 offline touch, movement, grip, title, controls, ArrowRight, preview, favorite and detail',edited.parts)
}catch(e){
  console.log('FAILED',step,issues,(await saved().catch(()=>null))?.parts)
  await snap('FAIL')
  throw e
}finally{
  await context.close()
  await browser.close()
}
