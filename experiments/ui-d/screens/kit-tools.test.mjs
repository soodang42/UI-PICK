import {test} from 'node:test'
import assert from 'node:assert/strict'
import {text} from 'node:stream/consumers'
import {chromium} from 'playwright'

const url=new URL(process.env.TRIAL?'preview.trial.html':'preview.html',import.meta.url).href
const id='sj-rip-01'
const secrets=['PRIVATE_CARD_614','PRIVATE_NOTE_614','PRIVATE_SERIES_614','PRIVATE_REQUEST_614']
const chartDesign='차트 기본 디자인',boardDesign='작업 보드 기본 디자인'

function studio(page,errors){
 page.setDefaultTimeout(5000)
 page.on('pageerror',e=>errors.push(e.message))
 page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url().slice(0,90))})
 const phone=page.locator('.phone:visible')
 const control=name=>page.getByLabel(name,{exact:true})
 const button=name=>page.getByRole('button',{name,exact:true})
 const click=q=>phone.locator(q).click()
 const back=()=>click('.hk-page>header button')
 const shortcut=tool=>click('[data-open-block='+tool+']')
 const expand=()=>click('.hk-widget>button')
 const ask=async request=>{
  const input=page.locator('#style-ask')
  await input.fill(request)
  await input.press('Enter')
  await page.locator('.edit-reply').getByRole('button',{name:'적용',exact:true}).click()
 }
 const checkWidget=async kind=>{
  await phone.locator('.hk-bar[data-widget='+kind+'] .hk-slot>*').waitFor()
  assert.ok(await phone.locator('.hk-widget').evaluate(el=>
   el.scrollWidth<=el.clientWidth+1&&el.scrollHeight<=el.clientHeight+1&&el.querySelector('.hk-slot').scrollHeight<=59
  ),kind+' widget overflow')
 }
 const checkLocked=async()=>{
  for(const name of ['홈에 기능 추가','홈 위젯',chartDesign,boardDesign]){
   assert.ok(await control(name).isDisabled(),name)
  }
  assert.ok(await page.locator('.ui-undo').isDisabled())
 }
 return {phone,button,control,click,back,shortcut,expand,ask,checkWidget,checkLocked}
}

async function board(ui){
 const {phone,ask,checkWidget,expand,click,back,shortcut}=ui
 const field=k=>phone.locator('[data-board='+k+']')
 const tap=k=>field(k).click()
 await ask('작업 보드를 홈 위젯으로 보여줘')
 await checkWidget('board')
 await expand()
 await tap('add')
 assert.ok(await field('save').isDisabled())
 await field('title').fill('편집 전')
 await field('note').fill(secrets[1])
 await tap('important')
 await tap('save')
 const card=title=>phone.getByRole('button',{name:title+' 수정',exact:true})
 await card('편집 전').click()
 assert.equal(await field('note').inputValue(),secrets[1])
 await field('title').fill(secrets[0])
 await tap('save')
 await click('[data-board-column=todo] .kb-card:first-of-type [data-board=move]')
 await back()
 assert.ok((await field('widget').innerText()).includes(secrets[0]))
 await tap('widget-move')
 await shortcut('board')
 await phone.locator('[data-board-column=done]').getByText(secrets[0],{exact:true}).waitFor()
 await tap('undo')
 await tap('list')
 const row=phone.locator('.kb-row').filter({hasText:secrets[0]})
 assert.equal(await row.locator('select').inputValue(),'doing')
 await row.locator('[data-board=complete]').click()
 assert.equal(await row.locator('select').inputValue(),'done')
 await card(secrets[0]).click()
 await tap('delete')
 assert.equal(await card(secrets[0]).count(),0)
 await tap('undo')
 await card(secrets[0]).waitFor()
 await tap('board')
 await back()
}

async function chart(ui){
 const {phone,ask,checkWidget,expand,click,button,back,shortcut}=ui
 const mode=name=>phone.locator('[data-qa=chart][data-chart-type='+name+']').waitFor()
 await ask('차트를 홈 위젯으로 보여줘')
 await checkWidget('chart')
 await click('[data-chart-next]')
 await click('[data-chart-switch]')
 await expand()
 await mode('bar')
 const first=phone.locator('[data-chart-value="0"]')
 assert.equal(await phone.locator('[data-chart-point="0"]').getAttribute('aria-pressed'),'true')
 await phone.locator('[data-chart-name="0"]').fill(secrets[2])
 await first.fill('100000')
 await phone.locator('.cg-entry [role=alert]').waitFor()
 await first.fill('98371')
 await click('[data-chart-mode=donut]')
 await mode('donut')
 assert.match(await phone.locator('.cg-current').innerText(),/98,371/)
 await click('[data-chart-set=feature]')
 await click('[data-chart-set=month]')
 assert.equal(await first.inputValue(),'98371')
 await button(secrets[2]+' 삭제').click()
 assert.equal(await phone.locator('.cg-entry').count(),5)
 await button('항목 변경 되돌리기').click()
 assert.equal(await first.inputValue(),'98371')
 await click('[data-chart-point="1"]')
 await click('[data-chart-point="0"]')
 await back()
 await checkWidget('chart')
 assert.match(await phone.locator('[data-chart-next]').innerText(),/98,371/)
 await shortcut('chart')
 await click('[data-chart-mode=line]')
 await mode('line')
 await back()
}

