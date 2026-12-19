// All pages, credentials and pair responses are synthetic. Never open GitHub.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {chromium} from 'playwright'

const html=await readFile(new URL('../server/team_login.html',import.meta.url),'utf8')
const origin='https://team-login.invalid'
const nonce='Fq5vyU1RXxYfOz50pADY6w=='
const challenge='TESTONLY0000'
const browser=await chromium.launch({channel:'chrome',args:['--host-resolver-rules=MAP * ~NOTFOUND']})
try{
 for(const kind of ['off','invalid','approved','expired','network','timeout','timer','bad-data','manual']){
  const width=kind==='approved'?1340:kind==='manual'?390:320
  const page=await browser.newPage({serviceWorkers:'block',viewport:{width,height:850}})
  page.setDefaultTimeout(5000)
  const calls=[],issues=[]
  let done=false, polls=0
  await page.clock.install()
  await page.addInitScript(block=>{
   Object.defineProperty(navigator,'clipboard',{value:{
    async writeText(value){
     if(block)throw Error()
     window.copied=value
    }
   }})
  },kind==='manual')
  page.on('pageerror',()=>issues.push('page error'))
  await page.context().route('**/*',async route=>{
   const request=route.request(),url=new URL(request.url()),method=request.method()
   if(url.origin!==origin||url.search||url.hash||url.username||url.password){
    issues.push('unexpected origin or query')
    return route.abort()
   }
   const path=url.pathname
   if(path==='/favicon.ico')return route.abort()
   calls.push(method+' '+path)
   if(path==='/'&&method==='GET'){
    const invalid=kind==='invalid'
    const body=done?'<body>approved</body>':html.replaceAll('__TEAM_NONCE__',nonce)
       .replace('__TEAM_GITHUB__',kind==='off'?'0':'1')
       .replace('<!--OPEN_CODE-->',kind==='off'||invalid?'open':'')
       .replace('<!--LOGIN_ERROR-->',invalid?'접속 코드를 확인해 주세요.':'')
    return route.fulfill({contentType:'text/html',body,status:invalid?401:200,headers:{
     'Content-Security-Policy':"default-src 'none'; connect-src 'self'; style-src 'unsafe-inline'; script-src 'nonce-"+nonce+"'; form-action 'self'; base-uri 'none'"
    }})
   }
   if(request.postData())issues.push('unexpected payload')
   if(method==='POST'&&path==='/team/github/start'){
    if(request.headers().origin!==origin)issues.push('missing Origin')
    if(kind==='network'&&calls.length===2)return route.abort()
    return route.fulfill({json:{challenge:kind==='bad-data'?'invalid':challenge,expires:kind==='timer'?1:300}})
   }
   if(method==='GET'&&path==='/team/github/status'){
    polls++
    if(kind==='timeout')return
    done=kind==='approved'&&polls===2
    return route.fulfill({json:{status:done?'approved':kind==='expired'?'expired':'pending'}})
   }
   issues.push('unexpected path')
   return route.abort()
  })
  const fit=async()=>assert.ok(await page.evaluate(()=>document.body.scrollWidth<=window.innerWidth))
  await page.goto(origin)
  await fit()
  const start=page.getByRole('button',{name:'GitHub로 들어가기'})
  const fallback=page.locator('#code')
  assert.equal(await fallback.isVisible(),['off','invalid'].includes(kind))
  assert.equal(await start.isVisible(),kind!=='off')
  assert.deepEqual(calls,['GET /'])
  if(kind==='invalid')assert.ok(await page.locator('#error').isVisible())
  if(!['off','invalid'].includes(kind)){
   await page.locator('summary').click()
   assert.ok(await fallback.isVisible())
   await start.press('Enter')
   const retry=page.getByRole('button',{name:'다시 시도'})
   if(kind==='network'||kind==='bad-data'){
    await retry.waitFor()
    assert.equal(await page.locator('#challenge').textContent(),'')
    if(kind==='network')await retry.click()
   }
   if(kind!=='bad-data'){
    await page.locator('#pair').waitFor()
    assert.equal(await fallback.isVisible(),false)
    assert.equal(await page.locator('#challenge').textContent(),challenge)
    assert.equal(await page.locator('.github li').count(),3)
    const link=page.locator('.github a')
    assert.equal(await link.getAttribute('href'),'https://github.com/soodang42/UI-PICK/actions/workflows/team-login.yml')
    assert.equal(await link.getAttribute('target'),'_blank')
    assert.equal(await link.getAttribute('rel'),'noopener noreferrer')
    await fit()
    await page.locator('#copy').press('Enter')
    if(kind==='manual'){
     await page.getByText(/직접 복사해/).waitFor()
     assert.ok(await page.evaluate(()=>getSelection().toString()===document.querySelector('#challenge').textContent))
    }else assert.ok(await page.evaluate(()=>window.copied===document.querySelector('#challenge').textContent))
    assert.ok(await page.evaluate(()=>!localStorage.length&&!sessionStorage.length&&location.pathname==='/'))
    if(kind==='approved'){
     for(let i=0;i<2;i++){
      const response=page.waitForResponse(r=>new URL(r.url()).pathname==='/team/github/status')
      await page.clock.fastForward(3200)
      await (await response).finished()
      if(i===0)await page.waitForTimeout(100)
     }
     await page.getByText('approved',{exact:true}).waitFor()
     assert.equal(calls.at(-1),'GET /')
    }
    if(kind==='expired'||kind==='timer'||kind==='timeout'){
      await page.clock.fastForward(3200)
      if(kind==='timeout')await page.clock.fastForward(16000)
      await retry.waitFor()
      assert.equal(await page.locator('#challenge').textContent(),'')
      const count=calls.length
      await page.clock.fastForward(6000)
      assert.equal(calls.length,count)
    }
   }
  }
  assert.deepEqual(issues,[])
  await page.close()
  console.log('PASS team sign-in UI',kind)
 }
}finally{await browser.close()}
