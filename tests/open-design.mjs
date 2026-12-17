import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {mkdir} from 'node:fs/promises'
import {chromium} from 'playwright'
const source=process.argv[2]||'dist/index.html'
const live=source==='http://127.0.0.1:8765/'
const url=live?source:pathToFileURL(source).href
const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'})
await mkdir('.local/qa',{recursive:true})
try{
 for(const width of [1270,390,320]){
  const p=await browser.newPage({viewport:{width,height:895},offline:!live,hasTouch:width<600,isMobile:width<600,reducedMotion:'reduce'})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.setDefaultTimeout(4800)
  if(live)await p.route('**/*',r=>r.request().method()==='GET'&&r.request().url().startsWith(url)?r.continue():r.abort())
  const q=s=>p.locator(s)
  const click=l=>width<600?l.tap():l.click()
  const button=(name,scope=p)=>click(scope.getByRole('button',{name,exact:true}))
  const shot=async s=>{
    await p.screenshot({path:'.local/qa/open-'+width+'-'+s+'.png'})
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'page overflow '+s)
    assert.deepEqual(errors,[])
  }
  const make=async (txt,both=true)=>{
    await p.goto(url)
    await p.evaluate(()=>localStorage.clear())
    await p.reload()
    if(both)await click(q('[data-surface="both"]'))
    await p.getByLabel('서비스 아이디어').fill(txt)
    await button(live?'AI 없이 빠른 초안':'디자인 시작')
  }
  try{
    await make('빙하 두께를 기록하고 변화 추이를 그래프로 보고 대원들과 공유하는 앱')
    await q('.fl-board').waitFor()
    await shot('board')
    const board=q('.fl-board')
    for(const [layout,label] of [['list','목록형'],['cover','큰 표지형'],['panel','도구형']]){
      await click(board.locator('.od-options button').filter({hasText:label}))
      await q('.fl-board [data-oh='+layout+']').waitFor()
      await shot(layout)
    }
    await button('처음부터 체험')
    const app=q('.ph-run')
    await app.locator('[data-kind=record] input').fill('관측 지점 A')
    await button('기록 추가',app)
    await app.getByText('관측 지점 A').waitFor()
    await shot('play')
    await button('기록 남기기',app)
    await app.getByText('관측 지점 A').waitFor()
    await button('추이 보기',app)
    await button('한 번 추가',app)
    await p.keyboard.press('Escape')
    await button('웹 편집')
    await click(q('.wb-play'))
    const site=q('.wb-site')
    await site.getByText('관측 지점 A').waitFor()
    await shot('web')
    await make('Organic Maps 같은 앱을 만들고 싶어',false)
    await q('.fl-board').waitFor()
    await button('처음부터 체험')
    const map=app.locator('[data-kind=map]')
    await button('강변 광장',map)
    await button('위치 저장',map)
    await shot('maps')
    await make('네오리푸라 같은 앱',false)
    await q('.od-plan').waitFor()
    await q('.od-plan input').fill('선박 점검')
    await click(q('.od-picks button').filter({hasText:'타이머'}))
    await shot('clarify')
    await button('이대로 만들기')
    await q('.fl-board [data-kind=timer]').waitFor()
    assert.ok((await board.innerText()).includes('선박 점검'))
    assert.deepEqual(errors,[])
    console.log('PASS',width)
  }catch(e){console.log(errors);await p.screenshot({path:'.local/qa/open-error.png'});throw e}finally{await p.close()}
 }
}finally{await browser.close()}
