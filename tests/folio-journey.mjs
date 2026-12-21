// node tests/folio-journey.mjs
// Synthetic transport and editing test. Chrome is offline. No server, files
// written, saved profiles, generated pictures, credentials or paid requests.
import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {chromium} from 'playwright'
import sharp from 'sharp'

const built=await build({entryPoints:['src/main.tsx'],bundle:true,minify:true,write:false,outfile:'app.js',
  target:'chrome114',format:'iife',jsx:'automatic',define:{'process.env.NODE_ENV':'"production"'},
  loader:{'.woff2':'dataurl','.webp':'dataurl'}})
const part=ext=>built.outputFiles.find(f=>f.path.endsWith(ext)).text
const html='<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+
  '<link rel="icon" href="data:,"><style>'+part('.css')+'</style><body><div id="root"></div><script>'+
  part('.js').replace(/<\/script/gi,'<\\/script')+'</script></body>'
const origin='https://folio-test.invalid'
const names=['시작 화면','홈','채집','보관함','설정']
const home=names.indexOf('홈')
const studies=Array.from({length:9},(_,i)=>'로컬 검증 '+(i+1))
const plan={
  name:'해안 관찰',directions:studies.slice(0,3),studies,bindings:'위치, 분류, 기록',
  screens:names.map(name=>({name,goal:name+' 열기'})),
  tabs:['홈','채집','보관함'].map((label,i)=>({label,target:label,icon:['home','camera','bookmark'][i]})),
  sketches:studies.map((subject,i)=>({
    subject,asset:'sea'+(i+1),beat:'검증용 관찰 기록 '+(i+1),art:'채집 장면 '+(i+1),
    focus:[16+i%3*110,24+Math.floor(i/3)*164,104,90],typeBox:[14,120,16],
    bar:[0,60,0,0,0,0,0],display:[2,2,2]
  }))
}
const nav={top:false,height:60,inset:0,bottom:0,radius:0,fill:'none',stroke:'none',active:'none',
  ink:'#293044',selected:'#162535',size:13,icon:22,gap:3,weight:600,positions:[0,120,240],
  widths:[120,120,120],lifts:[0,0,0],corners:[0,0,0],labels:[true,true,true],icons:[true,true,true],inline:[false,false,false]}
function render({galleryIndex:i,offset,batch}){
  const sketch=plan.sketches[i]
  const [x,y,w,h]=sketch.focus
  const plane={x,y,w,h,fill:'none',end:'none',radius:8,stroke:'none',edge:0,
    color:'#152840',size:0,weight:550,align:'c',icon:'',paths:[]}
  const layer=(label,props,target)=>({kind:target?'button':'text',span:'full',label,
    plane:{...plane,...props},items:target?[target]:[]})
  // Distinct synthetic positions let the real duplicate guard run unchanged.
  const blocks=[
    layer('사진 '+(i+1),{photo:sketch.asset}),
    layer('기록 '+(i+1),{y:y+94,h:23,size:16}),
    layer('열기',{y:y+120,h:44,size:14,fill:'#214970',color:'#ffffff'},'채집')
  ]
  return {name:plan.name,variants:[{
    title:sketch.subject,reason:sketch.beat,bg:'#ffffff',ink:'#152840',accent:'#214970',round:10,font:'sans',nav:'bar',
    ...(offset===home?{canvas:{height:540,nav}}:{}),
    pages:names.slice(offset,offset+batch).map(name=>({name,blocks:name==='홈'?blocks:[
      {kind:'button',label:'홈으로',span:'full',items:['홈']}
    ]}))
  }]}
}

