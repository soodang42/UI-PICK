// Check startup, gallery and plan on the actual deliverable, not the dev server.
import assert from 'node:assert/strict'
import {chromium} from 'playwright'

const browser=await chromium.launch({channel:'chrome',executablePath:process.env.UIPICK_CHROMIUM})
const app=new URL(process.argv.includes('--demo')?'../demo/UI-PICK.html':'../dist/index.html',import.meta.url).href
try{
 const page=await browser.newPage({reducedMotion:'reduce'})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.route('**/*',route=>{
  if(route.request().url()===app)return route.continue()
  errors.push('unexpected network request')
  return route.abort()
 })
 await page.goto(app)
 await page.getByLabel('서비스 아이디어',{exact:true}).waitFor()
 await page.evaluate(()=>document.fonts.ready)
 const button=name=>page.getByRole('button',{name,exact:true})
 async function inspect(screen){
  for(const width of [320,360,390,768,1024,1366]){
   await page.setViewportSize({width,height:780})
   await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))))
   const overflow=await page.evaluate(()=>{
    const target=document.querySelector('.gs-group')?.closest('[role=dialog]')||document.querySelector('[role=dialog]')||document.body
    const clipped=[...target.querySelectorAll('button,input,select,textarea')].filter(x=>{
     const b=x.getBoundingClientRect()
     return b.width>0&&b.top>=0&&b.bottom<=innerHeight&&(b.left< -2||b.right>innerWidth+2)&&!x.closest('.cg-scene')
    }).map(x=>x.ariaLabel||x.textContent.slice(0,40))
    return {document:document.documentElement.scrollWidth-innerWidth,dialog:target.scrollWidth-target.clientWidth,clipped}
   })
   assert.ok(overflow.document<=1&&overflow.dialog<=1&&!overflow.clipped.length,
    screen+' '+width+'px '+JSON.stringify(overflow))
  }
  console.log(screen,'6 viewport widths passed')
 }
 await inspect('start')
 await page.getByLabel('서비스 아이디어',{exact:true}).fill('스터디 카페에서 공부 타이머가 아니라 빈자리를 확인하고 싶어.')
 await button('시안 만들기').click();await button('없어요, AI에 맡길게요').click()
 await page.locator('.cg-option').nth(2).waitFor()
 await inspect('gallery')
 await button('기획 수정').click()
 await page.getByLabel('앱 목적').waitFor()
 await inspect('plan')
 assert.deepEqual(errors,[])
}finally{await browser.close()}
