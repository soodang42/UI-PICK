// Run with node tests/mobile-nine.mjs. Pass --pinned to replay the last
// snapshot in .local/mobile-nine without replacing it with a newer dist.
import assert from 'node:assert/strict'
import {copyFile,mkdir,writeFile} from 'node:fs/promises'
import {chromium} from 'playwright'
import {pottery as prompt} from './fixtures/mobile-fold.mjs'

const dir=new URL('../.local/mobile-nine/',import.meta.url)
const url=new URL('index.html',dir)
await mkdir(dir,{recursive:true})
if(!process.argv.includes('--pinned'))await copyFile(new URL('../dist/index.html',import.meta.url),url)

const edited='우리 가마의 소성 일지'
const project=()=>JSON.parse(localStorage.getItem('uipick.v1.projects')||'[]')[0]
const options={offline:true,serviceWorkers:'block',reducedMotion:'reduce',locale:'ko-KR',timezoneId:'Asia/Seoul'}
const problems=[]
const browser=await chromium.launch({channel:'chrome',headless:true})

async function isolated(settings,allowStudio=false){
  const page=await browser.newPage({...options,...settings})
  page.setDefaultTimeout(8000)
  page.on('pageerror',e=>problems.push(e.message.slice(0,180)))
  await page.route('**/*',r=>{
    if(allowStudio&&r.request().isNavigationRequest()&&r.request().url()===url.href)return r.continue()
    problems.push('Blocked unexpected '+r.request().resourceType()+' request')
    return r.abort()
  })
  return page
}

// Use textContent for the offscreen cards (the gallery uses content-visibility).
// Record the actual ordered block kinds, labels and dock, not just card numbers.
function signatures(cards){
  return cards.map(card=>{
    const frame=card.querySelector('.ph-frame')
    const title=card.querySelector('.cg-name strong').textContent.trim()
    const nav=frame.querySelector('.uip-dock')
    const blocks=Array.from(frame.querySelectorAll('.ph-scroll>.ph-el .co-block'),b=>b.dataset.kind)
    // Homes of the same kinds still differ in the shape they are drawn in.
    const shapes=Array.from(frame.querySelectorAll('.pt[data-form],.pt [data-form]'),e=>e.dataset.form)
    const cta=frame.querySelector('.co-cta')
    return {title,nav:frame.dataset.composed,dock:nav?.dataset.dock,
      tabs:Array.from(nav?.querySelectorAll('button')||[],b=>b.ariaLabel||b.textContent.trim()),
      blocks,shapes,heading:frame.querySelector('.co-story strong')?.textContent.trim(),
      cta:cta?.textContent.trim(),form:cta?.dataset.form,
      accent:frame.style.getPropertyValue('--p-accent'),paper:frame.style.getPropertyValue('--p-bg')}
  })
}

// The contact sheet has only a grid and captions outside the original phone
// nodes. Preserve the studio stylesheet and all .ph-frame markup and styles.
async function contactSheet(page,states){
  const board=await isolated({viewport:{width:1080,height:2080},deviceScaleFactor:1})
  try{
    const html=await page.evaluate(()=>{
      const sheet=document.createElement('main')
      sheet.style.cssText='display:grid;grid-template-columns:repeat(3,max-content);gap:26px 28px;width:max-content;padding:28px 30px 36px;background:#eef0f4'
      for(const [i,card] of document.querySelectorAll('.cg-grid .cg-option').entries()){
        const tile=document.createElement('section')
        const caption=document.createElement('div')
        caption.style.cssText='font:650 16px/24px Pretendard,sans-serif;margin:0 0 10px 5px;color:#242838'
        caption.textContent=String(i+1).padStart(2,'0')+'   '+card.querySelector('.cg-name strong').textContent
        tile.append(caption,card.querySelector('.ph-frame').cloneNode(true))
        sheet.append(tile)
      }
      const css=Array.from(document.querySelectorAll('head style'),s=>s.outerHTML).join('')
      return '<!doctype html><html lang="ko"><head><meta charset="utf-8">'+css+'</head><body>'+sheet.outerHTML+'</body></html>'
    })
    await board.setContent(html)
    const captured=await board.evaluate(async()=>{
      await document.fonts.ready
      await Promise.all(Array.from(document.images,im=>im.decode()))
      return Array.from(document.querySelectorAll('main .ph-frame'),f=>({
        size:[f.offsetWidth,f.offsetHeight],
        blocks:Array.from(f.querySelectorAll('.ph-scroll>.ph-el .co-block'),b=>b.dataset.kind)
      }))
    })
    assert.deepEqual(captured.map(c=>c.blocks),states.map(s=>s.blocks))
    for(const c of captured)assert.deepEqual(c.size,[318,612])
    await writeFile(new URL('nine.png',dir),await board.locator('main').screenshot({animations:'disabled'}))
  }finally{await board.close()}
}

