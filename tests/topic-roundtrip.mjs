import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const browser=await chromium.launch({executablePath:process.env.CHROMIUM})
let failures=0
try{
 for(const [topic,width] of [['공부 시간을 기록하고 친구들과 비교하는 앱',1440],['카페를 지도에서 찾고 저장하는 앱',1280],['운동한 날과 목표를 기록하는 운동 앱',1024]]){
  const page=await browser.newPage({viewport:{width,height:840}})
  page.setDefaultTimeout(16000)
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  try{
   await page.goto('http://127.0.0.1:3000/')
   const idea=page.getByLabel('서비스 아이디어',{exact:true})
   await idea.fill(topic)
   await idea.press('Enter')
   await page.getByRole('button',{name:'없어요, AI에 맡길게요'}).click()
   await page.getByText('이걸로 시작',{exact:true}).first().click()
   const input=page.getByLabel('디자인 변경 대화')
   await input.fill('일일 점검 화면을 만들어줘. 메모 입력칸과 완료 횟수 카운터, 확인과 제출 체크리스트를 넣어줘')
   await input.press('Enter')
   await page.getByRole('button',{name:'수정 전후 비교'}).click()
   const dialog=page.getByRole('dialog',{name:'수정 전후 비교'})
   await dialog.getByRole('button',{name:'일일 점검 실행하기'}).click()
   await dialog.getByLabel('메모',{exact:true}).fill('테스트')
   await dialog.getByLabel('늘리기').click()
   await dialog.getByText('제출',{exact:true}).click()
   assert.equal(await dialog.locator('.co-counter b').innerText(),'1')
   assert.ok(await dialog.evaluate(d=>d.scrollWidth<=d.clientWidth+1))
   await dialog.getByRole('button',{name:'돌아가기'}).click()
   await dialog.getByRole('button',{name:'일일 점검',exact:true}).first().click()
   assert.equal(await dialog.getByLabel('메모',{exact:true}).inputValue(),'테스트')
   assert.equal(await dialog.locator('.co-counter b').innerText(),'1')
   assert.deepEqual(errors,[])
   console.log(width,topic,'OK')
  }catch(e){failures++;console.log(width,topic,e.message.slice(0,380),(await page.locator('body').innerText()).slice(-250))}
  finally{await page.close()}
 }
}finally{await browser.close()}
assert.equal(failures,0)
