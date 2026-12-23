// node tests/folio-journey.mjs
// With UIPICK_TEST_PYTHON set, add --commission for a synthetic 3×3 JPEG
// and offline Python contract checks including the actual home parser.
// Add --skip to either mode to fail slots 2 and 6 once (no retries).
// Add --resume for manual 3+3+3, leaving, stopping and switching homes.
// Synthetic transport and editing test. Chrome is offline. No server, files
// written, saved profiles, generated pictures, credentials or paid requests.
import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {spawnSync} from 'node:child_process'
import {chromium} from 'playwright'
import sharp from 'sharp'

const commissioned=process.argv.includes('--commission')
const resume=process.argv.includes('--resume')
const selected=7,other=6
const skipped=new Set(process.argv.includes('--skip')?[1,5]:[])
const shown=Array.from({length:9},(_,i)=>i).filter(i=>!skipped.has(i))
if(commissioned)assert.ok(process.env.UIPICK_TEST_PYTHON,'Set UIPICK_TEST_PYTHON to the server environment Python')
const model=commissioned?'gpt-6-luna':'mock'
const plates=[],bytes=[],ceilings=[]
const colors=[[181,45,69],[190,150,55],[31,131,182],[74,165,94],[62,78,190],[140,60,172],[72,178,165],[205,102,50],[183,45,147]]
// Synthetic targets with displaced seams, two neutral value patches and
// textured pigment. Each position is verifiable without using ProjectArt.
async function sheet(){
  const n=1024,raw=Buffer.alloc(n*n*3,255),ys=[0,326,692,n]
  let seed=453
  for(const [i,color] of colors.entries()){
    const col=i%3,row=Math.floor(i/3)
    const xs=[[0,353,669,n],[0,329,695,n],[0,347,678,n]][row]
    for(let y=ys[row];y<ys[row+1]-4;y++)for(let x=xs[col];x<xs[col+1]-4;x++){
      const dx=x-(xs[col]+xs[col+1])/2,dy=y-(ys[row]+ys[row+1])/2
      const dark=dx>=-126&&dx< -16&&dy>=-126&&dy< -16
      const light=dx>=16&&dx<126&&dy>=16&&dy<126
      for(let j=0;j<3;j++){
        seed=(Math.imul(1664525,seed)+1013904223)>>>0
        raw[(y*n+x)*3+j]=dark?18:light?239:color[j]+(seed>>>26)-31
      }
    }
  }
  return (await sharp(raw,{raw:{width:n,height:n,channels:3}}).jpeg({quality:92}).toBuffer()).toString('base64')
}

