// node build.mjs && node tests/inner-pages.mjs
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
const go=(l,name)=>l.locator('.uip-dock button').filter({hasText:name}).first().click()
async function money(width,height){
 const {live,open,end}=await start(width,height,'가계부')
 await open('total');const tabs=live.locator('.uip-dock button')
 await tabs.nth(1).click();const form=live.locator('.pt-write')
 await form.locator('input').first().fill('커피');await form.locator('.pt-size input').fill('4500');await form.locator('.pt-go').click()
 assert.match(await form.locator('.pt-saved').innerText(),/커피/)
 const wide=await form.evaluate(e=>[e.scrollWidth,e.clientWidth]);assert.ok(wide[0]<=wide[1])
 await form.getByRole('button',{name:'홈에서 보기'}).click()
 assert.match(await live.locator('.pt-total').innerText(),/689,000원/);assert.match(await live.locator('.pt-days>div').first().innerText(),/커피/)
 await tabs.nth(2).click();assert.match(await live.locator('.pt-all>div').first().innerText(),/커피[\s\S]*4,500원/)
 await tabs.nth(3).click();assert.match(await live.locator('.pt-day').innerText(),/42,500원/)
 const trio=await live.locator('.pt-trio').evaluate(e=>[e.scrollWidth,e.clientWidth]);assert.ok(trio[0]<=trio[1]+1,'amounts fit '+trio)
 await tabs.nth(2).click();await live.getByRole('button',{name:'커피 지우기'}).click();await tabs.nth(0).click()
 assert.match(await live.locator('.pt-total').innerText(),/684,500원/)
 await end()
}
async function todo(){
 const {live,open,end}=await start(1440,1000,'할 일 관리')
 await open('dday');await go(live,'추가하기');const form=live.locator('.pt-write')
 assert.ok(await form.locator('.pt-go').isDisabled(),'a task needs a name')
 await form.locator('input').first().fill('세탁소 들르기');await form.locator('.pt-week button').nth(2).click();await form.getByRole('button',{name:'집',exact:true}).click();await form.locator('.pt-go').click()
 await go(live,'할 일');const mine=live.locator('.pt-tasks button').filter({hasText:'세탁소 들르기'})
 assert.match(await mine.innerText(),/2일 뒤 마감 · 집/);await mine.click();assert.equal(await mine.getAttribute('aria-pressed'),'true')
 assert.match(await live.locator('.pt-cheer').innerText(),/4개 중 2개/)
 await go(live,'일정');await live.locator('.pt-month [role=group] button:not(:disabled)').nth(2).click();assert.match(await live.locator('.pt-cards').innerText(),/세탁소 들르기/)
 await go(live,'홈');assert.match(await live.locator('.pt-days').innerText(),/세탁소 들르기/);assert.equal(await live.locator('.pt-pick button').nth(2).innerText(),'세탁소 들르기')
 await end()
}
async function plan(){
 const {live,open,end}=await start(1440,1000,'일정 관리')
 await open('next');await go(live,'추가하기');const form=live.locator('.pt-write')
 await form.locator('input').first().fill('치과');await form.locator('input[type=time]').fill('15:00');await form.locator('.pt-go').click()
 await go(live,'일정');assert.match(await live.locator('.pt-cards').innerText(),/오후 3:00[\s\S]*치과/)
 await go(live,'할 일');assert.ok(!(await live.locator('.pt-tasks').innerText()).includes('치과'),'an appointment is not a task')
 await go(live,'홈');await live.getByRole('button',{name:'그다음 보기'}).click();assert.match(await live.locator('.pt-next').innerText(),/치과/)
 await end()
}
async function sleep(){
 const {live,open,end}=await start(1440,1000,'수면 기록')
 await open('chart');await go(live,'기록하기');const form=live.locator('.pt-write')
 for(let k=0;k<3;k++)await form.getByRole('button',{name:'잔 시간 줄이기'}).click()
 await form.getByRole('button',{name:'상쾌해요'}).click();await form.locator('.pt-go').click()
 await go(live,'홈');assert.match(await live.locator('.pt-chart').innerText(),/최근\s*6시간 50분/)
 await go(live,'통계');assert.match(await live.locator('.pt-ring').innerText(),/6\s*시간\s*50\s*분/)
 await end()
}
async function exam(){
 const {live,open,end}=await start(1440,1000,'시험 디데이')
 await open('next');await go(live,'일정');assert.ok((await live.locator('.pt-cards').innerText()).includes('중간고사'),'opens on a day with an exam')
 await go(live,'추가하기');const form=live.locator('.pt-write'),d=new Date();d.setDate(d.getDate()+20)
 await form.locator('input').first().fill('토익');await form.locator('input[type=date]').fill([d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-'));await form.locator('.pt-go').click()
 assert.match(await form.locator('.pt-rows').innerText(),/20일 남음/)
 await end()
}
try{await Promise.all([exam(),money(1440,1000),money(390,844),todo(),plan(),sleep()])}finally{await b.close()}
