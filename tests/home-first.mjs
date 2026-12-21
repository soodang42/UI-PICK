import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {chromium} from 'playwright'

// Serve everything from memory, including the page. Never contact a live server.
const app=await build({entryPoints:['src/main.tsx'],bundle:true,minify:true,write:false,outfile:'app.js',
 target:'chrome114',format:'iife',jsx:'automatic',loader:{'.woff2':'empty','.webp':'empty'}})
const bundle=suffix=>app.outputFiles.find(f=>f.path.endsWith(suffix)).text
const html='<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+
 '<style>'+bundle('.css')+'</style><body><div id="root"></div><script>'+bundle('.js').replace(/<\/script/gi,'<\\/script')+'</script></body>'
const local='http://127.0.0.1:19191'
const directions=['분리수거 달력','재질별 도감','촬영 도우미']
const titles=['배출 일정판','소재 탐험실','스캔 스튜디오']
const tools=[
 ['0|date|배출일|key=day','0|check|분리 완료|key=done'],
 ['0|grid||cols=2','1|text|종이|size=18','1|text|유리|size=18'],
 ['0|col||gap=12','1|input|물건 이름|key=object','1|button|촬영 시작|target=촬영']
]
function render(plan,{offset,direction:i,batch}){
 return {name:plan.name,variants:[{
  title:titles[i],reason:directions[i]+'에서 시작',nav:['tabs','rail','bar'][i],
  font:'sans',bg:'#F8F8FF',ink:'#132543',accent:['#2747AC','#492C9E','#135767'][i],round:15,
  pages:plan.screens.slice(offset,offset+batch).map(({name},j)=>({name,blocks:[{
   kind:'layout',span:'full',label:'작업 '+i+'-'+(offset+j),
   items:['0|text|'+name+'|size=23',...tools[i],'0|button|이동|target='+(name==='홈'?'촬영':'홈')]
  }]}))
 }]}
}
const browser=await chromium.launch({channel:'chrome'})
try{
 for(const scenario of ['app','output_limit','partial','web','team','image_permission','organization_verification','no_art','drawing']){
  const artFailure=['image_permission','organization_verification'].includes(scenario)
  const team=['team','no_art','drawing'].includes(scenario)||artFailure,origin=team?'https://uipick.invalid':local
  const web=scenario==='web',surface=web?'web':'app',home=web?0:1
  const names=['시작 화면','홈','촬영','배출 안내','보관함'].slice(web?1:0)
  const plan={name:'다시쓰기',directions,bindings:'지역, 물건, 재질, 배출일',
   screens:names.map(name=>({name,goal:name+' 열기'}))}
  const artCalls=[]
  if(team||web)plan.sketches=Array.from({length:9},(_,i)=>({art:scenario==='no_art'?'none':'종이 오브제 '+i}))
  const page=await browser.newPage({viewport:{width:scenario==='partial'?390:1440,height:920},
   reducedMotion:'reduce',serviceWorkers:'block'})
  page.setDefaultTimeout(7000)
  const errors=[],plans=[],requests=[],completed=[]
  let failed=false
  page.on('pageerror',e=>errors.push(e.message))
  const reply=design=>({json:{mode:'ai',source:'ai',design,remaining_krw:1000}})
  const fail=error=>({status:503,json:{error,remaining_krw:1000}})
  await page.route('**/*',async route=>{
   const req=route.request(),url=new URL(req.url())
   if(url.origin!==origin){errors.push('external request');return route.abort()}
   if(url.pathname==='/')return route.fulfill({contentType:'text/html',body:html})
   if(team&&url.pathname.startsWith('/api/')){
    if((await req.headerValue('cookie'))!=='site_session=mock')errors.push('missing browser cookie')
    if(req.method()==='POST'&&req.headers()['x-ui-pick']!=='fake')errors.push('missing session header')
   }
   if(url.pathname==='/api/status')return route.fulfill({json:{
    plates:true,plates_max_krw:76.8,printArt:true,
    available:true,staged:true,independent:true,adaptive:true,explore:true,homeFirst:true,
    token:'fake',model:'mock',compose:true,compose_max_krw:1,detail_max_krw:10,remaining_krw:1000}})
   if(url.pathname==='/api/plates'){
    artCalls.push(req.postDataJSON())
    return route.fulfill({json:{source:'rules',image:null,error:scenario,remaining_krw:1000}})
   }
   if(url.pathname!=='/api/compose')return route.abort()
   const body=req.postDataJSON()
   if(body.phase==='plan'){
    plans.push(body)
    return route.fulfill(reply(plan))
   }
   requests.push(body)
   const {direction,offset,batch}=body
   if(requests.length>12||body.phase!=='render'||!tools[direction]||!names[offset]||!(batch>0)){
    errors.push('Unexpected render '+JSON.stringify([direction,offset,batch]))
    return route.fulfill(fail('auth'))
   }
   if(scenario==='partial'&&direction===1)return route.fulfill(fail('schema'))
   if(scenario==='output_limit'&&offset===2&&!failed){
    failed=true
    return route.fulfill(fail('output_limit'))
   }
   for(let j=offset;j<offset+batch;j++)completed.push([direction,j])
   return route.fulfill(reply(render(plan,body)))
  })
  const button=name=>page.getByRole('button',{name,exact:true})
  const grid=page.locator('.cg-grid')
  const choose=grid.getByRole('button',{name:'이 홈으로 만들기',exact:true})
  const calls=()=>requests.map(({direction,offset,batch})=>[direction,offset,batch])
  const homes=[0,1,2].map(i=>[i,home,1])
  try{
   if(team)await page.context().addCookies([{url:origin,name:'site_session',value:'mock',httpOnly:true,secure:true}])
   await page.goto(origin)
   await page.locator('.ip-write textarea').fill('물건을 촬영해서 재질을 분류하고, 동네마다 다른 재활용 배출 방법을 찾아 보관함에 저장하는 '+(web?'웹사이트를':'앱을')+' 만들어 줘. 흰 배경에 또렷한 남색 글씨가 좋겠어.'+(scenario==='drawing'?' 사진 없이 일러스트만 써줘.':''))
   assert.equal(plans.length,0)
   if(team){
    await page.getByText(/팀 서버를 거쳐/).first().waitFor()
    assert.equal(await page.locator('a[href^="http://127."]').count(),0)
    await page.locator('.ip-write textarea').press('Enter')
   }else await button('디자인 시작').click()
   if(await button('없어요, AI에 맡길게요').isVisible())await button('없어요, AI에 맡길게요').click()
   await button('홈 시안 만들기').waitFor()
   assert.equal(plans.length,1)
   assert.equal(plans[0].surface,surface)
   assert.equal(plans[0].homeFirst,true)
   assert.deepEqual(calls(),[])
   const optIn=page.locator('.project-commission input')
   assert.equal(await optIn.count(),team&&scenario!=='no_art'?1:0)
   if(team&&scenario!=='no_art')assert.equal(await optIn.isChecked(),false)
   if(artFailure||scenario==='drawing')await optIn.check()
   assert.deepEqual(artCalls,[])
   await button('홈 시안 만들기').click()
   if(scenario==='partial'){
    await button('완성된 홈 1개 보기').click()
    await grid.waitFor()
    assert.deepEqual(calls(),[homes[0],homes[1],homes[1],homes[1]])
    assert.equal(await choose.count(),1)
    assert.deepEqual(completed,[[0,home]])
   }else{
    await choose.nth(2).waitFor()
    assert.equal(await choose.count(),3)
    if(scenario==='drawing')assert.equal(artCalls[0].illustrated,true)
    if(artFailure){
     assert.match(await page.locator('.cg-summary').innerText(),scenario==='image_permission'?/이미지 요청 권한/:/조직 인증/)
     assert.equal(artCalls[0].consent,true)
     assert.deepEqual(artCalls[0].subjects,plan.sketches.map(s=>s.art))
     assert.ok(requests.every(r=>r.printArt===true&&!r.projectPalette))
    }
    assert.deepEqual(calls(),homes)
    assert.deepEqual(await grid.locator('.cg-name strong').allTextContents(),titles)
    await choose.nth(1).click()
    await page.locator(web?'.wb-editor':'.ph-edit').first().waitFor()
    const rest=requests.slice(3)
    for(const attempt of rest){
     assert.equal(attempt.direction,1)
     assert.equal(typeof attempt.continuity,'string')
     assert.ok(attempt.continuity.includes(titles[1]),attempt.continuity)
    }
    if(scenario==='app')assert.deepEqual(calls().slice(3),[[1,0,1],[1,2,2],[1,4,1]])
    if(scenario==='output_limit')assert.deepEqual(calls().slice(3,6),[[1,0,1],[1,2,2],[1,2,1]])
    // Never render the selected home again, even after splitting a failed batch.
    assert.deepEqual(completed,[[0,home],[1,home],[2,home],...names.flatMap((_,j)=>j===home?[]:[[1,j]])])
    await page.waitForFunction(()=>JSON.parse(localStorage.getItem('uipick.v1.projects')||'[]')[0]?.composed)
    const project=await page.evaluate(()=>JSON.parse(localStorage.getItem('uipick.v1.projects'))[0])
    const saved=project.composed.design.variants[project.composed.index]
    assert.equal(saved.title,titles[1])
    assert.deepEqual(saved.pages.map(p=>p.name),names)
    assert.deepEqual(saved.pages.map(p=>p.blocks[0].label),names.map((_,j)=>'작업 1-'+j))
    assert.deepEqual((web?project.web.pages:project.screens).map(p=>p.name),names)
   }
   assert.equal(plans.length,1)
   assert.ok(requests.every(r=>r.homeFirst===true&&r.surface===surface))
   assert.equal(artCalls.length,artFailure||scenario==='drawing'?1:0)
   assert.deepEqual(errors,[])
   console.log('PASS home-first',scenario,JSON.stringify(calls()))
  }catch(err){
   console.error(scenario,{calls:calls(),errors,dialog:(await page.locator('dialog').allTextContents()).join(' ').slice(-400)})
   throw err
  }finally{await page.close()}
 }
}finally{await browser.close()}