// Exercise the server's parsing and serialization only. Do not construct a
// live Service, consult its key reader or call Service.run. Reject sockets.
const python=String.raw`
import json,sys
from types import SimpleNamespace
def offline(event,args):
    if event.startswith("socket."):
        raise RuntimeError("network forbidden")
sys.addaudithook(offline)
from server import composition,plates,service,folio
from server.composition import Compose
data=json.load(sys.stdin)
body=data["body"].encode()
assert len(body)<=65536
mock=data["mock"]
limit=0
if data["sheet"]:
    req=plates.Plates.model_validate_json(body)
    spec=req.payload()
    assert len(spec["prompt"].encode())+256 <= plates.INPUT_LIMIT
    assert spec["n"]==1 and spec["output_format"]=="jpeg" and spec["size"]=="1024x1024"
    answer=plates.parse({"data":[{"b64_json":mock}]})
else:
    req=Compose.model_validate_json(body)
    p=service.payload(req,service.OPENAI)
    limit=folio.input_ceiling(p)
    assert limit<=service.COMPOSE_MAX_IN
    schema=p["text"]["format"]["schema"]
    if req.phase=="plan":
        assert isinstance(p["input"],str)
        keys=schema["properties"]["sketches"]["items"]["required"]
        assert "beat" in keys and "asset" in keys
        answer=composition.parse(req,json.dumps(mock))
    elif req.showcase:
        key="art"+str(req.galleryIndex+1)
        assert req.vision and req.artContact and folio.allowed_image(req)==key
        assert "picture" in schema["required"] and "print" not in schema["properties"]
        assert set(mock)==set(schema["required"])
        assert len(p["input"])==1
        text,image=p["input"][0]["content"]
        assert image=={"type":"input_image","detail":"low","image_url":req.artContact}
        assert "base64" not in text["text"]
        brief=json.loads(text["text"])
        sketch=req.outline.sketches[req.galleryIndex]
        assert brief["firstMove"]==sketch.beat
        assert brief["entry"] == sketch.entry
        assert "crops" in brief
        choices=schema["properties"]["picture"]["properties"]["box"]["enum"]
        assert choices==brief["crops"]
        mock["picture"]["box"]=choices[-1]
        assert brief["artwork"]=={"scene":sketch.art,"dominantColors":req.projectPalette}
        answer=composition.parse(req,json.dumps(mock))
        blocks=answer["design"]["variants"][0]["pages"][0]["blocks"]
        assert [b["plane"]["photo"] for b in blocks if b["plane"].get("photo")]==[key]
        assert "base64" not in json.dumps(answer)
    else:
        assert req.artContact is None and not req.vision and req.projectPalette is None
        assert isinstance(p["input"],str) and "base64" not in p["input"]
        answer={"design":mock}
stub=SimpleNamespace(budget=SimpleNamespace(status=lambda:{"remaining_krw":1000,"warning":False}))
result=service.Service._result(stub,req,service.OPENAI,answer)
print(json.dumps([limit,result]))
`
function backend(req,mock,isSheet=false){
  const run=spawnSync(process.env.UIPICK_TEST_PYTHON,['-B','-X','utf8','-c',python],{
    input:JSON.stringify({body:req.postData(),mock,sheet:isSheet}),encoding:'utf8',timeout:15000,maxBuffer:6*1024*1024
  })
  if(run.status!==0)throw Error('Python contract: '+String(run.stderr).slice(-410))
  const [limit,result]=JSON.parse(run.stdout)
  ceilings.push(limit)
  return result
}
const built=await build({stdin:{resolveDir:process.cwd(),contents:`
  import './src/main.tsx'
  import {visualRequest} from './src/composed/VisualRequest'
  window.folioBoundaryProbe=visualRequest
`},bundle:true,minify:true,write:false,outfile:'app.js',
  target:'chrome114',format:'iife',jsx:'automatic',define:{'process.env.NODE_ENV':'"production"'},
  loader:{'.woff2':'dataurl','.webp':'dataurl'}})
const part=ext=>built.outputFiles.find(f=>f.path.endsWith(ext)).text
const html='<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+
  '<link rel="icon" href="data:,"><style>'+part('.css')+'</style><body><div id="root"></div><script>'+
  part('.js').replace(/<\/script/gi,'<\\/script')+'</script></body>'
