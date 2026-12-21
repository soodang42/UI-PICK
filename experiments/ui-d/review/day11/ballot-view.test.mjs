// Synthetic requests and in-memory answers only; never reads any reviewer files.
import assert from 'node:assert/strict'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {execFileSync} from 'node:child_process'
import {readFileSync,writeFileSync,mkdtempSync,unlinkSync,rmdirSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {chromium} from 'playwright'
const here=path=>fileURLToPath(new URL(path,import.meta.url))
const html=execFileSync(process.execPath,[here('./ballot-build.mjs')],{encoding:'utf8',maxBuffer:20*1024*1024})
assert.equal(html.split('__TRAIN_BALLOT_PAYLOAD__').length,2)
const actions=['버튼 실행','화면 이동','하단 선택','결과 알림','목록 탐색','상세 보기','날짜 선택','진행 표시']
const {items}=JSON.parse(readFileSync(here('../../../../data/ui-catalog.json'),'utf8'))
const eligible=items.filter(i=>i.devices.includes('iOS')&&i.devices.includes('Android')&&actions.some(a=>i.actions.includes(a)))
const ids=eligible.map(i=>i.id)
const requests=Array.from({length:16},(_,i)=>({project_id:'mock-'+i,goal:'버튼 실행',role:'일반 사용자',device:'both',
 action:'버튼 실행',styles:['간결한'],density:2,fast:true,prompt:'연습용 요청입니다. 원하는 방법을 골라 보세요.',
 candidates:Array.from({length:5},(_,j)=>ids[(i*5+j)%ids.length])}))
assert.equal(new Set(requests.flatMap(q=>q.candidates)).size,ids.length)
const payload={rater:'r1',version:'00000000',requests}
const base=mkdtempSync(join(tmpdir(),'uipick-qa-'))
const file=join(base,'test.html')
writeFileSync(file,html.replace('__TRAIN_BALLOT_PAYLOAD__',()=>JSON.stringify(payload)))
const browser=await chromium.launch({channel:'chrome',headless:true})
const problems=[]
try{
 for(const width of [1366,768,320]){
  const context=await browser.newContext({offline:true,viewport:{width,height:width===320?640:970},reducedMotion:'reduce'})
  const p=await context.newPage()
  p.setDefaultTimeout(4100)
  p.on('pageerror',e=>problems.push(e.message))
  p.on('request',r=>{if(/^https?:/.test(r.url()))problems.push('network')})
  await p.goto(pathToFileURL(file).href)
  await p.locator('.bt-item').first().waitFor()
  await p.evaluate(()=>document.fonts.ready)
  if(process.argv.includes('--capture'))await p.screenshot({path:here('../../screens/shots/ballot-'+width+'.png')})
  const votes=p.locator('.bt-votes button'),progress=p.locator('progress')
  assert.equal(await progress.getAttribute('value'),'0')
  await votes.nth(0).click()
  await p.reload()
  assert.equal(await progress.getAttribute('value'),'1')
  await votes.nth(0).click()
  assert.equal(await progress.getAttribute('value'),'0')
  if(width===1366){
   const second=await p.context().newPage()
   second.setDefaultTimeout(4500)
   await second.goto(pathToFileURL(file).href)
   const other=second.locator('.bt-votes button')
   await other.first().waitFor()
   await votes.nth(1).click()
   await second.waitForFunction(()=>document.querySelector('progress').value===1)
   await other.nth(5).click()
   await p.waitForFunction(()=>document.querySelector('progress').value===2)
   await second.close()
   await votes.nth(1).click();await votes.nth(5).click()
   assert.equal(await progress.getAttribute('value'),'0')
  }
  for(let i=0;i<16;i++){
   await p.locator('nav button').nth(i).click()
   await p.waitForFunction(n=>document.querySelector('nav button[aria-current]').innerText===String(n),i+1)
   const broken=await p.evaluate(()=>{
    const bad=[]
    if(document.documentElement.scrollWidth>innerWidth)bad.push('page')
    document.querySelectorAll('.bt-item').forEach((card,j)=>{
     const view=card.querySelector('.bt-live')
     if(!view.querySelector('.ld,.vx')||view.innerText.includes('지원하지 않는 요소')||view.scrollWidth>view.clientWidth+2)bad.push(j)
    })
    return bad
   })
   if(broken.length)problems.push([width,i,broken.map(j=>requests[i].candidates[j]||j)])
   assert.equal(await p.locator('.bt-item').count(),5)
   await p.locator('.bt-votes').evaluateAll((groups,i)=>groups.forEach((g,j)=>g.querySelectorAll('button')[(i+j)%3].click()),i)
   await p.waitForFunction(n=>document.querySelector('progress').value===n,5*(i+1))
  }
  const [dl]=await Promise.all([p.waitForEvent('download'),p.getByRole('button',{name:'CSV 저장'}).click()])
  assert.equal(dl.suggestedFilename(),'train-00000000-r1.csv')
  const rows=readFileSync(await dl.path(),'utf8').trim().split(/\r?\n/)
  assert.equal(rows.shift(),'rater_id,project_id,candidate_id,score,version')
  const expected=requests.flatMap((q,i)=>q.candidates.map((id,j)=>['r1',q.project_id,id,(i+j)%3,'00000000'].map(v=>'"'+v+'"').join(',')))
  assert.deepEqual(rows,expected)
  console.log(width,ids.length,'catalog elements, reload, deselect, CSV',rows.length)
  await context.close()
 }
 assert.deepEqual(problems,[])
}finally{
 await browser.close()
 unlinkSync(file);rmdirSync(base)
}
