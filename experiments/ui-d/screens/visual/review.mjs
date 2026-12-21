// Run from screens with Node 24+ and the same local Chrome used for the studio.
// node visual/review.mjs --output ../../../.local/ui-studio-release/미감평가.html
import {chromium} from 'playwright'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {parseArgs} from 'node:util'
import {resolve,dirname} from 'node:path'
import assert from 'node:assert/strict'
import {createElement} from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
import * as icons from 'lucide-react'
import {entries} from '../ranker/model.ts'

const {values:{output,trial}}=parseArgs({options:{output:{type:'string'},trial:{type:'boolean'}}})
assert(output&&/\.html$/i.test(output),'--output <미감평가.html> 경로를 지정하세요.')
const url=path=>new URL(path,import.meta.url)
const text=path=>readFile(url(path),'utf8')
const source=url(trial?'../preview.trial.html':'../preview.html')
const destination=resolve(output)
assert(!/[/\\]preview(?:\.trial)?\.html$/i.test(destination),'스튜디오 파일을 평가 파일로 바꿀 수 없습니다.')

// Fixed cases from ten different apps. Use the normal UI for each captured state.
const scenarios=[
 ['sj-app-01','pro-magazine','필름 카메라 대여 시안을 표지와 함께 넘겨보는 화면이에요.'],
 ['sj-stage-01','pro-week','리허설 시간을 두 개 선택한 상태예요.',async d=>{
   await d.locator('.ms-week button').nth(9).click()
   await d.locator('.ms-week button').nth(18).click()
 }],
 ['sj-keycaps-02','pro-products','키캡을 가격순으로 정렬하고 한 상품을 찜했어요.',async d=>{
   await d.locator('.ex-catalog button').click()
   await d.locator('.ex-heart').first().click()
 }],
 ['sj-ramen-03','waiting-queue','앞에 있던 한 팀이 입장한 뒤의 대기표예요.',d=>d.locator('.ms-main').click()],
 ['sj-walk-02','pro-map-list','산책 중 들를 곳을 고르면 지도에 경로가 나타나요.',d=>d.locator('.ex-locations button').first().click()],
 ['sj-bouquet-03','share-sheet','꽃 배송 일정을 공유할 상대를 선택했어요.',async d=>{
   await d.locator('.kd-choice-line button').click()
   await d.locator('.kd-sheet-list button').nth(1).click()
 }],
 ['sj-rip-02','pro-steps','LP 음원을 변환하는 중에 세 번째 단계를 열었어요.',d=>d.locator('.ms-stages button').nth(2).click()],
 ['sj-garden-02','pro-dock','온실 관리 시안 하나를 보관하고 홈 메뉴에 머물러 있어요.',d=>d.locator('.kd-entry').nth(1).click()],
 ['sj-night-01','pro-aurora','잠들기 전에 듣는 소리를 보관함에 저장하기 전이에요.'],
 ['sj-clay-01','toast','도자기 실험 항목을 관심 목록에 추가한 직후예요.',d=>d.locator('.ms-bookmarks button').first().click()]
]

const browser=await chromium.launch({channel:'chrome',headless:true})
const shots=[],errors=[]
try{
 for(const [screen,control,context,interact] of scenarios){
  const page=await browser.newPage({
   offline:true,viewport:{width:1440,height:1046},deviceScaleFactor:2,
   locale:'ko-KR',timezoneId:'Asia/Seoul',reducedMotion:'reduce'
  })
  page.setDefaultTimeout(8000)
  page.on('pageerror',e=>errors.push(screen+' '+e.message))
  page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(screen+' 네트워크 요청')})
  await page.goto(source.href+'?os=ios#'+screen)
  const phone=page.locator('.phone:visible')
  await phone.waitFor()
  assert.equal(await phone.getAttribute('data-id'),screen)
  const meta=await page.evaluate(id=>{
   const s=window.library.screens.find(row=>row.id===id)
   const app=window.library.apps.find(row=>row.key===s.appId)
   return {app:app.key,title:app.title,variant:s.title}
  },screen)
  const item=entries.find(row=>row.id===control)
  assert(item,'알 수 없는 요소 '+control)
  await page.getByRole('button',{name:'요소 바꾸기',exact:true}).click()
  await page.locator('.kl-open').click()
  await page.locator('.kl select').selectOption({label:item.actions[0]})
  await page.locator('[data-suggest="'+control+'"]').click()
  const demo=phone.locator('[data-ui-demo="'+control+'"]')
  await demo.waitFor()
  await page.evaluate(()=>document.fonts.ready)
  if(interact)await interact(demo)
  await phone.evaluate(async p=>{
   await Promise.all([...p.querySelectorAll('.hk-page img')].map(img=>img.decode()))
   await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
  })
  const bounds=await phone.boundingBox()
  assert.equal(bounds.width,390)
  assert.equal(bounds.height,844)
  assert(await demo.evaluate(d=>d.closest('.hk-page').scrollWidth<=d.closest('.hk-page').clientWidth+1))
  const screenshot=await phone.screenshot({animations:'disabled'})
  shots.push({screen,control,...meta,name:item.name,context,image:'data:image/png;base64,'+screenshot.toString('base64')})
  console.log(screen,meta.title,item.name)
  await page.close()
 }
}finally{await browser.close()}
assert.deepEqual(errors,[])
assert.equal(new Set(shots.map(row=>row.app)).size,10)
assert.equal(new Set(shots.map(row=>row.control)).size,10)

const set=createHash('sha256').update(JSON.stringify(shots)).digest('hex').slice(0,20)
const payload=JSON.stringify({set,shots}).replaceAll('<','\\u003c')
const font=await readFile(url('../../../../node_modules/pretendard/dist/web/variable/woff2/PretendardVariable.woff2'))
const licenses=await Promise.all([text('../Pretendard-OFL.txt'),text('../../../../node_modules/lucide-react/LICENSE')])
const css=await text('./review-style.css')
const script=await text('./review-app.js')
const html=(await text('./review-page.html'))
 .replace(/\{\{icon:(\w+)\}\}/g,(_,name)=>renderToStaticMarkup(createElement(icons[name],{size:18,strokeWidth:2,'aria-hidden':true})))
 .replace('{{css}}',()=>css.replace('{{font}}',()=>font.toString('base64')))
 .replace('{{payload}}',()=>payload)
 .replace('{{script}}',()=>script)
 .replace('{{licenses}}',()=>licenses.join('\n\n').replaceAll('&','&amp;').replaceAll('<','&lt;'))
await mkdir(dirname(destination),{recursive:true})
await writeFile(destination,html)
console.log(destination,'·',set,'·',Math.round(Buffer.byteLength(html)/1024)+' KB')
