// Run after node build.mjs. Picks colours before a design, offline and with a mocked server.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {chromium} from 'playwright'

const path=new URL('../dist/index.html',import.meta.url)
const html=(await readFile(path,'utf8')).replace("connect-src 'none'","connect-src 'self'")
const plan={purpose:'운동 기록',subject:'운동',style:'파란색',audience:'일반 사용자',required:['field','stats','chart','list'],excluded:[],examples:['스트레칭','스쿼트','플랭크'],details:[{name:'시간',values:['10분','12분','8분'],badge:false}],unsupported:[]}
const browser=await chromium.launch({executablePath:process.env.UIPICK_CHROMIUM,channel:'chrome'})
const families=['따뜻한 색','차가운 색','자연의 색','파스텔 색','선명한 색','무채색','어두운 배경']
const hue=c=>{const [r,g,b]=[1,3,5].map(i=>parseInt(c.slice(i,i+2),16)),hi=Math.max(r,g,b),d=hi-Math.min(r,g,b)||1;return 60*(hi===r?((g-b)/d+6)%6:hi===g?(b-r)/d+2:(r-g)/d+4)}
async function run(name,{idea,width=1360,height=900,online,file,named,asks,down},steps){
 const page=await browser.newPage({viewport:{width,height},serviceWorkers:'block',reducedMotion:'reduce'}),errors=[],calls=[]
 page.setDefaultTimeout(9000);page.on('pageerror',e=>errors.push(e.message))
 await page.route('**/*',route=>{
  const url=new URL(route.request().url())
  if(!online&&url.href===path.href)return route.continue()
  if(online&&url.origin==='https://studio.test'){
   if(url.pathname==='/')return route.fulfill({contentType:'text/html; charset=utf-8',body:html})
   if(url.pathname==='/api/status')return route.fulfill({json:{available:!down,remaining_krw:1200,guide_max_krw:20,model:'mock',token:'test'}})
   if(url.pathname==='/api/guide'){calls.push(route.request().postDataJSON());return route.fulfill({json:{source:'ai',cost_krw:1,remaining_krw:1199,guide:plan}})}
  }
  errors.push('unexpected '+url.pathname);return route.abort()
 })
 const dialog=page.getByRole('dialog',{name:'디자인 방향을 정해 볼까요?'}),button=name=>dialog.getByRole('button',{name,exact:true})
 const on=()=>dialog.locator('[aria-pressed=true]').evaluateAll(b=>b.map(e=>e.getAttribute('aria-label')))
 const saved=async()=>{await page.locator('.cg-option').nth(2).waitFor();await page.getByRole('button',{name:'이걸로 시작',exact:true}).first().click()
  await page.waitForFunction(()=>JSON.parse(localStorage.getItem('uipick.v1.projects')||'[]').length===1)
  return page.evaluate(()=>JSON.parse(localStorage.getItem('uipick.v1.projects'))[0])}
 try{
  await page.goto(online?'https://studio.test/':path.href)
  assert.equal(await page.getByRole('button',{name:'기획 다듬기'}).count(),0)
  if(idea)await page.getByLabel('서비스 아이디어',{exact:true}).fill(idea)
  if(file)await page.getByLabel('기획 파일 선택').setInputFiles({name:'brief.txt',mimeType:'text/plain',buffer:Buffer.from(file)})
  await page.getByRole('button',{name:online?'디자인 시작':'시안 만들기',exact:true}).and(page.locator(':enabled')).click()
  // Every way in ends at the drafts, with at most the colours to choose.
  if(asks){await steps({page,saved,calls});assert.deepEqual(errors,[]);console.log(name,'ok');return}
  if(named){await page.locator('.cg-option').nth(2).waitFor();assert.equal(await dialog.count(),0);await steps({page,saved,calls});assert.deepEqual(errors,[]);console.log(name,'ok');return}
  await dialog.waitFor()
  assert.deepEqual(await dialog.locator('.qb-families button').evaluateAll(b=>b.map(e=>e.getAttribute('aria-label'))),families)
  assert.equal(await dialog.getByText(/디자인 분위기|이미지 스타일|홈에서 먼저|직접 고르기/).count(),0)
  assert.ok(await dialog.evaluate(d=>d.scrollWidth<=d.clientWidth+1),'overflow')
  assert.ok(await dialog.locator('button').evaluateAll(b=>b.every(e=>e.scrollWidth<=e.clientWidth+1)),'clipped')
  await steps({page,dialog,button,on,saved,calls})
  assert.deepEqual(errors,[]);console.log(name,'ok')
 }catch(e){e.message=name+': '+e.message;throw e}finally{await page.close()}
}
const jobs=[
 ['a written colour goes straight to the drafts',{idea:'파란색 운동 기록 앱',named:true},async({saved})=>{
  const p=await saved();assert.equal(p.look,'포인트 #3565E5');assert.equal(p.idea,'파란색 운동 기록 앱')
  for(const v of p.composed.design.variants.slice(0,3))assert.ok(Math.abs(hue(v.accent)-224)<14,v.accent)}],
 ['colours of a file too',{file:'보라색으로 꾸민 독서 기록 앱을 만들고 싶어요. 어두운 배경이 좋아요.',named:true},async({saved})=>{
  assert.equal((await saved()).look,'어두운 배경, 포인트 #8971DE')}],
 ['a file without colours is asked about',{file:'읽은 책과 느낀 점을 남기는 독서 기록 앱을 만들고 싶어요.'},async({on,button,saved})=>{
  assert.deepEqual(await on(),[]);await button('코랄').click();await button('자연의 색').click();await button('선택 반영하기').click()
  const p=await saved();assert.equal(p.look,'자연의 색, 포인트 #E36352');assert.ok(p.composed.design.variants.slice(0,3).every(v=>hue(v.accent)<25))}],
 ['nothing has to be picked',{idea:'펜션 찾기 앱',width:360,height:640},async({on,button,saved})=>{
  assert.deepEqual(await on(),[]);await button('없어요, AI에 맡길게요').click();assert.equal((await saved()).look,undefined)}],
 ['three families at most, typed colour',{idea:'가계부 앱'},async({dialog,on,button,saved})=>{
  for(const n of families.slice(0,3))await button(n).click()
  assert.ok(await button('무채색').isDisabled())
  const type=dialog.getByLabel('대표색 직접 입력')
  await type.fill('무지개');await dialog.getByText(/모르는 색 이름/).waitFor();assert.ok(await button('선택 반영하기').isDisabled())
  await type.fill('초록색');assert.deepEqual(await on(),families.slice(0,3));await type.press('Enter')
  assert.equal((await saved()).look,'따뜻한 색/차가운 색/자연의 색, 포인트 #217E45')}],
 ['closing keeps the request',{idea:'가계부 앱',width:390,height:844},async({page,dialog})=>{
  await page.keyboard.press('Escape');await dialog.waitFor({state:'hidden'});assert.equal(await page.getByLabel('서비스 아이디어',{exact:true}).inputValue(),'가계부 앱')}],
 ['picks survive the AI plan',{idea:'운동 기록 앱',online:true},async({page,button,saved,calls})=>{
  await button('로즈').click();await button('어두운 배경').click();await button('선택 반영하기').click()
  const p=await saved();assert.deepEqual(calls.map(c=>[c.phase,c.text]),[['interpret','운동 기록 앱']])
  for(const v of p.composed.design.variants.slice(0,3)){assert.ok(hue(v.accent)>325&&hue(v.accent)<350,v.accent);assert.ok(parseInt(v.bg.slice(1,3),16)<60,v.bg)}}],
 ['a file goes to the AI with the text',{idea:'간단하게 만들어 줘',file:'달리기와 스쿼트를 남기는 운동 기록 앱',online:true,width:390,height:844},async({button,saved,calls})=>{
  await button('없어요, AI에 맡길게요').click();await saved()
  assert.deepEqual(calls.map(c=>c.text),['간단하게 만들어 줘\n\n달리기와 스쿼트를 남기는 운동 기록 앱'])}],
 ['a named colour, with the AI',{idea:'초록색 운동 기록 앱',online:true,named:true},async({saved,calls})=>{
  assert.equal(calls.length,1);for(const v of (await saved()).composed.design.variants.slice(0,3))assert.ok(Math.abs(hue(v.accent)-144)<14,v.accent)}],
 ['no AI, still straight to the drafts',{idea:'초록색 운동 기록 앱',online:true,named:true,down:true},async({page,saved,calls})=>{
  await page.getByText(/AI 없이 기본 방식으로 만들었어요/).waitFor();assert.equal(calls.length,0);await saved()}],
 ...[[1360,768],[390,844],[360,640]].map(([width,height])=>['three drafts fit at '+width+'×'+height,{idea:'파란색으로 꾸민 포토카드 교환 앱. 행사 탐색과 굿즈 등록, 매칭과 채팅을 연결해 줘.',online:true,named:true,down:true,width,height},async({page})=>{
  const gallery=page.getByRole('dialog',{name:'시안 비교',exact:true})
  await gallery.locator('.cg-option').last().waitFor()
  assert.equal(await gallery.getByRole('button',{name:/동시에 실행·비교·재추천/}).count(),0)
  await gallery.locator('.cg-window').last().waitFor()
  await page.evaluate(()=>document.fonts.ready.then(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))))
  const layout=await gallery.evaluate(d=>({
   height:d.clientHeight,content:d.scrollHeight,width:d.clientWidth,contentWidth:d.scrollWidth,
   taste:d.querySelector('.ap-control summary').getBoundingClientRect().bottom,
   cards:[...d.querySelectorAll('.cg-option')].map(c=>({top:c.getBoundingClientRect().top,bottom:c.getBoundingClientRect().bottom})),
   bottom:d.getBoundingClientRect().bottom,
  }))
  assert.equal(layout.cards.length,3)
  assert.ok(layout.content<=layout.height+1&&layout.contentWidth<=layout.width+1,JSON.stringify(layout))
  assert.ok(layout.cards.every(card=>card.top>=layout.taste&&card.bottom<=layout.bottom),JSON.stringify(layout))
  const taste=gallery.getByText('내 디자인 취향',{exact:true})
  await taste.click();await gallery.getByText(/시안 중 가장 마음에 드는 하나/).waitFor();await taste.click()
  await gallery.locator('.cg-option').nth(1).getByRole('button',{name:'직접 체험',exact:true}).click()
  await page.getByRole('dialog',{name:'직접 체험',exact:true}).getByRole('button',{name:'전체 시안',exact:true}).click()
  await gallery.locator('.cg-option').last().waitFor()
 }]),
 ['a contradiction in a brief is asked about',{idea:'파란색으로 만들어 줘.',online:true,asks:true,file:'운동장 앱 기획서\n서비스 목적: 운동을 기록한다.\n주요 기능\n운동 목록과 채팅을 제공한다.\n제외 범위\n채팅'},async({page,saved,calls})=>{
  const conflict=page.getByLabel('채팅 적용 여부'),input=page.getByLabel('어떤 앱을 만들까요?')
  const analyze=page.getByRole('button',{name:'AI로 요청 분석',exact:true}),next=page.getByRole('button',{name:'3개 시안 만들기',exact:true})
  await conflict.waitFor();assert.ok(await next.isDisabled());assert.equal(await page.locator('.cg-option').count(),0)
  await conflict.selectOption('include');assert.ok(await next.isEnabled())
  await page.getByRole('button',{name:'요청 수정',exact:true}).click()
  const original=await input.inputValue(),revised=original.split('\n제외 범위')[0]
  assert.ok(original.startsWith('파란색으로 만들어 줘.')&&original.includes('운동장 앱 기획서'))
  await input.fill(revised);await analyze.click();await next.waitFor()
  assert.ok(await next.isEnabled());assert.equal(await conflict.count(),0)
  assert.deepEqual(calls.map(call=>call.text),[original,revised]);await next.click();await saved()}],
 ['a brief without a purpose is asked about',{online:true,asks:true,file:'파란색 상자 앱 기획서\n기술 스택\nReact, 파란색\n구현 계획\n서버에서 결제 데이터를 저장한다.'},async({page})=>{
  await page.getByText(/서비스 목적을 읽기 어려웠어요/).waitFor();assert.equal(await page.locator('.cg-option').count(),0)}],
 ...[true,false].map(online=>['one service of several, '+(online?'with the AI':'on the device'),{online,asks:true,file:'# 책장 앱 기획서\n서비스 목적\n읽은 책을 파란색 달력에 기록한다.\n주요 기능\n책 제목 검색.\n# 동네길 앱 기획서\n서비스 목적: 지도에서 가까운 산책로를 찾는다.\nMVP: 산책로 지도와 검색.'},async({page,saved,calls})=>{
  const pick=page.getByRole('button',{name:'동네길',exact:true});await pick.waitFor();assert.deepEqual(calls,[])
  await pick.click();await saved()
  assert.equal(calls.length,online?1:0);assert.ok(calls.every(c=>c.text.includes('동네길')&&!c.text.includes('책장')))}])
]
try{
 const fail=[];await Promise.all([0,1,2,3].map(async()=>{while(jobs.length)await run(...jobs.shift()).catch(e=>fail.push(e))}))
 for(const e of fail){console.error(e);process.exitCode=1}
}finally{await browser.close()}
