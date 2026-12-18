// Same controls, three different compositions. No model calls.
import {readFileSync,mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
const html=readFileSync('dist/index.html','utf8')
const block=(kind,label,...items)=>({kind,label,items,span:'full'})
const timer=block('timer','집중 시간','25','45','60')
const tasks=block('checklist','오늘 할 일','영어 지문 읽기','연습 문제 풀기')
const intro=block('layout','오늘의 집중','0|text|오늘의 집중|size=28 weight=820','0|text|12월 19일 · 토요일|size=13')
const stats=block('stats','오늘의 기록','누적 시간|1시간 15분','완료한 세션|3회')
function concept(nav,title,reason,bg,ink,accent,round,blocks){
 return {nav,title,reason,bg,ink,accent,round,font:'sans',pages:[{name:'집중',blocks},{name:'기록',blocks:[stats,tasks]}]}
}
const design={name:'온점',variants:[
 concept('bar','한 번에 하나','중앙의 큰 다이얼로 남은 시간을 확인해요.','#EAF3EF','#10382D','#19725B',24,[timer,tasks,stats]),
 concept('rail','시간 눈금','큰 숫자와 눈금 아래에 오늘의 기록을 정렬했어요.','#141822','#F7F8FF','#B8E76A',10,[intro,timer,stats,tasks]),
 concept('tabs','할 일 보드','할 일을 먼저 고르고 바로 집중을 시작해요.','#F8F5F0','#32282A','#C84426',16,[tasks,timer,stats])
]}
mkdirSync('.local/qa',{recursive:true})
const browser=await chromium.launch({channel:'chrome'})
try{
 const p=await browser.newPage({viewport:{width:1360,height:970}})
 p.setDefaultTimeout(4000)
 const data=JSON.stringify({idea:'공부 시간과 할 일을 기록하는 앱',surface:'app',composition:{origin:'local',design,index:0}})
 await p.route('**/*',r=>r.request().isNavigationRequest()?r.fulfill({contentType:'text/html',body:html.replace('<body>',()=>'<body><script type="application/json" id="uipick-draft">'+data+'</script>')}):r.abort())
 await p.goto('http://localhost/')
 const q=s=>p.locator(s)
 await q('.cg-hit').first().waitFor()
 await p.evaluate(()=>document.fonts.ready)
 await p.waitForTimeout(400)
 await q('.cg-grid').screenshot({path:'.local/qa/concepts.png'})
 for(let i=0;i<3;i++){
  await q('.cg-hit').nth(i).click()
  const frame=q('.cg-try .mt-timer')
  await frame.getByText('45분',{exact:true}).click()
  assert.equal(await frame.getByRole('timer').innerText(),'45:00')
  await frame.getByText('시작',{exact:true}).click()
  await frame.getByText('일시정지',{exact:true}).click()
  assert.ok(await frame.evaluate(x=>x.scrollWidth<=x.clientWidth+1))
  await p.getByText('전체 시안',{exact:true}).click()
 }
 console.log('3 layouts: select duration, start, pause and width OK')
}finally{await browser.close()}
