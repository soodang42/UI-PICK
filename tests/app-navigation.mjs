import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {chromium} from 'playwright'

// Self-contained in-memory app. Even the status and HTML routes are mocked.
const app=await build({entryPoints:['src/main.tsx'],bundle:true,minify:true,write:false,outfile:'app.js',
 target:'chrome114',format:'iife',jsx:'automatic',loader:{'.woff2':'empty','.webp':'empty'}})
const bundle=suffix=>app.outputFiles.find(f=>f.path.endsWith(suffix)).text
const html='<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+
 '<style>'+bundle('.css')+'</style><body><div id="root"></div><script>'+bundle('.js').replace(/<\/script/gi,'<\\/script')+'</script></body>'
const origin='http://127.0.0.1:19191'
const names=['시작 화면','홈','촬영','배출 안내','보관함','마이페이지']
const tabs=[{label:'홈',target:'홈',icon:'home'},{label:'보관함',target:'보관함',icon:'bookmark'},{label:'마이',target:'마이페이지',icon:'user'}]
const suggestions=['classic','focus','ribbon']
const docks=['classic','focus','split','island','underline','ribbon','stack','segment','orbit']
const plan={name:'다시쓰기',directions:['배출 일정판','소재 탐험실','스캔 스튜디오'],bindings:'지역, 물건, 재질, 배출일',
 screens:names.map(name=>({name,goal:name+' 열기'})),tabs}
