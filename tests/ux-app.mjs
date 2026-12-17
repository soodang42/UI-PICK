import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'

const url=pathToFileURL(process.argv[2]||'dist/index.html').href
const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'})
try{
 for(const width of [1280,390,320]){
  const mobile=width<980
  const page=await browser.newPage({viewport:{width,height:width===320?680:820},offline:true,hasTouch:mobile,isMobile:mobile,reducedMotion:'reduce'})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.setDefaultTimeout(6500)
  const q=selector=>page.locator(selector)
  const hit=locator=>mobile?locator.tap():locator.click()
  const button=(name,region=page)=>region.getByRole('button',{name,exact:true})
  const panel=async name=>{if(mobile)await hit(button(name,q('.ed-mobile')))}
  const project=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('uipick.v1.projects'))[0])
  const nodes=async()=>(await project()).screens.find(s=>s.id==='home').elements
  const hero=q('.ed-stage [data-element=hero]')
  const form=page.getByLabel('요소 문구',{exact:true})
  const layers=q('.ed-sort')
  try{
   await page.goto(url)
   await hit(q('.home-sample.art-pet'))
   await hit(hero)
   await panel('추천 UI')
   await hit(button('모든 UI 보기'))
   if(!mobile){
    const before=await project()
    const box=await hero.boundingBox()
    await page.mouse.move(box.x+45,box.y+45)
    await page.mouse.down()
    await page.mouse.move(box.x+47,box.y+46)
    await page.mouse.up()
    await page.keyboard.press('ArrowUp')
    assert.deepEqual(await project(),before,'Tiny motion or a key at the top edge created an edit')
    if(await button('모든 UI 보기').isVisible())await hit(button('모든 UI 보기'))
    const date=q('[data-picker=pro-dates]')
    await date.hover()
    await q('.ed-stage [data-ghost=true]').waitFor()
    const ids=()=>q('.ed-stage [data-element]').evaluateAll(els=>els.map(el=>el.dataset.ghost==='true'?'preview':el.dataset.element))
    const preview=await ids()
    assert.deepEqual(preview,['hero','detail','times','preview','request','records'])
    assert.deepEqual(await project(),before)
    await hit(date.locator('.pick-add'))
    const added=(await nodes()).find(node=>node.type==='pro-dates')
    assert.deepEqual(await ids(),preview.map(id=>id==='preview'?added.id:id))
    await page.keyboard.press('Control+z')
    assert.deepEqual(await nodes(),before.screens.find(s=>s.id==='home').elements)
    await hit(hero)
   }
   await hit(button('배치 순서'))
   const first=layers.first()
   const layerBox=await first.boundingBox()
   assert.ok(layerBox.y>=0&&layerBox.y+layerBox.height<page.viewportSize().height,'Layers should not be hidden under the full screen list')
   await hit(first.locator('[title="아래로 이동"]'))
   assert.equal((await nodes())[1].id,'hero')
   await hit(layers.nth(1).locator('[title="위로 이동"]'))
   assert.equal((await nodes())[0].id,'hero')
   await hit(first.locator('input'))
   await hit(first.locator('[title=잠금]'))
   assert.ok(await first.locator('input').isDisabled())
   assert.ok(!(await first.locator('input').isChecked()))
   await hit(first.locator('button').first())
   await hero.locator('.ph-lock').waitFor()
   await panel('속성')
   assert.ok(await form.isHidden())
   await hit(button('잠금 해제',q('.ed-right')))
   await form.fill('예약 화면')
   assert.equal((await nodes())[0].label,'예약 화면')
   await hit(q('.ed-right [title="요소 잠금"]'))
   assert.equal((await nodes())[0].locked,true)
   await hit(button('잠금 해제',q('.ed-right')))
   await panel('화면')
   const area=await q('.ed-stage .ph-scroll').boundingBox()
   const x=area.x+4,y=area.y+area.height-8
   if(mobile)await page.touchscreen.tap(x,y)
   else await page.mouse.click(x,y)
   assert.equal(await q('.ed-stage [data-selected=true]').count(),0)
   await hit(button('실행',q('.ed-switch')))
   await q('.ph-run').waitFor()
   assert.ok(await q('.ed-right').isHidden())
   await hit(button('편집',q('.ed-switch')))
   await hero.waitFor()
   assert.equal((await nodes())[0].label,'예약 화면')
   assert.deepEqual(errors,[])
   console.log('PASS app editor',width,'preview placement, ordering, lock, edit, clear selection, resume')
  }finally{await page.close()}
 }
}finally{await browser.close()}
