// Run after node build.mjs. Answers the planning questions offline and with a mocked server.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {chromium} from 'playwright'
import {fileURLToPath} from 'node:url'

const path=new URL('../dist/index.html',import.meta.url)
const html=(await readFile(path,'utf8')).replace("connect-src 'none'","connect-src 'self'")
const prompt='스터디 카페 빈자리와 요금을 보고 싶어.'
const detail=(name,values)=>({name,values,badge:false})
const plan={purpose:'스터디 카페의 빈자리와 요금 확인',subject:'좌석',style:'',audience:'일반 사용자',required:['seats','list'],excluded:[],examples:['1인석','창가석','단체석'],details:[detail('이용 요금',['1,500원','1,800원','6,000원'])],unsupported:[]}
const guide={plan,options:{audiences:['시험 준비생','카공족 직장인'],features:[{tool:'seats',label:'지금 빈자리 확인하기'},{tool:'list',label:'요금표 모아 보기'},{tool:'map',label:'가까운 지점 찾기'}],details:[detail('콘센트',['있음','없음','있음'])]}}
const review={best:1,notes:Array.from({length:9},(_,i)=>({slot:i+1,reason:'빈자리를 먼저 확인해요.',promote:'keep'}))}
const browser=await chromium.launch({channel:'chrome'})
async function run(mode){
 const offline=mode.startsWith('offline'),ai=mode==='ai',mobile=mode!=='offline'
 const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1360,height:940},serviceWorkers:'block',reducedMotion:'reduce'})
 page.setDefaultTimeout(7000)
 const button=name=>page.getByRole('button',{name,exact:true}),calls=[],errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.route('**/*',route=>{
  const url=new URL(route.request().url())
  if(offline&&url.href===path.href)return route.continue()
  if(!offline&&url.origin==='https://studio.test'){
   if(url.pathname==='/')return route.fulfill({contentType:'text/html; charset=utf-8',body:html})
   if(url.pathname==='/api/status')return route.fulfill({json:{available:true,remaining_krw:1200,guide_max_krw:20,model:'mock',token:'test'}})
   if(url.pathname==='/api/guide'){
    const data=route.request().postDataJSON();calls.push(data)
    return route.fulfill({json:{source:'ai',cost_krw:1,remaining_krw:1199,guide:data.phase==='review'?review:ai?guide:{plan}}})
   }
  }
  errors.push('unexpected '+url.pathname);return route.abort()
 })
 const shot=async n=>{
  await page.screenshot({path:fileURLToPath(new URL('../dist/refine-'+mode+'-'+n+'.png',import.meta.url))})
  assert.ok(await page.locator('.gs').evaluate(e=>e.scrollWidth<=e.clientWidth+1),'overflow '+n)
 }
 try{
  await page.goto(offline?path.href:'https://studio.test/')
  await page.getByLabel('서비스 아이디어',{exact:true}).fill(prompt)
  await button('기획 다듬기').click()
  if(!offline){
   await button('AI에게 질문 받기').waitFor();assert.equal(calls.length,0)
   await button('AI에게 질문 받기').click()
  }
  await page.getByRole('heading',{name:'누가 쓸 앱인가요?'}).waitFor()
  if(mode==='broken')await page.getByText(/기본 질문으로 이어가요/).waitFor()
  await button(ai?'시험 준비생':'중장년').click();await shot('1')
  const tops=await page.locator('.rf-line button').evaluateAll(b=>b.map(e=>[e.offsetTop,e.scrollWidth<=e.clientWidth+1]))
  assert.ok(tops.length>=3&&tops.every(([t,fits])=>t===tops[0][0]&&fits),'one line')
  await button('다음').click()
  assert.equal(await button(ai?'지금 빈자리 확인하기':'빈자리 보기').getAttribute('aria-pressed'),'true')
  await button(ai?'가까운 지점 찾기':'지도에서 찾기').click()
  await page.getByLabel('기능 직접 입력').fill('홍채 인식');await button('넣기').click()
  await page.getByText(/아직 시안으로 보여 줄 수 없어요/).waitFor()
  await page.getByLabel('기능 직접 입력').fill('친구 초대');await page.keyboard.press('Enter')
  await page.getByText(/친구 초대하기.*넣었어요/).waitFor();await shot('2')
  await button('다음').click();await page.getByRole('heading',{name:'앱을 켜면 무엇부터 보고 싶나요?'}).waitFor();await shot('3')
  await button('다음').click();await button(ai?'콘센트':'남은 수량').click();assert.match(await page.locator('.rf-sample').innerText(),ai?/1,500원 · 있음/:/2,000원 · 2개 남음/);await shot('4')
  await button('다음').click();await button('파스텔 색').click();await button('건너뛰기').click();
  assert.match(await button('색과 느낌 고치기').innerText(),/알아서/);await button('색과 느낌 고치기').click();await button('따뜻한 색').click();await button('차가운 색').click();await button('귀여운 느낌').click();await shot('5')
  await button('확인').click();await page.getByRole('heading',{name:'이렇게 만들게요'}).waitFor()
  await button('사용자 고치기').click();await button('누구나').click();await button('확인').click();await page.getByRole('heading',{name:'이렇게 만들게요'}).waitFor();await shot('6')
  if(ai)await page.getByLabel('AI 검수와 추천 1회 추가').check()
  await button('시안 만들기').last().click()
  const cards=page.locator('.cg-option');await cards.nth(8).waitFor()
  assert.equal(await cards.locator('.seat-count').count(),9)
  await page.screenshot({path:fileURLToPath(new URL('../dist/refine-'+mode+'-7.png',import.meta.url))})
  await button('기획 수정').click()
  await page.getByRole('heading',{name:'이렇게 만들게요'}).waitFor()
  assert.match(await button('색과 느낌 고치기').innerText(),/따뜻한 색, 차가운 색, 귀여운 느낌/)
  await button('예시 문구까지 직접 고치기').click();await button('질문으로 돌아가기').click()
  await button('시안 만들기').last().click();await cards.nth(8).waitFor()
  await button('이걸로 시작').first().click()
  await page.waitForFunction(()=>JSON.parse(localStorage.getItem('uipick.v1.projects')||'[]').length===1)
  const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('uipick.v1.projects'))[0])
  assert.deepEqual(saved.composed.design.variants.slice(0,4).map(v=>v.accent),['#b1452c','#285fca','#a0560f','#0f7285'])
  assert.deepEqual(calls.map(c=>c.phase),offline?[]:ai?['refine','review']:['refine'])
  if(ai)assert.deepEqual(calls[1].plan.details.map(d=>d.name),['이용 요금','콘센트'])
  assert.deepEqual(errors,[]);console.log(mode,'ok')
 }catch(e){await page.screenshot({path:fileURLToPath(new URL('../dist/refine-fail.png',import.meta.url))});throw e}
 finally{await page.close()}
}
try{
 const results=await Promise.allSettled(['offline','offline-phone','ai','broken'].map(run))
 for(const r of results)if(r.status==='rejected'){console.error(r.reason);process.exitCode=1}
}finally{await browser.close()}
