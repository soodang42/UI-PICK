import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {setTimeout as delay} from 'node:timers/promises'
import {mkdir} from 'node:fs/promises'
await mkdir('.local/qa',{recursive:true})
const python=process.env.TEST_PYTHON|| (process.platform==='win32'?'.local/day3env/Scripts/python.exe':'python3')
const origin='http://127.0.0.1:18766/'
const server=spawn(python,['-m','server.tests.local_http','--planning'],{stdio:'inherit',windowsHide:true})
let browser
try {
  let ready=false
  for(let i=0;i<80;i++){
    await delay(200)
    if(server.exitCode!==null)throw Error('Fixture startup failed')
    if(await fetch(origin+'api/status').then(res=>res.ok).catch(()=>false)){ready=true;break}
  }
  assert.ok(ready)
  browser=await chromium.launch({channel:'chrome'})
  for(const width of [1360,390,320]){
    const offline=width===320
    const p=await browser.newPage({viewport:{width,height:width===320?690:840},reducedMotion:'reduce',isMobile:width<600,hasTouch:width<600})
    p.setDefaultTimeout(5000)
    const issues=[],requests=[]
    p.on('pageerror',e=>issues.push(e.message))
    p.on('request',r=>{
      if(r.url().endsWith('/api/analyze'))requests.push(r.postDataJSON())
      if(!r.url().startsWith(origin)&&!r.url().startsWith('file:'))issues.push('unexpected network')
    })
    const b=name=>p.getByRole('button',{name,exact:true})
    const q=s=>p.locator(s)
    const shot=async step=>{
      await p.screenshot({path:'.local/qa/day4-'+width+'-'+step+'.png'})
      const x=await p.evaluate(()=>Math.max(document.documentElement.scrollWidth-innerWidth,...[...document.querySelectorAll('dialog[open]')].map(n=>n.scrollWidth-n.clientWidth)))
      assert.ok(x<=2,'overflow '+x+'px '+step)
    }
    const project=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('uipick.v1.projects'))?.[0])
    try{
      await p.goto(offline?pathToFileURL('dist/index.html').href:origin)
      await q('[data-surface="both"]').click()
      await q('.ip-write textarea').fill('운동 일지를 기록하고 싶어요.')
      await q('input[type=file]').first().setInputFiles({name:'기획.md',mimeType:'text/markdown',buffer:Buffer.from('## 비공개 항목\n관리자와 고객이 함께 사용해요.\n로그인 없이 이용해요.\n통계와 일정 달력이 필요해요.')})
      await p.getByText('기획.md',{exact:true}).first().waitFor()
      await shot('home')
      await b(offline?'기획 다듬기':'AI와 기획하기').click()
      await q('.pl-wrap').waitFor()
      await shot('review')
      assert.equal(await p.getByLabel('로그인 조건').inputValue(),'guest')
      assert.equal(await p.getByLabel('주요 역할').inputValue(),'both')
      if(!offline){
        await b('AI로 분석하기').click()
        assert.equal(requests.length,0)
        const box=p.getByLabel('AI 분석에 보낼 내용')
        assert.doesNotMatch(await box.inputValue(),/비공개/)
        await p.getByRole('checkbox',{name:'기획.md'}).check()
        assert.match(await box.inputValue(),/비공개/)
        await p.getByRole('checkbox',{name:'기획.md'}).uncheck()
        await b('동의하고 분석하기').click()
        await b('다시 분석').waitFor()
        assert.equal(requests.length,1)
        assert.doesNotMatch(JSON.stringify(requests),/비공개|기획\.md/)
        await shot('analysis')
        await q('.pl-manage .btn').first().click()
      }
      await p.getByLabel('새 조건').fill('운동 시간 검색')
      await q('.pl-add .btn').click()
      await b('질문 확인').click()
      await shot('questions')
      assert.equal(await q('.pl-q').count(),1)
      await b('나중에 결정').click()
      await b('취향 선택').click()
      await b('두 디자인 비교하기').click()
      for(let i=0;i<4;i++)await q('.tp-choice').first().click()
      await b('이 설정으로 적용').click()
      await b('취향 다시 고르기').waitFor()
      await shot('taste')
      await b('취향 다시 고르기').click()
      await q('.tp-choice').first().waitFor()
      await p.keyboard.press('Escape')
      await b('취향 다시 고르기').waitFor()
      await b('이대로 만들기').click()
      await q('.fl-board').waitFor()
      const result=await project()
      assert.ok(result.taste?.color)
      assert.deepEqual(result.planning.deferred,['environment'])
      assert.ok(result.web.pages.length>=2&&result.screens.length>=2)
      assert.ok(result.planning.items.some(i=>i.text==='운동 시간 검색'&&i.screenIds.length))
      assert.ok(result.roles.some(r=>r.id==='admin'))
      assert.equal(result.planning.auth,'guest')
      assert.doesNotMatch(JSON.stringify(result),/test-secret|x-ui-pick|trial-local/i)
      await shot('created')
      await q('.u-current').click()
      await b('전체 흐름도').click()
      await q('.rm-dialog').waitFor()
      await shot('routes')
      await p.keyboard.press('Escape')
      await p.reload()
      await q('.u-current').waitFor()
      assert.equal((await project()).id,result.id)
      await q('.u-current').click()
      await b('기획과 디자인 취향').click()
      await shot('reopen')
      await b('저장된 조건과 화면 연결 보기').click()
      await q('.pl-links table').waitFor()
      assert.match(await q('.pl-links table').innerText(),/plan-web-/)
      assert.match(await q('.pl-links table').innerText(),/plan-app-/)
      await p.keyboard.press('Escape')
      await b('설계에 반영').click()
      await q('.editor').waitFor()
      assert.equal((await project()).screens.length,result.screens.length)
      assert.deepEqual(issues,[])
      console.log('PASS',width,'planning → questions → taste → app + web → routes → reopen',result.screens.length,result.web.pages.length)
    }catch(e){console.error(issues);await shot('failed').catch(()=>{});throw e}
    finally{await p.close()}
  }
}finally{if(browser)await browser.close();server.kill()}
