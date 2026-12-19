import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {build} from 'esbuild'
import {chromium} from 'playwright'

const bundle=await build({stdin:{resolveDir:fileURLToPath(new URL('../src/',import.meta.url)),loader:'tsx',contents:`
 import {createRoot} from 'react-dom/client'
 import {useState} from 'react'
 import './base.css'
 import {ScopedEdit} from './edits/ScopedEdit'
 import {makeProject} from './data'
 import {startDesign} from './project/model'
 import {localComposition} from './composed/local'
 import {buildComposition} from './composed/generate'
 import {useRanking} from './ai/Ranking'
 import {recommendationContext} from './recommendation/model'
 import Library from './library/Library'
 const original=buildComposition(startDesign(makeProject('도자기 소성 기록과 사진을 비교하는 앱'),'both'),{design:localComposition('도자기 소성 기록과 사진을 비교하는 앱','both'),index:0,origin:'local'})
 original.attachments=[{name:'private-source.txt',text:'비공개 계약과 원시 메모'}]
 original.screens[0].elements[0].locked=true
 original.comparisons={home:{screen:'home',selected:'modal',feedback:[{id:'feedback-1',category:'density',text:'정보가 빽빽해서 여백 넉넉하게'}],keep:['color'],trials:[],sources:[],order:['modal']}}
 window.original=JSON.stringify(original)
 function Ranking(){
  const {panel}=useRanking('test-scope')
  return panel({projectId:original.id,surface:'app',role:'customer',target:'iOS',description:'이 화면 추천',goal:'결정 확인',options:[{id:'modal',name:'모달'},{id:'alert-dialog',name:'경고 대화상자'},{id:'typed-confirmation',name:'재입력 확인'}],goals:[],selectGoal:()=>{},feedback:recommendationContext(original,'home')})
 }
 function Fixture(){
  const [p,save]=useState(original),[surface,open]=useState(),[history,setHistory]=useState([]),[copied,copy]=useState(),[ranking,showRanking]=useState(false),[library,showLibrary]=useState(false)
  window.state=p;window.commits=history.length;window.copy=copied
  window.mutate=()=>save({...p,revision:(p.revision||0)+1})
  return <><button onClick={()=>open('app')}>앱 수정 열기</button><button onClick={()=>open('web')}>웹 수정 열기</button>
   <button onClick={()=>showRanking(!ranking)}>추천 열기</button>
   <button onClick={()=>showLibrary(!library)}>웹 도감 열기</button>
   <button onClick={()=>{save(original);setHistory([])}}>원본 복구</button>
   <button disabled={!history.length} onClick={()=>{save(history.at(-1));setHistory(history.slice(0,-1))}}>실행 취소</button>
   {surface&&<ScopedEdit p={p} surface={surface} owner={surface==='app'?p.screens[0].id:p.web.pages[0].id} commit={next=>{setHistory([...history,p]);save(next)}} copy={copy} close={()=>open(undefined)}/>}
   {ranking&&<Ranking/>}
   {library&&<Library project={{...p,activeSurface:'web'}} onApply={()=>{}} onCompare={()=>{}} favorites={[]} onFavorite={()=>{}}/>}
  </>
 }
 createRoot(document.getElementById('root')).render(<Fixture/> )
`},bundle:true,write:false,outfile:'day6.js',jsx:'automatic',target:'chrome114',minify:true,define:{'process.env.NODE_ENV':'"production"'},loader:{'.woff2':'dataurl','.webp':'dataurl'}})
const local='http://127.0.0.1:18769'
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-gpu']})
try{
 for(const [width,origin] of [[1440,local],[390,local],[1280,'https://uipick.invalid']]){
  const page=await browser.newPage({viewport:{width,height:950},reducedMotion:'reduce'})
  const errors=[],requests=[]
  let mode='valid',release,waiting
  page.on('pageerror',e=>errors.push(e.message))
  await page.route('**/*',async route=>{
   const url=new URL(route.request().url())
   if(url.origin!==origin){errors.push('external request');return route.abort()}
   if(url.pathname==='/')return route.fulfill({contentType:'text/html',body:'<!doctype html><html lang="ko"><body><div id="root"></div></body></html>'})
   if(url.pathname==='/api/status')return route.fulfill({json:{available:true,token:'fixture-token',model:'fixture-model',remaining_krw:1000}})
   if(url.pathname!=='/api/recommend')return route.fulfill({json:{}})
   if(route.request().headers()['x-ui-pick']!=='fixture-token')errors.push('wrong session token')
   const req=route.request().postDataJSON();requests.push(req)
   if(mode==='late'){waiting=true;await new Promise(resolve=>release=resolve)}
   const edit={target_id:mode==='invalid'?'out-of-scope':req.allowed_targets?.[0],property:req.surface==='web'?'color':'size',value:req.surface==='web'?'#123a7c':'18'}
   const edits=req.task!=='edit'?[]:mode==='multi'?req.allowed_targets.map(target_id=>({...edit,target_id})):mode==='extended'?[{...edit,property:'font',value:'Arial'},{...edit,property:'pad',value:'16'},{...edit,property:'motion',value:'없음'}]:[edit,...(mode==='two'?[{...edit,property:'color',value:'#123a7c'}]:[])]
   try{await route.fulfill({json:{source:'ai',model:'fixture-model',warning:false,questions:[],edits,ranking:req.candidate_ids.map(id=>({id,reason:'같은 기능을 비교하는 구조예요.'}))}})}catch{/* A stale response is allowed to be aborted. */}
  })
  await page.goto(origin+'/')
  for(const file of bundle.outputFiles)file.path.endsWith('.css')?await page.addStyleTag({content:file.text}):await page.addScriptTag({content:file.text})
  page.setDefaultTimeout(7000)
  const dialog=page.getByRole('dialog',{name:'AI로 선택한 속성만 수정',exact:true})
  const consent=()=>dialog.getByRole('checkbox',{name:'전송할 요청과 범위를 확인했고 AI 요청에 동의해요.',exact:true}).check()
  const request=()=>dialog.getByRole('button',{name:'변경안 요청',exact:true}).click()
  await page.getByRole('button',{name:'앱 수정 열기',exact:true}).click()
  await dialog.waitFor()
  assert.equal(requests.length,0)
  assert.equal(await dialog.getByRole('button',{name:'변경안 요청',exact:true}).isDisabled(),true)
  assert.equal(await dialog.locator('.se-targets input[disabled]').count(),1)
  await dialog.getByRole('checkbox',{name:'글자색',exact:true}).check()
  await dialog.getByRole('textbox',{name:'AI 부분 수정 요청',exact:true}).fill('글자 크기를 18px로, 글자색을 #123a7c로 바꿔 줘.')
  await consent();mode='two';await request()
  await dialog.locator('.se-change').nth(1).waitFor()
  assert.equal(await page.evaluate(()=>JSON.stringify(window.state)),await page.evaluate(()=>window.original))
  assert.equal(requests[0].task,'edit')
  assert.equal(requests[0].elements.length,1)
  assert.ok(!JSON.stringify(requests[0]).includes('비공개 계약'))
  assert.ok(!JSON.stringify(requests[0]).includes('private-source'))
  assert.ok(requests[0].allowed_targets.every(id=>id.startsWith('target-')))
  await dialog.locator('.se-change').nth(1).getByRole('checkbox').uncheck()
  await dialog.getByRole('button',{name:'전후 화면 비교',exact:true}).click()
  assert.equal(await dialog.locator('.se-previews .ph-frame').count(),2)
  await dialog.getByRole('button',{name:'선택한 변경 적용',exact:true}).click()
  await dialog.waitFor({state:'hidden'})
  assert.equal(await page.evaluate(()=>window.commits),1)
  assert.equal(await page.evaluate(()=>window.state.screens[0].elements.find(e=>!e.locked).style.size),18)
  assert.ok(!(await page.evaluate(()=>window.state.screens[0].elements.find(e=>!e.locked).style.color)))
  await page.getByRole('button',{name:'실행 취소',exact:true}).click()
  assert.equal(await page.evaluate(()=>JSON.stringify(window.state)),await page.evaluate(()=>window.original))
  await page.getByRole('button',{name:'앱 수정 열기',exact:true}).click();mode='invalid';await consent();await request()
  await dialog.getByText('허용하지 않은 대상·속성이 있거나 요청과 값이 달라 응답을 적용하지 않았어요.',{exact:true}).waitFor()
  assert.equal(await dialog.locator('.se-change').count(),0)
  assert.equal(await page.evaluate(()=>window.commits),0)
  mode='valid';await request();await dialog.locator('.se-change').waitFor()
  await dialog.getByRole('button',{name:'복사본에 적용',exact:true}).click()
  await dialog.waitFor({state:'hidden'})
  assert.equal(await page.evaluate(()=>JSON.stringify(window.state)),await page.evaluate(()=>window.original))
  assert.equal(await page.evaluate(()=>window.copy.id!==window.state.id),true)
  await page.getByRole('button',{name:'앱 수정 열기',exact:true}).click();mode='late';await consent();await request()
  await page.waitForFunction(()=>document.querySelector('.se-editor .btn.primary')?.textContent==='응답 대기 중…')
  assert.equal(waiting,true)
  await page.evaluate(()=>window.mutate());release()
  await dialog.getByText('원본이 바뀌어 이전 응답을 폐기했어요. 범위를 다시 확인해 주세요.',{exact:true}).waitFor()
  assert.equal(await dialog.locator('.se-change').count(),0)
  await dialog.getByRole('button',{name:'닫기',exact:true}).click()
  await page.getByRole('button',{name:'원본 복구',exact:true}).click()
  mode='valid';await page.getByRole('button',{name:'웹 수정 열기',exact:true}).click();await consent();await request()
  await dialog.locator('.se-change').waitFor()
  await dialog.getByRole('button',{name:'선택한 변경 적용',exact:true}).click()
  await dialog.waitFor({state:'hidden'})
  assert.equal(await page.evaluate(()=>window.state.web.pages[0].sections[0].pattern.style.color),'#123a7c')
  await page.getByRole('button',{name:'실행 취소',exact:true}).click()
  mode='multi';await page.getByRole('button',{name:'앱 수정 열기',exact:true}).click()
  await dialog.locator('summary').click()
  const secondName=await page.evaluate(()=>window.state.screens[1].name)
  await dialog.getByRole('checkbox',{name:secondName+' 수정 범위',exact:true}).check()
  await dialog.locator('.se-targets input:not(:disabled)').last().check()
  await consent();await request()
  await dialog.locator('.se-change').nth(1).waitFor()
  assert.equal(requests.at(-1).allowed_targets.length,2)
  assert.equal(new Set(requests.at(-1).allowed_targets).size,2)
  assert.deepEqual(requests.at(-1).allowed_properties,['size'])
  await dialog.getByRole('button',{name:'전후 화면 비교',exact:true}).click()
  assert.equal(await dialog.locator('.se-previews .ph-frame').count(),4)
  await dialog.locator('.se-change').nth(1).getByRole('checkbox').uncheck()
  await dialog.getByRole('button',{name:'선택한 변경 적용',exact:true}).click()
  await dialog.waitFor({state:'hidden'})
  assert.equal(await page.evaluate(()=>JSON.stringify(window.state.screens[1])===JSON.stringify(JSON.parse(window.original).screens[1])),true)
  await page.getByRole('button',{name:'실행 취소',exact:true}).click()
  assert.equal(await page.evaluate(()=>JSON.stringify(window.state)),await page.evaluate(()=>window.original))
  mode='extended';await page.getByRole('button',{name:'앱 수정 열기',exact:true}).click()
  await dialog.getByRole('checkbox',{name:'글자 크기',exact:true}).uncheck()
  for(const name of ['글꼴','여백','애니메이션'])await dialog.getByRole('checkbox',{name,exact:true}).check()
  await dialog.getByRole('textbox',{name:'AI 부분 수정 요청',exact:true}).fill('글꼴 Arial, 여백 16px, 애니메이션 없음')
  await consent();await request();await dialog.locator('.se-change').nth(2).waitFor()
  await dialog.getByRole('button',{name:'선택한 변경 적용',exact:true}).click();await dialog.waitFor({state:'hidden'})
  const changed=await page.evaluate(()=>window.state.screens[0].elements.find(e=>!e.locked).style)
  assert.equal(changed.font,'Arial');assert.equal(changed.pad,16);assert.equal(changed.motion,'없음')
  await page.getByRole('button',{name:'실행 취소',exact:true}).click()
  mode='valid'
  await page.getByRole('button',{name:'추천 열기',exact:true}).click()
  await page.getByRole('button',{name:'AI 추천받기',exact:true}).click()
  const review=page.getByRole('dialog',{name:'AI 추천받기',exact:true})
  const text=await review.getByRole('textbox',{name:'AI에 보낼 요청',exact:true}).inputValue()
  assert.ok(text.includes('정보가 빽빽해서 여백 넉넉하게'))
  assert.ok(!text.includes('비공개 계약'))
  await review.getByRole('button',{name:'동의하고 추천받기',exact:true}).click()
  await page.locator('.pick-ai[data-source=ai]').waitFor()
  assert.ok(requests.at(-1).text.includes('이 화면의 이전 선택: modal'))
  assert.equal(await page.evaluate(()=>JSON.stringify(window.state)),await page.evaluate(()=>window.original))
  await page.getByRole('button',{name:'웹 도감 열기',exact:true}).click()
  await page.getByRole('button',{name:'스크린샷으로 UI 찾기',exact:true}).click()
  const image=page.getByRole('dialog',{name:'스크린샷으로 UI 찾기',exact:true})
  await image.getByRole('textbox',{name:'이미지 UI 검색어',exact:true}).fill('아래에서 올라오는 창')
  await image.getByRole('button',{name:'이 특징으로 UI 검색',exact:true}).click()
  assert.equal(await page.getByRole('searchbox',{name:'UI 검색',exact:true}).inputValue(),'아래에서 올라오는 창')
  assert.ok(await page.locator('.lib-item').count()>0)
  assert.deepEqual(errors,[])
  console.log(width+'px: consent, exact AI edits, checkbox exclusion, locked targets, copy, stale response, web edit and feedback-aware AI ranking passed (mock transport, no paid calls)')
  await page.close()
 }
}finally{await browser.close()}
