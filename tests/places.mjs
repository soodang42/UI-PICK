// node build.mjs && node tests/places.mjs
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
const next=l=>l.locator('.co-cta').first().click()
async function spots(width,height){
 const {live,open,end}=await start(width,height,'맛집 앱')
 await open('mapview');await live.locator('.pt-pin').nth(1).click();assert.match(await live.locator('.pt-mapcard').innerText(),/분식집/)
 await live.locator('.pt-mapcard button').click();assert.match(await live.locator('.pt-meetup').innerText(),/모퉁이 분식집[\s\S]*걸어서[\s\S]*9분/)
 await live.getByRole('button',{name:'가는 길 보기'}).click();assert.equal(await live.locator('.pt-map').count(),1)
 await live.locator('.pt-go').click();await go(live,'저장');const kept=await live.locator('.pt-joined').innerText();assert.match(kept,/모퉁이 분식집/);assert.ok(!/골목|아직/.test(kept))
 await go(live,'찾기');await live.locator('.pt-chips button').filter({hasText:'한식'}).click();assert.equal(await live.locator('.pt-list .pt-room').count(),1)
 await end()
}
async function route(){
 const {live,open,end}=await start(1440,1000,'길찾기 앱')
 await open('where');await live.getByLabel('도착하는 곳').fill('우리 학교');await next(live)
 assert.equal(await live.getByLabel('도착하는 곳').inputValue(),'우리 학교');await live.locator('.pt-list .pt-room').nth(2).click()
 assert.match(await live.locator('[data-view=guide]').innerText(),/우리 학교까지[\s\S]*48분[\s\S]*곧장 걸어요/)
 for(let i=0;i<4;i++)await live.locator('.pt-go').click()
 assert.match(await live.locator('.pt-go').innerText(),/도착했어요/);await live.locator('.pt-go').click();await live.locator('[data-view=guide]').waitFor({state:'detached'})
 await end()
}
async function taxi(width,height){
 const {live,open,end}=await start(width,height,'택시 호출 앱')
 await open('where');await live.locator('.pt-goals-near button').filter({hasText:'회사'}).click();await next(live);await live.locator('.pt-cars button').nth(1).click();await live.getByRole('button',{name:'큰 택시 부르기'}).click()
 assert.match(await live.locator('[data-view=called]').innerText(),/뒤 도착해요[\s\S]*회사[\s\S]*12,600원/);assert.ok(await live.locator('.pt-go').isDisabled())
 await live.getByRole('button',{name:'탔어요'}).click({timeout:16000})
 assert.match(await live.locator('[data-view=trips] .pt-room').first().innerText(),/회사까지[\s\S]*방금[\s\S]*12,600원/)
 await end()
}
async function bus(){
 const {live,open,end}=await start(1440,1000,'버스 도착 앱')
 await open('soon');await live.getByRole('button',{name:'272번 도착 알림 켜기'}).click();await live.getByRole('button',{name:'노선 보기'}).first().click()
 assert.match(await live.locator('[data-view=stops]').innerText(),/272번[\s\S]*지금 여기[\s\S]*내 정류장[\s\S]*알림 켜짐/)
 await live.locator('.uip-dock button').nth(1).click();await live.locator('.pt-room>button:not(.pt-keep)').nth(1).click();assert.match(await live.locator('[data-view=stops]').innerText(),/641번/)
 await end()
}
try{await Promise.all([spots(1440,1000),spots(390,844),route(),taxi(1440,1000),taxi(390,844),bus()])}finally{await b.close()}
