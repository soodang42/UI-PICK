import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'

const html=pathToFileURL(process.argv[2]||'dist/index.html').href
const browser=await chromium.launch({channel:'chrome',headless:true})
const errors=[]
await mkdir('evidence',{recursive:true})

async function compare(width,height,booking=false){
  const mobile=width<600
  const ctx=await browser.newContext({viewport:{width,height},deviceScaleFactor:1,isMobile:mobile,hasTouch:mobile,offline:true,locale:'ko-KR'})
  const page=await ctx.newPage()
  page.setDefaultTimeout(6400)
  page.on('pageerror',err=>errors.push(width+' page error '+err.message))
  page.on('console',msg=>{if(msg.type()==='error')errors.push(width+' console error '+msg.text().slice(0,300))})
  page.on('request',req=>{if(/^https?:/.test(req.url()))errors.push('unexpected request '+req.url())})
  const tap=loc=>mobile?loc.tap():loc.click()
  const dialog=page.locator('dialog:has(.du-root)')
  const select=id=>dialog.locator('.du-screen select').selectOption(id)
  const tool=label=>dialog.locator('.du-tools').getByRole('button',{name:label,exact:true})
  const phone=os=>dialog.locator('.du-device[data-os="'+os+'"] .ph-frame')
  const choose=os=>tap(dialog.locator('.du-switch').getByRole('button',{name:os,exact:true}))
  const ios=phone('iOS'),android=phone('Android')
  const nav=page.locator('.fl-board .ip-compare')
  const snapshot=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('uipick.v1.projects'))[0])
  const states=async(a,b=a)=>{
    await dialog.locator('.du-device[data-os=iOS] .ph-frame[data-screen="'+a+'"]').waitFor({state:'attached'})
    await dialog.locator('.du-device[data-os=Android] .ph-frame[data-screen="'+b+'"]').waitFor({state:'attached'})
  }
  async function geometry(){
    const layout=await dialog.evaluate(async d=>{
      await document.fonts.ready
      await Promise.all(Array.from(d.querySelectorAll('img')).map(i=>i.decode()))
      await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
      const visible=[...d.querySelectorAll('.du-phone .ph-frame')].filter(n=>n.offsetWidth)
      const stage=d.querySelector('.du-stage').getBoundingClientRect()
      const body=document.documentElement
      return {
        overflow:Math.max(...[d,body,d.querySelector('.du-actions'),d.querySelector('.du-tools')].map(el=>el.scrollWidth-el.clientWidth)),
        count:visible.length,
        cut:visible.some(el=>{
          const r=el.getBoundingClientRect()
          return r.left<stage.left||r.right>stage.right||r.top<stage.top||r.bottom>stage.bottom
        })
      }
    })
    assert.equal(layout.count,mobile?1:2)
    assert.ok(layout.overflow<=1,JSON.stringify(layout))
    assert.equal(layout.cut,false)
  }
  try{
    await page.goto(html)
    assert.equal(await page.evaluate(()=>navigator.onLine),false)
    assert.equal(new URL(page.url()).protocol,'file:')
    await page.getByLabel('서비스 아이디어',{exact:true}).fill(booking?'반려동물 미용실 예약 앱':'포토카드 교환 채팅 앱')
    assert.equal(await page.getByLabel('사용할 휴대폰').inputValue(),'both')
    await tap(page.getByRole('button',{name:'디자인 시작',exact:true}))
    await tap(page.locator('.fl-board .fl-more-tools'))
    await nav.waitFor()
    const before=await snapshot()
    assert.deepEqual(before.targets,['iOS','Android'])
    await tap(nav)
    await dialog.waitFor()
    assert.equal(await dialog.locator('.du-link').getAttribute('aria-pressed'),'true')
    assert.equal(await android.evaluate(n=>n.classList.contains('ph-android')),true)
    assert.equal(await ios.evaluate(n=>n.classList.contains('ph-android')),false)
    assert.match(await dialog.locator('.du-caption').innerText(),/네이티브 빌드/)
    if(booking){
      await select('app-schedule')
      await states('app-schedule')
      await tap(ios.locator('.bx-times button').getByText('16:30',{exact:true}))
      assert.equal(await android.locator('.bx-times [aria-pressed=true]').innerText(),'16:30')
      await tap(android.locator('.bx-calendar button[aria-pressed=false]').first())
      const day=await android.locator('.bx-calendar [aria-pressed=true]').getAttribute('aria-label')
      assert.equal(await ios.locator('.bx-calendar [aria-pressed=true]').getAttribute('aria-label'),day)
      await select('home')
      await states('home')
      for(const f of [ios,android])assert.match(await f.innerText(),/16:30/)
      await tap(tool('초기화'))
      for(const f of [ios,android])assert.match(await f.innerText(),/14:00/)
      assert.deepEqual(await snapshot(),before)
      console.log('PASS dual booking data, reset and original project isolation')
      return
    }
    await select('app-cards')
    await states('app-cards')
    assert.equal(await ios.isVisible(),true)
    assert.equal(await android.isVisible(),!mobile)
    if(mobile){
      await choose('Android')
      assert.equal(await android.isVisible(),true)
      assert.equal(await ios.isVisible(),false)
    }
    await geometry()
    if(!mobile)await page.mouse.move(0,0)
    else await page.waitForTimeout(380) // Let Chrome's transient tap highlight fade.
    await page.screenshot({path:'evidence/dual'+(mobile?'-mobile':'')+'.png',animations:'disabled',caret:'hide'})
    if(mobile)await choose('iOS')
    await tap(ios.locator('.pcs-next'))
    for(const f of [ios,android])assert.equal(await f.locator('.pcs').getAttribute('data-selected'),'1')
    if(mobile)await choose('Android')
    await tap(android.locator('.pcs-fav'))
    for(const f of [ios,android])assert.equal(await f.locator('.pcs-fav').getAttribute('aria-pressed'),'true')
    await tap(android.locator('.pcs-main'))
    await states('app-carddetail')
    await tap(dialog.locator('.du-link'))
    await tap(android.locator('.pc-main'))
    await states('app-carddetail','app-offer')
    if(mobile)await choose('iOS')
    else await tap(dialog.locator('.du-device[data-os=iOS] .du-label button'))
    await tap(dialog.locator('.du-link'))
    await states('app-carddetail')
    await tap(tool('이전 화면'))
    await states('app-cards')
    await tap(tool('초기화'))
    for(const f of [ios,android]){
      assert.equal(await f.locator('.pcs').getAttribute('data-selected'),'0')
      assert.equal(await f.locator('.pcs-fav').getAttribute('aria-pressed'),'false')
    }
    await tap(tool('다음 화면'))
    await states('app-carddetail')
    await tap(tool('처음부터 체험'))
    await states(before.journey[0])
    if(before.journey[0]==='app-splash')await states(before.journey[1])
    await select('app-cards')
    await tap(ios.locator('.pcs-next'))
    assert.equal(await android.locator('.pcs').getAttribute('data-selected'),'1')
    await tap(dialog.getByRole('button',{name:'닫기',exact:true}).first())
    await dialog.waitFor({state:'detached'})
    assert.deepEqual(await snapshot(),before)
    assert.equal(await page.locator('.fl-board [data-page=app-cards] .pcs').getAttribute('data-selected'),'0')
    await tap(nav)
    await select('app-cards')
    assert.equal(await ios.locator('.pcs').getAttribute('data-selected'),'0')
    await select('app-chat')
    await states('app-chat')
    await tap(tool('이 화면 편집'))
    await page.locator('.editor .ed-center .ph-edit[data-screen=app-chat]').waitFor()
    assert.equal(await dialog.count(),0)
    console.log('PASS dual '+width+'×'+height+', private session, photo sharing, split navigation, restart, edit')
  }finally{await ctx.close()}
}

try{
  await compare(1440,900)
  await compare(390,844)
  await compare(1366,768,true)
  assert.deepEqual(errors,[])
}finally{
  if(errors.length)console.error(errors)
  await browser.close()
}
