import {build} from 'esbuild'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'

// Never contact a running app or AI server. Serve the current source from memory.
const built=await build({entryPoints:['src/main.tsx'],bundle:true,minify:true,write:false,outfile:'app.js',
 target:'chrome114',format:'iife',jsx:'automatic',loader:{'.woff2':'empty','.webp':'empty'}})
const html='<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>'+
 built.outputFiles.find(x=>x.path.endsWith('.css')).text+'</style><body><div id="root"></div><script>'+
 built.outputFiles.find(x=>x.path.endsWith('.js')).text.replace(/<\/script/gi,'<\\/script')+'</script></body>'
const plan={name:'연구소',directions:['한눈에','지도에서','시계열'],bindings:'수치와 이름',
 screens:['실험실','관찰값','저장함','기록 비교'].map(name=>({name,goal:name+' 살펴보기'}))}
const variant=(i,offset,batch,repeat=false)=>({
 title:plan.directions[i],reason:'관찰하고 모으는 '+i+'번째 방식',nav:['tabs','rail','bar'][i],font:'sans',
 bg:'#F8F8FF',ink:'#132543',accent:['#2747AC','#492C9E','#135767'][i],round:15,
 pages:plan.screens.slice(offset,offset+batch).map(({name},j)=>({name,blocks:[{
  kind:'layout',span:'full',label:'작업 '+i+'-'+(offset+j),
  items:['0|text|실험 '+i+'|size=23','0|'+['range','step','input'][repeat?0:i]+'|높이|key=x value=20',
   '0|button|계속|target=기록 비교']
 }]}))
})
const browser=await chromium.launch({channel:'chrome'})
try{
 for(const test of ['normal','budget','retry','shorten','abort','legacy']){
  const page=await browser.newPage({viewport:{width:test==='retry'?390:1320,height:930},reducedMotion:'reduce'})
  page.setDefaultTimeout(5000)
  const errors=[],calls=[]
  let release
  const waiting=new Promise(resolve=>{release=resolve})
  page.on('pageerror',e=>errors.push(e.message))
  const available=test==='budget'?59:1000
  const response=(design,remaining_krw=available)=>({json:{mode:'ai',source:'ai',design,remaining_krw}})
  await page.route('**/*',async route=>{
   const r=route.request(),path=new URL(r.url()).pathname
   if(path==='/')return route.fulfill({contentType:'text/html',body:html})
   if(path==='/api/status')return route.fulfill({json:{staged:true,independent:test!=='legacy',available:true,
    token:'fake',model:'mock',compose:true,compose_max_krw:1,detail_max_krw:10,remaining_krw:available}})
   if(path!=='/api/compose')return route.abort()
   const body=r.postDataJSON()
   if(body.phase==='plan')return route.fulfill(response(plan))
   const {offset,batch,direction}=body
   calls.push([offset,direction,batch])
   const attempt=calls.length
   if(test==='abort'&&attempt===2)await waiting
   if(test==='retry'&&attempt===4)return route.fulfill({status:503,json:{error:'timeout'}})
   if(test==='shorten'&&attempt===2)return route.fulfill({status:503,json:{error:'output_limit'}})
   const directions=direction===undefined?[0,1,2]:[direction]
   const design={name:'연구소',variants:directions.map(i=>variant(i,offset,batch,test==='retry'&&attempt===2))}
   return route.fulfill(response(design)).catch(e=>{if(test!=='abort')errors.push(e.message)})
  })
  const btn=name=>page.getByRole('button',{name,exact:true})
  const opt=page.getByRole('checkbox',{name:'세 시안을 각각 설계'})
  const start=btn('전체 화면 만들기'),resume=btn('이어서 제작')
  await page.goto('http://127.0.0.1:19191/')
  // The device composes covered requests itself; this one names no feature it knows, so AI designs it.
  await page.locator('.ip-write textarea').fill('외계 토양 표본의 높이를 안내해요.')
  await btn('디자인 시작').click()
  if(await btn('없어요, AI에 맡길게요').isVisible())await btn('없어요, AI에 맡길게요').click()
  await start.waitFor()
  if(test==='legacy')assert.equal(await opt.count(),0)
  else assert.ok(!await opt.isChecked())
  if(!['normal','legacy'].includes(test))await opt.check()
  if(test==='budget'){
   assert.ok(await start.isDisabled())
   assert.equal(calls.length,0)
   await opt.uncheck()
   assert.ok(await start.isEnabled())
  }
  await start.click()
  if(test==='abort'){
   await page.getByText(/2번째 시안 제작 중/).waitFor()
   await btn('닫기').click()
   release()
   await page.waitForTimeout(120)
   assert.deepEqual(calls,[[0,0,3],[0,1,3]])
   // Closing the AI request returns to the device drafts, without AI results.
   await page.getByText('기기에서 조합한 시안',{exact:true}).waitFor()
   assert.match(await page.locator('.co-gallery').innerText(),/기기에서 추천/)
  }else{
   if(test==='retry'){
    await page.getByText(/첫 화면 구성이/).waitFor()
    assert.ok(await opt.isDisabled())
    assert.deepEqual(calls,[[0,0,3],[0,1,3]])
    await resume.click()
    await page.getByText(/응답을 기다리다/).waitFor()
    await resume.click()
   }else if(test==='shorten')await resume.click()
   await page.locator('.co-gallery .cg-grid').waitFor()
   assert.deepEqual(await page.locator('.cg-name em').allTextContents(),Array(3).fill('4개 화면'))
   assert.deepEqual(await page.locator('.cg-name strong').allTextContents(),plan.directions)
   if(test==='retry')assert.deepEqual(calls,[[0,0,3],[0,1,3],[0,1,3],[0,2,3],[0,2,3],[3,0,3],[3,1,3],[3,2,3]])
   else if(test==='shorten'){
    assert.deepEqual(calls.slice(0,4),[[0,0,3],[0,1,3],[0,1,1],[0,2,1]])
    assert.deepEqual(calls.filter(c=>c[1]===0),[[0,0,3],[3,0,1]])
   }else assert.deepEqual(calls,[[0,undefined,3],[3,undefined,3]])
  }
  assert.deepEqual(errors,[])
  await page.close()
  console.log('PASS',test,calls.length,'mock renders')
 }
}finally{await browser.close()}
