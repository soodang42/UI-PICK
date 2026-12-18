import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {build} from 'esbuild'
import {chromium} from 'playwright'

const destination=new URL('../.local/qa/',import.meta.url)
await mkdir(destination,{recursive:true})
const bundle=await build({stdin:{resolveDir:fileURLToPath(new URL('../src/',import.meta.url)),loader:'tsx',contents:`
 import {createRoot} from 'react-dom/client'
 import {useState,useMemo} from 'react'
 import './base.css'
 import './web/web.css'
 import {makeProject} from './data'
 import {buildComposition} from './composed/generate'
 import {localComposition} from './composed/local'
 import {CompareStudio} from './recommendation/CompareStudio'
 import {Choices} from './composed/Choices'
 import {Screenshot,cropImage,pixels} from './recommendation/Screenshot'
 import {Phone} from './Phone'
 import {makePrompt,serializePrompt} from './export/prompt'
 const seed=makeProject('빙하 관측 기록에 두께와 사진을 모으고 타이머로 관측하는 앱')
 seed.surface='both';seed.activeSurface='web'
 const source=buildComposition(seed,{design:localComposition(seed.idea),index:0,origin:'local'})
 source.screens=[{id:'home',name:'관측소',roles:['a'],elements:[
  {id:'locked',type:'title',label:'잠근 제목',action:'none',locked:true},
  {id:'field',type:'text-field',label:'두께 메모',action:'demo',block:{kind:'field',label:'두께 메모',items:['관측값'],span:'full'}},
  {id:'choice',type:'pro-chips',label:'관측 시간',action:'demo',block:{kind:'choice',label:'관측 시간',items:['15분','25분'],span:'full'}},
  {id:'timer',type:'time-picker',label:'관측 타이머',action:'demo',block:{kind:'timer',label:'관측 타이머',items:['25','15'],span:'full'}},
  {id:'next',type:'primary-button',label:'관측 결과',action:'navigate',target:'result',block:{kind:'button',label:'관측 결과',items:['결과'],span:'full'}},
 ]},{id:'result',name:'결과',roles:['a'],elements:[{id:'result-title',type:'title',label:'관측 결과 화면',action:'none'}]}]
 source.selectedScreen='home';source.journey=['home','result']
 window.original=JSON.stringify(source)
 window.cropCheck=()=>{
  const canvas=document.createElement('canvas');canvas.width=200;canvas.height=100
  const ctx=canvas.getContext('2d')
  ctx.fillStyle='red';ctx.fillRect(0,0,100,100);ctx.fillStyle='blue';ctx.fillRect(100,0,100,100)
  const first=pixels(cropImage(canvas,200,100,{x:100,y:0,width:100,height:100}))
  ctx.fillStyle='green';ctx.fillRect(0,0,100,100)
  return {first,second:pixels(cropImage(canvas,200,100,{x:100,y:0,width:100,height:100})),url:canvas.toDataURL()}
 }
 window.patternCheck=()=>['button','modal','sheet'].map(kind=>{
  const canvas=document.createElement('canvas');canvas.width=400;canvas.height=600
  const ctx=canvas.getContext('2d');ctx.fillStyle=kind==='button'?'#ffffff':'#555555';ctx.fillRect(0,0,400,600)
  ctx.fillStyle=kind==='button'?'#2255cc':'#ffffff';ctx.beginPath()
  ctx.roundRect(kind==='sheet'?0:30,kind==='button'?100:kind==='modal'?180:380,kind==='sheet'?400:340,kind==='button'?70:kind==='modal'?200:220,20);ctx.fill()
  return pixels(canvas)
 })
 function Fixture(){
  const [p,save]=useState(source),[open,show]=useState(true),[image,showImage]=useState(false),[count,setCount]=useState(3),[history,setHistory]=useState([]),[generated,showGenerated]=useState(false),[duplicate,setDuplicate]=useState(false)
  window.state=p;window.commits=history.length;window.prompt=serializePrompt(makePrompt(p,'React','','Codex'),true)
  const drafts=useMemo(()=>Array.from({length:count},(_,i)=>{
   const project=structuredClone(p);project.design.radius=i*9
   const locked=project.screens[0].elements.shift()
   if(i===1&&!duplicate)project.screens[0].elements.reverse()
   if(i===2)project.screens[0].elements.push(project.screens[0].elements.shift())
   if(i===3){const e=project.screens[0].elements;project.screens[0].elements=e.length>=4?[e[2],e[0],e[3],e[1],...e.slice(4)]:e.slice().reverse()}
   project.screens[0].elements.unshift(locked)
   project.screens[0].elements.forEach(e=>{if(!e.locked)e.style={...e.style,radius:i*9}})
   return {id:'draft-'+i,name:'구조 '+(i+1),reason:'같은 과제의 다른 배치',project}
  }),[p,count,duplicate])
  return <>
   <button onClick={()=>show(true)}>비교 열기</button>
   <button onClick={()=>showImage(true)}>이미지 열기</button>
   <button onClick={()=>showGenerated(true)}>생성 시안 열기</button>
   <button onClick={()=>{setCount(3);setDuplicate(true);show(true)}}>중복 시안 검증</button>
   <button disabled={!history.length} onClick={()=>{save(history.at(-1));setHistory(history.slice(0,-1))}}>실행 취소</button>
   <select aria-label="비교 개수" value={count} onChange={e=>{setCount(+e.target.value);show(true)}}>{[2,3,4].map(n=><option key={n}>{n}</option>)}</select>
   <Phone p={p} screen={p.screens[0]}/>
   {open&&<CompareStudio key={count} p={p} screen={p.screens[0]} drafts={drafts} close={()=>show(false)} apply={next=>{setHistory([...history,p]);save(next);show(false)}}/>}
   {image&&<Screenshot close={()=>showImage(false)} search={(query,features)=>{window.search={query,features}}}/>}
   {generated&&<Choices p={seed} draft={{design:localComposition(seed.idea,'both'),origin:'local',index:0}} close={()=>showGenerated(false)} apply={next=>{setHistory([...history,p]);save(next);showGenerated(false)}}/>}
  </>
 }
 createRoot(document.getElementById('root')).render(<Fixture/> )
`},bundle:true,write:false,outfile:'day5.js',jsx:'automatic',target:'chrome114',minify:true,define:{'process.env.NODE_ENV':'"production"'},loader:{'.woff2':'dataurl','.webp':'dataurl'}})
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-gpu']})
try{
 for(const width of [1440,390]){
  const page=await browser.newPage({viewport:{width,height:950},offline:true,reducedMotion:'reduce'})
  const errors=[],network=[]
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
  page.on('request',r=>{if(r.url()!=='https://ui-pick.test/'&&/^https?:/.test(r.url()))network.push(r.url())})
  await page.route('https://ui-pick.test/',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><html lang="ko"><body><div id="root"></div></body></html>'}))
  await page.goto('https://ui-pick.test/')
  for(const file of bundle.outputFiles)file.path.endsWith('.css')?await page.addStyleTag({content:file.text}):await page.addScriptTag({content:file.text})
  page.setDefaultTimeout(12000)
  const dialog=page.getByRole('dialog',{name:'같은 과제로 시안 비교·재추천',exact:true})
  const card=id=>dialog.locator('[data-candidate="'+id+'"]')
  await dialog.waitFor()
  assert.equal(await dialog.locator('.rc-card').count(),3)
  const original=await page.evaluate(()=>window.original)
  const a=card('draft-0'),b=card('draft-1')
  await a.getByRole('textbox',{name:'두께 메모',exact:true}).fill('민감한 원시 관측 8675309')
  assert.equal(await b.getByRole('textbox',{name:'두께 메모',exact:true}).inputValue(),'')
  await a.locator('[data-element=choice]').getByRole('button',{name:'15분',exact:true}).click()
  assert.equal(await a.getByRole('timer').textContent(),'15:00')
  assert.equal(await b.getByRole('timer').textContent(),'25:00')
  assert.ok((await a.locator('.rc-log').textContent()).includes('입력'))
  assert.ok(!(await a.locator('.rc-log').textContent()).includes('8675309'))
  await a.locator('header').getByRole('button').click()
  assert.equal(await a.getByRole('timer').textContent(),'25:00')
  assert.equal(await a.getByRole('textbox',{name:'두께 메모',exact:true}).inputValue(),'')
  await a.getByRole('button',{name:'이 안 거절·이유 작성',exact:true}).click()
  await dialog.getByRole('textbox',{name:'거절 이유',exact:true}).fill('정보가 빽빽해서 여백 넉넉하게, 색은 유지')
  await dialog.getByRole('button',{name:'이유 반영·다시 추천',exact:true}).click()
  await page.waitForFunction(()=>document.querySelector('.rc-grid .rc-card')?.dataset.candidate!=='draft-0')
  assert.equal(await page.evaluate(()=>JSON.stringify(window.state)),original)
  assert.ok(await a.locator('[data-element=field]').evaluate(e=>getComputedStyle(e.querySelector('.co-block')).paddingTop==='18px'))
  await dialog.getByRole('button',{name:'피드백 초기화',exact:true}).click()
  await page.waitForFunction(()=>document.querySelector('.rc-grid .rc-card')?.dataset.candidate==='draft-0')
  await dialog.locator('summary').click()
  await dialog.getByLabel('두께 메모 출처',{exact:true}).selectOption('draft-1')
  const mixed=card('mix')
  await mixed.waitFor()
  await mixed.locator('[data-element=choice]').getByRole('button',{name:'15분',exact:true}).click()
  assert.equal(await mixed.getByRole('timer').textContent(),'15:00')
  await mixed.getByRole('button',{name:'관측 결과',exact:true}).click()
  await mixed.getByText('관측 결과 화면',{exact:true}).waitFor()
  await dialog.getByRole('button',{name:'내 조합 저장',exact:true}).click()
  assert.equal(await page.evaluate(()=>window.commits),0)
  await mixed.getByRole('button',{name:'최종 선택',exact:true}).click()
  await dialog.waitFor({state:'hidden'})
  assert.equal(await page.evaluate(()=>window.commits),1)
  const result=await page.evaluate(()=>({p:window.state,prompt:window.prompt}))
  assert.equal(result.p.comparisons.home.selected,'mix')
  assert.equal(result.p.screens[0].elements.find(e=>e.id==='field').style.radius,9)
  assert.equal(result.p.screens[0].elements.find(e=>e.id==='next').target,'result')
  assert.ok(result.prompt.includes('최종 채택한 시안'))
  assert.ok(!result.prompt.includes('8675309'))
  await page.getByRole('button',{name:'실행 취소',exact:true}).click()
  assert.equal(await page.evaluate(()=>JSON.stringify(window.state)),original)
  for(const count of [2,4]){
   await page.getByLabel('비교 개수',{exact:true}).selectOption(String(count))
   await dialog.waitFor()
   assert.equal(await dialog.locator('.rc-card').count(),count)
   assert.ok(await dialog.evaluate(d=>d.scrollWidth<=d.clientWidth+1),'Dialog overflows viewport')
   await page.screenshot({path:fileURLToPath(new URL('day5-'+width+'-'+count+'.png',destination)),animations:'disabled',timeout:30000})
   await dialog.getByRole('button',{name:'닫기',exact:true}).click()
  }
  await page.getByRole('button',{name:'중복 시안 검증',exact:true}).click()
  await dialog.waitFor()
  assert.equal(await dialog.locator('.rc-grid .rc-card').count(),2)
  await dialog.locator('summary').click()
  assert.match(await dialog.getByLabel('두께 메모 출처',{exact:true}).locator('option').last().textContent(),/^3안/)
  await dialog.getByRole('textbox',{name:'말로 조합 지정',exact:true}).fill('3안 두께 메모')
  await dialog.getByRole('button',{name:'출처 지정',exact:true}).click()
  assert.equal(await dialog.getByLabel('두께 메모 출처',{exact:true}).inputValue(),'draft-2')
  await dialog.getByRole('button',{name:'닫기',exact:true}).click()
  const crop=await page.evaluate(()=>window.cropCheck())
  const shapes=await page.evaluate(()=>window.patternCheck())
  assert.deepEqual(shapes.map(s=>s.ui),['주요 버튼','가운데 뜨는 창','아래에서 올라오는 창'])
  assert.equal(shapes[0].corner,'둥글게')
  assert.deepEqual(crop.first,crop.second)
  assert.equal(crop.first.background,'#0000ff')
  await page.getByRole('button',{name:'이미지 열기',exact:true}).click()
  const image=page.getByRole('dialog',{name:'스크린샷으로 UI 찾기',exact:true})
  await image.getByLabel('스크린샷 선택',{exact:true}).setInputFiles({name:'private-010-1234-5678.png',mimeType:'image/png',buffer:Buffer.from(crop.url.split(',')[1],'base64')})
  await image.getByLabel('선택 영역 x',{exact:true}).fill('100')
  await image.getByRole('button',{name:'선택 영역 분석·확인',exact:true}).click()
  assert.equal(await image.getByLabel('인식한 색',{exact:true}).inputValue(),'#0000ff')
  await image.getByLabel('선택 영역 width',{exact:true}).fill('80')
  assert.equal(await image.getByLabel('이미지 UI 검색어',{exact:true}).inputValue(),'')
  await image.getByRole('button',{name:'선택 영역 분석·확인',exact:true}).click()
  await image.getByLabel('이미지 UI 검색어',{exact:true}).fill('날짜 선택')
  await image.getByRole('button',{name:'이 특징으로 UI 검색',exact:true}).click()
  const search=await page.evaluate(()=>window.search)
  assert.equal(search.query,'날짜 선택')
  assert.ok(!JSON.stringify(search).includes('010-1234'))
  assert.equal(await page.evaluate(()=>JSON.stringify(window.state)),original)
  assert.deepEqual(network,[])
  assert.deepEqual(errors,[])
  await page.getByRole('button',{name:'생성 시안 열기',exact:true}).click()
  await page.getByRole('button',{name:'3안 동시에 실행·비교·재추천',exact:true}).click()
  await dialog.waitFor()
  assert.equal(await dialog.locator('.rc-card .wb-site').count(),3)
  await dialog.locator('[data-candidate=composition-1]').getByRole('button',{name:'최종 선택',exact:true}).click()
  await dialog.waitFor({state:'hidden'})
  assert.equal(await page.evaluate(()=>window.state.composed.index),1)
  assert.equal(await page.evaluate(()=>window.state.activeSurface),'web')
  assert.equal(await page.evaluate(()=>window.state.comparisons.home.selected),'composition-1')
  assert.equal(await page.evaluate(()=>window.state.comparisons[window.state.web.pages[0].id].selected),'composition-1')
  assert.equal(await page.evaluate(()=>window.state.web.pages.length===window.state.composed.design.variants[1].pages.length),true)
  await page.getByRole('button',{name:'실행 취소',exact:true}).click()
  assert.equal(await page.evaluate(()=>JSON.stringify(window.state)),original)
  assert.deepEqual(errors,[])
  console.log(width+'px: 2–4 live drafts, isolated reset, feedback/keep, linked mix, atomic undo, crop privacy passed')
  await page.close()
 }
}catch(error){
 console.error(error)
 const page=browser.contexts().at(-1)?.pages().at(-1)
 if(page){
  console.log(await page.locator('dialog').evaluateAll(nodes=>nodes.map(node=>({title:node.getAttribute('aria-label'),rect:node.getBoundingClientRect().toJSON(),scroll:node.scrollHeight,body:document.body.scrollHeight}))))
  await page.screenshot({path:fileURLToPath(new URL('day5-failure.png',destination)),timeout:5000}).catch(()=>{})
 }
 throw error
}finally{await browser.close()}
