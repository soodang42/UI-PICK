import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {build} from 'esbuild'
import {chromium} from 'playwright'
import {countCatalog} from '../src/library/counts.ts'

// Mount every production stage, including the reset button, without filtering
// by project, device or popularity. No build output or web server is needed.
async function mount(page){
  const result=await build({
    stdin:{resolveDir:fileURLToPath(new URL('../src/',import.meta.url)),loader:'tsx',contents:`
      import {createRoot} from 'react-dom/client'
      import './base.css'
      import {Stage,variants} from './library/Library'
      import {registeredIds,describePattern} from './library/registry'
      import {catalog} from './Picker'
      import {makeProject,ideas} from './data'
      const project=makeProject(ideas.pet)
      const options={variant:variants[0],motion:'기본',position:'기본'}
      window.expected=registeredIds
      createRoot(document.getElementById('root')).render(
        <div className="lib-shell"><div className="lib-grid">{catalog.map(item=>
          <article className="lib-item" key={item.id} data-pattern={item.id} data-feature={describePattern(item.id)?.feature}>
            <Stage project={project} item={item} options={options}/>
          </article>
        )}</div></div>
      )
    `},
    write:false, outfile:'qa.js', bundle:true, minify:true, jsx:'automatic', target:'chrome114',
    define:{'process.env.NODE_ENV':'"production"'}, loader:{'.woff2':'dataurl','.webp':'dataurl'}
  })
  // A secure origin allows crypto.randomUUID and storage even when fully offline.
  const url='https://ui-pick.test/'
  await page.route(url,r=>r.fulfill({contentType:'text/html',body:'<!doctype html><html lang="ko"><body><div id="root"></div></body></html>'}))
  await page.goto(url)
  for(const file of result.outputFiles){
    if(file.path.endsWith('.css'))await page.addStyleTag({content:file.text})
    else await page.addScriptTag({content:file.text})
  }
}

// Compare observable state, ignoring fresh React IDs, font metrics and animation timing.
function state(el){
  const controls=el.querySelectorAll('input,textarea,select,button,progress,dialog')
  return JSON.stringify([el.textContent,...Array.from(controls,c=>[
    c.tagName,c.type,c.value,c.checked,c.disabled,c.open,
    ...['pressed','expanded','selected','checked','current','busy','label'].map(key=>c.getAttribute('aria-'+key))
  ])])
}

const fill={
  'text-field':'테스트','search-bar':'미용','date-picker':'2027-01-10','time-picker':'13:15',
  'typed-confirmation':'삭제','searchable-sheet':'서울','chat-bubbles':'안녕하세요',
  'compact-form':'테스트','step-form':'테스트','floating-label':'테스트','verification-code':'2468',
  'live-validation':'test01','address-suggestions':'솔빛','draft-recovery':'초안'
}
const selectors={
  'bottom-sheet':'.ld-box .ld-btn','toast':'.ld-message button','snackbar':'.ld-message button',
  'split-button':'[aria-expanded]','pro-split':'[aria-expanded]',
  'swipe':'.ld-link','long-press':'.ld-link','retry-message':'button:has-text("다시 보내기")',
  'pro-wizard':'.vs-buttons button','pro-dates':'.vx-schedule [aria-pressed=false]',
  'pro-month':'.vs-calendar [aria-pressed=false]','pro-period':'.vs-calendar [aria-pressed=false]',
  'pro-week':'.vs-plan button:enabled[aria-pressed=false]','pro-filter-sheet':'.vd-filter-trigger'
}
const checkboxes=['checkbox','checklist-dialog','consent-group','batch-inbox','radio-button','segmented-control']
const effects=['fade','slide','scale']
async function exercise(demo,id){
  const field=demo.locator('input').first()
  if(id==='tooltip')return demo.locator('button').press('Escape')
  if(id==='file-upload')return field.setInputFiles({name:'ui.txt',mimeType:'text/plain',buffer:Buffer.from('UI')})
  if(id==='slide-to-confirm')return field.press('End')
  if(id==='pro-range'||id==='pro-comparison')return field.press('ArrowRight')
  if(fill[id])return field.fill(fill[id])
  if(checkboxes.includes(id))return demo.locator('label:has(input:not(:checked))').first().click()
  if(['dropdown','pro-sort','renewal-notice'].includes(id))return demo.locator('select').selectOption({index:1})
  const next='button:enabled:not([aria-pressed=true],[aria-selected=true],[aria-current],[inert],[inert] button)'
  await demo.locator(selectors[id]||next).first().click()
}

const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome',headless:true})
try{
  const page=await browser.newPage({viewport:{width:1366,height:850},offline:true})
  const errors=[]
  page.on('pageerror',err=>errors.push(err.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  page.setDefaultTimeout(2200)
  await mount(page)
  const cards=page.locator('.lib-item[data-pattern]')
  await cards.first().waitFor()
  const broken=await cards.evaluateAll(async nodes=>{
    await document.fonts.ready
    await Promise.allSettled(Array.from(document.images,img=>img.decode()))
    return nodes.filter(el=>el.textContent.includes('지원하지 않는 요소')||
      [...el.querySelectorAll('img')].some(img=>!img.naturalWidth)).map(el=>el.dataset.pattern)
  })
  assert.deepEqual(broken,[],'unsupported patterns or missing images: '+broken.join(', '))
  const ids=await cards.evaluateAll(nodes=>nodes.map(el=>el.dataset.pattern))
  assert.deepEqual([...ids].sort(),await page.evaluate(()=>[...window.expected].sort()))
  const features=await cards.evaluateAll(nodes=>[...new Set(nodes.map(el=>el.dataset.feature))])
  assert.ok(features.every(Boolean))
  assert.equal(features.length,18)
  const counts=countCatalog(ids.map(id=>({id})))
  assert.equal(ids.length,counts.registered)
  assert.deepEqual(counts,{registered:140,structures:121,patterns:62})
  for(const id of ids){
    const card=page.locator('.lib-item[data-pattern="'+id+'"]')
    const renderer=id.startsWith('pro-')?'.vx.vx-'+id.slice(4):'.ld.ld-kind-'+id
    const demo=card.locator('.lib-stage '+renderer)
    try{
      assert.ok(await demo.isVisible(),'missing renderer')
      const before=await demo.evaluate(state)
      const replay=effects.includes(id)?await demo.locator('img').elementHandle():null
      await exercise(demo,id)
      if(replay){
        assert.ok(await replay.evaluate(img=>!img.isConnected),'animation did not restart')
        assert.equal(await demo.locator('img').evaluate(img=>getComputedStyle(img).animationName),'ld-'+id)
      }else assert.ok(await demo.evaluate(state)!==before,'no observable change')
      if(await demo.locator('dialog[open]').count())await page.keyboard.press('Escape')
      await card.locator('.lib-again').click()
      // Schedule hydrates its two input values in effects after the remount.
      if(id==='pro-direct')await demo.locator('input[value*=":"]').waitFor()
      assert.ok(await demo.evaluate(state)===before,'reset did not restore initial state')
    }catch(err){
      errors.push(id+' → '+err.message.slice(0,370))
      await page.keyboard.press('Escape')
    }
  }
  assert.deepEqual(errors,[])
  console.log('Chrome offline interaction and reset checks passed',{...counts,groups:features.length})
}finally{await browser.close()}
