import {chromium} from 'playwright'
import {existsSync,readFileSync,writeFileSync,renameSync} from 'node:fs'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const meta=JSON.parse(readFileSync('manifest.json','utf8'))
const url=pathToFileURL(resolve('preview.html')).href
const items=meta.apps.filter(a=>!process.argv[2]||process.argv.slice(2).includes(a.key))
assert.ok(items.length)
const matrix=[['ios',390,844],['android',360,800],['ios',375,812],['android',412,915]]
const browser=await chromium.launch({channel:'chrome',headless:true})
const issues=[],tested=[]
try{
 const run=async([os,w,h])=>{
  const p=await browser.newPage({offline:true,reducedMotion:'reduce',viewport:{width:1536,height:1070}})
  p.setDefaultTimeout(3500)
  p.on('pageerror',e=>issues.push(String(e.message)))
  p.on('request',q=>{if(/^https?:/.test(q.url()))issues.push(q.url().slice(0,90))})
  for(const a of items){
   const flow='./apps/'+a.key+'/flows.mjs'
   const verify=existsSync(flow)?(await import(flow)).verify:null
   for(const [v,id] of a.variants.entries()){
    try{
     await p.goto(url+'?os='+os+'&w='+w+'&h='+h+'&id='+id+'#'+id)
     const s=p.locator('.phone[data-id="'+id+'"]')
     await s.waitFor();await p.evaluate(()=>document.fonts.ready)
     const before=await s.innerText()
     assert.ok(before.trim().length>8)
     const metrics=await s.evaluate(el=>{
      const child=el.querySelector('.device-body').firstElementChild
      return [el.offsetWidth,el.offsetHeight,child.scrollWidth-child.clientWidth,[...el.querySelectorAll('img')].filter(x=>x.complete&&!x.naturalWidth).length]
     })
     assert.deepEqual(metrics,[w,h,0,0])
     if(verify)await verify(s,v)
     else{
      const start=s.locator('[data-qa=start]:visible').first()
      await start.click()
      assert.ok(before!==await s.innerText()||await s.locator('[data-qa=back]').count()>0,'no change after action')
      const back=s.locator('[data-qa=back]:visible').last()
      if(await back.count())await back.click()
     }
     tested.push({id,os,w,h,mode:verify?'flow':'home-action'})
    }catch(e){issues.push(id+' '+w+' '+e.message.slice(0,330))}
   }
  }
  await p.close()
 }
 await Promise.all(matrix.map(run))
 for(const [width,height] of [[320,650],[390,844],[768,1024],[1280,768],[1500,940]]){
  const page=await browser.newPage({offline:true,viewport:{width,height}})
  page.setDefaultTimeout(3500)
  await page.goto(url);await page.waitForSelector('.phone')
  await page.getByRole('button',{name:'Android',exact:true}).click()
  const checks=await page.evaluate(()=>[document.documentElement.scrollWidth,document.documentElement.scrollHeight,document.querySelectorAll('.stage-wrap:not([hidden])').length])
  if(checks[0]>width+1||checks[1]>height+8||checks[2]!== (width<850?1:3))issues.push('studio '+width+'x'+height+' => '+checks.join(','))
  await page.click('.ui-mode button:last-child')
  await page.click('.ui-caption:visible [title="내 선택 저장"]')
  assert.equal(await page.locator('.ui-caption:visible [title="내 선택 저장"]').getAttribute('aria-pressed'),'true')
  const before=await page.inputValue('#project')
  await page.click('.ui-project [aria-label="다음 앱"]')
  assert.notEqual(await page.inputValue('#project'),before)
  const prev=page.getByRole('button',{name:'이전 앱',exact:true})
  if(await prev.isVisible())await prev.click()
  else await page.selectOption('#project',before)
  assert.equal(await page.inputValue('#project'),before)
  await page.click('.ui-mode button:last-child')
  assert.equal(await page.locator('.ui-caption:visible [title="내 선택 저장"]').getAttribute('aria-pressed'),'true')
  await page.close()
 }
}finally{await browser.close()}
console.log(tested.length+' passed · '+issues.length+' issues')
if(issues.length)console.error(issues.slice(0,16))
if(!process.argv[2]){
 const progress=JSON.parse(readFileSync('progress.json','utf8'))
 const passedIds=meta.screens.map(s=>s.id).filter(id=>tested.filter(t=>t.id===id).length===matrix.length)
 const pendingIds=meta.screens.map(s=>s.id).filter(id=>!passedIds.includes(id))
 const stamp=new Date().toISOString()
 const write=(file,obj)=>{writeFileSync(file+'.tmp',JSON.stringify(obj,null,2)+'\n');renameSync(file+'.tmp',file)}
 write('checks.json',{time:stamp,matrix,tested,issues})
 write('progress.json',{...progress,updatedAt:stamp,passedIds,pendingIds,blocked:issues,nextTask:issues.length?'검사 실패 수정':'원본 보존 및 팀원 독립 평가',lastCheck:tested.length+' combinations · '+issues.length+' issues',human:0})
 if(!issues.length)await import('./capture.mjs')
}
if(issues.length)process.exitCode=1
