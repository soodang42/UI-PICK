import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'

// Run from UI-PICK with: node tests/parts.mjs
const browser=await chromium.launch({channel:'chrome',headless:true})
const page=await browser.newPage({viewport:{width:1440,height:900},offline:true})
page.setDefaultTimeout(5500)
const errors=[]
page.on('pageerror',e=>errors.push(e.message))
page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,200))})
page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
const edit=page.locator('.ph-edit[data-screen="app-cards"]')
const run=page.locator('.ph-run[data-screen="app-cards"]')
const part=k=>edit.locator('[data-card-part="'+k+'"]:visible').first()
const box=k=>page.locator('.part-box[data-part="'+k+'"]:visible').first()
const button=name=>page.getByRole('button',{name,exact:true}).first()
const partState=(el,k)=>({x:0,y:0,scale:100,...el.parts?.['poster.'+k]})
async function poster(){
  const el=await page.evaluate(()=>{
    const p=JSON.parse(localStorage.getItem('uipick.v1.projects')||'[]')[0]
    return p?.screens.find(s=>s.id==='app-cards')?.elements.find(e=>e.type==='app-cards-poster')
  })
  assert.ok(el,'The original poster must remain in the saved project')
  return el
}
async function waitSaved(check,message){
  const stop=Date.now()+2800
  let el
  do{
    await page.waitForTimeout(60)
    el=await poster()
    if(check(el))return el
  }while(Date.now()<stop)
  assert.fail(message+' '+JSON.stringify(el.parts||{}))
}
async function center(loc){
  await loc.waitFor()
  const b=await loc.boundingBox()
  assert.ok(b&&b.width>2&&b.height>2,'A visible target is required')
  return [b.x+b.width/2,b.y+b.height/2]
}
// The editor renders the actual content inert. Hit its screen coordinates
// so a selector cannot bypass the parent's normal hit testing.
async function pick(k){
  await page.mouse.click(...await center(part(k)))
  await box(k).waitFor()
  assert.equal(await page.locator('.part-box:visible').count(),1)
}
async function drag(loc,dx,dy){
  const [x,y]=await center(loc)
  await page.mouse.move(x,y)
  await page.mouse.down()
  await page.mouse.move(x+dx,y+dy,{steps:12})
  await page.mouse.up()
  await page.waitForTimeout(180)
}
// Express geometry in the poster's unzoomed coordinates. Editor panels
// and run mode can change the position or zoom of the whole device.
const geometry=async frame=>frame.locator('.pcs-poster').evaluate(root=>{
  const base=root.getBoundingClientRect(),z=base.width/root.offsetWidth
  const read=selector=>{
    const q=root.querySelector(selector).getBoundingClientRect()
    return [q.x-base.x,q.y-base.y,q.width,q.height].map(n=>n/z)
  }
  return {heart:read('.pcs-fav'),title:read('.pcs-title'),cover:read('.pcs-cover')}
})
function unchanged(actual,expected,label){
  for(const k of Object.keys(expected))for(let i=0;i<4;i++)
    assert.ok(Math.abs(actual[k][i]-expected[k][i])<2,label+' '+k+' '+actual[k]+' vs '+expected[k])
}
function unchangedParent(actual,original){
  const {parts:current,...a}=actual,{parts:initial,...b}=original
  assert.deepEqual(a,b,'Editing a child must not change the poster style, label, action or target')
}
try{
  await page.goto(pathToFileURL('UI-PICK-Demo.html').href)
  await page.locator('.pk-photo-idea').click()
  await button('디자인 시작').click()
  await page.locator('.fl-card[data-page="app-cards"] .fl-edit').click()
  await edit.locator('.pcs-cover').waitFor()
  await page.evaluate(()=>document.fonts.ready)
  await page.mouse.click(...await center(edit.locator('.pcs-cover')))
  await edit.locator('.ph-el[data-selected=true]:has(.pcs-poster)').waitFor()
  const original=await poster()
  assert.equal(original.target,'app-carddetail')
  const before=await geometry(edit)
  await pick('heart')
  await drag(box('heart'),-61,58)
  const moved=await waitSaved(el=>partState(el,'heart').x<-25&&partState(el,'heart').y>25,'Heart should move left and down')
  const h=partState(moved,'heart')
  assert.equal(h.scale,100)
  assert.deepEqual(partState(moved,'title'),partState(original,'title'))
  unchangedParent(moved,original)
  const afterMove=await geometry(edit)
  const [x,y,w,height]=before.heart
  unchanged(afterMove,{...before,heart:[x+h.x,y+h.y,w,height]},'Heart drag')

  // Separate the gestures from the app's 550 ms input history grouping.
  await page.waitForTimeout(580)
  await drag(page.locator('.part-grip:visible'),10,10)
  const larger=await waitSaved(el=>partState(el,'heart').scale>100,'Heart grip should increase scale')
  const scaled=partState(larger,'heart')
  assert.equal(scaled.x,h.x)
  assert.equal(scaled.y,h.y)
  unchangedParent(larger,original)
  await page.screenshot({path:'evidence/23-heart.png'})
  const afterScale=await geometry(edit)
  unchanged(afterScale,{title:before.title,cover:before.cover},'Resizing the heart')
  for(const i of [2,3])assert.ok(Math.abs(afterScale.heart[i]-before.heart[i]*scaled.scale/100)<2,'Heart must scale uniformly')

  await page.keyboard.press('Control+z')
  await waitSaved(el=>partState(el,'heart').scale===100,'Undo should restore only the size')
  unchanged(await geometry(edit),afterMove,'Undo scale')
  await page.keyboard.press('Control+Shift+z')
  await waitSaved(el=>partState(el,'heart').scale===scaled.scale,'Redo should restore the size')
  unchanged(await geometry(edit),afterScale,'Redo scale')
  await pick('title')
  await drag(box('title'),19,-45)
  const final=await waitSaved(el=>partState(el,'title').y<-20,'Title should move independently')
  const t=partState(final,'title')
  assert.equal(t.scale,100)
  assert.deepEqual(partState(final,'heart'),scaled)
  unchangedParent(final,original)
  await page.screenshot({path:'evidence/24-title.png'})
  const expected=await geometry(edit)
  const [tx,ty,tw,th]=before.title
  unchanged(expected,{...afterScale,title:[tx+t.x,ty+t.y,tw,th]},'Title drag')
  await page.keyboard.press('Control+z')
  await waitSaved(el=>partState(el,'title').y===0,'Undo the title drag')
  unchanged(await geometry(edit),afterScale,'Undo title')
  await page.keyboard.press('Control+Shift+z')
  await waitSaved(el=>partState(el,'title').y===t.y,'Redo the title drag')
  unchanged(await geometry(edit),expected,'Redo title')
  await page.reload()
  await edit.locator('.pcs-cover').waitFor()
  await page.evaluate(()=>document.fonts.ready)
  assert.deepEqual((await poster()).parts,final.parts,'Both parts must survive reload')
  unchanged(await geometry(edit),expected,'Reload')
  await page.locator('.ed-switch').getByText('실행',{exact:true}).click()
  await run.locator('.pcs-fav').waitFor()
  assert.equal(await page.locator('.part-box:visible,.part-grip:visible').count(),0)
  unchanged(await geometry(run),expected,'Run mode')
  const fav=run.locator('.pcs-fav')
  assert.equal(await fav.getAttribute('aria-pressed'),'false')
  await fav.click()
  assert.equal(await fav.getAttribute('aria-pressed'),'true')
  await fav.click()
  assert.equal(await fav.getAttribute('aria-pressed'),'false')
  await page.mouse.click(...await center(run.locator('.pcs-title')))
  await page.locator('.ph-run[data-screen="app-carddetail"]').waitFor()
  assert.deepEqual((await poster()).parts,final.parts,'Preview must not change saved coordinates')
  assert.deepEqual(errors,[])
  console.log('PASS offline Chrome: poster, heart move and scale, title move, undo/redo, reload, favorite, detail',final.parts)
}finally{await browser.close()}
