// Browser-only fixture. No paid traffic. Exercise partial retries and cross-batch links.
import {readFileSync,mkdirSync} from 'node:fs'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const html=readFileSync('dist/index.html','utf8').replace("connect-src 'none'","connect-src 'self'")
mkdirSync('.local/qa',{recursive:true})
const browser=await chromium.launch({channel:'chrome'})
try{
 for(const [total,width,kind] of [[13,390,'앱'],[1,1260,'웹사이트'],[31,1340,'웹사이트']]){
  const page=await browser.newPage({viewport:{width,height:870}})
  const errors=[],calls=[]
  page.setDefaultTimeout(5000)
  page.on('pageerror',e=>errors.push(e.message))
  const screens=Array.from({length:total},(_,i)=>({name:i?'관측 '+i:'밤의 기록',goal:'별빛의 변화를 기록해요'}))
  const plan={name:'별의 숲',directions:['새벽','은하','오로라'],bindings:'',screens}
  await page.route('**/*',route=>{
   const req=route.request(),path=new URL(req.url()).pathname
   const reply=json=>route.fulfill({json})
   if(path==='/')return route.fulfill({contentType:'text/html',body:html})
   if(path==='/api/status')return reply({compose:true,token:'mock',staged:true,available:true,detail_max_krw:16,remaining_krw:2000,model:'테스트 응답'})
   if(path!=='/api/compose')return reply({})
   const {phase,offset,batch}=req.postDataJSON()
   const respond=design=>reply({mode:'ai',source:'ai',design,remaining_krw:2000,cost_krw:3})
   if(phase==='plan')return respond(plan)
   calls.push(offset)
   if(total===13&&calls.length===2)return reply({mode:'rules',error:'timeout',cost_krw:2})
   const pages=screens.slice(offset,offset+batch).map(({name,goal})=>({name,journey:{action:goal,why:'이전 관측과 비교',external:'',recovery:''},
    blocks:[{kind:'illustration',span:'full',label:'별빛 친구',items:['motion|light|100|grow',
     '#132443|none|0|M 15 0 L 185 0 Q 200 0 200 15 L 200 125 Q 200 140 185 140 L 15 140 Q 0 140 0 125 L 0 15 Q 0 0 15 0 Z',
     '#35406F|none|0|M 23 83 Q 101 20 181 74 Q 110 140 23 83 Z',
     '#FFCE67|none|0|M 94 26 Q 100 15 106 26 L 119 50 L 148 56 Q 157 58 150 66 L 128 87 L 131 111 Q 131 121 121 117 L 100 106 L 77 116 Q 66 121 69 108 L 73 85 L 51 66 Q 44 58 54 55 L 81 50 Z',
     'none|#252442|5|M 85 67 L 85 71 M 115 67 L 115 71',
     'none|#643950|3|M 94 76 Q 100 83 106 76',
     'none|#FA875B|5|M 76 77 L 81 77 M 119 77 L 124 77',
     'none|#FFFFFF|2|M 35 29 L 35 41 M 29 35 L 41 35 M 156 93 L 156 103 M 151 98 L 161 98']},
     {kind:'layout',span:'full',label:'하늘',items:['0|text|오늘은 어떤 별을 봤나요?|size=21 weight=800','0|range|빛의 세기|key=light value=10 max=100']},
     {kind:'button',span:'full',label:'마지막 기록 열기',items:[screens.at(-1).name]}]}))
   return respond({name:plan.name,variants:plan.directions.map((title,i)=>({title,reason:'밤하늘의 색을 담아요',ink:'#15213A',bg:'#F7F9FD',accent:'#3654D2',font:'sans',round:16,nav:['tabs','rail','bar'][i],pages}))})
  })
  await page.goto('http://localhost/')
  const q=s=>page.locator(s),click=name=>page.getByRole('button',{name,exact:true}).first().click()
  await q('.ip-write textarea').fill('별 관측 기록을 남기는 '+kind+' 만들고 싶어')
  await q('.ip-write textarea').press('Shift+Enter')
  assert.match(await q('.ip-write textarea').inputValue(),/\n/)
  await q('.ip-write textarea').press('Enter')
  await q('.co-plan').waitFor()
  assert.equal(await q('.co-plan li').count(),total)
  await click('전체 화면 만들기')
  if(total===13)await click('이어서 제작')
  await q('.cg-hit').first().click()
  assert.deepEqual(calls,total===13?[0,3,3,6,9,12]:Array.from({length:Math.ceil(total/3)},(_,i)=>3*i))
  await q('svg[aria-label="별빛 친구"]').first().waitFor()
  const last=q('svg[aria-label="별빛 친구"] path').last()
  const before=await last.getAttribute('style')
  await q('.free-range input').first().press('End')
  assert.notEqual(await last.getAttribute('style'),before)
  await page.waitForTimeout(500)
  await page.screenshot({path:'.local/qa/staged-'+total+'.png'})
  if(total>1){
   await click('마지막 기록 열기')
   assert.match(await q('.co-journey summary').innerText(),new RegExp(total+' / '+total))
  }
  assert.deepEqual(errors,[])
  console.log(kind,total,'ok')
  await page.close()
 }
}finally{await browser.close()}
