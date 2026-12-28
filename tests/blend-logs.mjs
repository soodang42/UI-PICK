// node build.mjs && node tests/blend-logs.mjs
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
const url=new URL('../dist/index.html',import.meta.url).href,b=await chromium.launch({channel:'chrome'})
async function start(width,height,idea){
 const p=await b.newPage({viewport:{width,height}}),errors=[]
 p.setDefaultTimeout(9000);p.on('pageerror',e=>errors.push(e.message))
 await p.goto(url);await p.getByLabel('서비스 아이디어',{exact:true}).fill(idea);await p.getByRole('button',{name:'시안 만들기',exact:true}).click();await p.getByRole('button',{name:'없어요, AI에 맡길게요'}).click()
 await p.locator('.cg-scene').nth(2).waitFor()
 const wide=await p.locator('.cg-scene .pt').evaluateAll(l=>l.flatMap(r=>[...(r.dataset.form?[]:[r]),...r.querySelectorAll('b,small,button,strong,span,p')]).filter(e=>e.scrollWidth>e.clientWidth+1&&getComputedStyle(e).display!=='inline').map(e=>e.textContent.slice(0,30)))
 assert.deepEqual(wide,[],idea)
 // The button that adds a record is seen whole, above the menu, without scrolling.
 const cut=await p.locator('.cg-scene').evaluateAll(l=>l.slice(0,3).map(s=>{const f=s.querySelector('.ph-frame'),z=f.getBoundingClientRect().width/f.offsetWidth,end=Math.min(f.querySelector('.ph-scroll').getBoundingClientRect().bottom,f.querySelector('.uip-dock').getBoundingClientRect().top);return Math.round((f.querySelector('.co-cta').getBoundingClientRect().bottom-end)/z)}).filter(n=>n>1))
 assert.deepEqual(cut,[],idea+' button')
 const live=p.locator('.cg-try')
 const open=async view=>{const back=p.getByRole('button',{name:'전체 시안'});if(await back.isVisible())await back.click()
  const i=await p.locator('.cg-scene').evaluateAll((l,v)=>l.findIndex(s=>s.querySelector(`.pt[data-view=${v}]`)),view);assert.ok(i>=0,idea+' '+view)
  await p.locator('.cg-option').nth(i).locator('.cg-buttons button').first().click();return i}
 return {p,live,open,end:async()=>{assert.deepEqual(errors,[]);await p.close();console.log('PASS',width,idea)}}
}
async function sleep(){
 const {p,live,open,end}=await start(1440,1000,'수면 기록')
 await open('chart');await live.locator('.pt-chart g').nth(2).click();assert.match(await live.locator('.pt-note').innerText(),/5시간 50분/)
 const i=await open('ring');await live.locator('.pt-pick button').nth(2).click();assert.match(await live.locator('.pt-ring p').innerText(),/8\s*시간/)
 await live.locator('.co-cta').click();assert.equal(await live.locator('.pt-ring').count(),0,'the button opens the next page')
 await p.getByRole('button',{name:'전체 시안'}).click()
 await p.locator('.cg-option').nth(i).getByRole('button',{name:'이걸로 시작'}).click();await p.locator('.cg-grid').waitFor({state:'detached'})
 const phone=p.locator('.ph-frame').first(),id=await phone.locator('[data-element]').filter({has:p.locator('.pt-ring')}).getAttribute('data-element'),el=phone.locator(`[data-element="${id}"]`)
 await el.click({position:{x:40,y:12}})
 // Every way of showing a summary has to stand, also with values it did not ask for.
 const view=p.getByLabel('보여 주는 방식');for(const v of ['big','streak','trio','total']){await view.selectOption(v);assert.equal(await el.locator('.pt').getAttribute('data-view'),v)}
 await p.reload();await p.locator('.ph-frame').first().waitFor();assert.ok(await p.locator('.ph-frame .pt-total').count(),'edits are saved')
 await end()
}
async function pills(){
 const {live,open,end}=await start(390,844,'약 복용 체크')
 await open('today');assert.match(await live.locator('.pt-cheer').innerText(),/3개 중 1개/)
 await live.locator('.pt-tasks button').nth(1).click();assert.match(await live.locator('.pt-cheer').innerText(),/3개 중 2개/)
 await open('streak');await live.getByRole('button',{name:'오늘 체크하기'}).click();assert.match(await live.locator('.pt-streak strong').innerText(),/13/)
 await end()
}
async function diary(){
 const {live,open,end}=await start(1440,1000,'감정 일기')
 await open('notes');await live.locator('button.pt-post').click();await live.locator('button.pt-post').click();assert.match(await live.locator('div.pt-post').innerText(),/친구와 많이 웃은 날/)
 await end()
}
async function other(idea,width=1440){const {end}=await start(width,width<500?844:1000,idea);await end()}
try{await Promise.all([sleep(),pills(),diary()]);await Promise.all([other('러닝 기록 앱'),other('걷기 앱',390),other('혈압 기록'),other('운동 기록',390),other('가계부')])}finally{await b.close()}
