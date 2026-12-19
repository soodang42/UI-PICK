import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {chromium} from 'playwright'

// In-memory page and responses only. No real credentials or provider traffic.
const result=await build({entryPoints:['src/main.tsx'],bundle:true,minify:true,write:false,outfile:'mock.js',
 target:'chrome114',format:'iife',jsx:'automatic',loader:{'.woff2':'dataurl','.webp':'dataurl'}})
const get=suffix=>result.outputFiles.find(f=>f.path.endsWith(suffix)).text
const html='<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+
 '<style>'+get('.css')+'</style><body><div id="root"></div><script>'+get('.js').replace(/<\/script/gi,'<\\/script')+'</script></body>'
const browser=await chromium.launch({channel:'chrome'})
try{
 // Give the in-memory app a real file: document without writing a build.
 const file=await browser.newPage({reducedMotion:'reduce'})
 file.setDefaultTimeout(5500)
 const offlineRequests=[]
 const fixture=new URL('../package.json',import.meta.url).href
 await file.route('**/*',r=>{
  if(r.request().url()===fixture)return r.continue()
  offlineRequests.push(r.request().url())
  return r.abort()
 })
 await file.goto(fixture)
 await file.setContent(html)
 await file.locator('.ip-write textarea').fill('운동 일지를 기록하고 싶어요.')
 await file.getByRole('button',{name:'기획 다듬기'}).click()
 await file.locator('.pl-wrap').waitFor()
 assert.equal(await file.getByRole('button',{name:'AI로 분석하기'}).count(),0)
 assert.deepEqual(offlineRequests,[])
 await file.close()
 console.log('PASS offline file planning')
 for(const scenario of ['team','denied','redirect','insecure']){
  const insecure=scenario==='insecure'
  const origin=(insecure?'http':'https')+'://uipick.invalid'
  const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce',serviceWorkers:'block'})
  page.setDefaultTimeout(5500)
  const errors=[],posted=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.addInitScript(()=>{
   const real=window.fetch
   window.requests=[]
   window.fetch=(url,options)=>{
    window.requests.push([url,options.mode,options.credentials,options.redirect,new Headers(options.headers).has('Authorization')])
    return real(url,options)
   }
  })
  await page.route('**/*',route=>{
   const req=route.request(),url=new URL(req.url())
   if(url.origin!==origin){errors.push('external request');return route.abort()}
   if(url.pathname==='/')return route.fulfill({contentType:'text/html',body:html})
   if(url.pathname==='/api/status'){
    if(scenario==='denied')return route.fulfill({status:401,body:'Login required'})
    if(scenario==='redirect')return route.fulfill({status:302,headers:{Location:'https://external.invalid/'}})
    return route.fulfill({json:{available:true,token:'mock-token',model:'mock-model'}})
   }
   if(url.pathname==='/api/analyze'){
    posted.push({body:req.postDataJSON(),token:req.headers()['x-ui-pick']})
    return route.fulfill({status:503,json:{error:'timeout'}})
   }
   if(url.pathname==='/api/session/finish')return route.fulfill({json:{ok:true}})
   errors.push('unexpected path '+url.pathname)
   return route.abort()
  })
  await page.goto(origin)
  const calls=()=>page.evaluate(()=>window.requests)
  if(insecure){
   await page.getByRole('heading',{name:'HTTPS 팀 주소로 열어 주세요'}).waitFor()
   assert.equal(await page.locator('input,textarea').count(),0)
   assert.deepEqual(await calls(),[])
   assert.deepEqual(errors,[])
   await page.close()
   console.log('PASS blocked non-local HTTP')
   continue
  }
  const button=name=>page.getByRole('button',{name,exact:true})
  await page.locator('.ip-write textarea').fill('운동 일지를 기록하고 싶어요.')
  await page.locator('input[type=file]').first().setInputFiles({
    name:'기획.md',mimeType:'text/markdown',buffer:Buffer.from('## 비공개 항목\n달력으로 확인해요.')})
  await page.getByText('기획.md',{exact:true}).first().waitFor()
  assert.deepEqual(await calls(),[])
  await button('AI와 기획하기').click()
  await page.locator('.pl-wrap').waitFor()
  await button('AI로 분석하기').click()
  await page.getByLabel('AI 분석에 보낼 내용').waitFor()
  assert.deepEqual(posted,[])
  if(scenario==='team'){
   await button('동의하고 분석하기').click()
   await page.locator('.pl-consent [role=alert]').waitFor()
   assert.equal(posted.length,1)
   assert.equal(posted[0].token,'mock-token')
   assert.equal(posted[0].body.consent,true)
   assert.equal(posted[0].body.text,'운동 일지를 기록하고 싶어요.')
   assert.doesNotMatch(JSON.stringify(posted[0].body),/기획\.md|비공개/)
  }else{
   await page.getByText(/팀 서버에 연결하지 못했어요/).waitFor()
   assert.equal(await button('동의하고 분석하기').isDisabled(),true)
   assert.deepEqual(posted,[])
  }
  for(const [url,...flags] of await calls()){
   assert.ok(url.startsWith('/api/'))
   assert.deepEqual(flags,['same-origin','same-origin','error',false])
  }
  assert.equal(await page.locator('a[href^="http://127."]').count(),0)
  assert.doesNotMatch(await page.evaluate(()=>JSON.stringify(localStorage)),/mock-token/)
  assert.deepEqual(errors,[])
  await page.close()
  console.log('PASS team connection',scenario)
 }
}finally{await browser.close()}
