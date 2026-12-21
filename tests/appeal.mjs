import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {chromium} from 'playwright'

// Only serve in-memory HTML, fonts and mock API responses. No live server or credentials.
const buildResult=await build({entryPoints:['src/main.tsx'],bundle:true,write:false,minify:true,
  target:'chrome114',format:'iife',outfile:'app.js',jsx:'automatic',loader:{'.woff2':'empty','.webp':'empty'}})
const bundle=suffix=>buildResult.outputFiles.find(f=>f.path.endsWith(suffix)).text
const html='<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+
  '<style>'+bundle('.css')+'</style><body><div id="root"></div><script>'+bundle('.js').replace(/<\/script/gi,'<\\/script')+'</script></body>'
const origin='http://127.0.0.1:19192'
const designs=[
  {title:'해질녘 작업실',bg:'#FFF0DC',ink:'#371C11',accent:'#C54209',round:26,nav:'tabs',
   items:['0|date|녹음 날짜|key=day','0|check|감상 완료|key=done']},
  {title:'심야 음반점',bg:'#101937',ink:'#F4F7FF',accent:'#7AACFF',round:2,nav:'rail',
   items:['0|grid||cols=2','1|text|빗소리|size=18','1|text|새벽 종소리|size=18']},
  {title:'산책 수첩',bg:'#FAFAF9',ink:'#21352F',accent:'#52665A',round:12,nav:'bar',
   items:['0|col||gap=12','1|input|제목|key=title','1|button|녹음 시작|target=녹음']}
]
const words={
  '밝은 바탕':'light','어두운 바탕':'dark','선명한 색':'vivid','절제한 색':'muted',
  '따뜻한 색감':'warm','차분한 푸른 색감':'cool','뚜렷한 명암':'bold','부드러운 톤':'soft',
  '풍부한 정보':'rich','여유로운 화면':'quiet','그림 중심':'graphic','활자 중심':'words',
  '둥근 모서리':'round','각진 윤곽':'square',
  '좌우 균형':'balanced','비대칭 구도':'asymmetric','한곳에 모은 색':'spot','넓게 펼친 색':'wash',
  '위쪽에 모인 디테일':'top','아래쪽에 모인 디테일':'bottom',
  '나란히 배치':'columns','세로로 배치':'stacked',
  '넓은 영역':'wide','작게 나눈 영역':'compact',
  '큰 제목':'display','작은 제목':'modest',
  '두꺼운 글자':'heavy','가는 글자':'fine',
  '크기 차이가 큰 글자':'scale','고른 글자 크기':'steady',
  '가운데 정렬':'center','왼쪽 정렬':'start',
  '넓은 버튼':'stretch','작은 버튼':'fit',
  '둥근 버튼':'pill','각진 버튼':'boxy',
  '채운 버튼':'filled','가벼운 버튼':'outline',
  '굵은 아이콘':'thick','가는 아이콘':'slim',
  '면 아이콘':'solid','선 아이콘':'line',
  '글자가 있는 메뉴':'caption','아이콘 메뉴':'symbol',
  '떠 있는 메뉴':'float','화면에 붙은 메뉴':'flush'
}

function makeDesign(plan,{direction,offset,batch}){
  const {items,...style}=designs[direction]
  const pages=plan.screens.slice(offset,offset+batch).map(({name})=>({name,blocks:[{
    kind:'layout',span:'full',label:style.title+' '+name,
    items:['0|text|'+name+'|size='+(direction===1?31:20),...items,'0|button|이동|target='+(name==='홈'?'녹음':'홈')]
  }]}))
  return {name:plan.name,variants:[{...style,font:'sans',reason:style.title+'에서 시작',pages}]}
}

function checkPayload(requests,expected){
  assert.ok(requests.length)
  for(const body of requests){
    if(expected)assert.deepEqual(body.tasteHints,expected)
    else assert.equal('tasteHints' in body,false)
    assert.doesNotMatch(JSON.stringify(body),/data:image|base64|"(?:weights|pixels|features|profile|snapshot|imageData|preference|image)"\s*:/i)
    const keys=['text','project_id','consent','detailed','phase','homeFirst','surface','tasteHints']
    if(body.phase==='render'){
      keys.push('adaptive','outline','offset','batch','direction','avoid','continuity','explore')
      if('galleryIndex' in body){
        assert.ok(Number.isSafeInteger(body.galleryIndex)&&body.galleryIndex>=0)
        keys.push('galleryIndex')
      }
    }
    assert.deepEqual(Object.keys(body).filter(k=>!keys.includes(k)),[])
  }
}

