import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'
import {mkdir} from 'node:fs/promises'

const out='.local/qa'
await mkdir(out,{recursive:true})
const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'})
const url=pathToFileURL(process.argv[2]||'dist/index.html').href
const cases=[
 ['Merlin Bird ID','observation','관찰 추가'],['Modacity','practice','BPM 늘리기'],['Ravelry','craft','한 단 완성'],
 ['Goodreads','reading','한 쪽 읽기'],['Planta','care','흙 상태 살피기'],['ProBikeGarage','maintenance','브레이크 점검'],
 ['Backloggd','collection','다음에 할 게임'],['Grocy','inventory','한 개 출고']
]
try{
 for(const [brand,kind,action] of cases){
  const page=await browser.newPage({viewport:{width:1270,height:860},offline:true,reducedMotion:'reduce'})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.setDefaultTimeout(5500)
  try{
   await page.goto(url)
   await page.getByLabel('서비스 아이디어').fill(brand+' 같은 앱을 만들고 싶어')
   await page.getByRole('button',{name:'디자인 시작',exact:true}).click()
   await page.getByRole('button',{name:'처음부터 체험',exact:true}).click()
   const tool=page.locator('.ph-run .nt-tool[data-kind='+kind+']')
   await tool.waitFor()
   if(kind==='observation')await tool.getByLabel('관찰한 대상').fill('큰오색딱따구리')
   const before=await tool.innerText()
   await tool.getByRole('button',{name:action,exact:true}).click()
   const after=await tool.innerText()
   assert.notEqual(after,before)
   await page.locator('.ph-run').screenshot({path:out+'/tool-'+kind+'.png'})
   assert.deepEqual(errors,[])
   console.log('PASS',kind,action)
  }finally{await page.close()}
 }
}finally{await browser.close()}
