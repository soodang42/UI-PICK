import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
const dir=fileURLToPath(new URL('.',import.meta.url))
process.chdir(dir)
const json=p=>JSON.parse(readFileSync(p,'utf8'))
const catalog=json('catalog.json').items
const ids=catalog.map(c=>c.id)
assert.equal(new Set(ids).size,ids.length)
for(const c of catalog){
 for(const k of 'id family baseId name easyName use pro con caution structure interaction'.split(' '))assert.ok(c[k]?.trim(),c.id+k)
 assert.equal(c.surface,'app')
 assert.deepEqual(c.devices,['iOS','Android'])
 assert.ok(c.tags.length)
 assert.ok(json('../../../data/ui-catalog.json').items.some(x=>x.id===c.baseId))
}
execFileSync(process.execPath,['../../../node_modules/typescript/bin/tsc','-p','.'],{stdio:'inherit'})
const browser=await chromium.launch({channel:'chrome'})
const errors=[]
mkdirSync('captures',{recursive:true})
try{
 const page=await browser.newPage({offline:true,viewport:{width:1440,height:1140},hasTouch:true})
 page.setDefaultTimeout(3000)
 page.on('pageerror',e=>errors.push(e.message))
 page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
 await page.goto(new URL('preview.html',import.meta.url).href)
 const get=s=>page.locator(s)
 const choose=(label,i)=>page.getByLabel(label,{exact:true}).selectOption(String(i))
 const card=i=>get('.lab-card').nth(i)
 const events=async i=>JSON.parse(await card(i).getAttribute('data-events'))
 const reset=()=>get('.lab-reset').click()
 const family=f=>get('.lab-menu').getByText(catalog.find(c=>c.family===f).tags[0],{exact:true}).click()
 const mode=i=>choose('시험 조건',i)
 const swap=(i,v)=>card(i).locator('.lab-heading select').selectOption(String(v))
 const part=i=>card(i).locator('[data-part]')
 const shot=async name=>{await page.evaluate(()=>window.scrollTo(0,0));await page.screenshot({path:'captures/'+name+'.png',fullPage:true,animations:'disabled'})}
 const drag=async(el,dx,dy=0)=>{
  await el.scrollIntoViewIfNeeded()
  const b=await el.boundingBox()
  const x=b.x+b.width/2,y=b.y+b.height/2
  await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x+dx,y+dy,{steps:6});await page.mouse.up()
 }
 await get('.up-thumb').waitFor()
 await page.waitForTimeout(250)
 await shot('buttons')
 const action=i=>part(i).locator('.up-action')
 for(let i=0;i<3;i++){
   await action(i).click()
   assert.ok(await action(i).isDisabled())
   await action(i).evaluate(b=>b.click())
   assert.deepEqual(await events(i),['activate'])
   if(i<2)assert.deepEqual(await events(i+1),[])
 }
 await card(2).locator('.done').waitFor()
 for(let i=0;i<3;i++){await action(i).press('Enter');assert.deepEqual(await events(i),['activate','activate'])}
 await reset()
 await drag(get('.up-thumb'),65)
 assert.deepEqual(await events(2),[])
 await drag(get('.up-thumb'),320)
 assert.deepEqual(await events(2),['activate'])
 await card(0).locator('.lab-options button').last().click()
 await swap(0,1)
 assert.match(await card(0).locator('.up-dock').innerText(),/X6/)
 await card(0).locator('summary').first().click()
 await card(0).locator('.lab-scroll').evaluate(el=>el.scrollTop=250)
 assert.ok(await action(0).evaluate(el=>el.parentElement.closest('.lab-scroll').getBoundingClientRect().bottom>=el.getBoundingClientRect().bottom-1))
 await reset()
 await mode(3)
 for(let i=0;i<3;i++)await action(i).click()
 await card(2).locator('.error').waitFor()
 for(let i=0;i<3;i++)await action(i).click()
 await card(2).locator('.done').waitFor()
 for(let i=0;i<3;i++)assert.equal((await events(i)).length,2)
 for(const m of [2,4,5]){
  await mode(m);for(let i=0;i<3;i++)assert.ok(await action(i).isDisabled())
 }
 await mode(0)
 await reset()
 assert.match(await action(0).innerText(),/12,000원/)
 await card(0).locator('.lab-options button').last().click()
 assert.match(await action(0).innerText(),/9,000원/)
 await action(0).press('Enter')
 await card(0).locator('.done').waitFor()
 assert.deepEqual(await events(0),['activate'])
 assert.match(await card(0).locator('.done').innerText(),/Luma X6 · 9,000원/)
 await page.waitForTimeout(270)
 await card(0).locator('.lab-phone').screenshot({path:'captures/inline-result.png',animations:'disabled'})
 await card(0).locator('.lab-options button').first().click()
 assert.equal(await card(0).locator('.lab-result').innerText(),'')
 await get('.lab-segment button').last().click()
 assert.match(await action(0).innerText(),/15:30/)
 await page.waitForTimeout(270)
 await card(0).locator('.lab-phone').screenshot({path:'captures/inline-stage.png',animations:'disabled'})
 await get('.lab-segment button').first().click()
 console.log('PASS button')
 await family('nav')
 for(let i=0;i<3;i++){
   await card(i).locator('.lab-options button').last().click()
   if(i){
     const trigger=part(i).locator('.up-trigger')
     await trigger.click()
     await page.keyboard.press('Escape')
     await part(i).locator('dialog').waitFor({state:'hidden'})
     await page.waitForFunction(i=>document.activeElement===document.querySelectorAll('.lab-card')[i].querySelector('.up-trigger'),i)
     assert.deepEqual(await events(i),[])
     await trigger.click()
     const panel=part(i).locator('dialog')
     const bounds=await panel.boundingBox()
     await panel.click({position:{x:bounds.width-23,y:bounds.height/2}})
     await panel.waitFor({state:'hidden'})
     assert.deepEqual(await events(i),[])
     await page.waitForTimeout(90)
     await trigger.click()
     await page.waitForTimeout(70)
     await page.evaluate(()=>history.back())
     await part(i).locator('dialog').waitFor({state:'hidden'})
     assert.deepEqual(await events(i),[])
     await trigger.click()
   }
   await part(i).locator('nav button').nth(1).click()
   assert.deepEqual(await events(i),['navigate · explore'])
   assert.equal(await card(i).locator('.lab-options button[aria-pressed=true] b').innerText(),'Luma X6')
   if(!i){await part(i).locator('nav button').nth(1).click();assert.equal((await events(i)).length,2)}
 }
 await shot('navigation')
 console.log('PASS navigation')
 await family('dialog')
 for(let i=0;i<3;i++){
   const launch=card(i).locator('.lab-launch')
   await launch.click()
   const dialog=part(i).getByRole('dialog')
   await dialog.waitFor()
   await page.keyboard.press('Tab')
   await page.keyboard.press('Escape')
   await dialog.waitFor({state:'hidden'})
   await page.waitForFunction(i=>document.activeElement===document.querySelectorAll('.lab-card')[i].querySelector('.lab-launch'),i)
   assert.deepEqual(await events(i),['cancel'])
   await launch.click()
   if(i===1){
     await page.waitForTimeout(260)
     await card(i).locator('.lab-phone').screenshot({path:'captures/sheet.png'})
     await drag(part(i).locator('.up-handle'),0,80)
   }else await dialog.getByText('취소',{exact:true}).click()
   await dialog.waitFor({state:'hidden'})
   assert.deepEqual(await events(i),['cancel','cancel'])
   await launch.click()
   await dialog.locator('.up-action').click()
   await dialog.waitFor({state:'hidden'})
   assert.deepEqual(await events(i),['cancel','cancel','confirm'])
 }
 console.log('PASS dialog')
 await family('table')
 await part(0).locator('thead button').nth(1).click()
 assert.match(await part(0).locator('tbody tr').first().innerText(),/9,000/)
 await part(0).locator('thead button').first().click()
 assert.match(await part(0).locator('tbody tr').first().innerText(),/M35/)
 for(let i=0;i<3;i++){
   if(i===2){
     await part(i).locator('[aria-expanded]').last().click()
     assert.deepEqual(await events(i),[])
   }
   await part(i).locator('.up-choose').last().click()
   assert.deepEqual(await events(i),['select · id-2'])
   const detail=card(i).locator('.lab-detail')
   assert.match(await detail.innerText(),/Luma X6/)
   await detail.getByText('비교표로 돌아가기').click()
   await detail.waitFor({state:'hidden'})
   await swap(i,(i+1)%3)
   assert.match(await part(i).locator('[aria-pressed=true]').innerText(),/X6/)
 }
 await reset()
 await get('.lab-segment button').last().click()
 await part(0).locator('thead button').nth(1).click()
 assert.match(await part(0).locator('tbody tr').first().innerText(),/서쪽/)
 await part(2).locator('[aria-expanded]').last().click()
 assert.match(await part(2).innerText(),/미정/)
 await part(1).locator('.up-grid').evaluate(el=>el.scrollLeft=100)
 await part(1).locator('.up-grid').evaluate(el=>el.scrollLeft=0)
 await page.waitForTimeout(280)
 await shot('tables')
 await mode(7)
 assert.equal(await get('.up-table [role=alert]').count(),3)
 await mode(2)
 assert.equal(await get('.up-table [role=status]').count(),3)
 await mode(0)
 await get('.lab-segment button').first().click()
 console.log('PASS table')
 const layouts=[]
 const expected=new Set()
 const widths=[360,375,390,412]
 const heights=[800,812,844,915]
 for(const [f,j] of ['button','nav','dialog','table'].map((f,j)=>[f,j])){
   await family(f)
   for(let os=0;os<2;os++){
    await choose('운영체제',os)
    for(let k=0;k<4;k++){
     await choose('기기 폭',k)
     await page.setViewportSize({width:1440,height:Math.ceil(heights[k]/.73)})
     const theme=(k+os+j)%3
     await get('.lab-tones button').nth(theme).click()
     await page.emulateMedia({reducedMotion:k%2?'reduce':'no-preference'})
     for(const m of [0,1,6]){
      await mode(m)
      const measures=await get('.lab-card').evaluateAll(cards=>cards.map(c=>{
       const box=c.querySelector('.lab-screen'),s=c.querySelector('.lab-scroll'),part=c.querySelector('[data-part]')
       return [part.dataset.part,box.clientWidth,box.clientHeight,s.scrollWidth-s.clientWidth,s.clientHeight]
      }))
      for(const [id,w,h,overflow,area] of measures){
        expected.add(id)
        assert.equal(w,widths[k],id)
        assert.ok(Math.abs(h-heights[k])<=1,id)
        assert.ok(overflow<=1&&area>100,JSON.stringify({id,w,h,overflow,area}))
      }
      layouts.push({f,os:os?'Android':'iOS',width:widths[k],height:heights[k],theme,mode:m})
     }
     await mode(0)
     const last=part(2)
     if(f==='button')await action(2).tap()
     if(f==='nav'){await last.locator('.up-trigger').tap();await last.locator('nav button').nth(1).tap()}
     if(f==='dialog'){await card(2).locator('.lab-launch').tap();await last.locator('.up-action').tap()}
     if(f==='table'){
       await last.locator('.up-choose').last().tap()
       await card(2).locator('.lab-detail .up-action').tap()
     }
     assert.equal((await events(2)).length,1)
     if(k===0&&os===1)await card(2).locator('.lab-phone').screenshot({path:'captures/'+f+'-android.png'})
    }
   }
   console.log('PASS layout',f)
 }
 assert.deepEqual(expected,new Set(ids))
 const contrasts=await page.evaluate(()=>{
   function l(hex){
    const [r,g,b]=hex.trim().slice(1).match(/../g).map(x=>parseInt(x,16)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4)
    return r*.2126+g*.7152+b*.0722
   }
   const copy=document.createElement('main');document.body.append(copy)
   const output=[0,1,2].map(t=>{
    copy.className='parts-lab tone'+t
    const c=name=>l(getComputedStyle(copy).getPropertyValue('--ui-'+name))
    return [['ink','surface'],['muted','surface'],['accent','surface'],['on-accent','accent']].map(([a,b])=>(Math.max(c(a),c(b))+.05)/(Math.min(c(a),c(b))+.05))
   })
   copy.remove()
   return output
 })
 assert.ok(contrasts.flat().every(x=>x>=4.5))
 await page.setViewportSize({width:390,height:844})
 for(const i of [0,1,2]){
  await get('.lab-picker button').nth(i).click()
  assert.ok(await part(i).isVisible())
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 }
 await page.setViewportSize({width:1440,height:1140})
 writeFileSync('captures/checks.json',JSON.stringify({surface:'app',version:1,layouts,contrasts},null,2)+'\n')
 const registry=json('extensions/index.json')
 const {actions,expected:values}=json('extensions/cases.json')
 const extIds=registry.items.map(x=>x.id)
 assert.equal(new Set(extIds).size,extIds.length)
 const groups=[...new Set(registry.items.map(x=>x.family))]
 const baseIds=new Set(json('../../../data/ui-catalog.json').items.map(x=>x.id))
 for(const item of registry.items){
   assert.ok(item.baseId===null||baseIds.has(item.baseId),item.id)
   assert.ok(item.input&&item.output&&item.devices.length===2)
   for(const key of ['easyName','use','pro','con','caution','structure','interaction']){
     assert.ok(item[key]?.trim(),item.id+' '+key)
   }
   assert.ok(item.tags.includes(item.group)&&item.tags.length>=3,item.id)
 }
 await page.reload()
 await get('.lab-search input').fill('목록 탐색')
 assert.equal(await get('.lab-menu button').count(),1)
 await get('.lab-search input').fill('')
 await page.emulateMedia({reducedMotion:'reduce'})
 for(const [j,f] of groups.entries()){
   const group=registry.items.filter(x=>x.family===f)
   assert.ok(group.length>=3)
   assert.equal(group.length,actions[f].length)
   await get('.lab-menu').getByText(group[0].group,{exact:true}).click()
   await choose('기기 폭',j%4)
   await choose('운영체제',j%2)
   await get('.lab-tones button').nth(j%3).click()
   for(const [index,item] of group.entries()){
     const i=index%3
     if(index>=3){await reset();await swap(i,index)}
     assert.equal(await part(i).getAttribute('data-part'),item.id)
     for(const inst of actions[f][index]){
       const [,s,val]=inst.match(/^([^=:]+)(?:[=:](.*))?$/)
       const [sel,n]=s.split('!')
       const el=part(i).locator(sel).nth(Number(n||0))
       if(inst==='input@')await part(i).locator('input[type=file]').setInputFiles({name:'sample.txt',mimeType:'text/plain',buffer:Buffer.from('demo')})
       else if(inst.includes('='))await el.fill(val)
       else if(inst.includes(':'))await el.selectOption(val)
       else await el.click()
     }
     const expected=Array.isArray(values[f])?values[f][index]:values[f]
     const read=()=>card(i).locator('[data-value]').getAttribute('data-value')
     const id=()=>part(i).getAttribute('data-part')
     assert.equal(await read(),expected,item.id)
     const recorded=await events(i)
     assert.ok(recorded.length>0)
     const next=(index+1)%group.length
     await swap(i,next)
     assert.equal(await read(),expected,item.id+' swap')
     const history=card(i).locator('.lab-history button')
     await history.nth(0).click()
     assert.equal(await id(),item.id)
     assert.equal(await read(),expected,item.id+' undo')
     await history.nth(1).click()
     assert.equal(await id(),group[next].id)
     assert.equal(await read(),expected,item.id+' redo')
     assert.deepEqual(await events(i),recorded)
     if(i<2)assert.deepEqual(await events(i+1),[])
   }
   await reset()
   for(let i=0;i<3;i++)assert.deepEqual(await events(i),[])
   if(['photo','date','search','multi','timer','audio','chat','chart','map'].includes(f))await shot(f)
   for(let batch=0;batch<group.length;batch+=3){
   if(batch>0){
     for(let i=0;i<3&&batch+i<group.length;i++)await swap(i,batch+i)
     if(f==='search'){
       await get('.lab-segment button').last().click()
       await part(0).locator('input').fill('ㅇㄹ ㅎㅈ')
       await shot(f+'-extra')
       await get('.lab-segment button').first().click()
     }else await shot(f+'-extra')
   }
   for(const [idx,w] of [360,375,390,412].entries()){
     await choose('기기 폭',idx)
     for(const os of [0,1]){
       await choose('운영체제',os)
       const boxes=await get('.lab-scroll').evaluateAll(els=>els.map(el=>[el.closest('.lab-screen').clientWidth,el.scrollWidth-el.clientWidth]))
       assert.ok(boxes.every(([size,diff])=>size===w&&diff<=1),JSON.stringify({f,os,w,boxes}))
     }
   }
   for(const m of [1,2,3,4,5,6]){
     await mode(m)
     if(m===3)await card(0).locator('.lab-launch').click()
     if(m===4||m===5)assert.equal(await get('.up-ext fieldset:disabled').count(),3)
     const issues=await get('.lab-scroll').evaluateAll(els=>els.map(el=>el.scrollWidth-el.clientWidth))
     assert.ok(issues.every(n=>n<2),JSON.stringify({f,m,issues}))
   }
   await mode(0)
   }
   if(f==='quantity'||f==='goal'){
     const add=part(0).locator('button').last()
     const minus=part(0).locator('button').first()
     assert.ok(await minus.isDisabled())
     for(let i=0;i<5;i++)await add.click()
     assert.ok(await add.isDisabled())
     assert.equal(await card(0).locator('[data-value]').getAttribute('data-value'),'5')
     for(let i=0;i<5;i++)await minus.click()
     assert.equal(await card(0).locator('[data-value]').getAttribute('data-value'),'0')
     assert.ok(await minus.isDisabled())
   }
   if(f==='range'){
     await part(0).locator('input').first().fill('10')
     assert.equal(await part(0).locator('input').last().getAttribute('min'),'10')
     assert.equal(await card(0).locator('[data-value]').getAttribute('data-value'),'10-10')
   }
   if(f==='timer'){
     await part(1).locator('.strong').click()
     await page.waitForTimeout(1250)
     await part(1).locator('.strong').click()
     assert.match(await card(1).locator('[data-value]').getAttribute('data-value'),/^pause:5[0-9]$/)
   }
   if(f==='file'){
     const attach=part(1).locator('input')
     await attach.setInputFiles({name:'cancel.txt',mimeType:'text/plain',buffer:Buffer.from('demo')})
     await part(1).getByText('취소',{exact:true}).click()
     assert.deepEqual(await events(1),[])
   }
   if(f==='loading'||f==='feedback'){
     await part(0).locator('button').first().click()
     await part(0).locator('button').first().click()
     assert.equal((await events(0)).length,2)
   }
   console.log('PASS',f,group.length)
 }
 await get('.lab-search input').fill('공연장 눈금')
 await get('.lab-search input').press('Enter')
 await get('[data-slot="0"] [data-part="sh-time-04"]').waitFor()
 await reset()
 await choose('전체 기능','search')
 await part(0).locator('input').fill('Luma')
 await choose('전체 기능','date')
 await part(0).locator('button').nth(1).click()
 await choose('전체 기능','search')
 assert.equal(await part(0).locator('input').inputValue(),'Luma')
 await choose('전체 기능','date')
 assert.equal(await card(0).locator('[data-value]').getAttribute('data-value'),'2026-12-22')
 await reset()
 assert.equal(await card(0).locator('[data-value]').getAttribute('data-value'),'')
 assert.deepEqual(errors,[])
 for(const row of registry.items)row.status='simulated'
 writeFileSync('extensions/index.json',JSON.stringify(registry,null,2)+'\n')
 ids.push(...extIds)
 // expansion checks
 assert.deepEqual(errors,[])
 await page.reload()
 await get('.up-thumb').waitFor()
 await action(0).click()
 assert.deepEqual(await events(0),['activate'])
 console.log('PASS',ids.length,'total · Chrome',browser.version())
 let baseCommit='190d46f35190145a9214ad2d2b5ef6fadc566498'
 let checkedCommit=null
 try{checkedCommit=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8',stdio:['ignore','pipe','ignore']}).trim()}catch{ /* copied offline bundle */ }
 const pendingIds=[]
 execFileSync(process.execPath,['contract.mjs'],{stdio:'inherit'})
 execFileSync(process.execPath,['mobile.mjs'],{stdio:'inherit'})
 execFileSync(process.execPath,['day8.mjs'],{stdio:'inherit'})
 execFileSync(process.execPath,['swap.mjs'],{stdio:'inherit'})
 const progress={
   version:1,owner:'seohyeon',surface:'app',baseCommit,updatedAt:new Date().toISOString(),
   passedIds:ids,pendingIds,blocked:[],
   nextTask:'수진의 screens에 연결 후 실제 앱에서 상세 이동, 선택 유지와 뒤로 가기 확인',
   lastCheck:{
     narrowPreviews:json('captures/mobile.json').checked.length,checkedCommit,
     previewSha256:createHash('sha256').update(readFileSync('preview.html')).digest('hex'),
     coreCount:catalog.length,extensionCount:extIds.length,coreLayouts:layouts.length*3,
     extensionLayouts:extIds.length*8,browser:browser.version(),iOS:'simulated',Android:'simulated',
     physical:'untested',human:null,extensionsUndoRedo:extIds.length,
     swap:json('captures/swap.json').counts,day8:json('captures/day8.json').counts
   },
   preview:'experiments/ui-d/parts/preview.html'
 }
 writeFileSync('progress.json',JSON.stringify(progress,null,2)+'\n')
}finally{await browser.close()}
