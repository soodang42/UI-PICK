import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {chromium} from 'playwright'

const bundle=await build({stdin:{resolveDir:process.cwd(),loader:'tsx',contents:`
 import {createRoot} from 'react-dom/client'
 import {useState} from 'react'
 import {DesignThread} from './src/studio/DesignThread'
 import {executeDesign,describeScreen} from './src/studio/designOperations'
 import {preserveChecklist} from './src/studio/composeFlow'
 import {BuiltBlock} from './src/composed/Block'
 import {normalizeProject} from './src/project/model'
 import {makeProject} from './src/data'
 const base=makeProject('친구와 공부 시간을 비교하는 앱')
 const elements=['지금 함께하는 사람들','이번 주 공부 시간','개인 메모','노래 모두 보기','모든 노래'].map((label,i)=>({id:'el'+i,label,type:'card',locked:i===2,action:'none'}))
 const original={...base,screens:[{...base.screens[0],elements}]}
 window.checkEdits=()=>{
  const block={kind:'list',label:'목록',items:['이전|설명','두 번째','세 번째'],span:'full',part:{view:'titles'}}
  const screen={...original.screens[0],elements:[{...elements[0],block,platformStyle:{Android:{x:8}}}]}
  const p={...original,device:'Android',layoutScope:'device',screens:[screen]}
  const layers=describeScreen(p,screen)
  const ops=[['pad','10'],['width','80'],['item1','새 제목'],['rows','2']].map(([field,value])=>({index:0,field,value}))
  return executeDesign(p,screen,layers,ops).project.screens[0].elements[0]
 }
 function Flow(){
  const screen={...original.screens[0],elements:[elements[0]]}
  const start={...original,screens:[screen]}
  const [project]=useState(()=>normalizeProject(executeDesign(start,screen,describeScreen(start,screen),[{index:0,field:'page',value:preserveChecklist('연습 기록|field:곡 이름|counter:반복 횟수|checklist:준비:연주:복습','곡 이름 입력칸과 반복 횟수 카운터, 준비와 연주와 복습 체크리스트를 넣어줘')}]).project))
  const [drafts]=useState(()=>new Map())
  const [current,go]=useState(screen.id)
  return <section id="flow">{project.screens.find(s=>s.id===current).elements.filter(e=>e.block).map(el=><BuiltBlock drafts={drafts} key={el.id} el={el} p={project} live move={el.target?()=>go(el.target):undefined}/>)}</section>
 }
 function Fixture(){
  const [p,save]=useState(original)
  const [redo,setRedo]=useState(null)
  const commit=next=>save({...next,revision:(p.revision||1)+1})
  window.state=p.screens[0].elements
  return <><DesignThread p={p} screen={p.screens[0]} commit={commit} canUndo canRedo={!!redo} revert={forward=>{if(!forward)setRedo(p);commit(forward?redo:original)}} openChat={()=>{}} after={()=>{}} compact={false}/>
   <button onClick={()=>save(original)}>실행 취소</button></>
 }
 createRoot(document.getElementById('root')).render(<><Fixture/><Flow/></>)
`},bundle:true,write:false,outfile:'feedback.js',jsx:'automatic',loader:{'.woff2':'dataurl','.webp':'dataurl'},define:{'process.env.NODE_ENV':'"production"'}})
const browser=await chromium.launch({executablePath:process.env.CHROMIUM})
try{
 const page=await browser.newPage()
 page.setDefaultTimeout(5000)
 page.on('pageerror',e=>console.error(e.message))
 let calls=0
 await page.route('https://studio.test/**',route=>{
  const path=new URL(route.request().url()).pathname
  if(path==='/api/status')return route.fulfill({json:{available:true,token:'fixture'}})
  if(path==='/api/recommend'){
   calls++
   const body=route.request().postDataJSON()
   if(calls===10)assert.deepEqual(body.layers.map(l=>l.label),['친구들'])
   else assert.equal(body.layers.length,4)
   assert.equal(body.task,'feedback')
   if(calls===10)return route.fulfill({json:{source:'ai',question:'',changes:[{index:0,field:'scale',value:'130'}]}})
   if(calls>=7){
    if(calls===7||calls===9)return route.fulfill({json:{source:'ai',question:'어느 글자에 적용할까요?',changes:[]}})
    assert.equal(body.text,'공부 시간에 적용')
    assert.ok(!body.layers[0].options.includes('radius'))
    assert.ok(!body.layers[0].options.includes('bg'))
    return route.fulfill({json:{source:'ai',question:'',changes:[{index:1,field:'size',value:'17'}]}})
   }
   if(calls>=5){
    assert.equal(body.text,'공부 시간을 덜 튀게 해줘')
    assert.ok(!body.layers[0].options.includes('bg'))
    assert.ok(!body.layers[0].options.includes('radius'))
    const change=calls===5?{index:0,field:'bg',value:'#000000'}:{index:1,field:'weight',value:'400'}
    return route.fulfill({json:{source:'ai',question:'',changes:[change]}})
   }
   if(calls>=3){
    if(calls===3)assert.equal(body.context.length,4)
    else assert.deepEqual(body.context,[])
    return route.fulfill({json:{source:'ai',question:'',changes:[{index:0,field:'bg',value:'#153258'}]}})
   }
   if(calls===1)return route.fulfill({json:{source:'ai',question:'어느 영역이 답답한가요?',changes:[]}})
   assert.deepEqual(body.context,['화면이 답답해','어느 영역이 답답한가요?'])
   return route.fulfill({json:{source:'ai',question:'',changes:[{index:body.layers.findIndex(t=>t.label.includes('사람들')),field:'label',value:'친구들'},{index:body.layers.findIndex(t=>t.label.includes('공부')),field:'size',value:'13'},{index:0,field:'bg',value:'#153258'}]}})
  }
  return route.fulfill({contentType:'text/html',body:'<div id="root"></div>'})
 })
 await page.goto('https://studio.test/')
 await page.addScriptTag({content:bundle.outputFiles.find(f=>f.path.endsWith('.js')).text})
 const input=page.getByLabel('디자인 변경 대화')
 const original=()=>page.evaluate(()=>window.state)
 const click=name=>page.getByRole('button',{name,exact:true}).click()
 await input.waitFor()
 const edited=await page.evaluate(()=>window.checkEdits())
 assert.deepEqual(edited.platformStyle.Android,{x:8,pad:10,width:80})
 assert.equal(edited.block.items[0],'새 제목|설명')
 assert.equal(edited.block.part.visibleRows,2)
 const before=await original()
 const send=async text=>{
  await input.fill(text)
  await input.press('Enter')
 }
 await send('지금 저 지금 함께하는 사람들 너무 구리고 공부 시간도 왜 있는지 모르겠어')
 const after=await original()
 assert.equal(after[0].style.radius,18)
 assert.equal(after[1].style.weight,400)
 assert.deepEqual(after[2],before[2])
 assert.equal(await page.getByText('변경 미리보기',{exact:true}).count(),0)
 await send('조금만 덜')
 assert.equal((await original())[0].style.radius,14)
 await send('조금 더')
 assert.equal((await original())[0].style.radius,16)
 await click('실행 취소')
 assert.deepEqual(await original(),before)
 await send('너무 답답해')
 await send('함께하는 사람들')
 assert.equal((await original())[0].style.pad,18)
 await send('조금만 덜')
 assert.equal((await original())[0].style.pad,15)
 assert.equal(calls,0)
 await click('실행 취소')
 await send('지금 함께하는 사람들 부분이 너무 크고 안 예뻐')
 assert.equal((await original())[0].style.scale,82)
 await send('조금만 덜')
 assert.equal((await original())[0].style.scale,91)
 await click('실행 취소')
 await send('아 지금 노래 모두 보기 버튼이 너무 크고 안 예뻐')
 assert.equal((await original())[3].style.scale,82)
 await send('지금 모든 노래 있는 부분이 너무 크고 3개밖에 안 보이는게 별로야')
 assert.equal((await original())[4].style.scale,82)
 await click('실행 취소')
 await page.getByRole('checkbox',{name:/AI 대화/}).check()
 await send('화면이 답답해')
 await page.getByText('어느 영역이 답답한가요?').waitFor()
 assert.deepEqual(await original(),before)
 await send('친구들이랑 공부 시간')
 await page.getByText(/이렇게 바꿨어요/).waitFor()
 const ai=await original()
 assert.equal(ai[0].label,'친구들')
 assert.equal(ai[1].style.size,13)
 assert.equal(ai[0].style.bg,'#153258')
 assert.deepEqual(ai[2],before[2])
 assert.equal(calls,2)
 await send('배경색을 같은 색으로')
 await page.getByText(/이미 요청한 상태/).waitFor()
 await send('방금 거 취소해 줘')
 assert.deepEqual(await original(),before)
 await send('다시 적용해 줘')
 assert.deepEqual(await original(),ai)
 assert.equal(calls,3)
 await send('배경은 그대로')
 assert.equal(calls,3)
 await send('배경색을 같은 색으로')
 await page.getByText(/이미 요청한 상태/).last().waitFor()
 await page.waitForFunction(()=>document.querySelector('textarea[aria-label="디자인 변경 대화"]').value==='')
 assert.equal(calls,4)
 const mixed='친구들 배경은 그대로 두고 모서리는 12로 해주고 공부 시간을 덜 튀게 해줘'
 await send(mixed)
 await page.getByText(/적용할 수 없는 변경/).waitFor()
 assert.deepEqual(await original(),ai)
 await send(mixed)
 await page.getByText(/글자 굵기 400/).last().waitFor()
 const changed=await original()
 assert.equal(changed[0].style.bg,ai[0].style.bg)
 assert.equal(changed[0].style.radius,12)
 assert.equal(changed[1].style.weight,400)
 const follow='친구들 배경은 그대로 두고 모서리는 20으로 해주고 글자를 살짝 키워줘'
 await send(follow)
 await page.getByText(/1개 변경 대기/).waitFor()
 assert.deepEqual(await original(),changed)
 await send('공부 시간에 적용')
 await page.getByText(/글자 크기 17/).waitFor()
 const final=await original()
 assert.equal(final[0].style.radius,20)
 assert.equal(final[1].style.size,17)
 assert.equal(final[0].style.bg,changed[0].style.bg)
 await send(follow)
 await page.getByText(/1개 변경 대기/).waitFor()
 await send('취소')
 await page.getByText('대기 중인 요청만 취소했어요.').waitFor()
 assert.deepEqual(await original(),final)
 assert.equal(calls,9)
 await send('친구들 카드가 너무 커')
 await page.getByText(/반대되는 제안이라/).waitFor()
 assert.deepEqual(await original(),final)
 assert.equal(await input.inputValue(),'친구들 카드가 너무 커')
 const flow=page.locator('#flow')
 await flow.getByRole('button',{name:'연습 기록'}).click()
 await flow.getByLabel('곡 이름').fill('별빛')
 await flow.getByLabel('늘리기').click()
 assert.equal(await flow.locator('.co-counter b').innerText(),'1')
 await flow.getByText('연주',{exact:true}).click()
 assert.equal(await flow.locator('[aria-pressed=true]').count(),1)
 await flow.getByRole('button',{name:'돌아가기'}).click()
 await flow.getByRole('button',{name:'연습 기록'}).waitFor()
 await flow.getByRole('button',{name:'연습 기록'}).click()
 assert.equal(await flow.getByLabel('곡 이름').inputValue(),'별빛')
 assert.equal(await flow.locator('.co-counter b').innerText(),'1')
 assert.equal(await flow.locator('[aria-pressed=true]').count(),1)
 assert.equal(await flow.getByRole('button',{name:'준비'}).count(),1)
 console.log('feedback + flow OK')
}finally{await browser.close()}
