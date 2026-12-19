// Same controls, three different compositions. No model calls.
import {readFileSync,mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
const html=readFileSync('dist/index.html','utf8')
const block=(kind,label,...items)=>({kind,label,items,span:'full'})
const timer=block('timer','집중 시간','25','45','60')
const tasks=block('checklist','오늘 할 일','영어 지문 읽기','연습 문제 풀기')
const stats=block('stats','오늘의 기록','누적 시간|1시간 15분','완료한 세션|3회')
function concept(nav,title,reason,bg,ink,accent,round,blocks){
 return {nav,title,reason,bg,ink,accent,round,font:'sans',pages:[{name:'집중',blocks},{name:'기록',blocks:[stats,tasks]}]}
}
const design={name:'온점',variants:[
 concept('bar','저녁 호수','하루를 마무리하며 한 가지 일에 집중해요.','#F8F6F1','#193143','#193143',22,[{...timer,look:'horizon'},tasks,stats]),
 concept('rail','오비트','눈금 위의 빛이 남은 시간을 알려줘요.','#101114','#F7F8FF','#C2FA62',16,[{...timer,look:'orbit'},stats,tasks]),
 concept('tabs','포스터','목록을 확인하고 집중 시간을 설정해요.','#FAF9F5','#18191C','#304EE6',12,[tasks,{...timer,look:'print'},stats])
]}
mkdirSync('.local/qa',{recursive:true})
const browser=await chromium.launch({channel:'chrome'})
try{
 const p=await browser.newPage({viewport:{width:1360,height:1280}})
 p.setDefaultTimeout(4000)
 const draft=design=>JSON.stringify({idea:'공부 시간과 할 일을 기록하는 앱',surface:'both',composition:{origin:'local',design,index:0}})
 let data=draft(design)
 await p.route('**/*',r=>r.request().isNavigationRequest()?r.fulfill({contentType:'text/html',body:html.replace('<body>',()=>'<body><script type="application/json" id="uipick-draft">'+data+'</script>')}):r.abort())
 await p.goto('http://localhost/')
 const q=s=>p.locator(s)
 await q('.cg-hit').first().waitFor()
 await p.evaluate(()=>document.fonts.ready)
 await p.waitForTimeout(400)
 assert.equal(await q('.cg-grid .co-nav > :not(nav)').count(),0)
 assert.equal(await q('.cg-grid .ph-frame').getByText(design.name,{exact:true}).count(),0)
 await q('.cg-grid').screenshot({path:'.local/qa/concepts.png'})
 for(let i=0;i<3;i++){
  await q('.cg-hit').nth(i).click()
  const frame=q('.cg-try .mt-timer')
  await frame.getByText('45분',{exact:true}).click()
  assert.equal(await frame.getByRole('timer').innerText(),'45:00')
  await frame.getByText('시작',{exact:true}).click()
  await frame.getByText('일시정지',{exact:true}).click()
  await frame.getByRole('button',{name:'타이머 초기화'}).click()
  assert.equal(await frame.getByRole('timer').innerText(),'45:00')
  assert.ok(await frame.evaluate(x=>x.scrollWidth<=x.clientWidth+1))
  const nav=q('.cg-try .co-nav nav')
  await nav.getByRole('button',{name:'기록'}).click()
  assert.equal(await nav.locator('[aria-current=page]').innerText(),'기록')
  await nav.getByRole('button',{name:'집중'}).click()
  assert.equal(await nav.locator('[aria-current=page]').innerText(),'집중')
  await p.getByText('전체 시안',{exact:true}).click()
 }
 await q('.cg-switch').getByText('웹').click()
 await q('.cg-hit').nth(1).click()
 const webNav=q('.cg-try .wb-site>header nav')
 await webNav.getByRole('button',{name:'기록'}).click()
 assert.equal(await webNav.locator('[aria-current=page]').innerText(),'기록')
 data=draft({...design,variants:design.variants.map(v=>({...v,pages:v.pages.slice(0,1)}))})
 await p.reload()
 await q('.cg-hit').first().waitFor()
 assert.equal(await q('.co-steps,.co-nav').count(),0)
 assert.equal(await q('.cg-grid .ph-frame').getByText(design.name,{exact:true}).count(),0)
 await q('.cg-hit').first().click()
 assert.equal(await q('.cg-route').count(),0)
 await p.getByText('전체 시안',{exact:true}).click()
 await q('.cg-switch').getByText('웹').click()
 await q('.wb-site .co-page').first().waitFor()
 assert.equal(await q('.wb-site>header,.wb-site .wb-wordmark').count(),0)
 assert.ok(await q('.wb-site[data-composed=rail]').evaluate(x=>x.querySelector('.co-page').clientWidth===x.clientWidth))
 console.log('3 layouts: timer, page navigation and single-view app/web chrome OK')
}finally{await browser.close()}