const tools=[
 ['0|date|배출일|key=day','0|check|분리 완료|key=done'],
 ['0|grid||cols=2','1|text|종이|size=18','1|text|유리|size=18'],
 ['0|col||gap=12','1|input|물건 이름|key=object','1|button|촬영 시작|target=촬영']
]
function render({offset,direction:i,batch}){
 return {name:plan.name,variants:[{
  title:plan.directions[i],reason:plan.directions[i]+'에서 시작',nav:['tabs','rail','bar'][i],suggestedDock:suggestions[i],
  font:'sans',bg:'#F8F8FF',ink:'#132543',accent:['#2747AC','#492C9E','#135767'][i],round:15,
  pages:names.slice(offset,offset+batch).map(name=>({name,blocks:[{
   kind:'layout',span:'full',label:name+' 내용',
   items:['0|text|'+name+' 본문|size=23',...tools[i],name==='홈'?'0|button|사진 찍기|target=촬영':'0|button|홈으로 들어가기|target=홈']
  }]}))
 }]}
}
const bottom='nav[aria-label="하단 메뉴"]'
async function assertMenu(frame,current='홈'){
 const nav=frame.locator(bottom)
 await nav.waitFor()
 assert.deepEqual(await nav.locator('button').evaluateAll(bs=>bs.map(b=>b.textContent.trim())),tabs.map(t=>t.label))
 assert.equal(await nav.locator('button[aria-current="page"]').textContent(),current)
 assert.equal(await frame.locator('nav[aria-label="앱 화면"]').count(),0,'avoid duplicate navigation')
 const phone=await frame.boundingBox(),menu=await nav.boundingBox()
 assert.ok(menu.y>phone.y+phone.height*.65,'menu should be near the bottom of the phone')
 assert.ok(menu.x>=phone.x-1&&menu.x+menu.width<=phone.x+phone.width+1&&menu.y+menu.height<=phone.y+phone.height+1,
  'keep the entire menu inside the phone')
}
const browser=await chromium.launch({channel:'chrome'})
try{
 for(const width of [1440,390]){
  const mobile=width<500
  const page=await browser.newPage({viewport:{width,height:mobile?844:920},hasTouch:mobile,isMobile:mobile,
   reducedMotion:'reduce',serviceWorkers:'block'})
  page.setDefaultTimeout(7000)
  const errors=[],requests=[]
  page.on('pageerror',e=>errors.push(e.message))
  const reply=design=>({json:{mode:'ai',source:'ai',design,remaining_krw:1000}})
  await page.route('**/*',route=>{
   const req=route.request(),url=new URL(req.url())
   if(url.origin!==origin)return route.abort()
   if(url.pathname==='/')return route.fulfill({contentType:'text/html',body:html})
   if(url.pathname==='/api/status')return route.fulfill({json:{
    available:true,staged:true,independent:true,adaptive:true,explore:true,homeFirst:true,
    token:'fake',model:'mock',compose:true,compose_max_krw:1,detail_max_krw:10,remaining_krw:1000}})
   if(url.pathname!=='/api/compose')return route.abort()
   const body=req.postDataJSON()
   requests.push(body)
   if(body.phase==='plan')return route.fulfill(reply(plan))
   if(requests.length>10||body.phase!=='render'||!tools[body.direction]){
    errors.push('Unexpected render')
    return route.fulfill({status:503,json:{error:'auth'}})
   }
   return route.fulfill(reply(render(body)))
  })
  const button=(name,scope=page)=>scope.getByRole('button',{name,exact:true})
  const click=element=>mobile?element.tap():element.click()
  const grid=page.locator('.cg-grid'),preview=page.locator('.cg-try')
  try{
   await page.goto(origin)
   await page.locator('.ip-write textarea').fill('재활용품을 촬영한 뒤 소재에 맞는 배출 안내를 읽고 보관함에 모아두는 앱을 만들어 줘. 하단 메뉴에서 홈, 보관함, 마이페이지로 이동하고 싶어.')
   await click(button('디자인 시작'))
   if(await button('없어요, AI에 맡길게요').isVisible())await click(button('없어요, AI에 맡길게요'))
   await click(button('홈 시안 만들기'))
   const phones=grid.locator('.ph-frame')
   await phones.nth(2).waitFor()
   assert.equal(await phones.count(),3)
   for(const [index,phone] of (await phones.all()).entries()){
    await assertMenu(phone)
    assert.equal(await phone.locator(bottom).getAttribute('data-dock'),suggestions[index])
   }

   // Only the home page exists at this point. Opening the live preview must
   // preserve the planned menu without starting another generation request.
   await click(grid.locator('.cg-hit').nth(1))
   const sample=preview.locator('.ph-frame')
   await assertMenu(sample)
   const savedTab=button('보관함',sample.locator(bottom))
   if(await savedTab.isEnabled())await click(savedTab)
   await sample.getByText('홈 본문',{exact:true}).waitFor()
   assert.equal(requests.length,4)
   await click(button('이 홈으로 만들기',preview))
   await page.locator('.ph-edit').first().waitFor()
   await page.waitForFunction(()=>JSON.parse(localStorage.getItem('uipick.v1.projects')||'[]')[0]?.composed)
   const project=await page.evaluate(()=>JSON.parse(localStorage.getItem('uipick.v1.projects'))[0])
   assert.deepEqual(project.composed.outline.tabs,tabs)
   assert.deepEqual(project.screens.map(s=>s.name),names)
   const count=requests.length

   await page.locator('.ed-canvas-foot select[aria-label="화면 전환"]').selectOption({label:'시작 화면'})
   await click(button('실행',page.locator('.ed-switch')))
   const phone=page.locator('.ph-frame.ph-run')
   await phone.getByText('시작 화면 본문',{exact:true}).waitFor()
   assert.equal(await phone.locator(bottom).count(),0,'no tabs on the splash screen')
   await click(button('홈으로 들어가기',phone))
   await phone.getByText('홈 본문',{exact:true}).waitFor()
   await assertMenu(phone)
   for(const {label,target} of [tabs[1],tabs[2],tabs[0]]){
    await click(button(label,phone.locator(bottom)))
    await phone.getByText(target+' 본문',{exact:true}).waitFor()
    await assertMenu(phone,label)
    assert.equal(await phone.getAttribute('data-screen'),project.screens.find(s=>s.name===target).id)
   }
   await click(button('사진 찍기',phone))
   await phone.getByText('촬영 본문',{exact:true}).waitFor()
   await click(button('배출 안내',phone))
   await phone.getByText('배출 안내 본문',{exact:true}).waitFor()
   await click(button('홈',phone.locator(bottom)))
   await assertMenu(phone)

   await click(button('편집',page.locator('.ed-switch')))
   const editor=page.locator('.ed-stage .ph-edit')
   const dock=editor.locator(bottom)
   const picker=page.locator('.ed-right .dock-picker')
   const auto=picker.locator('.dock-picker-auto')
   const expectDock=async kind=>assert.equal(await dock.getAttribute('data-dock'),kind)
   async function showPicker(){
    if(mobile)await click(button('속성',page.locator('.ed-mobile')))
    await click(button('앱 스타일',page.locator('.ed-right')))
    if(await picker.getAttribute('open')===null)await click(picker.locator('summary'))
    await picker.locator('.dock-picker-list').waitFor()
   }
   const showCanvas=async()=>{if(mobile)await click(button('화면',page.locator('.ed-mobile')))}
   await expectDock('focus')
   await showPicker()
   assert.equal(await auto.getAttribute('aria-pressed'),'true')
   assert.match(await auto.textContent(),/선택 메뉴 강조/)
   assert.equal(await picker.locator('[data-dock]').count(),docks.length)
   for(const kind of docks){
    const option=picker.locator('button[data-dock="'+kind+'"]')
    await click(option)
    assert.equal(await option.getAttribute('aria-pressed'),'true')
    assert.equal(await picker.locator('[aria-pressed=true]').count(),1)
    await expectDock(kind)
    if(!mobile){
     await assertMenu(editor)
     if(kind==='split')await page.screenshot({path:'.local/qa/dock-picker.png',animations:'disabled'})
    }
   }
   await showCanvas()
   await click(button('실행 취소'))
   await expectDock('segment')
   await click(button('다시 실행'))
   await expectDock('orbit')
   await click(button('보관함',dock))
   await assertMenu(editor,'보관함')
   await expectDock('orbit')
   await showPicker()
   await click(auto)
   assert.equal(await auto.getAttribute('aria-pressed'),'true')
   await expectDock('focus')
   await showCanvas()
   await click(button('실행 취소'))
   await expectDock('orbit')
   await click(button('다시 실행'))
   await expectDock('focus')
   await showPicker()
   const styles=page.locator('.ed-right .craft-picker')
   await click(styles.locator(':scope > summary'))
   for(const name of ['line','solid','duo','cut']){
    const option=styles.locator('button[data-craft="'+name+'"]')
    await click(option)
    assert.equal(await editor.getAttribute('data-craft'),name)
    assert.equal(await option.getAttribute('aria-pressed'),'true')
    await expectDock('focus')
   }
   await click(styles.locator('summary[aria-label="보관함 아이콘"]'))
   const chooser=styles.getByRole('group',{name:'보관함 아이콘 바꾸기'})
   await click(button('책',chooser))
   const icon=dock.locator('button[aria-label="보관함"] svg')
   assert.equal(await icon.getAttribute('data-glyph'),'book')
   await showCanvas()
   await click(button('실행 취소'))
   assert.equal(await icon.getAttribute('data-glyph'),'bookmark')
   await click(button('다시 실행'))
   assert.equal(await icon.getAttribute('data-glyph'),'book')
   await click(button('홈',dock))
   assert.equal(await icon.getAttribute('data-glyph'),'book')
   assert.equal(await editor.getAttribute('data-craft'),'cut')
   await assertMenu(editor)
   assert.equal(requests.length,count)
   assert.deepEqual(errors,[])
   console.log('PASS app navigation',width,'three previews, splash, home → saved → profile → home, 9 docks, undo, redo and auto')
  }catch(err){
   console.error({width,errors,requests:requests.length,dialog:(await page.locator('dialog').allTextContents()).join(' ').slice(-350),
    frame:(await page.locator('.ph-frame').allTextContents()).join(' ').slice(-300)})
   throw err
  }finally{await page.close()}
 }
}finally{await browser.close()}
