/** Offline end-to-end checks using the existing HTML file and fresh Chrome contexts. */
import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'

const url=pathToFileURL(resolve('UI-PICK-Demo.html')).href
const browser=await chromium.launch({channel:'chrome',headless:true})
const failures=[]
const scenarios=[
 ['반려동물 미용 예약 앱','미용 예약','salon services schedule home ticket records review',pet],
 ['대학생 중고 전공책 거래 앱','중고 거래','market home inbox chat delivery checkout records sell',market],
 ['스터디 모임 모집 앱','모임 모집','groups home join members timetable inbox chat records',study],
 ['음식 주문과 배달 앱','주문과 배달','map place menu cart track review',food],
 ['습관 기록 앱','생활 기록','calendar routine stats',habits],
 ['동네 커뮤니티 앱','커뮤니티','posts article writer inbox chat',community],
 ['카페 여행 추천 앱','장소 탐색','map place search saved calendar review'],
 ['음악 감상 앱','미디어 감상','search player saved posts article'],
 ['개인 메신저 앱','메신저','inbox chat search saved'],
 ['사진 포트폴리오','작품 탐색','home search saved review'],
 ['상담 신청 예약 앱','일정 예약','search schedule home ticket records',consultation],
 ['비회원으로 쓰는 습관 기록 앱, 온보딩 없이 알림 제외','생활 기록','calendar routine stats',undefined,['app-login','app-onboard','app-alerts']],
 ['채팅 없이 중고책 직거래만 하는 앱','중고 거래','market home delivery checkout records sell',noShipping,['app-chat','app-inbox']]
]
const id=key=>['home','records','manage','shipping'].includes(key)?key:'app-'+key
function controls(page){
 const run=page.locator('.ed-center .ph-run')
 const loc=selector=>run.locator(selector)
 const button=name=>run.getByRole('button',{name,exact:true})
 const open=key=>page.locator('.ed-center .ph-run[data-screen="'+id(key)+'"]').waitFor()
 const pick=async key=>{
  await page.locator('.fl-grid [data-page="'+id(key)+'"] .fl-edit').click()
  await page.locator('.ed-center .ph-edit[data-screen="'+id(key)+'"]').waitFor()
  await page.locator('.ed-switch').getByRole('button',{name:'실행',exact:true}).click()
  await open(key)
 }
 const to=async key=>{await page.getByLabel('화면 전환',{exact:true}).selectOption(id(key));await open(key)}
 const next=async key=>{await loc('.bx-next,.mo-cta button').click();await open(key)}
 const step=async key=>{await page.getByTitle('흐름 다음 화면',{exact:true}).click();await open(key)}
 const text=async (selector,...expected)=>{
  const value=await loc(selector).innerText()
  for(const fragment of expected)assert(value.includes(fragment),fragment+' missing from '+value)
 }
 return {run,loc,button,pick,open,to,next,step,text}
}
async function pet({pick,loc,next,button,text,step}){
 await pick('services')
 await loc('.bx-item').filter({hasText:'보송보송 스파'}).click()
 await text('.bx-next','32,000원')
 await next('schedule')
 await text('.bx-context','보송보송 스파','60분')
 await button('12월 19일').click()
 await button('16:30').click()
 assert.equal(await button('16:30').getAttribute('aria-pressed'),'true')
 await next('home')
 await text('.ph-hero','보송보송 스파','32,000원','12월 19일','16:30')
 await text('.ph-detail','60분')
 await step('ticket')
 await text('.bx-ticket-card','보송보송 스파','12월 19일','16:30')
 await button('방문 알림').click()
 assert.equal(await button('알림 켜짐').getAttribute('aria-pressed'),'true')
 await next('records')
 await text('.ph-status','12월 19일','16:30')
}
async function consultation({pick,button,next,text,step}){
 await pick('schedule')
 await text('.bx-context','방문 상담')
 await button('12월 19일').click()
 await button('10:30').click()
 await next('home')
 await text('.ph-hero','12월 19일','10:30')
 await step('ticket')
 await text('.bx-ticket-card','방문 상담','12월 19일','10:30')
}
async function market({pick,loc,next,text,button,to}){
 await pick('market')
 await button('판매').click()
 await loc('.bx-sale input').first().fill('시연용 전공책')
 await loc('.bx-sale input').nth(1).fill('9200')
 await next('market')
 await text('.bx-item[aria-pressed=true]','시연용 전공책','9,200원')
 await loc('.bx-item').filter({hasText:'현대 경제학'}).click()
 await next('home')
 await text('.ph-hero','현대 경제학','8,500원')
 await to('delivery')
 await loc('.bx-method button').filter({hasText:'택배'}).click()
 await text('.bx-next','11,700원')
 await next('checkout')
 await text('.bx-total','11,700원')
 await loc('.bx-summary button').click()
 await text('.bx-total','10,700원')
 await next('records')
}
async function noShipping({pick,loc,button,text}){
 await pick('delivery')
 assert(await loc('.bx-method button').filter({hasText:'택배'}).isDisabled())
 await button('장소 변경').click()
 await text('.bx-meeting','중앙도서관 앞')
}
async function study({pick,loc,next,step,text,button}){
 await pick('groups')
 await loc('.bx-item').filter({hasText:'저녁 독서 클럽'}).click()
 await next('home')
 await text('.ph-hero','저녁 독서 클럽','19:30')
 await step('join')
 await button('중급').click()
 await button('함께 완주').click()
 await next('members')
 await text('.bx-member-card','신청자','함께 완주','중급')
 await next('timetable')
 await text('.bx-session','저녁 독서 클럽','19:30')
 await loc('.bx-weeks button').nth(1).click()
 await loc('.bx-attend').click()
 assert.equal(await loc('.bx-attend').getAttribute('aria-pressed'),'true')
 await next('records')
}
async function food({pick,next,loc,button}){
 await pick('map')
 await next('place')
 await button('즐겨찾기').click()
 await next('menu')
 await loc('.mo-stepper button[aria-label$="담기"]').first().click()
 await next('cart')
 await button('포장').click()
 assert.equal(await button('포장').getAttribute('aria-pressed'),'true')
 await next('track')
 await loc('.mo-trackbar button').nth(1).click()
 assert.equal(await loc('.mo-trackbar button').nth(1).getAttribute('aria-pressed'),'true')
}
async function habits({pick,next,loc}){
 await pick('calendar')
 await next('routine')
 const task=loc('.mo-body button[aria-pressed]').first()
 const was=await task.getAttribute('aria-pressed')
 await task.click()
 assert.notEqual(await task.getAttribute('aria-pressed'),was)
 await next('stats')
}
async function community({pick,next,loc,button,text}){
 await pick('posts')
 await loc('.mo-feed button').nth(1).click()
 await next('article')
 await button('공감').click()
 await loc('[aria-label="댓글"]').fill('오프라인 시연 댓글')
 await button('댓글 등록').click()
 await text('.mo-body','오프라인 시연 댓글')
 await next('writer')
 await loc('[aria-label="글 제목"]').fill('테스트 새 글')
 await loc('[aria-label="글 내용"]').fill('앱 내에서만 보이는 시연용 게시글입니다.')
 await next('posts')
 await text('.mo-feed','테스트 새 글')
}
async function check([idea,title,expected,exercise,excluded=[]]){
 const page=await browser.newPage({offline:true,viewport:{width:1440,height:900}})
 page.setDefaultTimeout(4200)
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text().slice(0,200))})
 page.on('request',req=>{if(/^https?:/.test(req.url()))errors.push(req.url())})
 try{
  await page.goto(url)
  await page.getByLabel('서비스 아이디어',{exact:true}).fill(idea)
  await page.getByRole('button',{name:'디자인 시작',exact:true}).click()
  const board=page.locator('.fl-board')
  await board.waitFor()
  assert((await board.locator('.fl-kicker').innerText()).includes(title))
  const actual=await board.locator('.fl-grid .fl-card').evaluateAll(list=>list.map(el=>el.dataset.page))
  assert.equal(actual.length,new Set(actual).size)
  const pages='splash onboard login feed '+expected+' alerts my settings'
  assert.deepEqual(actual,pages.split(' ').map(id).filter(key=>!excluded.includes(key)))
  assert.equal(await board.locator('.fl-grid .fl-card .ph-frame').count(),actual.length)
  if(exercise)await exercise(controls(page))
  assert.deepEqual(errors,[])
  console.log('OK',title,actual.length,idea,exercise?'(live)':'')
 }catch(error){
  const run=page.locator('.ed-center .ph-run')
  const data=await run.count()?await run.innerText():await page.locator('body').innerText()
  console.error('FAIL',idea,error.message,errors,data.slice(0,330))
  failures.push(idea)
 }finally{await page.close()}
}
try{
 for(let i=0;i<scenarios.length;i+=2)await Promise.all(scenarios.slice(i,i+2).map(check))
 assert.deepEqual(failures,[])
 console.log('PASS',scenarios.length,'industry recommendations,',scenarios.filter(s=>s[3]).length,'live workflows')
}finally{await browser.close()}
