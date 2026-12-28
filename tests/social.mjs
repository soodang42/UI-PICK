// node build.mjs && node tests/social.mjs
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
async function talk(width,height){
 const {p,live,open,end}=await start(width,height,'채팅 앱')
 await open('friends');assert.equal(await live.locator('.pt-room>em>b').count(),2,'two rooms have unread messages')
 await live.locator('.pt-room').first().click();assert.match(await live.locator('.pt-head').first().innerText(),/디자인 팀/);assert.match(await live.locator('[role=log]').innerText(),/회의 자료 올려 뒀어요/)
 await live.getByLabel('메시지 입력').fill('확인하고 답할게요');await live.getByRole('button',{name:'보내기'}).click();assert.match(await live.locator('[data-me]').last().innerText(),/확인하고 답할게요/)
 await live.getByText('네, 확인했어요!').waitFor()
 assert.equal(await live.locator('.uip-dock button').count(),3,'a room is not a place in the menu')
 await go(live,'홈');assert.match(await live.locator('.pt-room').first().innerText(),/네, 확인했어요![\s\S]*방금/);assert.equal(await live.locator('.pt-room>em>b').count(),1)
 // A friend without a room gets one after the first message.
 await go(live,'친구');await live.getByRole('button',{name:'도윤에게 메시지 보내기'}).click();await live.getByLabel('메시지 입력').fill('안녕!');await p.keyboard.press('Enter')
 await go(live,'채팅');assert.match(await live.locator('.pt-list').innerText(),/도윤/)
 await end()
}
async function feed(){
 const {live,open,end}=await start(1440,1000,'SNS 앱')
 await open('posts');await live.locator('.pt-feed .pt-react').first().click();assert.equal(await live.locator('.pt-feed .pt-react').first().innerText(),'129')
 await live.locator('.pt-stories button').nth(2).click();assert.match(await live.locator('.pt-feed').innerText(),/소금빵/)
 await live.locator('.pt-feed [data-talk]').click();await live.getByLabel('댓글 입력').fill('맛있겠다');await live.getByRole('button',{name:'보내기'}).click();assert.match(await live.locator('.pt-reading').innerText(),/10[\s\S]*맛있겠다/)
 await go(live,'올리기');await live.getByRole('button',{name:'사진 3'}).click();await live.locator('.pt-write input').fill('숲속에서 하루');await live.locator('.pt-go').click();await live.getByRole('button',{name:'홈에서 보기'}).click()
 assert.match(await live.locator('.pt-feed').innerText(),/숲속에서 하루/);assert.equal(await live.locator('.pt-feed .pt-photo img').count(),1)
 await end()
}
async function board(){
 const {live,open,end}=await start(1440,1000,'커뮤니티 앱')
 await open('hot');await live.locator('.pt-hot button').nth(1).click();assert.match(await live.locator('.pt-reading').innerText(),/취미/)
 await go(live,'글쓰기');await live.locator('.pt-write input').fill('산책하기 좋은 길');await live.locator('.pt-chips button').filter({hasText:'동네'}).click();await live.locator('.pt-go').click()
 await go(live,'모든 글');assert.match(await live.locator('.pt-list').innerText(),/산책하기 좋은 길/)
 await live.locator('.pt-chips button').filter({hasText:'동네'}).click();assert.equal(await live.locator('.pt-thread').count(),2)
 await live.locator('.pt-chips button').filter({hasText:'질문'}).click();assert.equal(await live.locator('.pt-thread').count(),1)
 await end()
}
async function meet(width,height){
 const {live,open,end}=await start(width,height,'동네 모임 앱')
 await open('gather');await go(live,'내 모임');assert.match(await live.locator('.pt-joined').innerText(),/아직 참여한 모임이 없어요/)
 await go(live,'홈');await live.getByRole('button',{name:'자세히 보기'}).click();assert.equal(await live.getByRole('button',{name:'모임 대화방 열기'}).count(),0)
 await live.locator('.pt-go').click();assert.match(await live.locator('.pt-meetup').innerText(),/7 \/ 8명[\s\S]*1자리 남음/)
 await live.getByRole('button',{name:'모임 대화방 열기'}).click();assert.match(await live.locator('[role=log]').innerText(),/편하게 오세요/)
 await go(live,'만들기');await live.locator('.pt-write input').first().fill('새벽 등산');await live.locator('.pt-go').click()
 await go(live,'내 모임');const mine=await live.locator('.pt-joined').innerText();assert.match(mine,/새벽 등산/);assert.match(mine,/한강 저녁 달리기/);assert.ok(!mine.includes('아직'))
 await end()
}
try{await Promise.all([talk(1440,1000),talk(390,844),feed(),board(),meet(1440,1000),meet(390,844)])}finally{await b.close()}
