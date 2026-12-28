// The shapes taken from the liked homes: nothing overflows, nothing is broken,
// the next step stays in reach and every control in them answers.
// node build.mjs && node tests/home-forms.mjs
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {localComposition} from '../src/composed/local.ts'
import {devicePlan} from '../src/composed/guide.ts'
import {formNames} from '../src/composed/homeForms.ts'
const url=new URL('../dist/index.html',import.meta.url).href,b=await chromium.launch({channel:'chrome'})
const nouns='녹음,별자리,온실,사물함,연습실,세탁,산책,음식 배달,팟캐스트,재즈 음악,클래식 음악,인디 음악,수면 음악,책,영화,주차장,길찾기,버스,카페,문서 스캔,분리수거,커피,봉사활동,분실물,도자기,식권,택배 조회,옷,꽃,여행지,미용실,병원,전시,뉴스,중고 물건,나눔 커뮤니티,일기,장난감'.split(',')
const asks=['좌석 예약 앱','점심 메뉴 투표 앱','타이머 앱','카메라 앱','사진 편집 앱','명상 음악 앱','노래 앱','온라인 강의 앱','라디오 앱',...nouns.flatMap(n=>['앱','예약 앱','쇼핑몰 앱','추천 앱','찾기 앱','기록 앱'].map(e=>n+' '+e))]
// The fewest requests that show every shape once.
const jobs=new Map(),left=new Set(formNames)
for(const ask of asks)localComposition(ask,'app',3,devicePlan(ask)).variants.forEach((v,i)=>{const f=v.pages[0].blocks.find(b=>b.part?.form)?.part.form;if(left.delete(f))jobs.set(ask,[...(jobs.get(ask)||[]),[i,f]])})
assert.deepEqual([...left],[])
const list=[...jobs],found=[]
async function look(ask,drafts,width,height){
 const p=await b.newPage({viewport:{width,height}}),errors=[];p.setDefaultTimeout(9000);p.on('pageerror',e=>errors.push(e.message))
 await p.goto(url);await p.getByLabel('서비스 아이디어',{exact:true}).fill(ask);await p.getByRole('button',{name:'시안 만들기',exact:true}).click();await p.getByRole('button',{name:'없어요, AI에 맡길게요'}).click();await p.locator('.cg-scene').nth(2).waitFor()
 for(const [i,form] of drafts){
  const back=p.getByRole('button',{name:'전체 시안'});if(await back.isVisible())await back.click()
  await p.locator('.cg-option').nth(i).locator('.cg-buttons button').first().click()
  const box=p.locator(`.cg-try .pt[data-form=${form}]`);await box.waitFor()
  const bad=await box.evaluate(async e=>{const out=[],f=e.closest('.ph-frame').getBoundingClientRect(),z=f.width/e.closest('.ph-frame').offsetWidth
   for(const x of e.querySelectorAll('b,small,strong,button,span')){const c=getComputedStyle(x);if(!x.closest('svg,.pf-pic,[aria-hidden]')&&c.display!=='inline'&&x.scrollWidth>x.clientWidth+1&&c.overflowX!=='hidden'&&c.overflowX!=='auto')out.push('wide '+x.className+':'+x.textContent)}
   for(const x of e.querySelectorAll('button,input')){const r=x.getBoundingClientRect();if(r.width&&!x.closest('.pf-pic,.pf-fan')&&(r.left<f.left-1||r.right>f.right+1))out.push('outside '+(x.getAttribute('aria-label')||x.textContent));if(r.width&&Math.min(r.width,r.height)/z<23.5)out.push('small '+(x.getAttribute('aria-label')||x.textContent)+' '+Math.round(r.width/z)+'x'+Math.round(r.height/z))}
   const all=[...e.querySelectorAll('img')];await Promise.all(all.map(x=>x.decode().catch(()=>{})));if(all.some(x=>!x.naturalWidth))out.push('broken picture')
   const cta=e.closest('.ph-frame').querySelector('.co-cta,.pt-bar,.pt-cart,.th-do,.th-play,.th-red,.th-shutter')
   if(!cta&&e.dataset.view!=='grid')out.push('no next step');return out})
  if(bad.length)found.push([width,ask,form,...bad])
  // Each control is pressed from a fresh home.
  const n=await box.locator('button:not(:disabled)').count()
  for(let k=0;k<n;k++){const c=box.locator('button:not(:disabled)').nth(k);if(!await c.isVisible())continue;await c.evaluate(e=>e.click());if(!await box.count()){await p.locator('.cg-try .uip-dock button').first().click();await box.waitFor()}}
  if(errors.length){found.push([width,ask,form,...errors.splice(0)])}
 }
 await p.close()
}
try{const queue=[...list.map(([a,d])=>[a,d,1440,1000]),...list.filter((_,i)=>i%3===0).map(([a,d])=>[a,d,390,844])];await Promise.all([0,1,2,3].map(async()=>{while(queue.length){const j=queue.shift();try{await look(...j)}catch(e){found.push([j[0],JSON.stringify(j[1]),e.message.split('\n')[0]])}}}))
 assert.deepEqual(found,[]);console.log('PASS',formNames.length,'shapes in',list.length,'requests')}finally{await b.close()}
