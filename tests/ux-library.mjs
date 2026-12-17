import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'

const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'})
const url=pathToFileURL(process.argv[2]||'dist/index.html').href
try{
  for(const width of [320,390,1280]){
    const touch=width<600
    const page=await browser.newPage({viewport:{width,height:width===320?620:800},hasTouch:touch,isMobile:touch,offline:true,reducedMotion:'reduce'})
    page.setDefaultTimeout(7000)
    const issues=[]
    page.on('pageerror',error=>issues.push(error.message))
    const q=selector=>page.locator(selector)
    const hit=el=>touch?el.tap():el.click()
    const button=(scope,name)=>q(scope).getByRole('button',{name,exact:true})
    const card=id=>q('.lib-item[data-pattern="'+id+'"]')
    const stage=q('.lib-detail .lib-stage')
    const visible=el=>el.evaluate(node=>{
      const {x,y,width,height}=node.getBoundingClientRect()
      return node.contains(document.elementFromPoint(x+width/2,y+height/2))
    })
    const shot=async name=>{
      await page.screenshot({path:'.local/qa/library-'+name+'-'+width+'.png',animations:'disabled'})
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),name)
    }
    try{
      await page.goto(url)
      await hit(button('.u-nav','디자인 모음'))
      await card('modal').waitFor()
      await page.evaluate(()=>window.scrollTo(0,10000))
      await q('.lib-return').waitFor()
      const search=q('.lib-search input')
      assert.ok(await visible(search),'search at depth')
      await search.fill('팝업')
      await q('.lib-clarify').waitFor()
      assert.ok(await visible(q('.lib-clarify')),'first search result')
      await hit(button('.lib-tools','검색 지우기'))
      await page.evaluate(()=>window.scrollTo(0,6000))
      await hit(button('.lib-tools','맨 위로'))
      await page.waitForFunction(()=>window.scrollY===0)
      await hit(card('modal').locator('.lib-title button').first())
      if(touch){
        await hit(button('.lib-detail','다음 스타일'))
        await hit(button('.lib-detail','이전 스타일'))
      }
      for(const title of ['High Contrast','Pastel']){
        await hit(q('.lib-swatches [title="'+title+'"]'))
        assert.equal(await stage.locator('.ld').getAttribute('data-variant'),title)
        assert.ok(await visible(stage),'preview should stay visible while choosing a style')
      }
      await shot('preview')
      await hit(button('.lib-detail','비교에 추가'))
      await hit(q('.lib-related button').first())
      await hit(button('.lib-detail','이전 디자인으로 돌아가기'))
      assert.equal(await stage.locator('.ld').getAttribute('data-variant'),'Pastel')
      await q('.lib-detail').evaluate(dialog=>dialog.scrollTop=dialog.scrollHeight)
      assert.ok(await visible(button('.lib-detail','상세 설명 닫기')))
      await hit(button('.lib-detail','상세 설명 닫기'))
      await hit(card('bottom-sheet').locator('.lib-choose'))
      await hit(q('.lib-compare-open'))
      if(touch){
        await hit(button('.lib-board','다음 디자인'))
        await page.waitForFunction(()=>document.querySelector('.lib-columns-scroll').scrollLeft>100)
        assert.ok(await visible(q('.lib-column').last().locator('h3')))
        await hit(button('.lib-board','이전 디자인'))
        await page.waitForFunction(()=>document.querySelector('.lib-columns-scroll').scrollLeft<=1)
        assert.ok(await visible(q('.lib-column').first().locator('h3')))
      }
      await q('.lib-board input').fill('작은 화면용 선택 창')
      // Compare the layout after Chrome releases the touch press animation.
      const saveButton=q('.lib-combo-save')
      const savePosition=await saveButton.boundingBox()
      await hit(q('.lib-combo-save'))
      await q('.lib-board [role=status]').waitFor()
      await page.waitForFunction(()=>getComputedStyle(document.querySelector('.lib-combo-save')).transform==='none')
      assert.deepEqual(await saveButton.boundingBox(),savePosition,'save feedback should not move the button')
      await shot('comparison')
      await hit(button('.lib-board','비교 닫기'))
      await hit(q('.lib-tabs').getByText('저장한 조합'))
      await q('.lib-combo .ld[data-variant=Pastel]').waitFor()
      await hit(q('.lib-combo-apply'))
      await q('.editor').waitFor()
      const overlays=await page.evaluate(()=>JSON.parse(localStorage.getItem('uipick.v1.projects'))[0].screens[0].elements.map(e=>e.overlay?.type))
      assert.deepEqual(overlays,['modal','bottom-sheet'])
      assert.deepEqual(issues,[])
      console.log('PASS library',width,'deep search, live style preview, related designs, comparison, save and apply')
    }finally{await page.close()}
  }
}finally{await browser.close()}
