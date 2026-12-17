import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import sharp from 'sharp'

const url=pathToFileURL('UI-PICK-Demo.html').href
const browser=await chromium.launch({channel:'chrome',headless:true})
const captures=[]
const preview=process.argv.includes('--preview')
const cards=process.argv.includes('--cards')
const problems=[]
const variants=[0,1,2]
const scenes=['splash','onboard','login','feed']
async function checkVariant(v){
  const page=await browser.newPage({viewport:{width:v===1?1366:1440,height:v===1?768:900},offline:true,hasTouch:v===2})
  page.setDefaultTimeout(5200)
  page.on('pageerror',e=>problems.push('page '+v+' '+e.message))
  page.on('console',m=>{if(m.type()==='error')problems.push('console '+v+' '+m.text().slice(0,180))})
  page.on('request',req=>{if(/^https?:/.test(req.url()))problems.push('request '+v+' '+req.url())})
  const phone=key=>page.locator('.ph-frame[data-screen="app-'+key+'"]:visible').first()
  async function destination(key){
    const connection=page.getByRole('button',{name:'추가하고 이동',exact:true})
    const target=phone(key)
    await target.or(connection).first().waitFor()
    if(await connection.isVisible()){
      await connection.click()
      console.log(v,'connected',key)
    }
    await target.waitFor()
    assert.equal(await target.getAttribute('data-screen'),'app-'+key)
  }
  async function inspect(key){
    const frame=phone(key)
    await frame.waitFor()
    const zone=frame.locator('.enx-v'+v).first()
    await zone.waitFor()
    await page.waitForTimeout(430)
    const result=await frame.evaluate((root,v)=>{
      const clips=[]
      const parent=root.getBoundingClientRect()
      const viewport=root.querySelector('.ph-scroll')
      const bounds=viewport?.getBoundingClientRect()||parent
      const nodes=Array.from(root.querySelectorAll('.enx'))
      const buttons=Array.from(root.querySelectorAll('.enx button, .enx h2, .enx strong, .enx b, .enx small'))
      for(const item of buttons){
        const box=item.getBoundingClientRect()
        if(!box.width||!box.height)continue
        if(box.left<bounds.left-1||box.right>bounds.right+1||box.top<bounds.top-1||box.bottom>bounds.bottom+1){
          clips.push((item.getAttribute('aria-label')||item.innerText).slice(0,60))
        }
      }
      return {clips,blocks:nodes.length,version:nodes.every(x=>x.classList.contains('enx-v'+v)),
        expected:root.dataset.screen,fields:root.querySelectorAll('input,textarea').length,
        overflow:viewport?Math.max(0,viewport.scrollHeight-viewport.clientHeight):0,
        loaded:Array.from(root.querySelectorAll('.enx img')).every(el=>el.complete&&el.naturalWidth)}
    },v)
    console.log(v,key,JSON.stringify(result))
    assert.ok(result.loaded&&result.blocks>=3&&result.version)
    if(cards){
      const images=await frame.locator('.enx-photo-card img').evaluateAll(els=>els.map(img=>img.currentSrc))
      assert.equal(new Set(images).size,3)
      assert.ok(images.every(src=>src.startsWith('data:image/')))
    }
    if(result.clips.length)problems.push(key+' '+v+' controls outside phone: '+result.clips.join(', '))
    if(key==='login')assert.equal(result.fields,0)
    if(preview){
      const image=await frame.screenshot()
      captures.push({input:await sharp(image).resize(225,433,{fit:'contain',background:'#f4f5fa'}).png().toBuffer(),left:scenes.indexOf(key)*233,top:v*441})
    }
  }
  try {
    await page.goto(url)
    if(cards){
      await page.locator('.pk-photo-idea').click()
      await page.getByRole('button',{name:'디자인 시작',exact:true}).click()
    }else{
      await page.locator('.home-sample.art-pet:visible').first().click()
      await page.locator('header nav').getByText('앱 화면',{exact:true}).first().click()
    }
    for(const key of scenes){
      const screen=page.locator('.fl-grid [data-scene="'+key+'"]')
      await screen.click()
      const choice=page.locator('.sk-card[data-v="'+v+'"] .sk-choose')
      await choice.click()
      assert.equal(await choice.getAttribute('aria-pressed'),'true')
      await page.locator('.sk-addall').click()
      await screen.locator('.enx-v'+v).first().waitFor()
    }
    await page.locator('.fl-card[data-page="app-splash"] .fl-edit').click()
    await phone('splash').waitFor()
    await page.locator('.ed-switch').getByText('실행',{exact:true}).first().click()
    await inspect('splash')
    if(v===1)await phone('splash').locator('.enx-action').press('Enter')
    if(v===2)await phone('splash').locator('.enx-action').tap()
    await inspect('onboard')
    const intro=phone('onboard')
    const caption=intro.locator('.enx-caption h2')
    const initial=await caption.innerText()
    const firstPhoto=async()=>intro.locator('.enx-photo-card:last-child img').getAttribute('src')
    const portrait=cards?await firstPhoto():null
    await intro.getByLabel('다음 안내').click()
    assert.notEqual(await caption.innerText(),initial)
    if(cards)assert.ok(await firstPhoto()!==portrait,'Onboarding should also change the photograph')
    await intro.getByLabel('이전 안내').click()
    assert.equal(await caption.innerText(),initial)
    if(v===0){
      const scene=intro.locator('.enx-scene')
      const rect=await scene.boundingBox()
      const x=rect.x+rect.width*.75,y=rect.y+rect.height*.5
      await page.mouse.move(x,y)
      await page.mouse.down()
      await page.mouse.move(x-86,y,{steps:5})
      await page.mouse.up()
      assert.notEqual(await caption.innerText(),initial)
      await intro.getByText('건너뛰기',{exact:true}).click()
    }else if(v===1){
      await intro.getByLabel('3번째 안내').press('Enter')
      await intro.locator('.enx-action').press('Enter')
    }else await intro.locator('.enx-action').tap()
    await inspect('login')
    const login=phone('login')
    await login.locator('button.enx-account').click()
    assert.equal(await login.locator('button.enx-account').getAttribute('aria-expanded'),'true')
    if(v===2)await login.locator('.enx-guest button').tap()
    else await login.locator('.enx-action').click()
    await inspect('feed')
    const feed=phone('feed')
    await feed.locator('button.enx-note').click()
    assert.equal(await feed.locator('button.enx-note').getAttribute('aria-expanded'),'true')
    await feed.locator('.enx-heart').click()
    assert.equal(await feed.locator('.enx-heart').getAttribute('aria-pressed'),'true')
    if(cards&&v<2){
      await feed.locator(v===0?'button.enx-feature':'button.enx-search').click()
      await destination('cards')
      const catalog=phone('cards')
      assert.equal(await catalog.locator('.pcs-fav').getAttribute('aria-pressed'),'true')
      await catalog.locator('.pcs-next').click()
      assert.equal(await catalog.locator('.pcs').getAttribute('data-selected'),'1')
      await catalog.locator('.pcs-main').click()
      await destination('carddetail')
      assert.match(await phone('carddetail').innerText(),/이준/)
    }else if(v===0){
      await feed.locator('button.enx-feature').click()
      await destination('salon')
    }else if(v===1){
      await feed.locator('button.enx-search').click()
      await destination('search')
    }else{
      await feed.locator('.enx-bell').tap()
      await destination('alerts')
    }
  }catch(err){
    console.log('Visible',await page.locator('.ph-frame:visible').evaluateAll(els=>els.map(x=>x.dataset.screen)))
    console.log((await page.locator('body').innerText()).slice(0,640))
    throw err
  }finally{await page.close()}
}
try{
  for(const variant of variants)await checkVariant(variant)
}finally{
  await browser.close()
  if(preview&&captures.length)console.log('ENTRY_PREVIEW='+await sharp({create:{width:924,height:1315,channels:3,background:'#f4f5fa'}}).composite(captures).jpeg({quality:82}).toBuffer().then(x=>x.toString('base64')))
}
assert.deepEqual(problems,[])
console.log('Entry passed: 3 styles, 12 scene choices, onboarding swipe, autoplay, keyboard, touch, guest, alerts, search, no network.',cards?'PICKMATE, shared favorites, next photo, details.':'Salon.')
