import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
const browser=await chromium.launch({channel:'chrome'})
try{
 const url=pathToFileURL('dist/index.html').href
 const page=await browser.newPage()
 page.setDefaultTimeout(5000)
 await page.goto(url)
 await page.locator('[data-surface="both"]').first().click()
 await page.locator('.ip-write textarea').fill('미용실에서 날짜와 시간을 선택해 예약합니다')
 await page.getByRole('button',{name:'디자인 시작',exact:true}).click()
 await page.locator('.u-current').click()
 await page.getByText('버전 저장·복원',{exact:true}).first().click()
 await page.getByLabel('버전 이름').fill('첫 시안')
 await page.locator('.version-panel form button').click()
 await page.locator('.version-panel article').first().waitFor()
 const snapshot=await page.evaluate(()=>Object.entries(localStorage).find(([key])=>key.startsWith('uipick.snapshot.')))
 const other=await browser.newPage({viewport:{width:390,height:844}})
 other.setDefaultTimeout(5000)
 await other.goto(url)
 const html=(await readFile('dist/index.html','utf8')).replace("connect-src 'none'","connect-src 'self'")
 const host='https://team.example.test/'
 let saved
 let fail=true
 for(const tab of [page,other]){
  await tab.route(host+'**',route=>{
   const path=new URL(route.request().url()).pathname
   if(path==='/')return route.fulfill({contentType:'text/html',body:html})
   if(path==='/api/status')return route.fulfill({json:{token:'test'}})
   if(path!=='/api/versions')return route.abort()
   const body=route.request().postDataJSON()
   if(body.design){
    if(fail)return route.fulfill({status:503,json:{}})
    saved=body
    return route.fulfill({json:{saved:true}})
   }
   return route.fulfill({json:body.key?saved.design:[{...saved,name:saved.design.name,at:new Date().toISOString()}]})
  })
  await tab.goto(host)
 }
 await page.evaluate(([key,data])=>localStorage.setItem(key,data),snapshot)
 await page.getByRole('button',{name:'내 프로젝트',exact:true}).first().click()
 await page.getByText('버전 복원',{exact:true}).click()
 page.on('dialog',d=>d.accept())
 await page.getByText('서버에 저장',{exact:true}).click()
 await page.getByText(/서버 저장소 연결/).waitFor()
 fail=false
 await page.getByText('서버에 저장',{exact:true}).click()
 await page.getByText('서버에 저장했어요.').waitFor()
 await other.getByRole('button',{name:'내 프로젝트',exact:true}).first().click()
 await other.getByText('버전 복원',{exact:true}).click()
 await other.getByText('서버 버전 불러오기').click()
 await other.getByText('살펴보기',{exact:true}).click()
 await other.getByText('설계와 구현 화면 비교').click()
 const capture={name:'test.png',mimeType:'image/png',buffer:await other.screenshot()}
 for(const input of await other.locator('.version-panel input[type=file]').all())await input.setInputFiles(capture)
 await other.getByText('겹쳐 보기').click()
 await other.getByAltText('구현',{exact:true}).click()
 await other.getByLabel('차이 설명').fill('간격을 8px로')
 await other.locator('.version-panel select[aria-label=처리]').selectOption('수정')
 assert.match(await other.getByLabel('수정 지시',{exact:true}).inputValue(),/간격을 8px로/)
 await other.locator('.version-panel select[aria-label=처리]').selectOption('해결')
 assert.equal(await other.getByLabel('수정 지시',{exact:true}).count(),0)
 await other.getByText('전체를 사본으로 열기',{exact:true}).click()
 await other.waitForFunction(()=>JSON.parse(localStorage.getItem('uipick.v1.projects'))?.length)
 const restored=await other.evaluate(()=>JSON.parse(localStorage.getItem('uipick.v1.projects'))[0])
 const old=JSON.parse(snapshot[1]).design
 assert.notEqual(restored.id,old.id)
 assert.deepEqual(restored.web,old.web)
 assert.deepEqual(restored.screens,old.screens)
 await other.setViewportSize({width:1440,height:900})
 await other.locator('.u-export').click()
 await other.locator('.pick-script h3').filter({hasText:'요구사항 반영 점검'}).waitFor()
 const pdf=await other.pdf({preferCSSPageSize:true,path:'.local/day7-check.pdf'})
 assert.ok(pdf.length>10000)
 const scope=other.getByLabel('지시서 범위')
 await scope.selectOption({index:1})
 await other.getByText(/작업 범위는 선택한 화면 하나/).first().waitFor({state:'attached'})
 await other.evaluate(()=>{Object.defineProperty(navigator,'clipboard',{value:undefined});document.execCommand=()=>false})
 await other.locator('.pick-export-copy').click()
 const manual=other.getByLabel('복사할 지시서')
 await manual.waitFor()
 assert.match(await manual.inputValue(),/작업 범위는 선택한 화면 하나/)
}finally{await browser.close()}
