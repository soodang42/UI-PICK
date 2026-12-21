import {chromium} from 'playwright'
import {readFileSync,mkdtempSync} from 'node:fs'
import {resolve} from 'node:path'
import {tmpdir} from 'node:os'
import {pathToFileURL} from 'node:url'
import {strict as assert} from 'node:assert'
const url=new URL('./preview.html',import.meta.url).href
const b=await chromium.launch({channel:'chrome',headless:true})
const errors=[],dir=mkdtempSync(resolve(tmpdir(),'uipick-portable-'))
try{
 const p=await b.newPage({offline:true,viewport:{width:1460,height:990},acceptDownloads:true,reducedMotion:'reduce'})
 p.setDefaultTimeout(4000)
 p.on('pageerror',e=>errors.push(e.message))
 p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url().slice(0,70))})
 const btn=name=>p.getByRole('button',{name,exact:true})
 const phone=p.locator('.phone:visible')
 await p.goto(url+'?os=android#sj-cue-01')
 await btn('말로 앱 찾기').click()
 const input=p.locator('.iv-entry textarea')
 await input.fill('공연 무대 조명 큐 기록에 메모랑 표 추가해줘. OFFLINE_TEAM_PRIVATE_TEXT_2139')
 await input.press('Enter')
 await p.locator('.iv-options,.iv-results').waitFor()
 if(await p.locator('.iv-options').count())await p.locator('.iv-skip').click()
 await p.locator('.iv-card[aria-label^="B안"]').click()
 await btn('요소 바꾸기').click()
 await p.getByLabel('홈 위젯',{exact:true}).selectOption('timer')
 await p.getByLabel('첫 화면',{exact:true}).selectOption('sheet')
 await phone.locator('[data-hk-page=sheet]').waitFor()
 await phone.locator('textarea[aria-label="제목 열 1"]').fill('PRIVATE_CELL_345')
 await p.locator('[title="홈 바로가기 잠금"]').click()
 await p.getByLabel('모서리',{exact:true}).selectOption('20')
 await p.locator('[title="모서리 잠금"]').click()
 const thumbs=await p.evaluate(()=>Object.keys(window.homeShots).length)
 for(let i=0;i<2;i++){
  const download=p.waitForEvent('download',{timeout:5000})
  await btn('편집한 앱 HTML 저장').click()
  const file=resolve(dir,'shared-'+i+'.html')
  await (await download).saveAs(file)
  const text=readFileSync(file,'utf8')
  assert.ok(!text.includes('PRIVATE_CELL_345')&&!text.includes('OFFLINE_TEAM_PRIVATE_TEXT_2139'))
  assert.ok(text.length<12500000)
  await p.goto(pathToFileURL(file).href)
  assert.deepEqual(errors,[])
  await phone.locator('[data-hk-page=sheet]').waitFor()
  assert.equal(await phone.getAttribute('data-id'),'sj-cue-02')
  assert.ok(await phone.evaluate(e=>e.classList.contains('android')))
  assert.equal(await p.evaluate(()=>Object.keys(window.homeShots).length),thumbs)
  assert.notEqual(await phone.locator('textarea[aria-label="제목 열 1"]').inputValue(),'PRIVATE_CELL_345')
  await btn('요소 바꾸기').click()
  const corner=p.getByLabel('모서리',{exact:true})
  assert.ok(await corner.isDisabled())
  assert.equal(await corner.inputValue(),'20')
  assert.ok(await p.getByLabel('홈에 기능 추가').isDisabled())
  assert.equal(await p.getByLabel('홈 위젯',{exact:true}).inputValue(),'timer')
  assert.ok(await p.getByLabel('홈 위젯',{exact:true}).isDisabled())
 }
 assert.deepEqual(errors,[])
 console.log('2 HTML exports reopened independently, theme, first screen, locks and '+thumbs+' previews restored. No form data or request in file.')
}finally{await b.close()}