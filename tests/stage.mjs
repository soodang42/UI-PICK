// Interactive vector scenes with no network, product-specific fixtures or provider keys.
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {readFileSync} from 'node:fs'

const html=readFileSync('dist/index.html','utf8')
const line='0|stage|영역|fields=a,b h=192 bg=#183555 end=#3650AC'
const layers=[
 '1|mark||shape=path d=M 0 96 Q 80 0 160 96 L 320 96 stroke=#FFFFFF fill=none repeat=6 dy=4',
 '1|mark||shape=ellipse x=a:0:320 y=b:0:190 w=ratio:12:90 h=16 rotate=b:0:180 fill=#609DF7 end=#D2EEFF',
 '1|mark|표식|shape=circle x=70 y=45 r=14 key=mark value=1 active=#CA1234 fill=#FFAAAA',
 '1|mark|합산|shape=text x=180 y=120 read=ratio fill=#FFFFFF when=mark:1'
]
const controls=['0|derive||key=ratio op=avg fields=a,b','0|range|가로|key=a value=20 max=200','0|range|세로|key=b value=40',
 '0|set|한 칸|key=b delta=4','0|read|평균|key=ratio','0|save|남기기|key=test fields=a,b','0|log|기억|key=test']
const design={name:'흔적',variants:['bar','rail','tabs'].map((nav,i)=>({
 title:'좌표 '+i,reason:'나만의 좌표를 조작해요.',bg:'#F8F6EF',ink:'#223445',accent:'#104982',round:16,font:'sans',nav,
 pages:[{name:'평면',blocks:[{kind:'layout',label:'그리기',items:[line,...layers,...controls],span:'full'}]}]
}))}
const data=JSON.stringify({idea:'위치 변화를 표현하는 앱',surface:'app',composition:{origin:'local',design,index:0,prompt:'모양을 따라'.repeat(1750)}})
const browser=await chromium.launch({channel:'chrome'})
try{
 for(const width of [1360,390]){
  const p=await browser.newPage({viewport:{width,height:960}})
  p.setDefaultTimeout(4000)
  const errors=[]
  p.on('pageerror',err=>errors.push(err.message))
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await p.route('**/*',r=>r.request().isNavigationRequest()?r.fulfill({contentType:'text/html',body:html.replace('<body>',()=>'<body><script type="application/json" id="uipick-draft">'+data+'</script>')}):r.abort())
  await p.goto('http://localhost/')
  await p.locator('.cg-hit').first().click()
  const section=p.locator('.cg-try .free-space').first()
  const scene=section.locator('svg.artboard')
  const ell=scene.locator('ellipse')
  const dot=scene.getByRole('button',{name:'표식'})
  assert.equal(await ell.getAttribute('cx'),'32')
  assert.equal(await scene.locator('path').count(),6)
  assert.equal(await scene.locator('text').count(),0)
  await dot.press('Enter')
  assert.equal(await scene.locator('text').textContent(),'합산30')
  await scene.press('ArrowRight')
  assert.equal(await section.getByLabel('가로').inputValue(),'22')
  const bounds=await scene.boundingBox()
  await p.mouse.move(bounds.x+bounds.width*.4,bounds.y+bounds.height*.5)
  await p.mouse.down()
  await p.mouse.move(bounds.x+bounds.width*.75,bounds.y+bounds.height*.8,{steps:5})
  await p.mouse.up()
  const v=Number(await section.getByLabel('가로').inputValue())
  assert.ok(Math.abs(v-150)<=2)
  assert.ok(Math.abs(Number(await ell.getAttribute('cx'))-240)<=4)
  await section.locator('.free-save').click()
  await section.getByRole('button',{name:'한 칸'}).click()
  assert.ok(Math.abs(Number(await section.getByLabel('세로').inputValue())-84)<=1)
  await section.getByRole('button',{name:'불러오기'}).click()
  assert.ok(Math.abs(Number(await section.getByLabel('세로').inputValue())-80)<=1)
  assert.ok(await section.evaluate(x=>x.scrollWidth<=x.clientWidth+1))
  assert.deepEqual(errors,[])
  await p.close()
  console.log(width,'px dynamic range, derived value, drag, keyboard, restore OK')
 }
}finally{await browser.close()}
