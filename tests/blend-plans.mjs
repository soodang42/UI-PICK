// node build.mjs && node tests/blend-plans.mjs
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
 // The button that adds an entry is seen whole, above the menu, without scrolling.
 const cut=await p.locator('.cg-scene').evaluateAll(l=>l.slice(0,3).map(s=>{const f=s.querySelector('.ph-frame'),z=f.getBoundingClientRect().width/f.offsetWidth,end=Math.min(f.querySelector('.ph-scroll').getBoundingClientRect().bottom,f.querySelector('.uip-dock').getBoundingClientRect().top);return Math.round((f.querySelector('.co-cta').getBoundingClientRect().bottom-end)/z)}).filter(n=>n>1))
 assert.deepEqual(cut,[],idea+' button')
 const live=p.locator('.cg-try')
 const open=async view=>{const back=p.getByRole('button',{name:'전체 시안'});if(await back.isVisible())await back.click()
  const i=await p.locator('.cg-scene').evaluateAll((l,v)=>l.findIndex(s=>s.querySelector(`.pt[data-view=${v}]`)),view);assert.ok(i>=0,idea+' '+view)
  await p.locator('.cg-option').nth(i).locator('.cg-buttons button').first().click();return i}
 return {p,live,open,end:async()=>{assert.deepEqual(errors,[]);await p.close();console.log('PASS',width,idea)}}
}
async function calendar(){
 const {p,live,open,end}=await start(1440,1000,'일정 관리')
 await open('next');assert.match(await live.locator('.pt-next strong').innerText(),/10:00/);await live.getByRole('button',{name:'그다음 보기'}).click();assert.match(await live.locator('.pt-next strong').innerText(),/12:30/)
 const i=await open('agenda');assert.equal(await live.locator('.pt-cards>div').count(),3);await live.locator('.pt [aria-pressed]').nth(1).click();assert.ok(await live.locator('.pt-cards>div').count()<3,'another day has other entries')
 await p.getByRole('button',{name:'전체 시안'}).click()
 await p.locator('.cg-option').nth(i).getByRole('button',{name:'이걸로 시작'}).click();await p.locator('.cg-grid').waitFor({state:'detached'})
 const phone=p.locator('.ph-frame').first(),id=await phone.locator('[data-element]').filter({has:p.locator('.pt-cards')}).getAttribute('data-element'),el=phone.locator(`[data-element="${id}"]`)
 await el.click({position:{x:40,y:12}})
 const view=p.getByLabel('보여 주는 방식');for(const v of ['next','timeline','dday','days','agenda']){await view.selectOption(v);assert.equal(await el.locator('.pt').getAttribute('data-view'),v)}
 await end()
}
async function todo(){
 const {live,open,end}=await start(390,844,'할 일 관리')
 await open('dday');await live.locator('.pt-pick button').nth(2).click();assert.match(await live.locator('.pt-ring p').innerText(),/D-3/)
 await open('today');await live.locator('.pt-tasks button').nth(1).click();assert.match(await live.locator('.pt-cheer').innerText(),/3개 중 2개/)
 await end()
}
async function pack(){
 const {live,open,end}=await start(1440,1000,'여행 준비물 체크')
 await open('pack');await live.locator('.pt-tasks button').nth(2).click();assert.match(await live.locator('.pt-pack').innerText(),/3개 중 2개/)
 await end()
}
async function other(idea,width=1440){const {end}=await start(width,width<500?844:1000,idea);await end()}
try{await Promise.all([calendar(),todo(),pack()]);await Promise.all([other('시험 디데이',390),other('대학교 시간표'),other('근무표',390),other('여행 일정'),other('장보기 목록')])}finally{await b.close()}
