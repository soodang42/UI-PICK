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
async function run(name,{idea,width=1360,height=900,online,file},steps){
 const page=await browser.newPage({viewport:{width,height},serviceWorkers:'block',reducedMotion:'reduce'}),errors=[],calls=[]
 page.setDefaultTimeout(9000);page.on('pageerror',e=>errors.push(e.message))
 await page.route('**/*',route=>{
  const url=new URL(route.request().url())
  if(!online&&url.href===path.href)return route.continue()
  if(online&&url.origin==='https://studio.test'){
   if(url.pathname==='/')return route.fulfill({contentType:'text/html; charset=utf-8',body:html})
   if(url.pathname==='/api/status')return route.fulfill({json:{available:true,remaining_krw:1200,guide_max_krw:20,model:'mock',token:'test'}})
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
  await page.getByRole('button',{name:online?'디자인 시작':'시안 만들기',exact:true}).and(page.locator(':enabled')).click();await dialog.waitFor()
  assert.deepEqual(await dialog.locator('.qb-families button').evaluateAll(b=>b.map(e=>e.getAttribute('aria-label'))),families)
  assert.equal(await dialog.getByText(/디자인 분위기|이미지 스타일|홈에서 먼저|직접 고르기/).count(),0)
  assert.ok(await dialog.evaluate(d=>d.scrollWidth<=d.clientWidth+1),'overflow')
  assert.ok(await dialog.locator('button').evaluateAll(b=>b.every(e=>e.scrollWidth<=e.clientWidth+1)),'clipped')
  await steps({page,dialog,button,on,saved,calls})
  assert.deepEqual(errors,[]);console.log(name,'ok')
 }catch(e){e.message=name+': '+e.message;throw e}finally{await page.close()}
}
const jobs=[
 ['written colour is ticked',{idea:'파란색 운동 기록 앱'},async({on,button,saved})=>{
  assert.deepEqual(await on(),['블루']);await button('자연의 색').click();await button('선택 반영하기').click()
  const p=await saved();assert.equal(p.look,'자연의 색, 포인트 #3565E5');assert.equal(p.idea,'파란색 운동 기록 앱')
  for(const v of p.composed.design.variants.slice(0,3))assert.ok(Math.abs(hue(v.accent)-224)<14,v.accent)}],
 ['it can be changed',{idea:'파란색 운동 기록 앱',width:390,height:844},async({on,button,saved})=>{
  await button('코랄').click();assert.deepEqual(await on(),['코랄']);await button('선택 반영하기').click()
  const p=await saved();assert.ok(p.composed.design.variants.slice(0,3).every(v=>hue(v.accent)<25),p.composed.design.variants.map(v=>v.accent).join())}],
 ['it can be taken out',{idea:'파란색 운동 기록 앱'},async({on,button,saved})=>{
  await button('블루').click();assert.deepEqual(await on(),[]);assert.ok(await button('선택 반영하기').isDisabled())
  await button('없어요, AI에 맡길게요').click();assert.equal((await saved()).look,'')}],
 ['nothing has to be picked',{idea:'펜션 찾기 앱',width:360,height:640},async({on,button,saved})=>{
  assert.deepEqual(await on(),[]);await button('없어요, AI에 맡길게요').click();assert.equal((await saved()).look,undefined)}],
 ['three families at most, typed colour',{idea:'가계부 앱'},async({dialog,on,button,saved})=>{
  for(const n of families.slice(0,3))await button(n).click()
  assert.ok(await button('무채색').isDisabled())
  const type=dialog.getByLabel('대표색 직접 입력')
  await type.fill('무지개');await dialog.getByText(/모르는 색 이름/).waitFor();assert.ok(await button('선택 반영하기').isDisabled())
  await type.fill('초록색');assert.deepEqual(await on(),families.slice(0,3));await type.press('Enter')
  assert.equal((await saved()).look,'따뜻한 색/차가운 색/자연의 색, 포인트 #217E45')}],
 ['a file is read for colours too',{file:'보라색으로 꾸민 독서 기록 앱을 만들고 싶어요.'},async({on,button,saved})=>{
  assert.deepEqual(await on(),['라벤더']);await button('선택 반영하기').click();assert.equal((await saved()).look,'포인트 #8971DE')}],
 ['closing keeps the request',{idea:'가계부 앱',width:390,height:844},async({page,dialog})=>{
  await page.keyboard.press('Escape');await dialog.waitFor({state:'hidden'});assert.equal(await page.getByLabel('서비스 아이디어',{exact:true}).inputValue(),'가계부 앱')}],
 ['picks survive the AI plan',{idea:'파란색 운동 기록 앱',online:true},async({page,on,button,saved,calls})=>{
  assert.deepEqual(await on(),['블루']);await button('로즈').click();await button('어두운 배경').click();await button('선택 반영하기').click()
  await page.getByRole('button',{name:'AI로 요청 분석',exact:true}).and(page.locator(':enabled')).click()
  await page.getByText('AI가 이렇게 이해했어요').waitFor();await page.getByRole('button',{name:'3개 시안 만들기',exact:true}).click()
  const p=await saved();assert.deepEqual(calls.map(c=>[c.phase,c.text]),[['interpret','파란색 운동 기록 앱']])
  for(const v of p.composed.design.variants.slice(0,3)){assert.ok(hue(v.accent)>325&&hue(v.accent)<350,v.accent);assert.ok(parseInt(v.bg.slice(1,3),16)<60,v.bg)}}],
 ['a typed note and a file are reviewed together',{idea:'파란색으로 만들어 줘.',online:true,file:'운동장 앱 기획서\n서비스 목적: 운동을 기록한다.\n주요 기능\n운동 목록과 채팅을 제공한다.\n제외 범위\n채팅'},async({page,button,calls})=>{
  await button('선택 반영하기').click()
  const input=page.getByLabel('어떤 앱을 만들까요?')
  const original=await input.inputValue()
  assert.ok(original.startsWith('파란색으로 만들어 줘.'))
  assert.ok(original.includes('운동장 앱 기획서'))
  assert.deepEqual(calls,[])
  const analyze=page.getByRole('button',{name:'AI로 요청 분석',exact:true})
  const next=page.getByRole('button',{name:'3개 시안 만들기',exact:true})
  await analyze.click()
  const conflict=page.getByLabel('채팅 적용 여부')
  await conflict.waitFor()
  assert.ok(await next.isDisabled())
  await conflict.selectOption('include')
  assert.ok(await next.isEnabled())
  await page.getByRole('button',{name:'요청 수정',exact:true}).click()
  const revised=original.split('\n제외 범위')[0]
  await input.fill(revised)
  await analyze.click()
  await next.waitFor()
  assert.ok(await next.isEnabled())
  assert.equal(await conflict.count(),0)
  assert.deepEqual(calls.map(call=>call.text),[original,revised])
 }]
]
try{
 const fail=[];await Promise.all([0,1,2,3].map(async()=>{while(jobs.length)await run(...jobs.shift()).catch(e=>fail.push(e))}))
 for(const e of fail){console.error(e);process.exitCode=1}
}finally{await browser.close()}
