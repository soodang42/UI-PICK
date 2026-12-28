// node build.mjs && node tests/shop-pages.mjs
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
const tab=(l,n)=>l.locator('.uip-dock button').nth(n)
async function shop(width,height){
 const {p,live,open,end}=await start(width,height,'화장품 쇼핑몰 앱')
 const i=await open('hero')
 // An empty cart cannot be ordered.
 await tab(live,2).click();await live.getByText('아직 담은 것이 없어요').waitFor();assert.ok(await live.locator('.co-cta').isDisabled())
 await tab(live,0).click()
 await live.getByRole('button',{name:'하나 더'}).click();await live.locator('.pt-go').click()
 await live.locator('.pt-dots button').nth(1).click();await live.locator('.pt-more').first().click()
 assert.equal(await live.locator('.pt-detail .pt-name').innerText(),'물빛 글로우 틴트')
 await live.getByRole('button',{name:'물빛 글로우 틴트 하나 더'}).click();await live.getByRole('button',{name:'물빛 글로우 틴트 하나 더'}).click()
 assert.match(await live.locator('.pt-price').innerText(),/48,000원/)
 assert.equal(await live.locator('.uip-dock button').count(),3,'a product is not a place in the menu')
 const n=await live.locator('.pt-detail').evaluate(e=>[e.scrollWidth,e.clientWidth]);assert.ok(n[0]<=n[1])
 await next(live)
 const bag=await live.locator('.pt-bag').innerText();for(const s of ['로즈 벨벳 립스틱','물빛 글로우 틴트','48,000원'])assert.ok(bag.includes(s),s+' in '+bag)
 const sum=()=>live.locator('.pt-sum strong').innerText(),one=await live.locator('.pt-bag .pt-step b').first().innerText()
 assert.equal(await sum(),(24000*+one+48000).toLocaleString('ko-KR')+'원')
 while(await live.getByRole('button',{name:'로즈 벨벳 립스틱 하나 빼기'}).count())await live.getByRole('button',{name:'로즈 벨벳 립스틱 하나 빼기'}).click()
 await live.getByRole('button',{name:'로즈 벨벳 립스틱 빼기'}).click()
 assert.equal(await sum(),'48,000원')
 await next(live)
 const done=await live.locator('.pt-placed').innerText();for(const s of ['주문이 완료됐어요','물빛 글로우 틴트','3개','48,000원'])assert.ok(done.includes(s),s+' in '+done)
 await tab(live,2).click();await live.getByText('아직 담은 것이 없어요').waitFor()
 if(width>900){
  // Unused pages show an example while editing, and edits reach every page.
  await p.getByRole('button',{name:'전체 시안'}).click();await p.locator('.cg-option').nth(i).getByRole('button',{name:'이걸로 시작'}).click();await p.locator('.cg-grid').waitFor({state:'detached'})
  const phone=p.locator('.ph-frame').first()
  await phone.locator('[data-element]').filter({has:p.locator('.pt-hero')}).click({position:{x:10,y:10}})
  const field=p.locator('.co-ctrl-item input').nth(1);await field.fill('30,000원 · 3.5g');await field.press('Tab')
  await p.getByRole('button',{name:'실행',exact:true}).click();const run=p.locator('.ph-run').first()
  await run.locator('.pt-dots button').first().click();await run.locator('.pt-more').first().click();assert.match(await run.locator('.pt-price').innerText(),/30,000원/)
  await next(run);assert.equal(await run.locator('.pt-sum strong').innerText(),'30,000원')
 }
 await end()
}
async function used(){
 const {live,open,end}=await start(1440,1000,'중고 카메라 판매')
 await open('grid');await live.locator('.pt-open').nth(1).click()
 assert.equal(await live.locator('.pt-detail .pt-name').innerText(),'은색 소형 카메라');assert.equal(await live.locator('.pt-detail .pt-step').count(),0)
 await next(live);assert.equal(await live.locator('[data-view=talk]').count(),1,'leads to the chat');assert.match(await live.locator('.pt-deal').innerText(),/은색 소형 카메라/)
 await live.getByLabel('메시지 입력').fill('내일 볼까요?');await live.getByLabel('메시지 입력').press('Enter');assert.match(await live.locator('[role=log]').innerText(),/판매자[\s\S]*내일 볼까요\?/)
 // A heart on the home is on the page of liked goods, and the other way round.
 const dock=live.locator('.uip-dock button');await dock.first().click();await live.locator('.pt-like').first().click();await dock.last().click()
 assert.equal(await live.locator('.pt-empty').count(),0);assert.equal(await live.locator('.pt-like[aria-pressed=true]').count(),1)
 await live.locator('.pt-ideas .pt-like').first().click();await dock.first().click();assert.equal(await live.locator('.pt-like[aria-pressed=true]').count(),2)
 await end()
}
async function meal(){
 const {live,open,end}=await start(1440,1000,'음식 배달 앱')
 // Counters under the menu fill one bar, which leads to the cart.
 await open('market');await live.getByRole('button',{name:'숯불 치킨 덮밥 하나 더'}).click();await live.getByRole('button',{name:'숯불 치킨 덮밥 하나 더'}).click()
 assert.match(await live.locator('.pt-bar').innerText(),/2[\s\S]*19,000원/);await live.locator('.pt-bar').click()
 assert.match(await live.locator('.pt-bag').innerText(),/숯불 치킨 덮밥/);await next(live)
 assert.match(await live.locator('.pt-placed').innerText(),/약 30분/)
 // A picture on the shelf opens the product; the corner link opens the cart.
 await open('grid');await live.locator('.pt-shot').nth(2).click();assert.equal(await live.locator('.pt-detail .pt-name').innerText(),'아보카도 샐러드')
 await open('hero');await live.locator('.co-mine').click();await live.getByText('아직 담은 것이 없어요').waitFor()
 await end()
}
try{await Promise.all([shop(1440,1000),shop(390,844),used(),meal()])}finally{await b.close()}
