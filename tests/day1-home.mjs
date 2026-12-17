/** Built HTML, real local file input and fresh browser storage for every run. */
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'

const url=pathToFileURL('dist/index.html').href
const brief='# 서비스 기획서\n'+'요구사항을 정리하고 각 화면을 연결한다.\n'.repeat(420)+'<em>마지막 항목</em>\n'
const longText='수정하기 전과 후의 선택을 비교할 수 있어야 합니다. '.repeat(36)
const file=(name,body)=>({name,mimeType:'text/plain',buffer:Buffer.from(body)})
const browser=await chromium.launch({channel:'chrome'})

async function exercise(mobile) {
 const context=await browser.newContext({
  viewport:mobile?{width:390,height:844}:{width:1440,height:900},
  offline:true,hasTouch:mobile,isMobile:mobile,reducedMotion:'reduce'
 })
 const page=await context.newPage()
 const errors=[]
 page.setDefaultTimeout(7500)
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,250))})
 page.on('request',r=>{if(/^https?:/i.test(r.url()))errors.push('Network request '+r.url())})
 const q=selector=>page.locator(selector)
 const hit=el=>mobile?el.tap():el.click()
 const button=(name,root=page)=>root.getByRole('button',{name,exact:true})
 const press=(name,root)=>hit(button(name,root))
 const state=()=>page.evaluate(()=>({
  projects:JSON.parse(localStorage.getItem('uipick.v1.projects')||'[]'),
  active:JSON.parse(localStorage.getItem('uipick.v1.active')||'null')
 }))
 const count=async n=>{
  await page.waitForFunction(expected=>JSON.parse(localStorage.getItem('uipick.v1.projects')||'[]').length===expected,n)
  return state()
 }
 const screenshot=async name=>{
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Horizontal overflow in '+name)
  await page.screenshot({path:'.local/qa/day1-'+name+(mobile?'-mobile':'-desktop')+'.png'})
 }
 const manager=async()=>{
  await hit(q('.u-current'))
  await press('내 프로젝트',q('.u-menu'))
  await q('.home-files').waitFor()
 }
 const rows=q('.home-file-row')
 const action=(name,row=rows.first())=>press(name,row)
 const dialog=q('.home-file-confirm')
 const accept=()=>hit(dialog.locator('.primary'))
 const remove=async()=>{
  await action('삭제')
  await press('삭제',dialog)
 }
 try {
  await page.goto(url)
  const mode=id=>q('.ip-surfaces [data-surface="'+id+'"]')
  const text=page.getByLabel('서비스 아이디어',{exact:true})
  assert.equal(await text.getAttribute('maxlength'),null)
  await screenshot('home')
  await press('디자인 시작')
  await q('.home-compose .ip-issue').waitFor()
  await hit(mode('app'))
  await press('Android',q('.home .ip-systems'))
  await hit(mode('web'))
  assert.equal(await q('.home .ip-systems').count(),0)
  await q('.ip-web-widths').waitFor()
  await hit(mode('both'))
  assert.equal(await q('.ip-systems [aria-pressed="true"]').innerText(),'Android')
  await press('둘 다',q('.home .ip-systems'))
  await press('아이디어 크게 입력')
  await page.getByLabel('아이디어 전체 내용').fill(longText)
  await press('작성 완료')
  assert.equal(await text.inputValue(),longText)
  if(mobile)await text.fill('')
  await page.getByLabel('기획 파일 선택').setInputFiles([
   file('기획.md',brief),file('수정.txt','보조 요청'),file('오류.pdf','PDF')
  ])
  await q('.ip-issue').filter({hasText:'PDF'}).waitFor()
  assert.equal(await q('.ip-file').count(),2)
  await press('알림 닫기')
  await hit(q('.ip-file').first().locator('button').first())
  assert.equal(await q('.ip-source pre').textContent(),brief)
  assert.equal(await q('.ip-source em').count(),0)
  await press('확인',q('.ip-source'))
  await press('수정.txt 첨부 취소')
  assert.equal(await q('.ip-file').count(),1)
  await screenshot('input')
  await press('디자인 시작')
  const {projects:[original]}=await count(1)
  assert.equal(original.schemaVersion,2)
  assert.equal(original.surface,'both')
  assert.deepEqual(original.targets,['iOS','Android'])
  assert.equal(original.attachments[0].text,brief)
  assert.equal(original.attachments.length,1)
  assert.equal(original.idea,(mobile?'':longText+'\n\n')+brief)
  assert(original.web?.pages.length&&original.screens.length)

  await manager()
  await action('이름 변경')
  const name=dialog.getByLabel('프로젝트 이름')
  await name.fill('   ')
  assert(await button('저장',dialog).isDisabled())
  const renamed='앱과 웹을 함께 만드는 프로젝트'
  await name.fill(renamed)
  await press('저장',dialog)
  await rows.getByText(renamed,{exact:true}).waitFor()
  await action('사본 만들기')
  await press('취소',dialog)
  assert.equal((await state()).projects.length,1)
  await action('사본 만들기')
  await accept()
  const duplicated=await count(2)
  const copy=duplicated.projects.find(p=>p.id!==original.id)
  assert(copy&&copy.name!==renamed)
  assert.equal(duplicated.active,copy.id)
  await manager()
  assert.equal(await rows.first().locator('.home-file-title b').innerText(),copy.name)
  await screenshot('projects')
  const source=rows.filter({has:page.getByText(renamed,{exact:true})})
  await hit(source.locator('.home-recent-item'))
  await q('.u-current').waitFor()
  await page.reload()
  await q('.u-current').waitFor()
  assert.equal((await state()).active,original.id)
  await manager()
  await action('삭제')
  await press('취소',dialog)
  assert.equal((await state()).projects.length,2)
  await remove()
  await count(1)
  await remove()
  await q('.home-empty').waitFor()
  assert(!(await count(0)).active)
  await page.reload()
  await press('내 프로젝트',q('.u-nav'))
  await q('.home-empty').waitFor()
  await screenshot('empty')
  const input=page.getByLabel('프로젝트 JSON 선택')
  await input.setInputFiles(file('broken.json','{'))
  await q('.u-toast').waitFor()
  assert.equal((await state()).projects.length,0)
  await input.setInputFiles(file('project.json',JSON.stringify({version:2,project:original})))
  const recovered=(await count(1)).projects[0]
  assert.notEqual(recovered.id,original.id)
  assert.equal(recovered.surface,'both')
  assert.equal(recovered.attachments[0].text,brief)
  await manager()
  await remove()
  await press('아이디어 입력하기')
  await hit(mode('app'))
  await press('빈 화면에서 시작')
  await q('.editor').waitFor()
  assert.equal((await count(1)).projects[0].screens[0].elements.length,0)
  assert.deepEqual(errors,[])
  console.log('PASS day 1 home, attachments, projects, rename, copy, recovery and empty state',mobile?'mobile':'desktop')
 } catch(error) {
  console.error(errors)
  await page.screenshot({path:'.local/qa/day1-home-failed-'+(mobile?'mobile':'desktop')+'.png'}).catch(()=>{})
  throw error
 } finally {
  await context.close()
 }
}

try {
 await exercise(false)
 await exercise(true)
} finally {
 await browser.close()
}
