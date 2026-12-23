import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {chromium} from 'playwright'

// Every URL is intercepted, including the HTML itself. Never use a real AI key.
const app=await build({entryPoints:['src/main.tsx'],bundle:true,minify:true,write:false,outfile:'app.js',
 target:'chrome114',format:'iife',jsx:'automatic',loader:{'.woff2':'empty','.webp':'empty'}})
const bundle=suffix=>app.outputFiles.find(f=>f.path.endsWith(suffix)).text
const html='<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+
 '<style>'+bundle('.css')+'</style><body><div id="root"></div><script>'+bundle('.js').replace(/<\/script/gi,'<\\/script')+'</script></body>'
const plan={name:'측정실',directions:['눈금 조절','시간별 관찰','표본 기록'],bindings:'높이, 시간, 관찰 내용',
 screens:['측정','저장함','기록 비교'].map(name=>({name,goal:name+' 열기'}))}
const tools=[
 ['0|meter|현재 높이|key=x','0|range|조절|key=x value=20'],
 ['0|grid||cols=2','1|date|날짜|key=day','1|time|관찰 시간|key=time'],
 ['0|col||gap=12','1|input|내용|key=note','1|check|관찰 마침|key=done']
]
function design({offset,direction:i,batch}){
 return {name:plan.name,variants:[{
  title:plan.directions[i],reason:'다른 방식으로 기록하는 '+i+'번 시안',nav:['tabs','rail','bar'][i],
  font:'sans',bg:'#F8F8FF',ink:'#132543',accent:['#2747AC','#492C9E','#135767'][i],round:15,
  pages:plan.screens.slice(offset,offset+batch).map(({name},j)=>({name,blocks:[{
   kind:'layout',span:'full',label:'작업 '+i+'-'+(offset+j),
   items:['0|text|'+name+'|size=23',...tools[i],'0|button|이동|target='+(name==='기록 비교'?'측정':'기록 비교')]
  }]}))
 }]}
}

