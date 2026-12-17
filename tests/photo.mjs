import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const b=await chromium.launch({channel:'chrome'})
const errors=[]
async function check(m){
 const page=await b.newPage({viewport:m?{width:390,height:844}:{width:1440,height:900},offline:true,isMobile:m,hasTouch:m})
 page.setDefaultTimeout(4200)
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(0,180))})
 page.on('request',req=>{if(/^https?:/.test(req.url()))errors.push(req.url())})
 const q=s=>page.locator(s).first(),tap=l=>m?l.tap():l.click(),btn=t=>tap(page.getByRole('button',{name:t,exact:true}).first())
 const snap=async n=>{await page.waitForTimeout(455);await page.screenshot({path:'evidence/'+n+(m?'-mobile':'')+'.png'})}
 const state=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('uipick.v1.projects'))[0])
 const edited=async()=>(await state()).screens.find(x=>x.id==='app-cards').elements[1]
 const drag=async(s,dx,dy)=>{
  const box=await q(s).boundingBox(),x=box.x+box.width/2,y=box.y+box.height/2
  await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x+dx,y+dy,{steps:9});await page.mouse.up();await page.waitForTimeout(165)
 }
 try{
 await page.goto(pathToFileURL('dist/index.html').href)
 await tap(q('.pk-photo-idea'));await btn('디자인 시작')
 await q('.fl-grid').waitFor()
 await snap('16-flow')
 const flow=(await state()).journey
 for(const t of ['cards','carddetail','offer','exchanges','chat','collection'])assert(flow.includes('app-'+t),t)
 await tap(q('[data-page="app-cards"] .fl-edit'))
 await tap(q('.ph-edit .ph-el:has(.pcs)'))
 if(m)await btn('추천 UI')
 await snap('17-photo')
 assert.equal(await page.locator('.sub-choice[aria-pressed=false]').count(),5)
 const order=()=>page.locator('.sub-choice').evaluateAll(nodes=>nodes.map(b=>b.dataset.alt))
 const originalOrder=await order()
 assert.equal(await q('.sub-choice[aria-pressed=true]').getAttribute('data-alt'),'app-cards-poster')
 if(!m){
  const original=await edited()
  await q('[data-alt=app-cards-grid]').hover()
  await q('.ed-center [data-ghost=true]').waitFor()
  assert.deepEqual(await edited(),original)
  await q('.ed-toolbar').hover()
  await drag('.pn-scale',-35,-69)
  const size=(await edited()).style?.scale
  assert(size<90&&size>60,size)
  await drag('.pn-width',-21,0)
  assert((await edited()).style.width<100)
  await drag('.pn-boxH',0,26)
  assert((await edited()).style.boxH>150)
  await snap('18-resized')
  await btn('원래 크기')
  assert.equal((await edited()).style.scale,undefined)
  await page.getByLabel('요소 크기 비율').fill('90')
  await btn('아래로 10px')
  await page.getByLabel('요소 문구').fill('BLUE SKY')
  await q('.ed-toolbar').click({position:{x:162,y:36}})
 }
 await tap(q('[data-alt=app-cards-grid]'))
 assert.deepEqual(await order(),originalOrder)
 assert.equal(await q('.sub-choice[aria-pressed=true]').getAttribute('data-alt'),'app-cards-grid')
 assert.equal((await edited()).type,'app-cards-grid')
 assert.equal((await edited()).target,'app-carddetail')
 if(!m){
  assert.equal((await edited()).label,'BLUE SKY')
  assert.equal((await edited()).style.y,10)
  assert.equal((await edited()).style.scale,90)
  await page.keyboard.press('Control+z')
  assert.equal((await edited()).type,'app-cards-poster')
  await page.keyboard.press('Control+Shift+z')
 }
 await page.mouse.move(5,20)
 await snap('19-grid')
 await btn('실행')
 await tap(q('.ed-center .pcs-thumbs button:nth-child(3)'))
 await tap(q('.ed-center .pc-main'))
 await q('.ph-run[data-screen=app-carddetail]').waitFor()
 assert.match(await q('.ph-run').innerText(),/소라/)
 await tap(q('.ph-run .pc-main'))
 await q('.ph-run[data-screen=app-offer]').waitFor()
 await snap('20-offer')
 await tap(q('.ph-run .pc-main'))
 await q('.ph-run[data-screen=app-exchanges]').waitFor()
 await tap(q('.ph-run .pc-main'))
 await q('.ph-run[data-screen=app-chat]').waitFor()
 await snap('21-chat')
 await page.reload()
 await page.locator('.editor').waitFor()
 assert.equal((await edited()).type,'app-cards-grid')
 console.log('PASS photo, alternatives, resize, proposal, chat, reload',m?'mobile':'desktop')
 }catch(err){await snap('photo-fail');console.log(errors);throw err}finally{await page.close()}
}
try{await check(false);await check(true);assert.deepEqual(errors,[])}finally{await b.close()}