function noInputs(source){
 for(const token of secrets)assert.ok(!source.includes(token),'private input included in export')
}

for(const [os,w,h,widget] of [['ios',390,844,'chart'],['android',320,680,'board']]){
 test(os+' '+w+'px · 작업 보드와 차트 편집, 잠금, 실행 취소, HTML 공유',async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true})
  const options={offline:true,viewport:{width:1440,height:1000},acceptDownloads:true,reducedMotion:'reduce'}
  const errors=[]
  try{
   const page=await browser.newPage(options)
   const ui=studio(page,errors)
   const {button,control,phone,ask}=ui
   const start=url+'?os='+os+'&w='+w+'&h='+h
   await page.goto(start+'#'+id)
   await button('요소 바꾸기').click()
   await ask('작업 보드와 차트를 홈에 추가해줘')
   assert.deepEqual(await phone.locator('[data-open-block]').allTextContents(),['작업 보드','차트'])
   await board(ui)
   await chart(ui)
   // Hash navigation should preserve this app's edits without applying them to a sibling.
   await page.goto(start+'#sj-cue-02')
   await phone.locator('.cue-app').waitFor()
   assert.equal(await phone.locator('.hk-widget').count(),0)
   await page.goto(start+'#'+id)
   await ui.checkWidget('chart')
   assert.match(await phone.locator('[data-chart-next]').innerText(),/98,371/)
   await ui.shortcut('board')
   await phone.getByText(secrets[0],{exact:true}).waitFor()
   await ui.back()
   await button('요소 바꾸기').click()
   if(widget==='board')await control('홈 위젯').selectOption({label:'작업 보드'})
   await ui.checkWidget(widget)
   const lock=()=>page.locator('[title="홈 바로가기 잠금"]').click()
   await control(chartDesign).selectOption({label:'도넛 차트'})
   await control(boardDesign).selectOption({label:'목록'})
   await lock()
   await ui.checkLocked()
   await page.locator('#style-ask').fill('홈 위젯을 삭제해줘')
   await page.locator('#style-ask').press('Enter')
   assert.match(await page.locator('.edit-reply').innerText(),/잠겨/)
   assert.equal(await page.locator('.edit-reply').getByText('적용',{exact:true}).count(),0)
   assert.equal(await control('홈 위젯').inputValue(),widget)
   await lock()
   await button('교체 되돌리기').click()
   assert.equal(await control(boardDesign).inputValue(),'')
   assert.equal(await control(chartDesign).inputValue(),'donut')
   await button('교체 되돌리기').click()
   assert.equal(await control(chartDesign).inputValue(),'')
   await control(chartDesign).selectOption('donut')
   await control(boardDesign).selectOption('list')
   await lock()
   await button('개발 지시서').click()
   const brief=await control('지시서 내용').inputValue()
   assert.match(brief,/차트 기본 디자인.*도넛 차트/)
   assert.match(brief,/작업 보드 기본 디자인.*목록/)
   noInputs(brief)
   await button('지시서 닫기').click()
   await page.locator('#style-ask').fill(secrets[3])
   const event=page.waitForEvent('download')
   await button('편집한 앱 HTML 저장').click()
   const download=await event
   assert.equal(download.suggestedFilename(),'UI-PICK-'+id+'-'+os+'.html')
   const html=await text(await download.createReadStream())
   noInputs(html)

   // Use the downloaded markup with a fresh browser context and no source-tab storage.
   const fresh=await browser.newPage(options)
   const shared=studio(fresh,errors)
   await fresh.setContent(html)
   const settings=JSON.parse(await fresh.locator('#studio-defaults').textContent())
   assert.equal(settings.id,id)
   assert.equal(settings.os,os)
   assert.equal(settings.styles[id].kitChart,'donut')
   assert.equal(settings.styles[id].kitBoard,'list')
   assert.equal(settings.styles[id].kitWidget,widget)
   assert.equal(settings.locks[id+'kit'],true)
   assert.ok(!JSON.stringify(settings).includes('98371'))
   await shared.phone.locator('.start-view [data-go=alternative]').click()
   await shared.checkWidget(widget)
   await shared.button('요소 바꾸기').click()
   await shared.checkLocked()
   assert.equal(await shared.control(chartDesign).inputValue(),'donut')
   assert.equal(await shared.control(boardDesign).inputValue(),'list')
   if(widget==='chart')await shared.expand()
   else await shared.shortcut('chart')
   await shared.phone.locator('[data-qa=chart][data-chart-type=donut]').waitFor()
   assert.equal(await shared.phone.locator('[data-chart-value="0"]').inputValue(),'12')
   await shared.back()
   if(widget==='board')await shared.expand()
   else await shared.shortcut('board')
   await shared.phone.locator('[data-board=rows]').waitFor()
   assert.equal(await shared.phone.locator('.kb-row').count(),5)
   assert.deepEqual(errors,[])
  }finally{await browser.close()}
 })
}
