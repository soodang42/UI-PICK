import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {chromium} from 'playwright'

const source=`
import {createRoot} from 'react-dom/client'
import './src/base.css'
import './src/composed/blocks.css'
import {FreeLayout} from './src/composed/FreeLayout'
const items=[
 '0|icon|일정 관리|value=calendar size=21',
 '0|input|검색|key=q role=search placeholder=기록 검색',
 '0|row||','1|pick|모두|key=period value=all','1|pick|이번 주|key=period value=week','1|pick|이번 달|key=period value=month',
 '0|row||','1|date|날짜|key=day value=2026-12-09','1|time|시간|key=time value=12:00',
 '0|input|항목|key=name placeholder=이름을 입력하세요',
 '0|row||','1|check|반복|key=repeat value=1','1|check|즐겨찾기|key=fav',
 '0|switch|알림 받기|key=notify value=1',
 '0|step|시간 간격|key=n min=0 max=5 value=2 unit=분',
 '0|range|진행도|key=percent min=0 max=100 value=42 unit=%',
 '0|save|저장하기|key=journal fields=name,day,time,n',
 '0|row||','1|reset|초기화|','1|button|자세히|target=정보',
 '0|log|저장한 기록|key=journal',
 '0|button|변경한 버튼|target=정보 bg=#B52950 fg=#FFFFFF radius=5 pad=11',
 '0|button|사용 불가|'
]
const styles=['line','solid','duo','cut']
const colors=['#126765','#2c53be','#8e4484','#913618']
const darkColor=['#aef4e4','#a5c2ff','#ffc0e4','#f7b27d']
function Demo(){
 const dark=location.hash.endsWith('dark')
 return styles.map((craft,i)=>{
  const ink=dark?'#eff2f8':'#171d2f',bg=dark?'#151924':'#ffffff'
  return <div key={craft} className="co-block" data-craft={craft} style={{'--co-bg':bg,'--co-ink':ink,
    '--co-r':'15px','--co-line':'#8882','--co-accent':dark?darkColor[i]:colors[i],
    '--co-on':dark?'#08090A':'#ffffff',background:bg,color:ink}}>
   <FreeLayout live items={items} label="일정" session={craft} navigate={name=>document.title=name}/>
  </div>
 })
}
createRoot(document.getElementById('root')).render(<Demo/>)
`
const out=await build({stdin:{contents:source,loader:'tsx',resolveDir:process.cwd()},bundle:true,write:false,minify:true,
 outfile:'test.js',jsx:'automatic',loader:{'.webp':'empty','.woff2':'dataurl'},define:{'process.env.NODE_ENV':'"production"'}})
const browser=await chromium.launch({channel:'chrome'})
try{
 for(const [width,height,dark] of [[1300,1300,false],[1300,1300,true],[320,750,false],[390,784,true]]){
  const p=await browser.newPage({viewport:{width,height},reducedMotion:'reduce'})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.setDefaultTimeout(3300)
  await p.route('**/*',r=>r.abort())
  await p.setContent('<html lang="ko"><body><div id="root"></div></body></html>')
  if(dark)await p.evaluate(()=>location.hash='dark')
  await p.addStyleTag({content:out.outputFiles.find(x=>x.path.endsWith('.css')).text})
  await p.addStyleTag({content:'body{margin:0;background:#edeef2;overflow:auto}#root{display:grid;gap:12px;grid-template-columns:repeat('+(width>1000?4:1)+',minmax(0,1fr))} .co-block{padding:15px} @media(max-width:400px){.co-block{padding-inline:28px}}'})
  await p.addScriptTag({content:out.outputFiles.find(x=>x.path.endsWith('.js')).text})
  await p.locator('.free-space').last().waitFor()
  await p.evaluate(()=>document.fonts.ready)
  const appearances=new Set()
  for(const scope of await p.locator('.free-space').all()){
   const btn=name=>scope.getByRole('button',{name,exact:true})
   const form=scope.locator('.ff-plain input')
   assert.equal(await scope.locator('.ui-glyph').first().isVisible(),true)
   const field=scope.locator('.ff-plain .ff-editor')
   appearances.add(await field.evaluate(el=>{const s=getComputedStyle(el);return [s.borderRadius,s.boxShadow,s.background].join(' ')}))
   await btn('이번 주').click()
   assert.equal(await btn('이번 주').getAttribute('aria-pressed'),'true')
   await btn('반복').click()
   assert.equal(await btn('반복').getAttribute('aria-pressed'),'false')
   await scope.getByRole('switch').click()
   assert.equal(await scope.getByRole('switch').getAttribute('aria-checked'),'false')
   await btn('시간 간격 감소').click()
   assert.equal(await scope.locator('.fc-stepper b').textContent(),'1분')
   await scope.getByLabel('진행도').press('ArrowRight')
   assert.equal(await scope.getByLabel('진행도').inputValue(),'43')
   await form.fill('작업 일정')
   await btn('저장하기').click()
   await scope.getByRole('button',{name:'저장됨'}).waitFor()
   await btn('자세히').click()
   assert.equal(await p.title(),'정보')
   assert.deepEqual(await btn('변경한 버튼').evaluate(b=>{
     const s=getComputedStyle(b);return [s.backgroundColor,s.color,s.borderRadius,s.padding]
   }),['rgb(181, 41, 80)','rgb(255, 255, 255)','5px','11px'])
   assert.ok(await btn('사용 불가').isDisabled())
   assert.deepEqual(await scope.evaluate(e=>[e,...e.querySelectorAll('.free-node,.fc-stepper,.ff-editor')].filter(x=>x.scrollWidth>x.clientWidth+1).map(x=>x.className)),[])
  }
  assert.equal(appearances.size,4)
  assert.deepEqual(errors,[])
  if(process.env.FREE_QA && width>1000){
    await p.mouse.move(0,0)
    await p.screenshot({path:'.local/fc-'+(dark?'dark':'light')+'.png',fullPage:true})
  }
  console.log('PASS',width,dark?'dark':'light')
  await p.close()
 }
}finally{await browser.close()}
