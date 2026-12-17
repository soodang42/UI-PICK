import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright'

const demo=pathToFileURL(process.argv[2] || 'UI-PICK-Demo.html').href
const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome',headless:true})
const errors=[]
mkdirSync('evidence',{recursive:true})
async function load(kind,width,height) {
  const mobile=width<=480
  const p=await browser.newPage({viewport:{width,height},offline:true,hasTouch:mobile,isMobile:mobile,locale:'ko-KR'})
  p.setDefaultTimeout(7500)
  p.on('pageerror',e=>errors.push(kind+' · '+e.message))
  p.on('console',e=>{if(e.type()==='error')errors.push(kind+' · '+e.text())})
  p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push('Unexpected network request '+r.url())})
  await p.goto(demo)
  assert.equal(await p.evaluate(()=>navigator.onLine),false)
  assert.equal(new URL(p.url()).protocol,'file:')
  const click=loc=>mobile?loc.tap():loc.click()
  if(['pet','study','book'].includes(kind))await click(p.locator('.home-sample.art-'+kind))
  else {
    await p.getByLabel('서비스 아이디어').fill(kind)
    await click(p.getByRole('button',{name:'디자인 시작'}))
  }
  await click(p.locator('.u-nav').getByText('가상 테스트',{exact:true}))
  await p.locator('.sim-workspace').waitFor()
  await p.locator('.sim-controls select').selectOption('3')
  await p.evaluate(()=>document.fonts.ready)
  return {p,click}
}
async function capture(p,id,fullPage=false) {
  await p.evaluate(async()=>{
    await Promise.all(document.getAnimations().filter(a=>Number.isFinite(a.effect?.getComputedTiming().endTime)).map(a=>a.finished.catch(()=>{})))
    window.scrollTo(0,0)
  })
  const sizes=await p.evaluate(()=>[document.documentElement.clientWidth,document.documentElement.scrollWidth])
  assert.equal(sizes[0],sizes[1],id+' should fit the viewport')
  await p.screenshot({path:'evidence/sim-'+id+'.png',animations:'disabled',fullPage})
}
const result=(p,text)=>p.locator('.sim-guide h2').getByText(text,{exact:true}).waitFor()
const start=p=>p.locator('.sim-play')
const quantities=async(p,a,b)=>{
  assert.deepEqual(await p.locator('.sim-statusbar b').allTextContents(),[a,b])
}
const actors=p=>p.locator('.sim-actor')
async function runPet(mobile) {
  const {p,click}=await load('pet',mobile?390:1440,mobile?844:900)
  assert.equal(await actors(p).count(),3)
  if(!mobile){
    await click(p.getByRole('button',{name:'한 단계씩 실행'}))
    await click(p.getByRole('button',{name:'한 단계씩 실행'}))
    await quantities(p,'0팀','1팀')
    assert.deepEqual(await p.locator('.sim-order .sim-tag').allTextContents(),['승인 대기','승인 대기'])
    await click(start(p))
    await click(p.locator('.sim-play').getByText('일시정지',{exact:true}))
    await p.getByText('이어서 실행',{exact:true}).waitFor()
  }
  await click(start(p))
  await result(p,'중복 예약을 발견했어요')
  await quantities(p,'2팀','-1팀')
  assert.equal(await p.locator('.sim-event-issue').count(),1)
  const order=await p.locator('.sim-event>div>span').allTextContents()
  await capture(p,mobile?'mobile-conflict':'conflict',mobile)
  if(!mobile) {
    await click(p.locator('.sim-event-issue'))
    const details=p.locator('dialog[open]')
    assert.match(await details.innerText(),/승인 관리/)
    assert.match(await details.innerText(),/잔여 -1팀/)
    await p.keyboard.press('Escape')
  }
  await click(start(p))
  await p.locator('.sim-dialog[open]').waitFor()
  if(!mobile)await capture(p,'fix-preview')
  await click(p.getByRole('button',{name:'적용하고 다시 검사'}))
  await result(p,'수정 후 통과')
  assert.deepEqual(await p.locator('.sim-event>div>span').allTextContents(),order)
  await quantities(p,'1팀','0팀')
  assert.deepEqual(await p.locator('.sim-order .sim-tag').allTextContents(),['확정','거절됨'])
  assert.match(await actors(p).nth(1).locator('.sim-feedback').textContent(),/마감/)
  await capture(p,mobile?'mobile-fixed':'fixed',mobile)
  if(mobile){
    await click(p.locator('.sim-tabs').getByText('고객 B'))
    assert.equal(await actors(p).nth(1).isVisible(),true)
    assert.equal(await actors(p).nth(0).isVisible(),false)
    await capture(p,'mobile')
  } else {
    await click(p.getByRole('button',{name:'취소와 복구 확인'}))
    await result(p,'테스트 통과')
    await quantities(p,'0팀','1팀')
    assert.equal(await p.locator('.sim-event-issue').count(),0)
    await capture(p,'reopen')
    await p.setViewportSize({width:1920,height:1080})
    await click(p.getByRole('button',{name:'정원 2팀으로 비교'}))
    await result(p,'테스트 통과')
    await quantities(p,'2팀','0팀')
    assert.deepEqual(await p.locator('.sim-order .sim-tag').allTextContents(),['확정','확정'])
    await capture(p,'capacity-two')
  }
  await p.close()
}
async function runCase(kind) {
  const {p,click}=await load(kind,1366,768)
  if(kind==='study')await p.locator('.sim-selector select').selectOption('queue')
  await click(start(p))
  await result(p,'테스트 통과')
  assert.equal(await p.locator('.sim-event-issue').count(),0)
  if(kind==='book'){
    assert.equal(await actors(p).count(),2)
    await quantities(p,'1권','0권')
    assert.match(await p.locator('.sim-timeline').innerText(),/중복/)
  }else{
    await quantities(p,'1명','0명')
    assert.deepEqual(await p.locator('.sim-order .sim-tag').allTextContents(),['취소 완료','확정'])
    assert.match(await p.locator('.sim-timeline').innerText(),/대기 명단/)
  }
  await capture(p,kind)
  await p.close()
}
async function portfolio() {
  const {p,click}=await load('예약 없이 사진을 구경하는 미용 포트폴리오',1366,768)
  assert.equal(await p.locator('.sim-capacity').count(),0)
  await click(start(p))
  await result(p,'테스트 통과')
  assert.equal(await p.locator('.sim-event').count(),3)
  assert.doesNotMatch(await p.locator('.sim-workspace').innerText(),/승인 대기|잔여 수량/)
  await click(p.locator('.vd-zoom'))
  await p.locator('.vd-viewer[open]').waitFor()
  await p.keyboard.press('Escape')
  await p.locator('.vd-viewer').waitFor({state:'hidden'})
  await p.close()
}
try{
  console.log('Chrome',browser.version(),'offline file://')
  await Promise.all([runPet(false),runPet(true),runCase('book'),runCase('study'),portfolio()])
  assert.deepEqual(errors,[])
  console.log('PASS · pet collision, repair replay, cancellation, two seats, mobile, book, study, portfolio')
}finally{
  await browser.close()
}
