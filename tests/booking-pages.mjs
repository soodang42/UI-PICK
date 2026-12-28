// node build.mjs && node tests/booking-pages.mjs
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
const next=async l=>l.locator('.co-cta').first().click()
async function salon(){
 const {p,live,open,end}=await start(1440,1000,'간편 미용실 예약')
 const i=await open('times')
 await live.locator('.pt-choice button').nth(1).click();await live.locator('.pt-times button').nth(2).click()
 await next(live)
 assert.equal(await live.locator('.pt-choice [aria-pressed=true] b').innerText(),'펌','the service comes along')
 assert.match(await live.locator('.pt-times [aria-pressed=true]').innerText(),/15:30/,'the time comes along')
 await live.locator('.pt-week button').nth(4).click();const day=await live.locator('.pt-week [aria-pressed=true]').getAttribute('aria-label')
 const time=(await live.locator('.pt-times [aria-pressed=true] b').innerText())
 await next(live)
 const check=await live.locator('.pt-check').innerText();for(const s of ['펌',day,time,'120,000원'])assert.ok(check.includes(s),s+' in '+check)
 assert.equal(await live.locator('.uip-dock button').count(),3,'checking is not a place in the menu')
 // Leaving without confirming keeps nothing.
 await live.locator('.uip-dock button').last().click();assert.equal(await live.getByRole('button',{name:'예약 취소'}).count(),0)
 await live.locator('.uip-dock button').nth(1).click();await next(live);await next(live)
 const kept=await live.locator('.pt-ticket').innerText();for(const s of ['예약 확정','펌',day,time])assert.ok(kept.includes(s),s+' in '+kept)
 // Another day picked later does not move the booking that was made.
 await live.locator('.uip-dock button').nth(1).click();await live.locator('.pt-week button').nth(0).click();await live.locator('.uip-dock button').last().click()
 assert.equal(await live.locator('.pt-ticket').innerText(),kept)
 await live.getByRole('button',{name:'예약 취소'}).click();assert.equal(await live.getByRole('button',{name:'예약 취소'}).count(),0)
 // An edited service name shows on every booking page.
 await p.getByRole('button',{name:'전체 시안'}).click();await p.locator('.cg-option').nth(i).getByRole('button',{name:'이걸로 시작'}).click();await p.locator('.cg-grid').waitFor({state:'detached'})
 const phone=p.locator('.ph-frame').first(),id=await phone.locator('[data-element]').filter({has:p.locator('.pt-choice')}).getAttribute('data-element')
 await phone.locator(`[data-element="${id}"]`).click({position:{x:40,y:12}})
 const field=p.locator('.co-ctrl-item input').first();await field.fill('앞머리 커트');await field.press('Tab')
 await p.getByRole('button',{name:'실행',exact:true}).click();const run=p.locator('.ph-run').first();await next(run)
 assert.match(await run.locator('.pt-choice').innerText(),/앞머리 커트/,'the picker shows the new name')
 await next(run);assert.match(await run.locator('.pt-check').innerText(),/앞머리 커트/)
 await end()
}
async function month(){
 const {live,open,end}=await start(390,844,'간편 미용실 예약')
 await open('dates');await next(live)
 await live.getByRole('button',{name:'다음 달'}).click();const d=live.locator('.pt-month [role=group] button:not(:disabled)').nth(2),name=await d.getAttribute('aria-label')
 await d.click();await next(live);assert.ok((await live.locator('.pt-check').innerText()).includes(name))
 await end()
}
async function stay(){
 const {live,open,end}=await start(1440,1000,'숙소 예약')
 await open('times');await live.locator('.pt-times button').nth(1).click();await next(live)
 await live.getByRole('button',{name:'인원 늘리기'}).click();await next(live)
 const t=await live.locator('.pt-check').innerText();for(const s of ['2박','3명','240,000원'])assert.ok(t.includes(s),s+' in '+t)
 await end()
}
try{await Promise.all([salon(),month(),stay()])}finally{await b.close()}
