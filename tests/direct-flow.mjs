// Run after npm run build. --real replays saved documents only, never calls an API.
import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import {chromium} from 'playwright'

const origin='http://127.0.0.1:19191'
const home=readFileSync('dist/index.html','utf8').replace("connect-src 'none'","connect-src 'self'")
const terra='gpt-6.1-terra'
const luna='gpt-6-luna'
const token='mock-direct-session'
const brief='  친구들이랑 캠 켜놓고 공부하는 앱\n홈화면을 만들어줘.  '
const fixtures=['terra','luna'].map(name=>'.local/cam-direct/'+name+'.html')
const replay=process.argv.includes('--real')&&fixtures.every(path=>existsSync(path))
// Luna is a saved app only. Replaying a second Terra request never relabels Luna HTML.
const labels=['Terra 01','Terra 02','Luna 01']
const documents=labels.map((label,i)=>replay?readFileSync(fixtures[i===2?1:0],'utf8'):
 '<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>공부</title></head>'+
 '<body><h1>같이 공부해요 '+label+'</h1><button>입장</button></body></html>')
const headings=documents.map(html=>html.match(/<h1[^>]*>(.*?)<\/h1>/s)[1])
console.log('Direct design (offline)',replay?'saved documents':'mock documents')

async function test(browser,width,height,guided){
 const page=await browser.newPage({viewport:{width,height},isMobile:width<600,hasTouch:width<600,
  reducedMotion:'reduce',serviceWorkers:'block',offline:true})
 page.setDefaultTimeout(7000)
 const calls=[],errors=[]
 let next='success',release,completed=0
 page.on('pageerror',e=>errors.push(e.message))
 await page.context().route('**/*',async route=>{
  const req=route.request(),url=new URL(req.url())
  if(url.origin===origin){
   if(url.pathname==='/')return route.fulfill({contentType:'text/html; charset=utf-8',body:home})
   if(url.pathname==='/api/status')return route.fulfill({json:{token,model:terra,available:true,
    direct:true,direct_models:[terra],compose:true,staged:true,independent:true,remaining_krw:1000}})
   if(url.pathname==='/api/session/finish')return route.fulfill({json:{ok:true}})
   if(url.pathname==='/api/direct'&&req.method()==='POST'){
    const body=req.postDataJSON()
    calls.push(body)
    if(body.model!==terra)errors.push('Only Terra can create new designs')
    if(req.headers()['x-ui-pick']!==token)errors.push('Missing session token')
    if(next==='error')return route.fulfill({json:{source:null,model:null,html:null,error:'quota'}})
    const html=documents[completed===0?0:1]
    if(next==='pending')await new Promise(resolve=>{release=resolve})
    else completed++
    return route.fulfill({json:{source:'ai',model:terra,html,remaining_krw:999}})
   }
  }
  errors.push(req.method()+' '+url.pathname)
  return route.abort()
 })
 const button=(name,scope=page)=>scope.getByRole('button',{name,exact:true})
 const input=page.getByLabel('서비스 아이디어',{exact:true})
 const studio=page.getByTestId('direct-studio')
 const results=studio.getByTestId('direct-result')
 const more=button('한 장 더',studio)
 const shot=name=>process.env.DIRECT_FLOW_SHOTS&&page.screenshot({
  path:'.local/direct-qa/'+width+'-'+name+'.png',animations:'disabled'})
 const first=0,other=1
 const expected=[...headings]
 function checkCall(index,think=false){
  assert.equal(calls.length,index+1)
  const project_id=calls[0].project_id
  assert.match(project_id,/^[a-zA-Z0-9_:.~-]{1,100}$/)
  const {design_ref}=calls[index]
  if(guided)assert.ok(Number.isInteger(design_ref)&&design_ref>=0&&design_ref<=188,'Expected a mobile design guide')
  assert.deepEqual(calls[index],{consent:true,project_id,text:brief,model:terra,...(guided?{design_ref}:{}),...(think?{effort:'medium'}:{})})
  assert.deepEqual(errors,[])
 }
 async function checkCard(card,index){
  const frame=card.locator('iframe')
  await frame.waitFor()
  assert.equal(await frame.getAttribute('sandbox'),'allow-scripts')
  assert.equal(await frame.getAttribute('title'),labels[index])
  const heading=frame.contentFrame().locator('h1').filter({hasText:expected[index]})
  assert.equal(await heading.textContent(),expected[index])
  assert.equal(await heading.evaluate(()=>self.origin),'null')
  assert.deepEqual(await heading.evaluate(()=>[innerWidth,innerHeight]),[390,844])
 }
 async function editTitle(){
  await button('직접 수정',studio).click()
  const host=results.locator('iframe')
  const child=host.contentFrame()
  await child.locator('html[data-uip-picking]').waitFor()
  // The mobile inspector resizes the sandbox. Chromium can still hit-test
  // its old bounds after the DOM has resized. Wait for the actual pointer
  // to reach the heading in the scaled frame, then send exactly one click.
  const {x,y}=await child.locator('h1').evaluate(el=>{
   const r=el.getBoundingClientRect()
   return {x:(r.left+12)/innerWidth,y:(r.top+12)/innerHeight}
  })
  const deadline=Date.now()+7000
  for(let frame=0;;frame++){
   const box=await host.boundingBox()
   const px=box.x+box.width*x+frame%2,py=box.y+box.height*y
   await page.mouse.move(px,py)
   if(await child.locator('h1:hover').count()){
    await page.mouse.click(px,py)
    break
   }
   assert.ok(Date.now()<deadline,'Pointer did not reach the scaled heading')
   await host.evaluate(()=>new Promise(ok=>requestAnimationFrame(ok)))
  }
  const chosen=studio.getByLabel('선택한 문구')
  assert.equal(await chosen.inputValue(),headings[first])
  await shot('edit')
  expected[first]='편집한 제목'
  await chosen.fill(expected[first])
  await button('적용',studio).click()
  await child.getByText(expected[first],{exact:true}).waitFor()
  await button('수정 마치기',studio).click()
 }
 try{
  await page.goto(origin)
  await button('자유 디자인').waitFor()
  assert.equal(await button('화면 설계').getAttribute('aria-pressed'),'true')
  assert.equal(await button('자유 디자인').getAttribute('aria-pressed'),'false')
  await button('자유 디자인').click()
  assert.equal(await button('자유 디자인').getAttribute('aria-pressed'),'true')
  assert.equal(await page.getByLabel('디자인 모델',{exact:true}).count(),0)
  const guide=button('디자인 가이드')
  assert.equal(await guide.getAttribute('aria-pressed'),'true')
  if(!guided)await guide.click()
  assert.equal(await guide.getAttribute('aria-pressed'),String(guided))
  await input.fill('여행을 소개하는 웹사이트를 만들어 줘')
  assert.ok(await button('디자인 시작').isDisabled())
  await input.press('Enter')
  assert.equal(calls.length,0)
  await input.fill(brief)
  await shot('home')
  assert.equal(calls.length,0)
  if(guided)await input.press('Enter')
  else await button('디자인 시작').click()
  await studio.waitFor()
  await checkCard(results.first(),first)
  checkCall(0)
  assert.equal(await results.count(),1)
  assert.equal(await studio.getByLabel('추가 시안 모델').count(),0)
  assert.ok(await button('직접 수정',studio).isVisible())
  await shot('first')
  assert.equal(await button('웹사이트',studio).count(),0)
  await button('실제 크기',studio).click()
  await checkCard(results.first(),first)
  assert.equal(await results.locator('iframe').evaluate(el=>el.clientWidth),390)
  await button('화면에 맞추기',studio).click()
  checkCall(0)
  if(!replay&&width>600)await editTitle()
  const [download]=await Promise.all([page.waitForEvent('download'),button('HTML 저장',studio).click()])
  assert.match(download.suggestedFilename(),/\.html$/i)
  const saved=readFileSync(await download.path(),'utf8')
  assert.match(saved,/<iframe [^>]*sandbox="allow-scripts"/)
  assert.ok(saved.includes(expected[first]))

  // The server reports failures in a 200 response. Never retry or silently fall back.
  next='error'
  await more.click()
  const alert=studio.getByRole('alert')
  await alert.waitFor()
  assert.match(await alert.innerText(),/한도|크레딧/)
  await checkCard(results.first(),first)
  assert.equal(await results.count(),1)
  await shot('error')
  checkCall(1)

  next='success'
  // Archived examples were both generated at low effort. Keep their labels accurate.
  if(!replay)await button('더 고민하기',studio).click()
  await more.click()
  await alert.waitFor({state:'hidden'})
  await button('나란히 보기',studio).click()
  await checkCard(results.nth(0),first)
  await checkCard(results.nth(1),other)
  assert.equal(await results.count(),2)
  checkCall(2,!replay)
  assert.ok(await studio.evaluate(el=>el.scrollWidth<=el.clientWidth+1),'Studio overflows')
  await shot('compare')

  // Hold an actual browser request so abort races with an otherwise valid response.
  next='pending'
  if(replay)await button('더 고민하기',studio).click()
  const outgoing=page.waitForRequest(origin+'/api/direct')
  await more.click()
  await outgoing
  await button('멈추기',studio).click()
  await alert.waitFor()
  release()
  assert.match(await alert.innerText(),/멈췄어요/)
  checkCall(3,true)
  await button('시안 닫기',studio).click()
  await studio.waitFor({state:'hidden'})
  // Add old records in this isolated browser context. Only mobile work is listed.
  await page.evaluate(({html,model})=>new Promise((resolve,reject)=>{
   const request=indexedDB.open('ui-pick-free-design',1)
   request.onerror=()=>reject(request.error)
   request.onsuccess=()=>{
    const db=request.result,tx=db.transaction('drafts','readwrite')
    for(const desktop of [false,true]){
     const id=desktop?'archived-web':'archived-app'
     tx.objectStore('drafts').put({id,desktop,date:1,text:desktop?'이전 웹사이트':'이전 공부 앱',
      chosen:'old',items:[{id:'old',model,effort:'low',html,edits:[]}]})
    }
    tx.oncomplete=()=>{db.close();resolve()}
    tx.onabort=()=>reject(tx.error)
   }
  }),{html:documents[2],model:luna})
  await page.reload()
  await page.getByRole('heading',{name:'내 시안',exact:true}).waitFor()
  assert.equal(await page.getByRole('button',{name:/이전 웹사이트/}).count(),0)
  const legacy=page.getByRole('button',{name:/이전 공부 앱/})
  assert.match(await legacy.innerText(),/Luna/)
  await legacy.click()
  await checkCard(results.first(),2)
  assert.equal(await studio.getByLabel('추가 시안 모델').count(),0)
  await button('시안 닫기',studio).click()
  const work=page.getByRole('button',{name:/친구들이랑 캠 켜놓고 공부하는 앱/})
  assert.match(await work.innerText(),/2장/)
  await work.click()
  await studio.waitFor()
  await button('나란히 보기',studio).click()
  await checkCard(results.nth(0),first)
  await checkCard(results.nth(1),other)
  if(replay||width<600){
   await results.first().getByRole('button',{name:/크게 보기$/}).click()
   await editTitle()
   await checkCard(results.first(),first)
  }
  checkCall(3,true)
  console.log(width,'ok')
 }catch(e){
  console.error({width,calls:calls.length,errors})
  await shot('failure')
  throw e
 }finally{
  release?.()
  await page.close()
 }
}

const browser=await chromium.launch({channel:'chrome'})
try{
 await test(browser,1440,960,true)
 await test(browser,390,844,false)
}finally{await browser.close()}
