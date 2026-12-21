import assert from 'node:assert/strict'
import {readFile,writeFile} from 'node:fs/promises'
import {chromium} from 'playwright'

const html=(await readFile('dist/index.html','utf8')).replace("connect-src 'none'","connect-src 'self'")
const origin='http://127.0.0.1:18767'
const names=['시작 화면','홈','점검 기록','접수 내역','보관함']
const directions=['현장 접수','작업 달력','장비별 조회']
const titles=['점검 신청대','방문 일정판','상태별 분류함']
const plan={name:'점검실',directions,bindings:'식별 번호, 점검일, 담당자',screens:names.map(name=>({name,goal:name+' 열기'}))}
const layouts=[
 ['0|input|식별 번호|key=code','0|check|파손 발견|key=broken'],
 ['0|date|점검일|key=day','0|text|다음 방문 예정일|size=18'],
 ['0|grid||cols=2','1|text|정상|size=18','1|text|수리 필요|size=18']
]
function render({offset,batch,direction:i}) {
  return {name:plan.name,variants:[{
    title:titles[i],reason:directions[i]+'에서 시작',nav:['tabs','rail','bar'][i],
    font:'sans',bg:'#F8F8FF',ink:'#132543',accent:['#2747AC','#492C9E','#135767'][i],round:15,
    pages:plan.screens.slice(offset,offset+batch).map(({name})=>({name,blocks:[
      {kind:'layout',span:'full',label:directions[i],items:['0|text|'+name+'|size=23',...layouts[i]]},
      {kind:'button',span:'full',label:name==='홈'?'점검 기록 열기':'홈으로',items:[name==='홈'?'점검 기록':'홈']}
    ]}))
  }]}
}
const browser=await chromium.launch({channel:'chrome'})
const report={chrome:browser.version(),transport:'mock',results:[]}
try {
 for (const [device,object,choice] of [['iOS','해양 관측 부표',0],['Android','산악 대피소 비상등',1]]) {
  const idea=object+' 점검자가 손상 여부를 기록하고 다음 방문 날짜를 정해 수리 접수 내역을 조회하는 앱'
  const page=await browser.newPage({viewport:{width:1440,height:980},serviceWorkers:'block',reducedMotion:'reduce'})
  page.setDefaultTimeout(5500)
  const errors=[],calls=[]
  let brief
  page.on('pageerror',e=>errors.push(e.message))
  await page.route('**/*',async route=>{
    const req=route.request(),url=new URL(req.url())
    if(url.origin!==origin){errors.push('external request');return route.abort()}
    if(url.pathname==='/')return route.fulfill({contentType:'text/html',body:html})
    if(url.pathname==='/api/status')return route.fulfill({json:{available:true,staged:true,independent:true,adaptive:true,explore:true,homeFirst:true,token:'mock',model:'mock',compose:true,compose_max_krw:1,detail_max_krw:10,remaining_krw:1000}})
    if(url.pathname==='/api/compose'){
      const data=req.postDataJSON()
      if(data.phase==='plan')brief=data
      else calls.push(data)
      return route.fulfill({json:{mode:'ai',source:'ai',design:data.phase==='plan'?plan:render(data),remaining_krw:1000}})
    }
    if(url.pathname==='/api/recommend'){
      const data=req.postDataJSON()
      if(data.task!=='edit'||!data.text.includes('18px'))errors.push('unexpected edit')
      return route.fulfill({json:{source:'ai',model:'mock',edits:[{target_id:data.allowed_targets[0],property:'size',value:'18'}]}})
    }
    if(url.pathname==='/api/session/finish')return route.fulfill({json:{ok:true}})
    errors.push(url.pathname)
    return route.abort()
  })
  const q=s=>page.locator(s), b=name=>page.getByRole('button',{name,exact:true})
  const state=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('uipick.v1.projects')||'[]')[0])
  const screen=page.getByLabel('화면 전환',{exact:true})
  try{
    await page.goto(origin)
    await q('[data-surface="app"]').first().click()
    await page.getByLabel('사용할 휴대폰').selectOption(device)
    await q('.ip-write textarea').fill(idea)
    await b('디자인 시작').click()
    await q('.qb').getByText('차분하게',{exact:true}).click()
    await b('선택 반영하기').click()
    await b('홈 시안 만들기').waitFor()
    assert.ok(JSON.stringify(brief).includes('차분하게')&&JSON.stringify(brief).includes(object))
    await b('홈 시안 만들기').click()
    const choose=b('이 홈으로 만들기')
    await choose.nth(2).waitFor()
    assert.deepEqual(await q('.cg-name strong').allTextContents(),titles)
    assert.deepEqual(calls.map(c=>c.direction),[0,1,2])
    await choose.nth(choice).click()
    await q('.ph-edit').first().waitFor()
    const initial=await state()
    assert.deepEqual(initial.targets,[device])
    assert.equal(initial.composed.design.variants[initial.composed.index].title,titles[choice])
    assert.deepEqual(initial.screens.map(s=>s.name),names)
    assert.ok(calls.length>3&&calls.slice(3).every(c=>c.direction===choice))
    await screen.selectOption({label:'홈'})
    await b('실행').click()
    await q('.ed-stage').getByText('점검 기록 열기',{exact:true}).first().click()
    await page.waitForFunction(id=>document.querySelector('[aria-label="화면 전환"]').value===id,initial.screens[2].id)
    await b('편집').click()
    const el=s=>s.screens[2].elements.at(-1)
    const target=el(initial)
    const select=q('.ed-stage [data-element="'+target.id+'"]')
    await select.click()
    const alt=q('.sub-choice[aria-pressed=false]').first()
    await alt.click()
    const swapped=await state()
    assert.notDeepEqual(el(swapped),target)
    assert.equal(el(swapped).action,target.action)
    assert.equal(target.action,'navigate')
    assert.equal(target.target,initial.screens[1].id)
    assert.equal(el(swapped).target,target.target)
    await b('실행').click()
    await q('.ed-stage').getByText(el(swapped).label,{exact:true}).first().click()
    await page.waitForFunction(id=>document.querySelector('[aria-label="화면 전환"]').value===id,initial.screens[1].id)
    await b('편집').click()
    await screen.selectOption({label:'점검 기록'})
    await select.click()
    await b('선택 속성 AI 수정').click()
    await page.getByLabel('AI 부분 수정 요청').fill('글자 크기 18px로 변경')
    await page.getByLabel(/전송할 요청과 범위/).check()
    await b('변경안 요청').click()
    await b('선택한 변경 적용').click()
    const edited=await state()
    assert.equal(el(edited).style.size,18)
    assert.deepEqual(edited.screens[1],swapped.screens[1])
    await q('.u-current').click()
    await page.getByText('버전 저장·복원',{exact:true}).first().click()
    await page.getByLabel('버전 이름').fill('점검 보관본')
    await q('.version-panel form button').click()
    await q('.version-panel article').first().getByText('살펴보기',{exact:true}).click()
    await page.getByText('전체를 사본으로 열기',{exact:true}).click()
    await page.waitForFunction(id=>JSON.parse(localStorage.getItem('uipick.v1.projects')).some(p=>p.id!==id),initial.id)
    const restored=await page.evaluate(id=>JSON.parse(localStorage.getItem('uipick.v1.projects')).find(p=>p.id!==id),initial.id)
    assert.deepEqual(restored.screens,edited.screens)
    assert.deepEqual(restored.targets,edited.targets)
    await q('.u-export').click()
    await q('.pick-export-copy').waitFor()
    await page.evaluate(()=>{Object.defineProperty(navigator,'clipboard',{value:undefined});document.execCommand=()=>false})
    await q('.pick-export-copy').click()
    const output=await page.getByLabel('복사할 지시서').inputValue()
    assert.ok(output.includes('점검 기록')&&output.includes(device))
    assert.deepEqual(errors,[])
    const result={device,idea,home:titles[choice],screens:names.length,from:target.type,to:el(swapped).type,editedSize:el(edited).style.size,restored:true,exportLength:output.length}
    report.results.push(result)
    console.log(result)
  }catch(e){
    console.error(errors,(await q('body').innerText()).slice(-600))
    throw e
  }finally{await page.close()}
 }
} finally {await browser.close()}
await writeFile(new URL('journey.json',import.meta.url),JSON.stringify(report,null,2)+'\n')
