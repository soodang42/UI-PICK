// node build.mjs && node tests/shows.mjs
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
const url=new URL('../dist/index.html',import.meta.url).href,b=await chromium.launch({channel:'chrome'})
async function start(width,height,idea){
 const p=await b.newPage({viewport:{width,height}}),errors=[]
 p.setDefaultTimeout(9000);p.on('pageerror',e=>errors.push(e.message))
 await p.goto(url);await p.getByLabel('서비스 아이디어',{exact:true}).fill(idea);await p.getByRole('button',{name:'시안 만들기',exact:true}).click();await p.getByRole('button',{name:'없어요, AI에 맡길게요'}).click()
 await p.locator('.cg-scene').nth(2).waitFor()
 const wide=await p.locator('.cg-scene .pt').evaluateAll(l=>l.flatMap(r=>[...(r.dataset.form?[]:[r]),...r.querySelectorAll('b,small,button,strong,span,p')]).filter(e=>e.scrollWidth>e.clientWidth+1&&getComputedStyle(e).display!=='inline'&&!e.closest('.pt-room,.pt-chips,.pt-shot,.pt-smear')).map(e=>e.className+':'+e.textContent))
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
async function music(width,height){
 const {live,open,end}=await start(width,height,'음악 앱')
 await open('playing');await live.getByRole('button',{name:'재생하기'}).click();await live.page().waitForTimeout(2200);await go(live,'재생')
 assert.match(await live.locator('.pt-seek').innerText(),/0:0[2-9]/);assert.equal(await live.getByRole('button',{name:'멈추기'}).count(),1)
 await live.getByRole('button',{name:'다음',exact:true}).click();assert.match(await live.locator('.pt-bigplay').innerText(),/느린 왈츠/);await live.getByRole('button',{name:'멈추기'}).click()
 await live.getByRole('button',{name:'느린 왈츠 저장하기'}).click();await go(live,'보관함');const kept=await live.locator('.pt-joined').innerText();assert.match(kept,/느린 왈츠/);assert.ok(!/밤바다|아직/.test(kept))
 await go(live,'찾기');await live.locator('.pt-chips button').filter({hasText:'발라드'}).click();assert.equal(await live.locator('.pt-list .pt-room').count(),1)
 await live.locator('.pt-room>button:not(.pt-keep)').click();assert.match(await live.locator('.pt-bigplay').innerText(),/골목 끝 불빛/)
 await end()
}
async function film(){
 const {live,open,end}=await start(1440,1000,'영화 추천 앱')
 await open('feature');await live.locator('[data-form] button[aria-label=다음]').click();await live.getByRole('button',{name:'바로 보기',exact:true}).click()
 assert.match(await live.locator('.pt-video').innerText(),/바다가 기억하는 여름/);assert.equal(await live.locator('.uip-dock button').count(),3)
 await end()
}
async function news(width,height){
 const {live,open,end}=await start(width,height,'신문 읽기 앱')
 await open('titles');await live.locator('.pt-room>button:not(.pt-keep)').nth(1).click()
 const size=()=>live.locator('.pt-text').evaluate(e=>parseFloat(getComputedStyle(e).fontSize)),was=await size();await live.getByRole('button',{name:'글자 크게'}).click();assert.ok(await size()>was)
 await live.getByRole('button',{name:'다 읽음으로 표시'}).click();await go(live,'찾기');assert.equal(await live.getByLabel('100% 봤어요').count(),1)
 await end()
}
async function cook(){
 const {live,open,end}=await start(1440,1000,'레시피 앱')
 await open('shelf');await live.locator('.pt-shelf button').first().click();assert.match(await live.locator('.pt-needs').innerText(),/200g/)
 await live.getByRole('button',{name:'인원 늘리기'}).click();assert.match(await live.locator('.pt-needs').innerText(),/300g/)
 for(let i=0;i<4;i++)await live.locator('.pt-go').click();assert.match(await live.locator('.pt-go').innerText(),/처음부터/)
 await end()
}
try{await Promise.all([music(1440,1000),music(390,844),film(),news(1440,1000),news(390,844),cook()])}finally{await b.close()}