const origin='https://folio-test.invalid'
const names=['시작 화면','홈','채집','보관함',commissioned?'내 정보':'설정']
const home=names.indexOf('홈')
const studies=Array.from({length:9},(_,i)=>'로컬 검증 '+(i+1))
const plan={
  name:'해안 관찰',directions:studies.slice(0,3),studies,bindings:'위치, 분류, 기록',
  screens:names.map(name=>({name,goal:name+' 열기'})),
  tabs:['홈','채집','보관함'].map((label,i)=>({label,target:label,icon:['home','camera','bookmark'][i]})),
  sketches:studies.map((subject,i)=>({
    subject,...(commissioned?{entry:i%2?'채집':'보관함'}:{}),asset:'sea'+(i+1),beat:'검증용 관찰 기록 '+(i+1),art:'채집 장면 '+(i+1),snapshot:'저장 대기',
    focus:[16+i%3*110,24+Math.floor(i/3)*164,104,90],typeBox:[14,120,16],
    bar:[0,60,0,0,0,0,0],display:[2,2,2]
  }))
}
function providerHome(i){
  const sketch=plan.sketches[i]
  const [x,y,w]=sketch.focus
  const layer=(box,label,to='')=>({box,fill:to?'#214970':'none',radius:8,stroke:'none',label,
    size:14,color:to?'#ffffff':'#152840',weight:500,align:'c',icon:'',to,paths:[]})
  return {title:sketch.subject,reason:sketch.beat,bg:'#ffffff',ink:'#152840',accent:'#214970',height:540,
    menu:{side:'B',frame:[60,0,0,0],type:[13,22,3,600],fill:'none',stroke:'none',active:'none',
      ink:'#293044',selected:'#162535',glyphs:plan.tabs.map(()=>''),keys:plan.tabs.map((_,j)=>{
        const step=Math.floor(360/plan.tabs.length)
        return [step*j,step,0,0,2]
      })},
    picture:{box:sketch.focus,label:'사진 '+(i+1),radius:8,shade:[0,0],to:''},
    layers:[layer([x,y+94,w,23],'기록 '+(i+1)),layer([x,y+120,w,44],'열기','채집'),layer([12,510,334,20],'총 9개 기록')]}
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
// Compare crops after the same full-resolution decode. libjpeg's 1/8
// shrink-in-decoder uses different block alignment at 224 and 300+ pixels.
const reduce=image=>image.resize(32,32,{fit:'fill',fastShrinkOnLoad:false}).removeAlpha().raw().toBuffer()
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
  assert.ok(!meta.icc&&!meta.exif&&!meta.xmp)
  const rgb=await reduce(img)
  if(commissioned){
    assert.ok(Array.isArray(body.projectPalette)&&body.projectPalette.length===3)
    const palette=body.projectPalette.map(c=>[...Buffer.from(c.slice(1),'hex')])
    const near=(a,b,tolerance)=>a.length===3&&a.every((n,j)=>Math.abs(n-b[j])<=tolerance)
    assert.ok(near(palette[0],[18,18,18],20)&&near(palette[1],[239,239,239],20),'palette values')
    assert.ok(near(palette[2],colors[i],18),'palette from wrong cell')
    const pixel=(x,y)=>[...rgb.subarray((y*32+x)*3,(y*32+x)*3+3)]
    assert.ok(near(pixel(8,8),[18,18,18],10)&&near(pixel(24,24),[239,239,239],10),'patch orientation')
    for(const x of [0,16,31])for(const y of [0,16,31])
      assert.ok(near(pixel(x,y),colors[i],26),'wrong cell or visible seam')
    return
  }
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
  const traffic=[],interrupted=new Set()
  let holding
  const page=await ctx.newPage()
  page.setDefaultTimeout(process.env.UIPICK_TEST_PYTHON?35000:12000)
  page.on('pageerror',err=>failures.push(err.name))
  await ctx.routeWebSocket('**/*',socket=>{failures.push('WebSocket');socket.close()})
  await page.route('**/*',async route=>{
    const req=route.request(),url=new URL(req.url())
    const reject=reason=>{failures.push(reason);return route.abort()}
    if(url.origin!==origin||url.search)return reject('unrecognized origin or query')
    if(req.method()==='GET'&&url.pathname==='/')return route.fulfill({contentType:'text/html',body:html})
    if(req.method()==='GET'&&url.pathname==='/api/status')return route.fulfill({json:{
      token:'fake',model,available:true,compose:true,compose_max_krw:10,detail_max_krw:10,remaining_krw:1000,
      staged:true,independent:true,adaptive:true,explore:true,homeFirst:true,freeCanvas:true,vision:true,
      plates:true,plates_max_krw:77,printArt:true
    }})
    if(req.method()!=='POST')return reject('unexpected route '+url.pathname)
    bytes.push(req.postDataBuffer()?.length??0)
    if(req.headers()['x-ui-pick']!=='fake'||Buffer.byteLength(req.postData())>65536)return reject('bad request')
    const body=req.postDataJSON()
    if(url.pathname==='/api/session/finish'){
      sessions.push(body)
      return route.fulfill({json:{ok:true}})
    }
    if(commissioned&&url.pathname==='/api/plates'){
      if(plates.length||renders.length||plans.length!==1)return reject('unexpected commissioning order')
      plates.push(body)
      try{return route.fulfill({json:backend(req,await sheet(),true)})}
      catch(e){return reject(e.message)}
    }
    if(url.pathname!=='/api/compose')return reject('unexpected route '+url.pathname)
    const respond=design=>route.fulfill({json:{mode:'ai',source:'ai',model,design,remaining_krw:1000}})
    if(body.phase==='plan'){
      plans.push(body)
      if(!commissioned)return respond(plan)
      try{
        const {directions,studies:original,...mock}=plan
        const json=backend(req,mock)
        Object.assign(plan,json.design)
        studies.splice(0,studies.length,...plan.studies)
        names.splice(0,names.length,...plan.screens.map(s=>s.name))
        return route.fulfill({json})
      }catch(e){return reject(e.message)}
    }
    if(body.phase!=='render'||!plan.sketches[body.galleryIndex]||renders.length>14)return reject('unexpected render')
    const isHome=body.offset===home
    traffic.push([body.galleryIndex,body.offset,body.batch])
    if(resume){
      if(traffic.length>16||body.repair)return reject('unexpected extra render')
      // Pause an actual in-flight POST. It must not be attempted again on
      // re-entry until the user explicitly asks for the two unfinished slots.
      if(isHome&&traffic.length===8){
        holding=route
        return
      }
      if(!isHome&&body.offset===2&&!interrupted.has(body.galleryIndex)){
        interrupted.add(body.galleryIndex)
        return body.galleryIndex===selected?
          route.fulfill({status:503,json:{message:'Unavailable'}}):
          route.fulfill({status:200,json:{source:'rules',mode:'rules',error:'schema'}})
      }
      if(!isHome&&body.galleryIndex===other){
        const answer=render(body)
        answer.variants[0].pages[0].blocks[0].label='다른 홈의 시작 화면'
        return respond(answer)
      }
    }
    let res
    if(commissioned){
      try{res=backend(req,isHome?providerHome(body.galleryIndex):render(body))}
      catch(e){return reject(e.message)}
    }else if(process.env.UIPICK_TEST_PYTHON&&body.artContact){
      // Send the original request across the actual Pydantic and Responses boundary,
      // without network or credentials. A mock-only test misses JPEG encoder metadata.
      const run=spawnSync(process.env.UIPICK_TEST_PYTHON,['-B','-X','utf8','-c',[
        'import sys',
        'from server.composition import Compose',
        'from server.service import OPENAI,payload',
        'from server.folio import input_ceiling',
        'req=Compose.model_validate_json(sys.stdin.buffer.read())',
        'p=payload(req,OPENAI)',
        "assert p['input'][0]['content'][1]['image_url']==req.artContact",
        'assert input_ceiling(p)<=36000'
      ].join('\n')],{input:req.postData(),encoding:'utf8',timeout:15000})
      if(run.status!==0)return reject('backend rejected Chrome preview '+String(run.stderr).slice(0,450))
    }
    renders.push(body)
    if(isHome&&skipped.has(body.galleryIndex)){
      return route.fulfill({status:200,json:{source:'rules',mode:'rules',error:'missing_layout',
        fallback_reason:'missing_layout',design:null,remaining_krw:1000}})
    }
    if(res)return route.fulfill({json:res})
    return respond(render(body))
  })
  const button=name=>page.getByRole('button',{name,exact:true})
  try{
    await page.goto(origin)
    await page.getByText(/팀 서버를 거쳐/).first().waitFor()
    const brief=page.locator('.ip-write textarea')
    // The device composes covered requests itself; this one names no feature it knows, so AI designs it.
    await brief.fill('해변에서 주운 물건을 안내하는 앱을 만들어 줘. 흰 배경에 어두운 남색 글씨를 사용해 줘.')
    await button('디자인 시작').click()
    const delegate=page.getByRole('button',{name:/^(없어요, AI에 맡길게요|AI에게 맡기기)$/})
    if(await delegate.isVisible())await delegate.click()
    await button('홈 시안 만들기').waitFor()
    assert.equal(plans.length,1)
    assert.ok(plans[0].vision&&plans[0].freeCanvas&&plans[0].homeFirst)
    assert.ok(!('artContact' in plans[0])&&!JSON.stringify(plans[0]).includes('base64'))
    assert.equal(renders.length,0)
    const nine=page.getByRole('group',{name:'받아볼 시안 수'}).getByRole('button',{name:'9개'})
    if(!resume){
      await nine.click()
      assert.equal(await nine.getAttribute('aria-pressed'),'true')
    }
    assert.equal(await page.locator('.project-commission input').isChecked(),false)
    if(commissioned)await page.locator('.project-commission input').check()
    await button('홈 시안 만들기').click()
    const grid=page.locator('.cg-grid')
    const pick=grid.getByRole('button',{name:'이 홈으로 만들기',exact:true})
    if(resume){
      const more=async()=>{
        await button('홈 시안 더 만들기').click()
        assert.equal(await page.getByLabel('추가 시안 수').inputValue(),'3')
        await button('추가 제작').click()
      }
      const check=async count=>{
        const expected=shown.filter(i=>i<count)
        await pick.nth(expected.length-1).waitFor()
        assert.deepEqual(await grid.locator('.cg-name strong').allTextContents(),expected.map(i=>studies[i]))
        assert.equal(traffic.length,count)
        return expected.length
      }
      await check(3)
      await more()
      await button('홈 시안 더 만들기').waitFor()
      const first=await check(6)
      await button('기획으로 돌아가기').click()
      await button('완성된 홈 '+first+'개 보기').click()
      await check(6)
      await grid.getByRole('button',{name:'직접 체험',exact:true}).last().click()
      await button('전체 시안').click()
      await check(6)
      const eighth=page.waitForRequest(r=>r.url()===origin+'/api/compose'&&r.postDataJSON().galleryIndex===7)
      await more()
      await eighth
      await button('멈추기').click()
      await page.getByText(/제작을 멈췄어요/).waitFor()
      await holding.abort()
      await page.locator('dialog > header button[aria-label="닫기"]').click()
      await button('완성된 홈 '+(first+1)+'개 보기').click()
      await page.getByText('남은 시안 2개',{exact:true}).waitFor()
      assert.equal(traffic.length,8)
      await button('이어서 제작').click()
    }
    await pick.nth(shown.length-1).waitFor()
    assert.equal(plates.length,Number(commissioned))
    if(commissioned){
      assert.deepEqual(plates[0],{consent:true,project_id:plans[0].project_id,subjects:plan.sketches.map(s=>s.art)})
      assert.equal(ceilings.length,11)
    }
    assert.equal(renders.length,9)
    assert.deepEqual(await grid.locator('.cg-name strong').allTextContents(),shown.map(i=>studies[i]))
    assert.deepEqual(await grid.locator('.cg-name strong').evaluateAll(els=>els.map(e=>Number(e.dataset.order))),
      shown.map(i=>i+1))
    if(skipped.size)await page.getByText(/2·6번은 완성하지 못해/).waitFor()
    const group=commissioned?'art':'sea'
    const artImages=grid.locator('.canvas-layer [data-plate="'+group+'"]')
    assert.equal(await artImages.count(),shown.length)
    const originals=commissioned?await artImages.evaluateAll(els=>els.map(e=>e.src)):[]
    // Exercise the exact 64 KiB limit without triggering another request.
    // Reuse a real intercepted body's non-image fields and add multibyte text.
    const boundary=await page.evaluate(async ({first,src})=>{
      const {vision,artContact,...base}=first
      const bytes=s=>new TextEncoder().encode(s).length
      const cells=src?Array.from({length:9},(_,i)=>({image:i===0?src:''})):undefined
      const make=text=>window.folioBoundaryProbe({...base,text},true,base.outline,0,cells)
      const room=65536-bytes(await make(base.text))
      const text=base.text+'한'.repeat(Math.floor(room/3))+'x'.repeat(room%3)
      const full=await make(text),over=await make(text+'x')
      const exact=JSON.parse(full)
      return [bytes(full),exact.vision,exact.artContact===artContact,over===JSON.stringify({...base,text:text+'x'})]
    },{first:renders[0],src:originals[0]})
    assert.deepEqual(boundary,[65536,true,true,true])
    for(const [i,body] of renders.entries()){
      assert.deepEqual([body.galleryIndex,body.direction,body.offset,body.batch,!!body.explore],[i,i%3,home,1,i>=3])
      assert.ok(body.homeFirst&&body.consent&&!body.repair&&!!body.projectPalette===commissioned)
      assert.deepEqual(body.outline,plan)
      await checkContact(body,i)
      if(commissioned&&!skipped.has(i)){
        const src=originals[shown.indexOf(i)]
        assert.ok(src!==body.artContact&&src.startsWith('data:image/jpeg;base64,')&&src.length<=45000)
        const tile=sharp(Buffer.from(src.split(',')[1],'base64'))
        const meta=await tile.metadata()
        assert.ok(meta.width===meta.height&&meta.width>224&&meta.width<=352)
        const rgb=await reduce(tile)
        const copy=await reduce(sharp(Buffer.from(body.artContact.split(',')[1],'base64')))
        const error=copy.reduce((s,v,k)=>s+Math.abs(v-rgb[k]),0)/copy.length
        assert.ok(error<5,'wrong artwork in home '+(i+1)+', MAE '+error.toFixed(2))
      }
    }
    if(resume){
      assert.deepEqual(traffic.map(t=>t[0]),[0,1,2,3,4,5,6,7,7,8])
      for(const index of [selected,other]){
        await pick.nth(shown.indexOf(index)).click()
        await button('다른 홈 선택').waitFor()
        await page.locator('.home-studio [role=alert]').waitFor()
        await button('다른 홈 선택').click()
        await pick.nth(shown.length-1).waitFor()
      }
      assert.deepEqual(traffic.slice(10),[[selected,0,1],[selected,2,2],[other,0,1],[other,2,2]])
    }
    await pick.nth(shown.indexOf(selected)).click()
    const edit=page.locator('.ph-edit').first()
    await edit.waitFor()
    const rest=renders.slice(9)
    if(resume)assert.deepEqual(traffic.slice(14),[[selected,2,2],[selected,4,1]])
    assert.deepEqual(rest.map(b=>[b.offset,b.batch]),[[0,1],[2,2],[4,1]])
    for(const b of rest){
      assert.equal(b.galleryIndex,selected)
      assert.equal(b.direction,selected%3)
      assert.ok(b.continuity.includes(studies[selected]))
      assert.ok(!('vision' in b)&&!('artContact' in b)&&!b.projectPalette&&!JSON.stringify(b).includes('base64'))
    }
    await page.waitForFunction(()=>JSON.parse(localStorage.getItem('uipick.v1.projects')||'[]')[0]?.composed)
    const saved=await page.evaluate(({expected,contact})=>{
      const p=JSON.parse(localStorage.getItem('uipick.v1.projects'))[0]
      const v=p.composed.design.variants[p.composed.index]
      const layer=v.pages.find(s=>s.name==='홈').blocks.find(b=>b.plane?.photo).plane
      return {names:v.pages.map(s=>s.name),title:v.title,photo:layer.photo,wrong:v.pages[0].blocks[0].label==='다른 홈의 시작 화면',
        expected:layer.artwork===expected,containsPreview:JSON.stringify(p).includes(contact)}
    },{expected:originals[shown.indexOf(selected)],contact:renders[selected].artContact})
    assert.deepEqual(saved,{names,title:studies[selected],photo:group+'8',wrong:false,expected:true,containsPreview:false})
    // Editing the selected layer is local. No thumbnail should be sent again.
    const photo=edit.locator('.ph-el').filter({has:page.locator('[data-plate="'+group+'"]')}).first()
    await photo.click()
    const picker=page.locator('.plate-picker').first()
    await picker.locator('summary').click()
    if(!commissioned)assert.equal(await picker.getByRole('button',{name:'수집함',exact:true}).getAttribute('aria-pressed'),'true')
    await picker.getByRole('button',{name:'축구공',exact:true}).click()
    await edit.locator('.canvas-layer [data-plate="sport"]').waitFor()
    await page.waitForFunction(()=>{
      const p=JSON.parse(localStorage.getItem('uipick.v1.projects')||'[]')[0]
      return p?.screens.find(s=>s.name==='홈')?.elements.some(e=>e.block?.plane?.photo==='sport5')
    })
    assert.equal(renders.length,12)
    assert.equal(plans.length,1)
    assert.ok(Math.max(...bytes)<=65536)
    if(commissioned)assert.equal(ceilings.length,14)
    assert.deepEqual(sessions,[{project_id:plans[0].project_id,completed:true}])
    assert.deepEqual(failures,[])
    console.log('PASS offline folio: 3 HomeStudio + 6 Explore, nine matching JPEGs, no previews on follow-ups, editable layer',
      {commissioned,resume,shown:shown.length,maxRequestBytes:Math.max(...bytes),maxCeiling:ceilings.length?Math.max(...ceilings):undefined})
  }catch(error){
    console.error('Mock flow',plans.length,renders.map(r=>[r.galleryIndex,r.offset,r.batch]),failures)
    throw error
  }
}finally{await browser.close()}
