// node build.mjs && node tests/study-money.mjs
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
 // The button is seen whole, above the menu, without scrolling.
 const cut=await p.locator('.cg-scene').evaluateAll(l=>l.slice(0,3).map(s=>{const f=s.querySelector('.ph-frame'),z=f.getBoundingClientRect().width/f.offsetWidth,end=Math.min(f.querySelector('.ph-scroll').getBoundingClientRect().bottom,f.querySelector('.uip-dock').getBoundingClientRect().top);return Math.round(((f.querySelector('.co-cta')||f.querySelector('.pt-play')).getBoundingClientRect().bottom-end)/z)}).filter(n=>n>1))
 assert.deepEqual(cut,[],idea+' button')
 const live=p.locator('.cg-try')
 const open=async view=>{const back=p.getByRole('button',{name:'전체 시안'});if(await back.isVisible())await back.click()
  const i=await p.locator('.cg-scene').evaluateAll((l,v)=>l.findIndex(s=>s.querySelector(`.pt[data-view=${v}]`)),view);assert.ok(i>=0,idea+' '+view)
  await p.locator('.cg-option').nth(i).locator('.cg-buttons button').first().click();return i}
 return {p,live,open,end:async()=>{assert.deepEqual(errors,[]);await p.close();console.log('PASS',width,idea)}}
}
const go=(l,name)=>l.locator('.uip-dock button').filter({hasText:name}).first().click()
const next=l=>l.locator('.co-cta').first().click()
async function bank(width,height){
 const {live,open,end}=await start(width,height,'은행 앱')
 await open('people');await live.locator('.pt-people button').nth(1).click();await next(live)
 assert.equal(await live.locator('.pt-people [aria-pressed=true] b').innerText(),'지우','the person comes along')
 assert.ok(await live.locator('.co-cta').isDisabled(),'nothing to send yet')
 const field=live.locator('.pt-money input');await field.fill('9999999');assert.match(await live.locator('.pt-left-won').innerText(),/잔액보다 많아요/);assert.ok(await live.locator('.co-cta').isDisabled())
 await live.getByRole('button',{name:'금액 지우기'}).click();await live.getByRole('button',{name:'+5만'}).click()
 const wide=await live.locator('.pt-send').evaluate(e=>[e.scrollWidth,e.clientWidth]);assert.ok(wide[0]<=wide[1])
 await next(live);const check=await live.locator('.pt-check').innerText();for(const s of ['지우에게','50,000원','2,430,000원'])assert.ok(check.includes(s),s+' in '+check)
 assert.equal(await live.locator('.uip-dock button').count(),4,'checking is not a place in the menu')
 await next(live);const done=await live.locator('.pt-placed').innerText();for(const s of ['지우에게 보냈어요','50,000원','2,430,000원'])assert.ok(done.includes(s),s+' in '+done)
 await next(live);assert.match(await live.locator('.pt-head').first().innerText(),/2,430,000원/);assert.match(await live.locator('.pt-rows>div').first().innerText(),/지우에게 보냄[\s\S]*-50,000원/)
 await live.locator('.uip-dock button').nth(2).click();assert.match(await live.locator('.pt-total').innerText(),/2,430,000원[\s\S]*734,500원/)
 await end()
}
async function save(){
 const {live,open,end}=await start(1440,1000,'적금 관리')
 await open('ring');await next(live);await live.getByRole('button',{name:'+10만'}).click();await next(live);await next(live);await next(live)
 assert.match(await live.locator('.pt-ring').innerText(),/2,790,000/);assert.match(await live.locator('.pt-goals button').first().innerText(),/65%[\s\S]*1,300,000원/)
 await end()
}
async function words(){
 const {live,open,end}=await start(1440,1000,'영어 단어 암기')
 await open('flip');const card=live.locator('.pt-card')
 await card.click();assert.match(await card.innerText(),/여행, 여정/)
 await live.getByRole('button',{name:'외웠어요',exact:true}).click();assert.match(await card.innerText(),/curious/);assert.match(await live.locator('.pt-trio').innerText(),/13\s*개/)
 await go(live,'추가');const form=live.locator('.pt-write');await form.locator('input').nth(0).fill('breeze');await form.locator('input').nth(1).fill('산들바람');await form.locator('.pt-go').click()
 await go(live,'단어장');assert.match(await live.locator('.pt-all').innerText(),/breeze[\s\S]*산들바람/);assert.ok(!(await live.locator('.pt-all').innerText()).includes('1개'))
 await go(live,'외우기');assert.match(await live.locator('.pt-flip').innerText(),/4개 중 1개/)
 await end()
}
async function lessons(){
 const {live,open,end}=await start(1440,1000,'온라인 강의 앱')
 await open('resume');await live.locator('.pt-goals button').nth(1).click();assert.match(await live.locator('.pt-resume').innerText(),/파이썬[\s\S]*5 \/ 20강/)
 await live.locator('.pt-play').click();await live.getByRole('button',{name:'다 들었어요'}).click();assert.match(await live.locator('.pt-head').first().innerText(),/6 \/ 20강/)
 await go(live,'홈');assert.match(await live.locator('.pt-goals button').nth(1).innerText(),/30%/)
 await go(live,'통계');assert.match(await live.locator('.pt-ring').innerText(),/11\s*강/)
 await end()
}
async function focus(){
 const {p,live,open,end}=await start(1440,1000,'공부 타이머')
 await open('clock');await live.getByRole('button',{name:'50분'}).click();assert.equal(await live.locator('[role=timer]').innerText(),'50:00')
 await live.getByRole('button',{name:'집중 시작하기'}).click();await p.waitForTimeout(1300)
 assert.match(await live.locator('[role=timer]').innerText(),/^49:5/)
 // It runs on while another page is open.
 await go(live,'할 일');await p.waitForTimeout(1200);await go(live,'홈');const t=await live.locator('[role=timer]').innerText();assert.ok(Number(t.slice(3))<=58,t)
 await live.getByRole('button',{name:'여기까지 기록하기'}).click();assert.equal(await live.locator('[role=timer]').innerText(),'50:00')
 await live.locator('.uip-dock button').last().click();assert.match(await live.locator('.pt-day').innerText(),/61분/)
 await end()
}
try{await Promise.all([bank(1440,1000),bank(390,844),save(),words(),lessons(),focus()])}finally{await b.close()}
