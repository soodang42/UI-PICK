// Chrome-only smoke test for the team gate. Never log form data, cookies,
// HTTP bodies or raw Playwright errors (which can contain input values).
import {chromium,request} from 'playwright'

const origin=process.env.UIPICK_TEST_URL
const local=origin==='https://ui-pick-test.local'
const pinned=origin===process.env.UIPICK_VERIFIED_ORIGIN &&
  /^https:\/\/ui-pick-team(?:-[a-z0-9]+(?:-[a-z0-9]+)*)?\.onrender\.com$/.test(origin||'')
const mock=n=>Buffer.alloc(32,n).toString('base64url')+'='
const code=local?mock(120):process.env.UIPICK_TEST_CODE
delete process.env.UIPICK_TEST_CODE

let stage='configuration',browser,proxy
const check=condition=>{if(!condition)throw Error('check failed')}
try{
  check(local||pinned)
  check(typeof code==='string'&&/^[A-Za-z0-9_-]{43}=?$/.test(code))
  check(!process.env.PWDEBUG&&!process.env.DEBUG?.includes('pw:'))
  check(new URL(origin).origin===origin)
  stage='Chrome launch'
  browser=await chromium.launch({channel:'chrome',args:local?['--host-resolver-rules=MAP * ~NOTFOUND']:[]})
  const context=await browser.newContext({serviceWorkers:'block',viewport:{width:1360,height:870},reducedMotion:'reduce'})
  const page=await context.newPage()
  page.setDefaultTimeout(local?8000:30000)
  if(local)proxy=await request.newContext({baseURL:'http://127.0.0.1:8876'})
  const submissions=[]
  let failed=false
  await context.route('**/*',async route=>{
    const req=route.request(),url=new URL(req.url())
    const key=req.method()+' '+url.pathname
    if(url.origin!==origin||url.username||url.password||url.search||
      !['GET /','GET /api/status','POST /team/login','POST /team/logout'].includes(key)){
      if(key!=='GET /favicon.ico')failed=true
      return route.abort()
    }
    try{
      const post=req.method()==='POST'
      const headers=await req.allHeaders()
      if(post){
        check(headers.origin===origin)
        check(headers['content-type']?.startsWith('application/x-www-form-urlencoded'))
      }
      if(!local&&!post)return await route.continue()
      const response=local?await proxy.fetch(url.pathname,{
        method:req.method(),maxRedirects:0,
        headers:{host:'ui-pick-test.local',cookie:headers.cookie||'',
          ...Object.fromEntries(['accept','content-type','origin','referer','sec-fetch-site','user-agent']
            .filter(k=>headers[k]).map(k=>[k,headers[k]]))},
        ...(post?{data:req.postDataBuffer()||Buffer.alloc(0)}:{})
      }):await route.fetch({maxRedirects:0})
      const status=response.status()
      if(post)submissions.push(status)
      const redirect=status>=300&&status<400
      if(redirect){
        check(post&&status===303&&!!response.headers().location&&
          new URL(response.headers().location,origin).href===origin+'/')
      }
      if(local&&redirect){
        // Playwright may bypass route interception on a redirected navigation.
        // Pass Set-Cookie through Chrome, then follow the verified GET manually.
        const cookie=response.headers()['set-cookie']
        check(cookie)
        await route.fulfill({status:200,headers:{'content-type':'text/html','set-cookie':cookie},
          body:'<!doctype html><title>Local redirect</title>'})
      }else await route.fulfill({response})
      await response.dispose()
    }catch{
      failed=true
      await route.abort().catch(()=>{})
    }
  })

  const form=page.locator('form[action="/team/login"]')
  const input=form.locator('input[name="code"]')
  const session=async()=> (await context.cookies(origin)).filter(c=>c.name==='__Host-uipick')
  async function status(authenticated){
    if(!authenticated){
      // Check denial directly without relying on the login page script.
      const result=local?await proxy.get('/api/status',{headers:{host:'ui-pick-test.local'},maxRedirects:0}):
        await context.request.get(origin+'/api/status',{maxRedirects:0})
      check([401,403].includes(result.status()))
      await result.dispose()
      return
    }
    const result=await page.evaluate(async()=>{
      const r=await fetch('/api/status',{cache:'no-store',redirect:'manual'})
      if(!r.ok)return r.status
      const json=await r.json()
      return typeof json?.available==='boolean'?r.status:0
    })
    check(result===200)
  }
  async function anonymous(){
    const fallback=page.locator('details#fallback:not([open]) summary')
    if(await fallback.isVisible())await fallback.click()
    await input.waitFor({state:'visible'})
    check(page.url()===origin+'/'||page.url()===origin+'/team/login')
    check(await form.evaluate(f=>f.method==='post'&&f.enctype==='application/x-www-form-urlencoded'))
    check((await session()).length===0&&await page.locator('.ip-write textarea').count()===0)
    await status(false)
  }
  async function submit(postForm,path,expected){
    const count=submissions.length
    const received=page.waitForResponse(res=>res.url()===origin+path&&res.request().method()==='POST')
    await Promise.all([received,postForm.locator('button[type="submit"],button:not([type]),input[type="submit"]').first().click()])
    check(submissions.length===count+1&&submissions[count]===expected&&!failed)
    if(local&&expected===303)await page.goto(origin+'/')
  }

  stage='anonymous sign-in page and API denial'
  await page.goto(origin+'/',{timeout:local?8000:90000})
  await anonymous()
  stage='invalid code rejection'
  await input.fill(code.replace(/=$/,'')===mock(121).slice(0,-1)?mock(122):mock(121))
  await submit(form,'/team/login',401)
  await anonymous()
  stage='valid login'
  await input.fill(code)
  await submit(form,'/team/login',303)
  stage='authenticated team UI'
  await page.locator('.ip-write textarea').waitFor({state:'visible'})
  check(page.url()===origin+'/'&&await input.count()===0)
  const cookies=await session()
  check(cookies.length===1&&cookies[0].httpOnly&&cookies[0].secure&&cookies[0].path==='/'&&
    cookies[0].domain===new URL(origin).hostname)
  check(!await page.evaluate(()=>document.cookie.includes('__Host-uipick=')))
  stage='authenticated status'
  await status(true)
  stage='settings logout'
  await page.locator('button.u-settings').click()
  const logout=page.locator('form[action="/team/logout"]')
  await logout.waitFor({state:'visible'})
  check(await logout.evaluate(f=>f.method==='post'))
  await submit(logout,'/team/logout',303)
  stage='logout and restored anonymous gate'
  await anonymous()
  check(!failed&&submissions.length===3)
  console.log('PASS team gate in Chrome · invalid code, protected status, secure login, team UI and settings logout')
}catch{
  console.error('FAIL team gate in Chrome · '+stage)
  process.exitCode=1
}finally{
  await proxy?.dispose().catch(()=>{})
  await browser?.close().catch(()=>{})
}