const browser=await chromium.launch({channel:'chrome'})
try{
 for(const scenario of ['output_limit','schema','later','bounded','budget','budgetEdge','timeout']){
  const page=await browser.newPage({viewport:{width:scenario==='bounded'?390:1320,height:920},
   reducedMotion:'reduce',serviceWorkers:'block'})
  page.setDefaultTimeout(7000)
  const errors=[],calls=[],finished=[],repairs=[]
  let plans=0,resumed=false
  page.on('pageerror',e=>errors.push(e.message))
  const reply=design=>({json:{mode:'ai',source:'ai',design,remaining_krw:1000}})
  const fail=(error,remaining_krw=1000)=>({status:503,json:{error,remaining_krw}})
  await page.route('**/*',route=>{
   const req=route.request(),url=new URL(req.url())
   if(url.origin!=='http://127.0.0.1:19191')return route.abort()
   if(url.pathname==='/')return route.fulfill({contentType:'text/html',body:html})
   if(url.pathname==='/api/status')return route.fulfill({json:{
    available:true,staged:true,independent:true,adaptive:true,explore:true,
    token:'fake',model:'mock',compose:true,compose_max_krw:1,detail_max_krw:10,remaining_krw:1000}})
   if(url.pathname!=='/api/compose')return route.abort()
   const body=req.postDataJSON()
   if(body.phase==='plan'){
    plans++
    return route.fulfill(reply(plan))
   }
   const {offset,direction,batch}=body
   calls.push([direction,offset,batch])
   if(body.repair!=null||body.problem!=null)repairs.push([direction,offset,body.repair,body.problem])
   // A bug in retry accounting must not allow this test to spin forever.
   if(calls.length>16||!tools[direction]||body.phase!=='render'){
    errors.push('Unexpected render '+JSON.stringify(calls.at(-1)))
    return route.fulfill(fail('auth',0))
   }
   if(scenario==='budget'&&calls.length===1)return route.fulfill(fail('output_limit',0))
   // Enough for one call, one unit short of finishing the nine smaller ones.
   if(scenario==='budgetEdge'&&calls.length===1)return route.fulfill(fail('schema',89))
   if(scenario==='timeout'&&calls.length===1)return route.fulfill(fail('timeout'))
   if(['output_limit','schema'].includes(scenario)&&calls.length===1)return route.fulfill(fail(scenario))
   if(['later','bounded'].includes(scenario)&&calls.length===2)return route.fulfill(fail('output_limit'))
   if(scenario==='bounded'&&direction===1&&offset===1&&!resumed)return route.fulfill(fail('schema'))
   for(let j=offset;j<Math.min(offset+batch,3);j++)finished.push(direction+'-'+j)
   return route.fulfill(reply(design(body)))
  })
  const button=name=>page.getByRole('button',{name,exact:true})
  const gallery=page.locator('.co-gallery')
  try{
   await page.goto('http://127.0.0.1:19191/')
   // The device composes covered requests itself; this one names no feature it knows, so AI designs it.
   await page.locator('.ip-write textarea').fill('실험실 표본을 안내하는 앱을 만들어 줘.')
   await button('디자인 시작').click()
   if(await button('없어요, AI에 맡길게요').isVisible())await button('없어요, AI에 맡길게요').click()
   await button('전체 화면 만들기').waitFor()
   const independent=page.getByRole('checkbox',{name:'세 시안을 각각 설계'})
   if(!await independent.isChecked())await independent.check()
   await button('전체 화면 만들기').click()
   const stopped=['budget','budgetEdge','timeout'].includes(scenario)
   if(stopped||scenario==='bounded'){
    await page.locator('.co-plan [role=alert]').first().waitFor()
    const action=page.getByRole('button',{name:/^(전체 화면 만들기|이어서 제작)$/})
    await action.waitFor()
    assert.equal(await gallery.count(),0)
    if(stopped){
     assert.equal(await action.isDisabled(),scenario!=='timeout')
     assert.deepEqual(calls,[[0,0,3]])
     assert.deepEqual(repairs,[])
    }else{
     assert.ok(await action.isEnabled())
     assert.deepEqual(calls.filter(([i,page])=>i===1&&page===1),Array(3).fill([1,1,1]))
     assert.deepEqual(calls.at(-1),[1,1,1])
     const n=calls.length
     await button('완성된 1개 먼저 보기').click()
     await gallery.waitFor()
     assert.equal(await gallery.locator('.cg-hit').count(),1)
     assert.equal(calls.length,n)
     await button('제작 화면으로 돌아가기').click()
     await action.waitFor()
     assert.equal(calls.length,n)
     resumed=true
     const before=calls.length
     await action.click()
     await gallery.waitFor()
     assert.deepEqual(calls[before],[1,1,1])
    }
   }
   if(!stopped){
    await gallery.locator('.cg-hit').nth(2).waitFor()
    assert.deepEqual(await gallery.locator('.cg-name strong').allTextContents(),plan.directions)
    assert.deepEqual(await gallery.locator('.cg-name em').allTextContents(),Array(3).fill('3개 화면'))
    if(['output_limit','schema'].includes(scenario))assert.deepEqual(calls.slice(0,2),[[0,0,3],[0,0,1]])
    else assert.deepEqual(calls.slice(0,3),[[0,0,3],[1,0,3],[1,0,1]])
    const expected=['output_limit','schema'].includes(scenario)?[[0,0,1,scenario]]:[[1,0,1,'output_limit']]
    if(scenario==='bounded')expected.push([1,1,1,'schema'],[1,1,2,'schema'])
    assert.deepEqual(repairs,expected)
    // Every screen in each direction was successfully requested exactly once.
    assert.deepEqual(finished.sort(),tools.flatMap((_,i)=>plan.screens.map((_,j)=>i+'-'+j)))
   }
   assert.equal(plans,1)
   assert.deepEqual(errors,[])
   console.log('PASS',scenario,calls.length,'mock renders')
  }catch(err){
   console.error(scenario,{calls,plans,errors,alert:await page.locator('.co-plan [role=alert]').allTextContents()})
   throw err
  }finally{await page.close()}
 }
}finally{await browser.close()}
