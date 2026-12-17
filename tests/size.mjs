import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import sharp from 'sharp'
const b=await chromium.launch({channel:'chrome'}), problems=[], shots=[]
async function verify(m){
 const page=await b.newPage({viewport:m?{width:390,height:844}:{width:1440,height:900},offline:true,isMobile:m,hasTouch:m})
 page.setDefaultTimeout(5000)
 page.on('pageerror',e=>problems.push(e.message))
 page.on('request',r=>{if(/^https?:/.test(r.url()))problems.push(r.url())})
 const q=s=>page.locator(s).first(),activate=l=>m?l.tap():l.click(),btn=t=>activate(page.getByRole('button',{name:t,exact:true}).first())
 const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('uipick.v1.projects'))[0].screens.find(s=>s.id==='app-cards').elements[1].style)
 await page.goto(pathToFileURL('UI-PICK-Demo.html').href)
 await activate(q('.pk-photo-idea'));await btn('디자인 시작')
 await activate(q('[data-page="app-cards"] .fl-edit'))
 await activate(q('.ph-edit .ph-el:has(.pcs)'))
 if(m){
  const input=await page.context().newCDPSession(page)
  const touch=async (el,dx,dy)=>{
   const r=await q(el).boundingBox()
   const send=(type,t)=>input.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x:r.x+r.width/2+dx*t,y:r.y+r.height/2+dy*t}]})
   await send('touchStart',0)
   for(let i=1;i<=6;i++)await send('touchMove',i/6)
   await send('touchEnd',1)
   await page.waitForTimeout(180)
  }
  await touch('.pn-scale',-20,-48)
  assert((await saved()).scale<95)
  await touch('.pn-width',-18,0)
  assert((await saved()).width<95)
  await touch('.pn-boxH',0,19)
  assert((await saved()).boxH>150)
  await touch('.ph-edit .ph-el:has(.pcs)',0,52)
  assert((await saved()).y>35)
  await btn('속성')
  await btn('원래 크기')
  assert.equal((await saved()).scale,undefined)
  await btn('원위치')
  assert.equal((await saved()).y,0)
  console.log('PASS touch resize, reposition, reset')
 }else{
  const fill=async (name,n)=>{const f=page.getByLabel(name,{exact:true}).first();await f.fill(String(n));await f.press('Enter')}
  await fill('너비',89)
  await fill('높이',329)
  assert.equal((await saved()).boxH,329)
  for(const key of ['poster','stack','grid','carousel','ticket','film']){
   if(key!=='poster')await q('[data-alt=app-cards-'+key+']').click()
   await page.mouse.move(15,12)
   const el=q('.ph-edit .pcs-'+key)
   await el.waitFor()
   await page.waitForTimeout(320)
   const metrics=await el.evaluate(n=>({width:n.clientWidth,height:n.clientHeight,art:n.querySelector('img').clientHeight,scroll:n.scrollHeight,across:n.scrollWidth}))
   console.log(key,metrics)
   assert.equal(metrics.height,329)
   assert(metrics.scroll<=331&&metrics.width+1>=metrics.across)
   const shot=await el.screenshot({animations:'disabled'})
   shots.push({input:await sharp(shot).resize(300,355,{fit:'contain',background:'#fff'}).toBuffer(),top:Math.floor(shots.length/3)*370+8,left:shots.length%3*316+8})
  }
  await sharp({create:{width:948,height:740,channels:3,background:'#edf0f8'}}).composite(shots).png().toFile('evidence/22-six-sizes.png')
  await btn('실행')
  for(const tab of ['collection','feed','cards','inbox','my','cards']){
   await q('.ph-run [data-tab="'+tab+'"]').click()
   await q('.ph-run[data-screen="app-'+tab+'"]').waitFor()
  }
  console.log('PASS all 6 card layouts with manual size, photo tab navigation')
 }
 await page.close()
}
try{await verify(true);await verify(false);assert.deepEqual(problems,[])}finally{await b.close()}