async function run(mobile){
  const name=mobile?'mobile':'wide'
  const viewport=mobile?{width:390,height:844}:{width:1440,height:1000}
  const page=await isolated({viewport,isMobile:mobile,hasTouch:mobile,deviceScaleFactor:1},true)
  const button=(name,root=page)=>root.getByRole('button',{name,exact:true})
  const cards=page.locator('.cg-grid > .cg-option')
  const more=button('시안 3개 더 보기')
  const home=page.locator('.editor .ed-phone-wrap > .ph-frame[data-screen=home]')
  const titleBlock=home.locator('.ph-el').filter({has:page.locator('.co-story strong')}).first()
  const title=titleBlock.locator('.co-story strong').first()
  try{
    await page.goto(url.href)
    await page.getByLabel('서비스 아이디어',{exact:true}).fill(prompt)
    await button('시안 만들기').click();await page.locator('.qb,.cg-option').first().waitFor({state:'attached'});if(await page.locator('.qb').count())await button('없어요, AI에 맡길게요').click()
    let previous=[]
    for(const count of [3]){
      await cards.nth(count-1).locator('.ph-frame').waitFor()
      await page.evaluate(()=>document.fonts.ready)
      assert.equal(await cards.count(),count)
      assert.equal(await more.count(),0)
      const current=await cards.evaluateAll(signatures)
      assert.deepEqual(current.slice(0,previous.length),previous,name+' earlier choices changed at '+count)
      assert.ok(current.every(v=>v.title&&v.blocks.length&&v.nav&&v.dock))
      const bounds=await cards.evaluateAll(items=>items.map(item=>{
        const r=item.getBoundingClientRect()
        return [Math.round(r.left),Math.round(r.right)]
      }))
      assert.ok(bounds.every(([l,r])=>l>=-1&&r<=viewport.width+1),name+' horizontal gallery overflow')
      assert.equal(new Set(bounds.map(([l])=>l)).size,mobile?1:3)
      previous=current
    }
    const distinct=f=>new Set(previous.map(f)).size
    const diversity={blockOrders:distinct(v=>[...v.blocks,...v.shapes].join('/')),navFamilies:distinct(v=>v.nav),
      dockStyles:distinct(v=>v.dock),buttonForms:distinct(v=>v.form),
      arrangements:distinct(v=>[v.blocks.join('/'),v.shapes.join('/'),v.nav,v.dock,v.form].join(':'))}
    assert.ok(diversity.blockOrders>=3&&diversity.navFamilies>=2&&diversity.dockStyles>=3)
    assert.ok(diversity.arrangements>=3,name+' insufficiently varied block and menu combinations')
    if(!mobile)await contactSheet(page,previous)
    const last=cards.nth(2)
    await last.evaluate(card=>card.scrollIntoView({block:'center',behavior:'instant'}))
    await button('이걸로 시작',last).waitFor()
    await button('이걸로 시작',last).click()
    await home.waitFor()
    const before=await page.evaluate(project)
    assert.equal(before.idea,prompt)
    assert.equal(before.composed.origin,'local')
    assert.equal(before.composed.index,2)
    assert.equal(before.composed.design.variants.length,3)
    assert.deepEqual(before.composed.design.variants.map(v=>v.title),previous.map(c=>c.title))
    assert.deepEqual(before.screens.find(s=>s.id==='home').elements.map(e=>e.block.kind),previous[2].blocks)
    assert.equal(await home.getAttribute('data-composed'),previous[2].nav)
    assert.equal(await home.locator('.uip-dock').getAttribute('data-dock'),previous[2].dock)
    assert.equal((await title.textContent()).trim(),previous[2].heading)
    // Text is edited from the inspector once the block is selected.
    await titleBlock.click()
    // Properties live in the right panel; on a phone, behind the bottom bar's layer tab.
    await (mobile?button('레이어',page.locator('nav.ed-mobile')):button('레이어·속성',page.locator('.ed-right .ed-tabs'))).click()
    await page.getByLabel('요소 문구',{exact:true}).fill(edited)
    await page.waitForFunction(label=>JSON.parse(localStorage.getItem('uipick.v1.projects'))[0]
      .screens.find(s=>s.id==='home').elements[0].label===label,edited)
    await page.reload()
    await home.waitFor()
    assert.equal((await title.textContent()).trim(),edited)
    const after=await page.evaluate(project)
    assert.equal(after.id,before.id)
    assert.equal(after.composed.index,2)
    assert.deepEqual(after.composed.design.variants.slice(0,2),before.composed.design.variants.slice(0,2))
    assert.equal(after.composed.design.variants.length,3)
    assert.equal(after.composed.design.variants[2].title,previous[2].title)
    await writeFile(new URL(name+'-reopened.png',dir),await page.screenshot({animations:'disabled'}))
    // Reopen the deck: the style tab on desktop, the app-screens board on a phone.
    if(mobile){
      await button('앱 화면').click()
      await button('디자인 시안 비교').click()
    }else{
      await button('앱 스타일').click()
      await button('다른 시안 보기').click()
    }
    await last.waitFor()
    assert.equal(await cards.count(),3)
    assert.equal(await cards.locator('button').filter({hasText:'현재 디자인'}).count(),1)
    assert.equal(await last.getAttribute('data-current'),'true')
    assert.equal(await more.count(),0)
    const reopened=await cards.evaluateAll(signatures)
    assert.deepEqual(reopened.slice(0,2),previous.slice(0,2))
    assert.deepEqual(reopened[2],{...previous[2],heading:edited})
    console.log(name,viewport.width,'3 homes, chose #3, edited and reopened',diversity)
    return previous
  }finally{await page.close()}
}

try{
  const wide=await run(false)
  const mobile=await run(true)
  assert.deepEqual(mobile,wide,'Mobile and wide generated different sets')
  assert.deepEqual(problems,[])
  console.log('PASS: three local alternatives persisted in both viewports, no external requests')
}finally{await browser.close()}
