import assert from 'node:assert/strict'
import {chromium} from 'playwright'

const app=new URL(process.argv.includes('--demo')?'../demo/UI-PICK.html':'../dist/index.html',import.meta.url).href
const browser=await chromium.launch({channel:'chrome',executablePath:process.env.UIPICK_CHROMIUM})
const samples=[
 ['스터디 카페에서 공부 타이머가 아니라 빈자리를 확인하고 싶어.','빈자리·좌석 배치도','타이머'],
 ['동아리에서 쓸 건 채팅이 아니라 투표야.','투표','채팅'],
 ['공연 포스터에 사진은 빼지 말고 메모도 추가해 줘.','사진 첨부',''],
]
try{
 for(const [i,[text,keep,drop]] of samples.entries()){
  const page=await browser.newPage({viewport:i===0?{width:390,height:844}:{width:1360,height:940},reducedMotion:'reduce'})
  const button=name=>page.getByRole('button',{name,exact:true})
  const errors=[]
  page.on('pageerror',error=>errors.push(error.message))
  page.setDefaultTimeout(15000)
  await page.route('**/*',route=>route.request().url()===app?route.continue():route.abort())
  try{
   await page.goto(app)
   await page.getByLabel('서비스 아이디어',{exact:true}).fill(text)
   await button('시안 만들기').click();await button('없어요, AI에 맡길게요').click()
   await page.locator('.cg-option').nth(2).waitFor()
   await button('기획 수정').click()
   await page.getByLabel('앱 목적').waitFor()
   const pills=group=>page.locator('.gs-group.'+group+' .gs-pills span').allTextContents()
   const required=await pills('required'), excluded=await pills('excluded')
   assert.ok(required.includes(keep)&&!excluded.includes(keep),JSON.stringify({text,required,excluded}))
   if(drop)assert.ok(excluded.includes(drop)&&!required.includes(drop),JSON.stringify({text,required,excluded}))
   await button('3개 시안 만들기').click()
   await page.locator('.cg-option').nth(2).waitFor()
   if(i===0)assert.equal(await page.locator('.cg-option :is([data-form=hall],[data-form=desks],[data-form=roomplan])').count(),3)
   assert.deepEqual(errors,[])
   console.log('PASS',text,required,excluded)
  }finally{await page.close()}
 }
}finally{await browser.close()}
