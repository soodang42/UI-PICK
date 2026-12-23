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
const names=[...plan.directions,'하늘에서','온도 조절대','관측 카드']
function proposal(index,offset,batch,duplicate=false){
 // A changed name or palette does not make a repeated first screen new.
 const structure=duplicate?0:index
 const tools=[
  ['0|range|높이|key=x value=20'],
  ['0|step|높이|key=x value=20'],
  ['0|input|높이|key=x value=20'],
  ['0|grid||cols=2','1|date|관찰일|key=day','1|time|관찰 시각|key=clock'],
  ['0|row||gap=12','1|check|측정 완료|key=ready','1|switch|열 보정|key=adjust'],
  ['0|meter|진척도|key=x','0|step|진행|key=x value=12']
 ]
 return {
  title:names[index],reason:'관찰하고 모으는 '+index+'번째 방식',nav:['tabs','rail','bar'][index%3],font:'sans',
  bg:'#F8F8FF',ink:'#132543',accent:['#2747AC','#492C9E','#135767','#638719','#775441','#975430'][index],round:15,
  pages:plan.screens.slice(offset,offset+batch).map(({name},j)=>({name,blocks:[{
   kind:'layout',span:'full',label:'작업 '+index+'-'+(offset+j),
   items:['0|text|'+names[index]+' '+name+'|size=23',...tools[structure],
    '0|button|계속|target='+(name==='기록 비교'?'실험실':'기록 비교')]
  }]}))
 }
}
const browser=await chromium.launch({channel:'chrome'})
try{
 for(const test of ['normal','duplicate','retry','unavailable','six']){
  const page=await browser.newPage({viewport:{width:test==='retry'?390:1320,height:930},reducedMotion:'reduce'})
  page.setDefaultTimeout(5000)
  const errors=[],joint=[],extra=[]
  let plans=0,completed=0,inFlight=0,peak=0
  page.on('pageerror',e=>errors.push(e.message))
  const response=design=>({json:{mode:'ai',source:'ai',design,remaining_krw:1000}})
  await page.route('**/*',async route=>{
   const request=route.request(),path=new URL(request.url()).pathname
   if(path==='/')return route.fulfill({contentType:'text/html',body:html})
   if(path==='/api/status')return route.fulfill({json:{available:true,staged:true,independent:true,explore:test!=='unavailable',
    token:'fake',model:'mock',compose:true,compose_max_krw:1,detail_max_krw:10,remaining_krw:1000}})
   if(path!=='/api/compose')return route.abort()
   const body=request.postDataJSON()
   if(body.phase==='plan'){
    plans++
    return route.fulfill(response(plan))
   }
   const {offset,batch}=body
   if(!body.explore){
    joint.push(body)
    return route.fulfill(response({name:plan.name,variants:[0,1,2].map(i=>proposal(i,offset,batch))}))
   }
   extra.push(body)
   const attempt=extra.length
   if(attempt>6)return route.fulfill({status:400,json:{error:'schema'}})
   inFlight++
   peak=Math.max(peak,inFlight)
   // Allow any incorrectly parallel requests to reach this handler first.
   await new Promise(resolve=>setTimeout(resolve,25))
   inFlight--
   if(test==='retry'&&attempt===4)return route.fulfill({status:503,json:{error:'timeout'}})
   const repeating=test==='duplicate'&&attempt===1
   const variant=proposal(3+completed,offset,batch,repeating)
   if(!repeating&&offset+batch>=plan.screens.length)completed++
   return route.fulfill(response({name:plan.name,variants:[variant]}))
  })
  const btn=name=>page.getByRole('button',{name,exact:true})
  const gallery=page.locator('.co-gallery')
  const cards=gallery.locator('.cg-hit')
  const titles=()=>gallery.locator('.cg-name strong').allTextContents()
  const offsets=()=>extra.map(x=>x.offset)
  await page.goto('http://127.0.0.1:19191/')
  // The device composes covered requests itself; this one names no feature it knows, so AI designs it.
  await page.locator('.ip-write textarea').fill('외계 토양 표본의 높이를 안내해요.')
  await btn('디자인 시작').click()
  if(await btn('없어요, AI에 맡길게요').isVisible())await btn('없어요, AI에 맡길게요').click()
  await btn('전체 화면 만들기').waitFor()
  if(test!=='unavailable'){
   const solo=page.getByRole('checkbox',{name:'세 시안을 각각 설계'})
   assert.ok(await solo.isChecked())
   await solo.uncheck()
   if(test==='six')await btn('6개').click()
  }
  await btn('전체 화면 만들기').click()
  await cards.nth(2).waitFor()
  assert.deepEqual(joint.map(x=>[x.offset,x.direction]),[[0,undefined],[3,undefined]])
  assert.deepEqual((await titles()).slice(0,3),plan.directions)
  const more=btn('다른 시안 더 만들기')
  if(test==='six'){
   await cards.nth(5).waitFor()
   assert.deepEqual(await titles(),names)
   assert.deepEqual(offsets(),[0,3,0,3,0,3])
   assert.equal(peak,1)
   await more.waitFor()
  }else if(test==='unavailable'){
   assert.equal(await more.count(),0)
  }else{
   await more.click()
   const count=page.getByRole('spinbutton',{name:'추가 시안 수'})
   assert.equal(await count.inputValue(),'3')
   await count.fill('2')
   assert.equal(extra.length,0)
   await btn('추가 제작').click()
   if(test==='duplicate'||test==='retry'){
    const resume=btn('이어서 제작')
    await resume.waitFor()
    const repeated=test==='duplicate'
    assert.deepEqual(offsets(),repeated?[0]:[0,3,0,3])
    // No partial card may become selectable, and the completed fourth card survives a timeout.
    assert.deepEqual(await titles(),names.slice(0,repeated?3:4))
    await resume.click()
   }
   await cards.nth(4).waitFor()
   assert.equal(await cards.count(),5)
   assert.deepEqual(await titles(),names.slice(0,5))
   assert.deepEqual(await gallery.locator('.cg-name em').allTextContents(),Array(5).fill('4개 화면'))
   assert.deepEqual(offsets(),test==='duplicate'?[0,0,3,0,3]:test==='retry'?[0,3,0,3,3]:[0,3,0,3])
   assert.equal(peak,1)
   for(const body of extra){
    assert.equal(body.phase,'render')
    assert.equal(body.explore,true)
    assert.ok([0,1,2].includes(body.direction))
    assert.ok(Number.isInteger(body.batch)&&body.batch>0&&body.batch<=3)
    assert.deepEqual(body.outline.screens,plan.screens)
    assert.equal(body.outline.bindings,plan.bindings)
    assert.ok(Array.isArray(body.avoid)&&body.avoid.every(x=>typeof x==='string'&&x.trim()))
    if(body.offset===0)assert.ok(body.avoid.length>0)
   }
   const accepted=extra.slice(test==='duplicate'?1:0)
   assert.equal(accepted[0].direction,accepted[1].direction)
   assert.equal(accepted[2].direction,accepted[3].direction)
   if(test==='retry')assert.equal(extra[3].direction,extra[4].direction)
   assert.notDeepEqual(accepted[0].avoid,accepted[2].avoid)
   const chosen=test==='retry'?3:4
   await cards.nth(chosen).click()
   const preview=gallery.locator('.cg-try')
   await preview.getByText(names[chosen]+' 실험실',{exact:true}).waitFor()
   await preview.getByRole('button',{name:'계속',exact:true}).click()
   await preview.getByText(names[chosen]+' 기록 비교',{exact:true}).waitFor()
   await btn('이걸로 시작').click()
   await gallery.waitFor({state:'detached'})
   await page.locator('.ph-edit').first().waitFor()
   await page.locator('.ph-edit').getByText(names[chosen]+' 실험실',{exact:true}).first().waitFor()
  }
  assert.equal(plans,1)
  assert.equal(joint.length,2)
  assert.deepEqual(errors,[])
  await page.close()
  console.log('PASS',test,extra.length,'extra mock renders')
 }
}finally{await browser.close()}
