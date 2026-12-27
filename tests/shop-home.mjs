// Used goods are compared in the third draft; saved work may still hold the
// other two layouts, so all three have to work in the editor.
// node build.mjs && node tests/shop-home.mjs
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
const url=new URL('../dist/index.html',import.meta.url).href,b=await chromium.launch({channel:'chrome'})
async function run(width,height,idea,first,second){
 const p=await b.newPage({viewport:{width,height}}),errors=[]
 p.setDefaultTimeout(9000);p.on('pageerror',e=>errors.push(e.message))
 await p.goto(url);await p.getByLabel('서비스 아이디어',{exact:true}).fill(idea);await p.getByRole('button',{name:'시안 만들기',exact:true}).click()
 await p.locator('.cg-scene').nth(2).waitFor()
 assert.deepEqual(await p.locator('.cg-scene').evaluateAll(l=>l.slice(0,3).map(s=>s.querySelector('.gd')?.dataset.form||s.querySelector('.pt')?.dataset.view)),['grid','hero','versus'],idea)
 assert.ok(await p.locator('.cg-scene').evaluateAll(l=>l.slice(0,3).every(s=>s.querySelector('.pt-shot>svg,.pt-big>svg,.gd-art>svg,.pt-shot>img,.pt-big>img,.gd-art>img,.pf-pic svg,.pf-pic img'))),'every home shows its goods')
 const broken=await p.locator('.cg-scene img').evaluateAll(async l=>{await Promise.all(l.map(e=>e.decode().catch(()=>{})));return l.filter(e=>!e.naturalWidth).length});assert.equal(broken,0,'no picture is broken')
 const clipped=await p.locator('.cg-scene .gd :is(b,small,button,strong,em)').evaluateAll(l=>l.filter(e=>e.scrollWidth>e.clientWidth+1&&getComputedStyle(e).display!=='inline').map(e=>e.className+':'+e.textContent))
 assert.deepEqual(clipped,[],idea)
 const card=p.locator('.cg-option')
 // Try each draft before choosing.
 const open=async i=>{const back=p.getByRole('button',{name:'전체 시안'});if(await back.isVisible())await back.click();await card.nth(i).locator('.cg-buttons button').first().click()}
 const live=p.locator('.cg-try')
 await open(2)
 const old=await live.locator('.gd-pair button>b').nth(1).allInnerTexts()
 await live.locator('.gd-pair button').nth(1).click();assert.notDeepEqual(await live.locator('.gd-pair button>b').nth(1).allInnerTexts(),old)
 await live.locator('.co-cta').click()
 assert.ok(await live.locator('.gd').count()===0,'the button opens the next page')
 await p.getByRole('button',{name:'전체 시안'}).click()
 await card.nth(2).getByRole('button',{name:'이걸로 시작'}).click()
 await p.locator('.cg-grid').waitFor({state:'detached'})
 if(width>900){
  const phone=p.locator('.ph-frame').first(),el=phone.locator('[data-element]').filter({has:p.locator('.gd')})
  await el.click({position:{x:40,y:14}})
  const form=p.getByLabel('상품 배치');await form.waitFor()
  await form.selectOption('feature');assert.equal(await el.locator('.gd-big .gd-copy b').innerText(),first)
  await form.selectOption('shelf');assert.equal(await el.locator('.gd-item').count(),3);assert.match(await el.innerText(),new RegExp(second))
  await form.selectOption('versus');assert.equal(await el.locator('.gd').getAttribute('data-form'),'versus')
  await p.getByLabel('상품 1',{exact:true}).fill('직접 바꾼 상품');await p.getByLabel('상품 1',{exact:true}).press('Tab')
  assert.match(await el.innerText(),/직접 바꾼 상품/)
  await p.getByLabel('상품 1 설명',{exact:true}).fill('10,000원');await p.getByLabel('상품 1 설명',{exact:true}).press('Tab')
  assert.match(await el.innerText(),/10,000원/)
  await p.reload();await p.locator('.ph-frame').first().waitFor()
  assert.equal(await p.locator('.ph-frame .gd').first().getAttribute('data-form'),'versus','edits are saved')
 }
 assert.deepEqual(errors,[]);await p.close();console.log('PASS',width,idea)
}
// Three goods of one kind are drawn apart and nothing is left blank.
async function goods(idea){
 const p=await b.newPage({viewport:{width:1440,height:1000}});p.setDefaultTimeout(9000)
 await p.goto(url);await p.getByLabel('서비스 아이디어',{exact:true}).fill(idea);await p.getByRole('button',{name:'시안 만들기',exact:true}).click();await p.locator('.cg-scene').nth(2).waitFor()
 const seen=await p.locator('.cg-scene').evaluateAll(async l=>{const all=l.slice(0,3).flatMap(s=>[...s.querySelectorAll('img')]);await Promise.all(all.map(e=>e.decode().catch(()=>{})));return {broken:all.filter(e=>!e.naturalWidth).length,shots:l.slice(0,3).map(s=>[...s.querySelectorAll('.pt-pairs .pt-shot,:is([data-view=grid],[data-view=market])[data-form] .pf-pic')].map(e=>e.innerHTML.replace(/id="[^"]*"|url\([^)]*\)/g,'')))}})
 assert.equal(seen.broken,0,idea);const shelves=seen.shots.filter(s=>s.length);assert.equal(shelves.length,2,idea)
 for(const s of shelves)assert.equal(new Set(s).size,3,idea+' is drawn in three ways')
 await p.close();console.log('PASS',idea)
}
try{await Promise.all([goods('책 쇼핑몰'),goods('키링 쇼핑몰'),goods('장보기 앱'),run(1440,1000,'중고 키링 거래 앱을 만들고 싶어','키링 기본형','키링 소형'),run(1440,1000,'중고 피규어 거래','피규어 기본형','피규어 소형'),run(390,844,'중고 낚싯대 거래','낚싯대 기본형','낚싯대 소형')])}finally{await b.close()}
