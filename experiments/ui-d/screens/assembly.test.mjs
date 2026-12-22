import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import {chromium} from 'playwright'
import {build} from 'esbuild'
import {fileURLToPath} from 'node:url'
import {entries} from './ranker/model.ts'
import {searchApps,needsTopic} from './recommend.ts'

const dir=fileURLToPath(new URL('.',import.meta.url))
const bundle=await build({entryPoints:[dir+'/assembly.ts'],write:false,bundle:true,format:'esm'})
const {inferBlocks,editBlocks,unpack,blocks}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].contents).toString('base64'))
const url=new URL(process.env.TRIAL?'preview.trial.html':'preview.html',import.meta.url).href
test('only explicitly supported actions are assembled',()=>{
 assert.deepEqual(inferBlocks('키보드 배열에 맞는 키캡을 찾아줘. 표와 배송 조회도 추가해줘.'),['sheet','tracking'])
 assert.deepEqual(inferBlocks('표시할 시간표와 상품권, 목표 그래픽'),[])
 assert.deepEqual(inferBlocks('턴테이블로 음반 변환하기. 기차 표를 예매. 결제 내역'),[])
 assert.deepEqual(inferBlocks('체크리스트와 메모, 표를 넣고 채팅은 빼줘'),['check','note','sheet'])
 assert.deepEqual(inferBlocks('미세먼지 지도와 타이머, 메모와 일정 관리'),['mapSearch','timer','note','agenda'])
 assert.deepEqual(inferBlocks('메모는 빼고 타이머를 넣어줘'),['timer'])
 assert.deepEqual(inferBlocks('설명입니다. '.repeat(4000)+'채팅과 프로필을 넣고 싶어.'),['rooms','editMe'])
 assert.deepEqual(unpack('constructor,xxx,check,check,sheet,ui:constructor'),['check','sheet'])
 assert.equal(editBlocks('메모를 맨 앞으로 옮겨줘','sheet,note',false).value,'note,sheet')
 assert.equal(editBlocks('메모를 삭제해줘','note',false).value,'')
 assert.equal(editBlocks('표 추가해줘','note',true).value,undefined)
 assert.equal(editBlocks('메모 넣지 마','sheet',false),undefined)
})
test('new home flows, locked features, undo, speech, export, durable settings, ranker preview',async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true})
 const errors=[]
 try{
 for(const [os,width,height] of [['ios',1440,955],['android',390,844],['ios',320,670]]){
  const p=await b.newPage({viewport:{width,height},offline:true,reducedMotion:'reduce'})
  p.on('pageerror',e=>errors.push(e.message))
  p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url().slice(0,80))})
  p.setDefaultTimeout(3800)
  await p.goto(url+'?os='+os+'#cue')
  const meta=await p.evaluate(()=>window.library)
  const apps=meta.apps.map(a=>({...a,specs:meta.screens.filter(s=>s.appId===a.key)}))
  assert.equal(apps.length,63)
  for(const [request,key] of [
   ['연극 리허설에 조명 큐 찍어두고 대본도 봐야 돼','cue'],
   ['연습실 대관 시간을 조정하는 앱','stage'],
   ['리허설 도중에 조명이 켜진 시점을 대본에 표시해줘','cue'],
   ['대본을 가리지 않고 리허설 중 조명 큐를 한 번에 기록해 줘','cue'],
   ['무대에서 조명 큐를 반복 기록할래','cue'],
   ['바이닐 레코드를 들으며 감상 메모를 남기는 앱','vinyl'],
   ['LP를 디지털 파일로 변환해 곡을 분리해 줘','rip'],
   ['키캡 쇼핑몰에 텐키리스 키보드 배열 필터 넣어 줘','keycaps']
  ]){
    const matches=searchApps(apps,request)
    assert.equal(matches[0]?.app.key,key,request)
    assert.ok(!needsTopic(matches),request)
  }
  for(const text of ['은행 대기번호를 확인하는 앱','키보드에서 언어를 바꾸는 단축키 배열을 알려줘','회사 식당에서 대기표를 뽑기보다 식권을 사려 해'])assert.ok(needsTopic(searchApps(apps,text)),text)
  const btn=name=>p.getByRole('button',{name,exact:true})
  const phone=p.locator('.phone:visible').first()
  const at=async selector=>phone.locator(selector).click()
  await btn('말로 앱 찾기').click()
  await btn('키캡 쇼핑').click()
  await btn('예시 찾기').click()
  await p.locator('.iv-options,.iv-results').waitFor()
  if(await p.locator('.iv-options').count())await btn('건너뛰고 세 안 보기').click()
  await p.locator('[data-choose-block=sheet][aria-pressed=true]').waitFor()
  await p.locator('.iv-card').first().click()
  await at('[data-open-block=sheet]')
  await phone.locator('textarea[aria-label="행 1 열 1"]').fill('공방 A')
  await phone.getByText('행 추가',{exact:true}).click()
  assert.equal(await phone.locator('tr').count(),5)
  const sheet=phone.locator('[data-qa=editable-sheet]')
  const tap=name=>sheet.getByRole('button',{name,exact:true}).click()
  await tap('열 추가')
  await tap('열 추가')
  const header=sheet.getByLabel('제목 열 5',{exact:true})
  assert.ok(await header.evaluate(el=>{
   const {left,right}=el.getBoundingClientRect(),wrap=el.closest('.hk-table').getBoundingClientRect()
   return el===document.activeElement&&left>=wrap.left-1&&right<=wrap.right+1
  }))
  await header.fill('인원')
  await tap('이전 열 보기')
  await tap('다음 열 보기')
  await tap('행·열 삭제')
  assert.equal(await sheet.getByRole('button',{name:'카드로 보기'}).count(),0)
  await tap('5열 삭제')
  await tap('표 변경 취소')
  assert.equal(await header.inputValue(),'인원')
  await tap('완료')
  await tap('카드로 보기')
  assert.equal(await sheet.locator('article').count(),4)
  await tap('표로 보기')
  await phone.locator('.hk-page header button').click()
  await btn('요소 바꾸기').click()
  await p.locator('#style-ask').fill('메모를 넣어줘')
  await p.locator('#style-ask').press('Enter')
  await p.locator('.edit-reply').getByText('적용',{exact:true}).click()
  await p.locator('[data-kit-item=note]').waitFor()
  await btn('메모 앞으로').click()
  await p.locator('[title="홈 바로가기 잠금"]').click()
  assert.ok(await p.locator('.ui-undo').isDisabled())
  await p.locator('[title="홈 바로가기 잠금"]').click()
  await p.locator('.ui-undo').click()
  assert.equal(await p.locator('[data-kit-item]').last().getAttribute('data-kit-item'),'note')
  await p.locator('#style-ask').fill('다음 달 달력에서 예약 날짜를 고르고 싶어요')
  await p.locator('#style-ask').press('Enter')
  await p.locator('.kl-open[aria-expanded=true]').waitFor()
  await p.locator('[data-suggest=pro-month]').click()
  await phone.locator('[data-ui-demo=pro-month]').waitFor()
  await btn('개발 지시서').click()
  const doc=await p.locator('.brief-doc textarea').inputValue()
  assert.ok(doc.includes('월간 달력')&&doc.includes('배송 조회')&&!doc.includes('공방 A'))
  await btn('지시서 닫기').click()
  await btn('패널 닫기').click()
  await at('.hk-page header button')
  await at('[data-open-block=sheet]')
  assert.equal(await phone.locator('textarea[aria-label="행 1 열 1"]').inputValue(),'공방 A')
  await p.reload()
  await at('[data-open-block=sheet]')
  assert.notEqual(await phone.locator('textarea[aria-label="행 1 열 1"]').inputValue(),'공방 A')
  await p.close()
 }
 }finally{await b.close()}
 assert.deepEqual(errors,[])
})
test('23 quick actions open and return on a 320px phone',async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true}),errors=[]
 try{
  const p=await b.newPage({viewport:{width:390,height:830},offline:true,reducedMotion:'reduce'})
  p.setDefaultTimeout(5200)
  p.on('pageerror',e=>errors.push(e.message))
  await p.goto(url+'?os=android&w=320&h=690#sj-cue-02')
  const keys=blocks.map(b=>b[0])
  assert.equal(keys.length,23)
  await p.evaluate(ids=>localStorage.setItem('studio4.styles',JSON.stringify({'sj-cue-02':{kit:ids.join(),kitPos:'bottom'}})),keys)
  await p.reload()
  const phone=p.locator('.phone:visible')
  for(const key of keys){
   if(!await phone.locator('.hk-options:visible').count())await phone.locator('[aria-label="전체 바로가기"]').click()
   await phone.locator('.hk-options [data-open-block="'+key+'"]').click()
   if(['sheet','timer','note','check','chart','board'].includes(key)){
    await phone.locator('[data-hk-page="'+key+'"]').waitFor()
    if(key==='check'){
     await phone.getByLabel('할 일',{exact:true}).fill('조명 점검')
     await phone.getByLabel('할 일 추가').click()
     await phone.getByText('조명 점검',{exact:true}).click()
     await phone.getByText('1 / 1 완료').waitFor()
    }
    if(key==='timer'){
     await phone.getByText('15분',{exact:true}).click()
     await phone.locator('.hk-time .hk-primary').click()
     await phone.getByText('잠시 멈춤',{exact:true}).click()
     await phone.locator('.hk-time').getByText('초기화',{exact:true}).click()
     assert.equal(await phone.locator('.hk-time output').textContent(),'15:00')
    }
    await phone.locator('.hk-page header button').click()
   }else{
    await phone.locator('[data-story="'+key+'"]').waitFor()
    await phone.locator('.j-bar [data-qa=back]').click()
    await phone.locator('[data-story]').waitFor({state:'hidden'})
   }
  }
 }finally{await b.close()}
 assert.deepEqual(errors,[])
})
test('all 60 catalogue controls are reachable in a themed app without network',async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true}),errors=[]
 try{
  const p=await b.newPage({viewport:{width:1400,height:995},offline:true,reducedMotion:'reduce'})
  p.setDefaultTimeout(4000)
  p.on('pageerror',e=>errors.push(e.message))
  p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url().slice(0,100))})
  await p.goto(url+'?os=android&w=320&h=690#sj-rip-02')
  await p.locator('[aria-label="요소 바꾸기"]').click()
  await p.locator('.kl-open').click()
  for(const {id,actions} of entries){
   await p.locator('.kl select').selectOption({label:actions[0]})
   await p.locator('[data-suggest="'+id+'"]').click()
   const demo=p.locator('.phone:visible [data-ui-demo="'+id+'"]')
   await demo.waitFor()
   const fits=await demo.evaluate(el=>{
    const area=el.closest('.hk-page')
    return area.scrollWidth<=area.clientWidth+2
   })
   if(!fits)errors.push('overflow '+id)
   const first=demo.locator('button:visible:not(:disabled)').first()
   if(await first.count())await first.click()
   await p.locator('.phone:visible .hk-page>header button').click()
  }
 }finally{await b.close()}
 assert.deepEqual(errors,[])
})