// Cross-check the actual POST bytes independently against all nine source
// cells. Counting distinct data URLs alone would miss a one-slot permutation.
const path='src/media/sea.webp'
const {width}=await sharp(path).metadata()
const cell=width/3,side=Math.round(cell/1.03)
const reduce=image=>image.resize(32,32,{fit:'fill'}).removeAlpha().raw().toBuffer()
const originals=await Promise.all(studies.map((_,i)=>reduce(sharp(path).extract({
  left:Math.round((i%3+.5)*cell-side/2),top:Math.round((Math.floor(i/3)+.5)*cell-side/2),width:side,height:side
}))))
async function checkContact(body,i){
  const {artContact,...other}=body
  assert.equal(body.vision,true)
  assert.ok(typeof artContact==='string'&&artContact.length<=45000&&/^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/u.test(artContact))
  assert.ok(!JSON.stringify(other).includes('base64'))
  const img=sharp(Buffer.from(artContact.split(',')[1],'base64'))
  const meta=await img.metadata()
  assert.deepEqual([meta.format,meta.width,meta.height],['jpeg',224,224])
  const rgb=await reduce(img)
  const mae=originals.map(ref=>ref.reduce((s,v,k)=>s+Math.abs(v-rgb[k]),0)/ref.length)
  assert.equal(mae.indexOf(Math.min(...mae)),i,'wrong reference cell sent')
  assert.ok(mae[i]<8,'reference differs from the expected crop')
}