async function run(browser,width,surface){
  const web=surface==='web',mobile=width<600
  const page=await browser.newPage({viewport:{width,height:mobile?844:920},hasTouch:mobile,isMobile:mobile,
    serviceWorkers:'block',reducedMotion:'reduce'})
  page.setDefaultTimeout(9500)
  const plan={name:'소리숲',bindings:'제목, 날짜, 녹음',directions:designs.map(d=>d.title),
    screens:['시작 화면','홈','녹음','보관함'].slice(web?1:0).map(name=>({name,goal:name+' 열기'}))}
  const requests=[],errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.route('**/*',route=>{
    const req=route.request(),url=new URL(req.url())
    if(url.origin===origin&&url.pathname==='/api/session/finish'){
      if(Object.keys(req.postDataJSON()).sort().join(',')!=='completed,project_id')errors.push('unexpected session payload')
      return route.fulfill({json:{ok:true}})
    }
    if(req.method()!=='GET'&&(url.origin!==origin||url.pathname!=='/api/compose'))errors.push('unexpected write')
    if(url.origin!==origin)return route.abort()
    if(url.pathname==='/')return route.fulfill({contentType:'text/html',body:html})
    if(url.pathname==='/api/status')return route.fulfill({json:{taste:true,available:true,staged:true,
      independent:true,adaptive:true,explore:true,homeFirst:true,token:'test-only',model:'mock',compose:true,
      compose_max_krw:1,detail_max_krw:10,remaining_krw:1000}})
    if(url.pathname!=='/api/compose')return route.abort()
    const body=req.postDataJSON()
    requests.push(body)
    if(body.phase!=='plan'&&(body.phase!=='render'||!designs[body.direction]||!plan.screens[body.offset])){
      errors.push('unexpected mock request')
      return route.fulfill({status:400,json:{error:'auth'}})
    }
    const design=body.phase==='plan'?plan:makeDesign(plan,body)
    if(body.explore){
      const variant=design.variants[0]
      variant.title='새벽 우체국'
      variant.pages[0].blocks[0].items=['0|text|담아 둔 소리|size=22','0|time|다시 듣기|key=when','0|button|담기|target=녹음']
    }
    return route.fulfill({json:{design,mode:'ai',source:'ai',remaining_krw:1000}})
  })
  const key='uipick.visual-preferences.v1.'
  const stored=(s=surface)=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key+s)
  const button=(name,root=page)=>root.getByRole('button',{name,exact:true})
  const click=locator=>mobile?locator.tap():locator.click()
  const options=page.locator('.cg-option')
  const toggle=page.locator('.ap-control summary')
  const consent=page.locator('.ap-body input[type=checkbox]')
  const hearts=options.locator('.ap-heart')
  const badge=i=>options.nth(i).locator('.cg-name em')
  const tags=async()=>(await page.locator('.ap-tags span').allTextContents()).map(v=>words[v])
  async function gallery(hints){
    const start=requests.length
    if(start)await page.reload()
    else await page.goto(origin)
    await page.locator('.ip-write textarea').fill('산책하며 들은 소리를 녹음하고 날짜별 보관함에서 다시 듣는 '+(web?'웹사이트':'앱')+'를 만들어 줘.')
    await click(button('디자인 시작'))
    if(await button('없어요, AI에 맡길게요').isVisible())await click(button('없어요, AI에 맡길게요'))
    await click(button('홈 시안 만들기'))
    await page.locator('.cg-option .ap-heart:enabled').nth(2).waitFor()
    assert.deepEqual(await options.locator('.cg-name strong').allTextContents(),designs.map(d=>d.title))
    assert.deepEqual(requests.slice(start).map(r=>r.phase),['plan','render','render','render'])
    assert.ok(requests.slice(start).every(r=>r.surface===surface))
    checkPayload(requests.slice(start),hints)
  }
  async function vote(i){
    await click(hearts.nth(i))
    assert.equal(await hearts.nth(i).getAttribute('aria-pressed'),'true')
    assert.equal(await hearts.evaluateAll(nodes=>nodes.filter(n=>n.getAttribute('aria-pressed')==='true').length),1)
    assert.equal(await badge(i).textContent(),'내가 고른 시안')
    const p=await stored()
    assert.deepEqual(Object.keys(p).sort(),['count','share','weights'])
    assert.ok(p.weights.length>=68 && p.weights.every(Number.isFinite))
    assert.equal(p.count,1)
    assert.equal(await stored(web?'app':'web'),null)
    return p
  }
  async function explore(hints){
    const start=requests.length
    await click(button('홈 시안 더 만들기'))
    await page.getByLabel('추가 시안 수').fill('1')
    await click(button('추가 제작'))
    await page.locator('.cg-option .ap-heart:enabled').nth(3).waitFor()
    assert.equal(await options.nth(3).locator('.cg-name strong').textContent(),'새벽 우체국')
    assert.equal(requests.length,start+1)
    assert.equal(requests[start].explore,true)
    checkPayload(requests.slice(start),hints)
  }
  try{
    await gallery()
    const first=await vote(0)
    const changed=await vote(1)
    assert.notDeepEqual(first.weights,changed.weights)
    assert.equal(changed.share,false)
    const chips=options.locator('.ap-why button')
    assert.deepEqual(await chips.allTextContents(),['전체','구성','글자','버튼','아이콘/메뉴','색감'])
    await click(chips.nth(2))
    const type=await stored()
    assert.equal(type.count,1)
    assert.equal(type.weights.length,web?91:162)
    assert.ok(type.weights.some(v=>v!==0))
    assert.ok(type.weights.every((v,i)=>!v||i>=12&&i<=15))
    await click(chips.nth(5))
    const focused=await stored()
    assert.equal(focused.count,1)
    assert.ok(focused.weights.some(v=>v!==0))
    assert.ok(focused.weights.every((v,i)=>!v||[0,1,2,3,8].includes(i)))
    await click(chips.nth(0))
    assert.deepEqual(await stored(),changed)
    await click(hearts.nth(1))
    assert.equal(await stored(),null)
    assert.equal(await hearts.nth(1).getAttribute('aria-pressed'),'false')
    const saved=await vote(1)
    assert.deepEqual(saved,changed)
    assert.equal(requests.length,4,'a vote must not make a request')

    // An existing preference must stay private through planning and rendering.
    await gallery()
    assert.deepEqual(await stored(),saved)
    assert.equal(await badge(1).textContent(),'내 취향 추천')
    await click(toggle)
    assert.equal(await consent.isChecked(),false)
    const expected=await tags()
    assert.ok(expected.length>0 && expected.length<=3 && expected.every(Boolean))
    await click(consent)
    assert.equal((await stored()).share,true)
    assert.equal(requests.length,8,'checking consent must not start generation')
    await explore(expected)
    await gallery(expected)
    await click(toggle)
    assert.equal(await consent.isChecked(),true)
    await click(button('이 취향 초기화'))
    assert.equal(await stored(),null)
    assert.equal(await consent.count(),0)
    await click(button('초기화 취소'))
    assert.deepEqual(await stored(),{...saved,share:true})
    await click(consent)
    assert.equal((await stored()).share,false)
    await explore()
    await click(button('이 취향 초기화'))
    await gallery()
    assert.equal(await stored(),null)
    assert.equal(await toggle.locator('span').count(),0)
    await vote(0)

    // A heart is not the user's actual choice of a project. Try and apply a different design.
    const selected=mobile?2:1,style=designs[selected]
    await click(button(style.title+' 크게 보기'))
    await page.locator('.cg-try').waitFor()
    assert.equal(await page.locator('.cg-try .cg-name strong').textContent(),style.title)
    await click(button('전체 시안'))
    await page.locator('.cg-option .ap-heart:enabled').nth(2).waitFor()
    assert.equal(await badge(0).textContent(),'내가 고른 시안')
    const before=requests.length
    await click(button('이 홈으로 만들기',options.nth(selected)))
    await page.locator(web?'.wb-editor':'.ph-edit').first().waitFor()
    await page.waitForFunction(()=>JSON.parse(localStorage.getItem('uipick.v1.projects')||'[]')[0]?.composed)
    const project=await page.evaluate(()=>JSON.parse(localStorage.getItem('uipick.v1.projects'))[0])
    const result=project.composed.design.variants[project.composed.index]
    assert.equal(result.title,style.title)
    assert.equal(result.accent,style.accent)
    assert.deepEqual(result.pages.map(p=>p.name),plan.screens.map(s=>s.name))
    checkPayload(requests.slice(before))
    assert.ok(requests.slice(before).every(b=>b.direction===selected && b.continuity.includes(style.title)))
    assert.deepEqual(errors,[])
    console.log('PASS visual preferences',surface,width,expected,style.title)
  }catch(e){
    console.error({width,surface,errors,calls:requests.length,status:await page.locator('.ap-control').allTextContents(),
      dialog:(await page.locator('[role=dialog],dialog').allTextContents()).join(' ').slice(-600)})
    throw e
  }finally{await page.close()}
}

const browser=await chromium.launch({channel:'chrome'})
try{
  for(const width of [1440,390])for(const surface of ['app','web'])await run(browser,width,surface)
}finally{await browser.close()}
