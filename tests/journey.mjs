// Offline renderer contract. Fixtures never enter the production catalog.
import {chromium} from 'playwright'
import {readFileSync,mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
const layout=(label,...items)=>({kind:'layout',label,items,span:'full'})
const journey={action:'구간별 거리를 입력하고 기록하기',why:'구간 합계로 훈련량을 비교해요.',external:'기기 동기화',recovery:'누락된 구간 다시 입력'}
const pages=[
 {name:'구간 설정',journey,blocks:[layout('훈련 계획',
 '0|col||bg=#10283A end=#175255 fg=#FFFFFF pad=18 radius=20',
 '1|icon|RUN CLUB|value=bolt fg=#BAEDC1','1|text|오늘의 페이스|size=25 weight=800',
 '1|plot|구간 거리|fields=a,b,c','1|calc|목표 거리|fields=a,b,c op=add unit=km',
 '0|grid||cols=2','1|input|첫 구간|key=a value=3 unit=km','1|input|두 번째|key=b value=6 unit=km',
 '0|range|마지막|key=c value=4 max=10','0|switch|일정 추가|key=extra','0|row||when=extra:1',
 '1|date|날짜|key=day','1|time|출발|key=start','0|save|훈련 저장|key=runs required=a,b fields=a,b,c',
 '0|reset|초기화|fields=a,b,c'),{kind:'button',label:'기록 확인',items:['기록장'],span:'full'}]},
 {name:'기록장',journey:{...journey,action:'기록 비교하기'},blocks:[layout('지난 훈련','0|meter|시작 거리|key=a max=10 unit=km','0|log|내 기록|key=runs','0|pad|목표 지점|fields=px,py','0|text|후반|above=px:70','0|set|더 보기|key=more value=1','0|text|오늘도 완주|when=more:1')]}
]
const design={name:'러닝로그',variants:['rail','tabs','bar'].map((nav,i)=>({title:'기록형 '+i,reason:'구간을 비교해요',bg:'#F6F8FA',ink:'#112033',accent:'#0D8077',round:16,font:'sans',nav,pages}))}
const html=readFileSync('dist/index.html','utf8')
mkdirSync('.local/qa',{recursive:true})
const browser=await chromium.launch({channel:'chrome'})
try{
 for(const [surface,width] of [['app',390],['web',1300],['web',360]]){
  const p=await browser.newPage({viewport:{width,height:900}})
  p.setDefaultTimeout(3500)
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  const data=JSON.stringify({idea:'구간별 달리기 훈련 일지',surface,composition:{origin:'local',design,index:0}})
  await p.route('**/*',r=>r.request().isNavigationRequest()?r.fulfill({contentType:'text/html',body:html.replace('<body>',()=>'<body><script type="application/json" id="uipick-draft">'+data+'</script>')}):r.abort())
  await p.goto('http://localhost/')
  const q=s=>p.locator(s)
  await q('.cg-hit').first().click()
  await q('.co-journey summary').click()
  assert.match(await q('.co-journey').innerText(),/기기 동기화/)
  await q('.co-journey summary').click()
  await p.waitForTimeout(300)
  await p.screenshot({path:'.local/qa/journey-'+width+'.png'})
  assert.equal(await q('.free-date').count(),0)
  await q('.free-switch').click()
  await q('.free-date input').fill('2026-12-18')
  await q('.free-time input').fill('12:00')
  const input=q('.free-input input').first()
  await input.fill('')
  await q('.free-save').click()
  await q('.free-space [role=status]').waitFor()
  await input.fill('7')
  assert.match(await q('.free-calc').innerText(),/17km/)
  await q('.free-save').click()
  await q('.free-reset').click()
  await p.getByText('기록 확인',{exact:true}).first().click()
  assert.match(await q('.free-meter').innerText(),/3km/)
  await q('.free-entry button').first().click()
  assert.match(await q('.free-meter').innerText(),/7km/)
  await q('.free-entry button').last().click()
  assert.equal(await q('.free-entry').count(),0)
  await q('.free-plane').click({position:{x:12,y:12}})
  await p.getByLabel('목표 지점 가로').press('End')
  await p.getByText('후반',{exact:true}).waitFor()
  await q('.free-set').click()
  await p.getByText('오늘도 완주').waitFor()
  await q('.co-journey summary').click()
  await q('.co-journey button').first().click()
  assert.equal(await input.inputValue(),'7')
  assert.deepEqual(errors,[])
  console.log(surface,width,'ok')
  await p.close()
 }
}finally{await browser.close()}