const browser=await chromium.launch({channel:'chrome',headless:true,args:[
  '--disable-background-networking','--disable-component-update','--disable-gpu','--host-resolver-rules=MAP * ~NOTFOUND'
]})
try{
  const ctx=await browser.newContext({offline:true,serviceWorkers:'block',acceptDownloads:false,
    viewport:{width:1480,height:980},locale:'ko-KR',reducedMotion:'reduce'})
  const failures=[],plans=[],renders=[],sessions=[]
  const page=await ctx.newPage()
  page.setDefaultTimeout(12000)
  page.on('pageerror',err=>failures.push(err.name))
  await ctx.routeWebSocket('**/*',socket=>{failures.push('WebSocket');socket.close()})
  await page.route('**/*',async route=>{
    const req=route.request(),url=new URL(req.url())
    const reject=reason=>{failures.push(reason);return route.abort()}
    if(url.origin!==origin||url.search)return reject('unrecognized origin or query')
    if(req.method()==='GET'&&url.pathname==='/')return route.fulfill({contentType:'text/html',body:html})
    if(req.method()==='GET'&&url.pathname==='/api/status')return route.fulfill({json:{
      token:'fake',model:'mock',available:true,compose:true,compose_max_krw:10,detail_max_krw:10,remaining_krw:1000,
      staged:true,independent:true,adaptive:true,explore:true,homeFirst:true,freeCanvas:true,vision:true,
      plates:true,plates_max_krw:77,printArt:true
    }})
    if(req.method()!=='POST')return reject('unexpected route '+url.pathname)
    if(req.headers()['x-ui-pick']!=='fake'||Buffer.byteLength(req.postData())>65536)return reject('bad request')
    const body=req.postDataJSON()
    if(url.pathname==='/api/session/finish'){
      sessions.push(body)
      return route.fulfill({json:{ok:true}})
    }
    if(url.pathname!=='/api/compose')return reject('unexpected route '+url.pathname)
    const respond=design=>route.fulfill({json:{mode:'ai',source:'ai',model:'mock',design,remaining_krw:1000}})
    if(body.phase==='plan'){plans.push(body);return respond(plan)}
    if(body.phase!=='render'||!plan.sketches[body.galleryIndex]||renders.length>14)return reject('unexpected render')
    renders.push(body)
    return respond(render(body))
  })
  const button=name=>page.getByRole('button',{name,exact:true})
  try{
    await page.goto(origin)
    await page.getByText(/팀 서버를 거쳐/).first().waitFor()
    const brief=page.locator('.ip-write textarea')
    await brief.fill('해변에서 찾은 물건을 사진과 함께 기록하고 종류별로 보관함에서 찾는 앱을 만들어 줘. 흰 배경에 어두운 남색 글씨를 사용해 줘.')
    await button('디자인 시작').click()
    const delegate=page.getByRole('button',{name:/^(없어요, AI에 맡길게요|AI에게 맡기기)$/})
    if(await delegate.isVisible())await delegate.click()
    await button('홈 시안 만들기').waitFor()
    assert.equal(plans.length,1)
    assert.ok(plans[0].vision&&plans[0].freeCanvas&&plans[0].homeFirst)
    assert.ok(!('artContact' in plans[0])&&!JSON.stringify(plans[0]).includes('base64'))
    assert.equal(renders.length,0)
    const nine=page.getByRole('group',{name:'받아볼 시안 수'}).getByRole('button',{name:'9개'})
    await nine.click()
    assert.equal(await nine.getAttribute('aria-pressed'),'true')
    assert.equal(await page.locator('.project-commission input').isChecked(),false)
    await button('홈 시안 만들기').click()
    const grid=page.locator('.cg-grid')
    const pick=grid.getByRole('button',{name:'이 홈으로 만들기',exact:true})
    await pick.nth(8).waitFor()
    assert.equal(renders.length,9)
    assert.deepEqual(await grid.locator('.cg-name strong').allTextContents(),studies)
    assert.equal(await grid.locator('.canvas-layer [data-plate="sea"]').count(),9)
    for(const [i,body] of renders.entries()){
      assert.deepEqual([body.galleryIndex,body.direction,body.offset,body.batch,!!body.explore],[i,i%3,home,1,i>=3])
      assert.ok(body.homeFirst&&body.consent&&!body.repair&&!body.projectPalette)
      assert.deepEqual(body.outline,plan)
      await checkContact(body,i)
    }
    const selected=7 // an Explore proposal, not direction #1's original home
    await pick.nth(selected).click()
    const edit=page.locator('.ph-edit').first()
    await edit.waitFor()
    const rest=renders.slice(9)
    assert.deepEqual(rest.map(b=>[b.offset,b.batch]),[[0,1],[2,2],[4,1]])
    for(const b of rest){
      assert.equal(b.galleryIndex,selected)
      assert.equal(b.direction,selected%3)
      assert.ok(b.continuity.includes(studies[selected]))
      assert.ok(!('vision' in b)&&!('artContact' in b)&&!JSON.stringify(b).includes('base64'))
    }
    await page.waitForFunction(()=>JSON.parse(localStorage.getItem('uipick.v1.projects')||'[]')[0]?.composed)
    const saved=await page.evaluate(()=>{
      const p=JSON.parse(localStorage.getItem('uipick.v1.projects'))[0]
      const v=p.composed.design.variants[p.composed.index]
      return {names:v.pages.map(s=>s.name),title:v.title,photo:v.pages.find(s=>s.name==='홈').blocks[0].plane.photo,
        containsPreview:JSON.stringify(p).includes('data:image/jpeg;base64,')}
    })
    assert.deepEqual(saved,{names,title:studies[selected],photo:'sea8',containsPreview:false})
    // Editing the selected layer is local. No thumbnail should be sent again.
    const photo=edit.locator('.ph-el').filter({has:page.locator('[data-plate="sea"]')}).first()
    await photo.click()
    const picker=page.locator('.plate-picker').first()
    await picker.locator('summary').click()
    assert.equal(await picker.getByRole('button',{name:'수집함',exact:true}).getAttribute('aria-pressed'),'true')
    await picker.getByRole('button',{name:'축구공',exact:true}).click()
    await edit.locator('.canvas-layer [data-plate="sport"]').waitFor()
    await page.waitForFunction(()=>{
      const p=JSON.parse(localStorage.getItem('uipick.v1.projects')||'[]')[0]
      return p?.screens.find(s=>s.name==='홈')?.elements.some(e=>e.block?.plane?.photo==='sport5')
    })
    assert.equal(renders.length,12)
    assert.equal(plans.length,1)
    assert.deepEqual(sessions,[{project_id:plans[0].project_id,completed:true}])
    assert.deepEqual(failures,[])
    console.log('PASS offline folio: 3 HomeStudio + 6 Explore, nine matching JPEGs, no art request, no previews on follow-ups, editable layer')
  }catch(error){
    console.error('Mock flow',plans.length,renders.map(r=>[r.galleryIndex,r.offset,r.batch]),failures)
    throw error
  }
}finally{await browser.close()}
