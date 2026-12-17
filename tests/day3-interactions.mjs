import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'

const url=pathToFileURL(process.argv[2]||'dist/index.html').href
const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'})
const errors=[]
async function exercise(mode){
  const mobile=mode==='touch'
  const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1440,height:900},
    isMobile:mobile,hasTouch:mobile,offline:true,reducedMotion:'reduce'})
  page.setDefaultTimeout(5000)
  page.on('pageerror',e=>errors.push(e.message))
  const q=s=>page.locator(s)
  const hit=el=>mobile?el.tap():el.click()
  const button=name=>page.getByRole('button',{name,exact:true})
  const sample=()=>hit(q('.home-sample.art-pet'))
  const save=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('uipick.v1.projects'))[0])
  const shot=name=>page.screenshot({path:'.local/qa/day3-'+mode+'-'+name+'.png'})
  const pick=async id=>{
    await hit(q('.u-nav').getByText('디자인 모음',{exact:true}))
    await hit(q('.lib-item[data-pattern="'+id+'"] > footer button[aria-label$=" 적용"]'))
  }
  try{
    await page.goto(url)
    if(mode==='web'){
      await hit(q('[data-surface="web"]'))
      await sample()
      const ink=page.getByLabel('UI 글자색',{exact:true})
      for(const [id,part,hex,rgb] of [
        ['pro-ticket','.vx-title','#1749a6','rgb(23, 73, 166)'],
        ['primary-button','.ld-btn','#123a7c','rgb(18, 58, 124)']
      ]){
        await pick(id)
        const target=q('.wb-pattern[data-ui="'+id+'"] '+part)
        await ink.fill(hex)
        assert.equal(await target.evaluate(e=>getComputedStyle(e).color),rgb)
        await hit(button('UI 글자색 초기화'))
        assert.equal(await button('UI 글자색 초기화').count(),0)
        await ink.fill(hex)
        await hit(button('섹션 잠금'))
        assert.ok(await ink.isDisabled())
        await shot(id)
        await page.reload()
        assert.equal(await target.evaluate(e=>getComputedStyle(e).color),rgb)
        await hit(q('.wb-play'))
        assert.equal(await target.evaluate(e=>getComputedStyle(e).color),rgb)
        await hit(q('.wb-play'))
      }
      return
    }
    await sample()
    if(!mobile){
      for(const [id,part,size] of [['bottom-navigation','.ld-navbar nav button',16],['primary-button','.ld-btn',18]]){
        await pick(id)
        const details=q('.ins-fold').filter({hasText:'글꼴 · 아이콘'})
        if(await details.getAttribute('open')===null)await hit(details.locator('summary'))
        await details.getByLabel('크기',{exact:true}).fill(String(size))
        const target=q('.ph-frame .ld-kind-'+id+' '+part)
        await target.first().waitFor()
        assert.deepEqual(await target.evaluateAll(nodes=>[...new Set(nodes.map(n=>getComputedStyle(n).fontSize))]),[size+'px'])
        await shot(id)
        await page.reload()
        assert.equal(await target.first().evaluate(e=>getComputedStyle(e).fontSize),size+'px')
      }
    }
    for(const id of ['searchable-sheet','multi-select-sheet','expanding-sheet','action-sheet','bottom-sheet']){
      await pick(id)
      await hit(q('.ed-link-option').last())
      const p=await save(),screen=p.screens.find(s=>s.id===p.selectedScreen)
      const added=screen.elements.find(el=>el.overlay?.type===id)
      assert.ok(added,id)
      await page.reload()
      await hit(q('.ed-switch').getByText('실행',{exact:true}))
      const trigger=q('.ph-frame [data-element="'+added.id+'"] button').first()
      await hit(trigger)
      const sheet=q('.ov-cover.sheet .ld-kind-'+id)
      await sheet.waitFor()
      await shot(id)
      let result=''
      if(id==='searchable-sheet'){
        const search=sheet.getByLabel('지점 이름')
        await search.fill('부산')
        assert.equal(await sheet.locator('.ldx-chips button').count(),0)
        await search.fill('성수')
        assert.equal(await sheet.locator('.ldx-chips button').count(),1)
        await hit(sheet.getByText('성수점'))
        result='성수점 선택'
      }else if(id==='multi-select-sheet'){
        await hit(sheet.getByText('스파'))
        await hit(sheet.getByText('보습'))
        await hit(sheet.getByText('2개 적용'))
        result='스파 · 보습'
      }else if(id==='expanding-sheet'){
        await hit(sheet.getByLabel('시트 높이 조절'))
        await hit(sheet.getByText('확인',{exact:true}))
        result='확인했어요'
      }else if(id==='action-sheet'){
        await hit(sheet.getByText('보관하기'))
        result='보관했어요'
      }else{
        await hit(sheet.getByText('13:30'))
        result='13:30 선택됨'
      }
      await q('.ph-frame .ph-info').getByText(result,{exact:true}).waitFor()
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0)
      assert.deepEqual((await save()).screens,p.screens)
    }
  }catch(error){
    await shot('failure')
    throw error
  }finally{await page.close()}
}
try{
  for(const mode of ['web','app','touch'])await exercise(mode)
  assert.deepEqual(errors,[])
  console.log('Day 3 interaction checks passed: pattern color, size, locks, reload and 5 interactive sheets on desktop and touch.')
}finally{await browser.close()}
