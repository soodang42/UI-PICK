// node build.mjs && node tests/blend-home.mjs
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
const url=new URL('../dist/index.html',import.meta.url).href,b=await chromium.launch({channel:'chrome'})
async function start(width,height,idea){
 const p=await b.newPage({viewport:{width,height}}),errors=[]
 p.setDefaultTimeout(9000);p.on('pageerror',e=>errors.push(e.message))
 await p.goto(url);await p.getByLabel('서비스 아이디어',{exact:true}).fill(idea);await p.getByRole('button',{name:'시안 만들기',exact:true}).click();await p.getByRole('button',{name:'없어요, AI에 맡길게요'}).click()
 await p.locator('.cg-scene').nth(2).waitFor()
 const wide=await p.locator('.cg-scene .pt').evaluateAll(l=>l.flatMap(r=>[...(r.dataset.form?[]:[r]),...r.querySelectorAll('b,small,button,strong,span,p')]).filter(e=>e.scrollWidth>e.clientWidth+1&&getComputedStyle(e).display!=='inline'&&!e.closest('.pt-chips,.pt-shot,.pt-smear')).map(e=>e.className+':'+e.textContent))
 assert.deepEqual(wide,[],idea)
 const live=p.locator('.cg-try')
 const open=async view=>{const back=p.getByRole('button',{name:'전체 시안'});if(await back.isVisible())await back.click()
  const i=await p.locator('.cg-scene').evaluateAll((l,v)=>l.findIndex(s=>s.querySelector(`.pt[data-view=${v}]`)),view);assert.ok(i>=0,idea+' '+view)
  await p.locator('.cg-option').nth(i).locator('.cg-buttons button').first().click();return i}
 return {p,live,open,end:async()=>{assert.deepEqual(errors,[]);await p.close();console.log('PASS',width,idea)}}
}
async function salon(){
 const {p,live,open,end}=await start(1440,1000,'간편 미용실 예약')
 await open('dates')
 await live.locator('.pt-week button').nth(3).click();const picked=await live.locator('.pt-week button').nth(3).getAttribute('aria-label');assert.equal(await live.locator('.pt-week button').nth(3).getAttribute('aria-pressed'),'true')
 await live.locator('.co-cta').click();assert.equal(await live.locator('.pt-month [aria-pressed=true]').getAttribute('aria-label'),picked,'the next page keeps the day')
 const i=await open('times')
 await live.locator('.pt-times button:not(:disabled)').first().click();assert.equal(await live.locator('.pt-times [aria-pressed=true]').count(),1)
 await live.locator('.pt-choice button').nth(1).click();assert.equal(await live.locator('.pt-choice [aria-pressed=true] b').innerText(),'펌')
 await p.getByRole('button',{name:'전체 시안'}).click()
 await p.locator('.cg-option').nth(i).getByRole('button',{name:'이걸로 시작'}).click();await p.locator('.cg-grid').waitFor({state:'detached'})
 const phone=p.locator('.ph-frame').first(),id=await phone.locator('[data-element]').filter({has:p.locator('.pt-choice')}).getAttribute('data-element'),el=phone.locator(`[data-element="${id}"]`)
 await el.click({position:{x:40,y:12}})
 const view=p.getByLabel('보여 주는 방식');await view.selectOption('list');assert.equal(await el.locator('.pt').getAttribute('data-view'),'list')
 const field=p.locator('.co-ctrl-item input').first();await field.fill('앞머리 커트');await field.press('Tab')
 assert.match(await el.innerText(),/앞머리 커트/)
 await p.reload();await p.locator('.ph-frame').first().waitFor();assert.match(await p.locator('.ph-frame').first().innerText(),/앞머리 커트/,'edits are saved')
 await end()
}
async function shop(){
 const {live,open,end}=await start(1440,1000,'화장품 쇼핑몰 앱')
 await open('hero')
 assert.match(await live.locator('.pt-cart').innerText(),/24,000원/)
 await live.locator('.pt-dots button').nth(1).click();assert.match(await live.locator('.pt-cart').innerText(),/16,000원/,'the cart follows the item above')
 await live.getByRole('button',{name:'하나 더'}).click();assert.match(await live.locator('.pt-cart').innerText(),/32,000원/)
 await live.locator('.pt-go').click();assert.equal(await live.locator('.pt-go em').innerText(),'2')
 await end()
}
async function shelf(){
 const {live,open,end}=await start(1440,1000,'화장품 쇼핑몰')
 await open('grid')
 await live.locator('.pt-chips button').nth(1).click();assert.equal(await live.locator('.pt-shot').count(),2)
 await live.locator('.pt-chips button').first().click();await live.locator('.pt-hunt button').click();await live.locator('.pt-shelves').waitFor({state:'detached'})
 await open('grid')
 await live.locator('.pt-find input').fill('쿠션');assert.match(await live.locator('.pt-hits').innerText(),/데일리 톤 쿠션/)
 await end()
}
async function money(){
 const {live,open,end}=await start(390,844,'가계부')
 await open('week');await live.locator('.pt-day button').first().click();assert.equal(await live.locator('.pt-day>strong').innerText(),'12,000원')
 await open('chart');await live.locator('.pt-chart g').nth(1).click();assert.match(await live.locator('.pt-note').innerText(),/31,000원/)
 await open('total');assert.match(await live.locator('.pt-total').innerText(),/684,500원/)
 await end()
}
// The fourth card leads to the calendar and the corner link to the bookings.
async function links(){
 const other=await start(390,844,'간편 미용실 예약')
 await other.open('times');await other.live.locator('.pt-other').click();await other.live.locator('.pt-month,.pt-slots,[data-view=slots]').first().waitFor()
 await other.end()
 const {live,open,end}=await start(390,844,'병원 예약')
 await open('list');await live.locator('.pt-wide button').nth(1).click();assert.equal(await live.locator('.pt-choice [aria-pressed=true] b').innerText(),'피부과 진료')
 await open('dates');await live.locator('.pt-fast').click();assert.match(await live.locator('.pt-fast').innerText(),/피부과 진료/)
 await live.locator('.co-mine').click();await live.locator('[data-view=mine]').waitFor()
 await end()
}
async function other(idea){const {end}=await start(1440,1000,idea);await end()}
try{await Promise.all([salon(),shop(),shelf(),money()]);for(const l of [['병원 예약','숙소 예약','영화 예매','립스틱 쇼핑몰'],['풋살장 예약','캠핑장 예약','기차표 예매','강아지 유치원 예약']])await Promise.all(l.map(other));await links()}finally{await b.close()}
