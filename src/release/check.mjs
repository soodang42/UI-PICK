/** Run from project root with node src/release/check.mjs. The harness loads only the launch panel. */
import assert from 'node:assert/strict'
import {writeFile,unlink} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {build} from 'esbuild'
import {chromium} from 'playwright'

const app=String.raw`
import {createRoot} from 'react-dom/client'
import {useState} from 'react'
import './base.css'
import {makeProject,ideas} from './data'
import Release from './release/Release'
import {checkRelease,inspect,makeFix,releaseLines,reachable} from './release/rules'
function Test(){
 const [p,commit]=useState(()=>makeProject(ideas.pet))
 const screen=p.screens[0]
 window.verdict=()=>Object.fromEntries(checkRelease(p).map(r=>[r.id,r.state]))
 window.edgeChecks=()=>{
  const image=makeProject('음식 주문 및 배달 추적')
  const scene=(id,type,target)=>({id,name:id,roles:['a'],elements:[{id:'item',type,label:'예시',action:target?'navigate':'demo',target}]})
  const screens=[
   scene('home','title'),scene('app-splash','app-splash-start','app-feed'),
   scene('app-feed','app-feed-feature','app-posts'),scene('app-posts','app-posts-body'),
   scene('app-my','app-my-more','app-settings'),scene('app-settings','app-settings-account'),
   scene('app-track','app-track-heading'),scene('orphan','title')]
  screens[6].name='주문 추적'
  screens[5].elements.push(makeFix('account',1))
  const sample={...image,screens,journey:screens.slice(1,-1).map(s=>s.id),launch:{account:'가능'}}
  const before=checkRelease(sample)
  const after=checkRelease({...sample,launch:{...sample.launch,sdk:'분석'}},before)
  const result=id=>before.find(r=>r.id===id)
  return {access:[...reachable(sample)],sdk:inspect(sample).values.sdk,account:result('IOS-delete')?.state,
   ugc:result('PLAY-report')?.state,keeps:after.includes(result('IOS-delete')),changed:!after.includes(result('KR-sdk'))}
 }
 window.lines=()=>releaseLines(p)
 window.alter=(patch)=>commit({...p,...patch})
 window.checkDisconnected=()=>{
   const fix=makeFix('account',0)
   const rating=(s)=>checkRelease({...p,screens:[s]}).find(r=>r.id==='IOS-delete').state
   return [rating({...screen,elements:[{...fix,label:'로그아웃'}]}),rating({...screen,elements:[{...fix,label:'비활성화'}]}),rating({...screen,elements:[{...fix,action:'none'}]}),rating({...screen,elements:[fix],roles:['admin']})]
 }
 window.morePublic=()=>commit({...p,screens:[{...screen,elements:[...screen.elements,{id:'post',type:'title',label:'공개 게시물',action:'none'}]},...p.screens.slice(1)]})
 const drop=e=>{
   const text=e.dataTransfer.getData('text/plain')
   if(!text.startsWith('fix:'))throw Error('invalid drop payload')
   const fix=JSON.parse(text.slice(4))
   commit({...p,screens:[{...screen,elements:[...screen.elements,fix]},...p.screens.slice(1)]})
 }
 return <div style={{display:'flex',maxWidth:'100%',alignItems:'start'}}>
  <aside style={{width:330,maxWidth:'100%',minWidth:0,height:'100vh',overflow:'auto',background:'var(--panel)'}}>
   <Release p={p} screen={screen} commit={commit} locate={()=>{}} notify={()=>{}}/>
  </aside>
  <div id="drop" onDragOver={e=>e.preventDefault()} onDrop={drop} style={{height:330,width:220}}>캔버스</div>
 </div>
}
createRoot(document.getElementById('test')).render(<Test/>)
`
const built=await build({stdin:{contents:app,loader:'tsx',resolveDir:resolve('src')},bundle:true,minify:true,write:false,outfile:'check.js',format:'iife',jsx:'automatic',loader:{'.woff2':'dataurl','.webp':'dataurl'}})
const source=ext=>built.outputFiles.find(file=>file.path.endsWith(ext)).text
const path=resolve('src/release/.check-'+process.pid+'.html')
const browser=await chromium.launch({channel:'chrome',headless:true})
try {
  await writeFile(path,'<!doctype html><html lang="ko"><meta charset="utf-8"><style>'+source('.css')+'</style><body><div id="test"></div><script>'+source('.js').replace(/<\/script/gi,'<\\/script')+'</script></body></html>')
  const page=await browser.newPage({offline:true,viewport:{width:1200,height:840}})
  page.setDefaultTimeout(3500)
  const errors=[]
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
  page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text())})
  const button=text=>page.getByRole('button',{name:text,exact:true})
  const select=(name,value)=>page.getByLabel(name,{exact:true}).selectOption({label:value})
  const verdict=()=>page.evaluate(()=>window.verdict())
  const panelItem=(name)=>page.locator('.rl-item').filter({hasText:name}).first()
  await page.goto(pathToFileURL(path).href)
  await select('계정 생성','가능')
  assert.equal((await verdict())['IOS-delete'],0)
  assert.deepEqual(await page.evaluate(()=>window.checkDisconnected()),[0,0,0,0])
  await panelItem('앱 내 계정 삭제 경로').locator('.rl-row').click()
  if(process.argv.includes('--inspect')) await page.locator('aside').screenshot({path:'src/release/.panel.png'})
  await button('수정 UI 비교').click()
  if(process.argv.includes('--inspect')) {
    await page.waitForTimeout(280)
    await page.getByRole('dialog').screenshot({path:'src/release/.dialog.png'})
  }
  await page.locator('.rl-comparison .rl-start').nth(2).click()
  await button('다음').click()
  await button('삭제 요청').click()
  assert.match(await page.locator('.rl-comparison').innerText(),/실제 계정은 유지/)
  await page.getByRole('dialog').getByRole('button',{name:'설정 목록형 배치 및 연결'}).click()
  let v=await verdict()
  assert.deepEqual([v['IOS-delete'],v['PLAY-delete'],v['PLAY-web'],v['PLAY-web-link'],v['IOS-server']],[4,4,2,3,2])
  console.log('1. account UI, external link and server independently verified')
  await select('공개 후기','공개')
  assert.equal((await verdict())['IOS-report'],0)
  await panelItem('콘텐츠·사용자 신고').locator('.rl-row').click()
  await page.locator('.rl-list [draggable=true]').first().dragTo(page.locator('#drop'))
  v=await verdict()
  assert.deepEqual([v['IOS-report'],v['PLAY-report'],v['PLAY-block'],v['IOS-moderate']],[4,4,0,2])
  await select('공개 후기','없음')
  assert.equal((await verdict())['IOS-block'],5)
  await page.evaluate(()=>window.morePublic())
  await page.waitForFunction(()=>window.verdict()['IOS-block']===0)
  console.log('2. public reviews, drag-to-report, blocking, moderation and residual public content')
  await select('결제 대상','오프라인 미용 예약금')
  assert.equal((await verdict())['PLAY-physical'],2)
  await select('결제 대상','앱 내 유료 사진 필터')
  v=await verdict()
  assert.deepEqual([v['PLAY-physical'],v['PLAY-digital']],[5,1])
  await select('결제 프로그램','기본 스토어 결제')
  assert.equal((await verdict())['PLAY-digital'],2)
  await select('배포 국가','모름')
  assert.equal((await verdict())['PLAY-digital'],1)
  await select('배포 국가','대한민국')
  console.log('3. physical versus digital commerce, region and program')
  await select('사진 처리','외부 AI 전송')
  v=await verdict()
  assert.deepEqual([v['IOS-share'],v['PLAY-allow'],v['KR-retention'],v['KR-abroad']],[0,0,1,1])
  await select('사진 처리','기기 내 처리')
  v=await verdict()
  assert.deepEqual([v['IOS-share'],v['PLAY-allow'],v['KR-retention'],v['KR-abroad']],[5,5,5,5])
  console.log('4. external AI versus on-device processing')
  await select('계정 생성','모름')
  await button('웹').click()
  await button('Android').click()
  await button('iOS').click()
  v=await verdict()
  assert.equal(v['ASK-account'],1)
  assert(!Object.keys(v).some(id=>/^(IOS|PLAY)-/.test(id)))
  const lines=await page.evaluate(()=>window.lines())
  assert(lines.some(line=>line.includes('계정 생성 모름')))
  assert(!lines.some(line=>/PLAY-|IOS-/.test(line)))
  assert.deepEqual(errors,[])
  console.log('5. unknown persistently pending, Korea web-only, browser console clean')
  const edge=await page.evaluate(()=>window.edgeChecks())
  assert.deepEqual([edge.sdk,edge.account,edge.ugc,edge.keeps,edge.changed],['모름',4,0,true,true])
  assert(edge.access.includes('app-settings')&&!edge.access.includes('orphan'))
  await page.locator('.rl-audit').click()
  assert.equal(await page.locator('.rl-tasks li').count(),3)
  assert.doesNotMatch(await page.locator('.rl-tasks').innerText(),/Android|iOS|Play Console/)
  await page.keyboard.press('Escape')
  await button('Android').click();await button('iOS').click()
  await select('결제 대상','자동 갱신 구독')
  await button('국가와 추가 조건').click()
  await select('서비스 서버','해외 서버')
  assert.equal((await verdict())['KR-abroad'],1)
  await select('외부 SDK','분석')
  await select('외부 소재','브랜드·로고')
  assert.equal((await verdict())['KR-rights'],1)
  await select('소재 이용 증빙','허락 문서 보유')
  await select('사진 처리','외부 AI 전송')
  await select('AI 제공자','자체 서버')
  v=await verdict()
  for(const key of ['IOS-tracking','PLAY-sdk','PLAY-subscription','IOS-subscription','IOS-allow','PLAY-share','KR-rights'])assert.equal(v[key],2,key)
  await select('만 14세 미만 이용','가능')
  await select('생성형 콘텐츠','일반 생성')
  await button('추가 조건 접기').click()
  await select('점검 기준','국내 법령')
  await select('점검 상태','실제 구현 확인 필요')
  await panelItem('아동과 법정대리인').locator('.rl-row').click()
  await button('수정 UI 비교').click()
  await page.locator('.rl-comparison .rl-start').first().click()
  await button('보호자 확인 요청').click()
  assert.match(await page.locator('.rl-comparison').innerText(),/별도로 구현/)
  await page.getByRole('dialog').getByRole('button',{name:'보호자 안내형 배치 및 연결'}).click()
  assert.equal((await verdict())['KR-child'],2)
  await page.locator('.rl-audit').click()
  assert.equal(await page.locator('.rl-tasks li').count(),7)
  const exported=(await page.evaluate(()=>window.lines())).join('\n')
  for(const fragment of ['□ Android 빌드','□ iOS 빌드','9900533','10787469','1029334743','[KR-child]','보호자 확인'])assert(exported.includes(fragment),fragment)
  assert.deepEqual(errors,[])
  console.log('6. real navigation, conditional store policy, updates, guardian example, separate release checklist and source links')
} finally {
  await browser.close()
  await unlink(path)
}
