// Run after building dist/index.html: node tests/day3-verify.mjs
// --link refreshes only the blind-sheet join if the browser evidence is current.
// No API, API settings, live project, evaluator scores, or holdout inputs are read.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {chromium} from 'playwright'

const root=new URL('../',import.meta.url)
const html=new URL('dist/index.html',root)
const qa=new URL('.local/qa/',root)
const report=new URL('day3-verify.json',qa)
const input=await readFile(new URL('data/day3/compare.json',root),'utf8')
const requests=JSON.parse(input)
assert.equal(requests.length,15)
const signature=createHash('sha256').update(await readFile(html)).update(input).digest('hex')
const jobs=requests.flatMap(r=>(r.surface==='both'?['app','web']:[r.surface]).flatMap(surface=>
  r.candidate_ids.map(id=>({r,surface,id}))))
assert.equal(jobs.length,100)
await mkdir(qa,{recursive:true})
const storage='uipick.v1.projects'
const blank=async(page,surface)=>{
  await page.goto(html.href)
  await page.locator('[data-surface="'+surface+'"]').click()
  await page.getByText('빈 화면에서 시작',{exact:true}).click()
  await page.locator(surface==='web'?'.wb-editor':'.editor').waitFor()
  await page.waitForFunction(key=>localStorage.getItem(key),storage)
  return saved(page)
}
const saved=page=>page.evaluate(key=>JSON.parse(localStorage.getItem(key))[0],storage)
const design=p=>({screens:p.screens,web:p.web,design:p.design,rules:p.rules,roles:p.roles})
const appPage=p=>p.screens.find(s=>s.id===p.selectedScreen)
const webPage=p=>p.web.pages.find(s=>s.id===p.web.selectedPage)
const sections=(p,web)=>web?webPage(p).sections:appPage(p).elements
const ui=(p,web)=>web?sections(p,web).at(-1)?.pattern:sections(p,web).at(-1)
function initial(template,r,surface){
  const p=structuredClone(template)
  p.activeSurface=surface
  p.idea=r.text
  p.name=r.project_id
  const web=surface==='web'
  const fixed=r.elements.find(e=>e.locked)
  const el={id:'fixed',type:fixed?.kind??'text-field',label:'보존할 문구',action:'demo'}
  sections(p,web).push(web
    ?{kind:'pattern',id:'fixed-section',title:'유지',body:'기존 내용',locked:true,pattern:el}
    :{...el,locked:true})
  return p
}
// Expected changes come only from the user request, never from a model prediction.
function expected(r){
  if(r.task!=='edit')return null
  const size=/(\d+)px/.exec(r.text)
  const color=/#[a-fA-F\d]{6}/.exec(r.text)
  assert.ok(!!size!==!!color)
  return {property:size?'size':'color',value:size?Number(size[1]):color[0].toLowerCase(),id:r.elements.find(e=>e.id==='focus').kind}
}

function observable(el){
  return JSON.stringify([el.textContent,...[...el.querySelectorAll('input,textarea,select,button,progress,dialog')].map(c=>[
    c.value,c.checked,c.disabled,c.open,...['pressed','expanded','selected','checked','current','busy','label'].map(k=>c.getAttribute('aria-'+k))
  ])])
}
const select={
 'split-button':'[aria-expanded]','pro-wizard':'.vs-buttons button',
 'pro-dates':'.vx-schedule [aria-pressed=false]','pro-month':'.vs-calendar [aria-pressed=false]',
 'pro-week':'.vs-plan button:enabled[aria-pressed=false]'
}
const sheets=['bottom-sheet','multi-select-sheet','action-sheet','expanding-sheet','searchable-sheet']
async function exercise(page,box,id,overlay){
  if(overlay){
    await box.locator('button').first().click()
    const opened=page.locator('.ov-cover')
    await opened.waitFor()
    if(sheets.includes(id)){
      const panel=opened.locator('.ld-kind-'+id)
      await panel.waitFor({timeout:900})
      if(id==='searchable-sheet'){
        const choices=panel.locator('.ldx-chips button')
        const n=await choices.count()
        await panel.getByLabel('지점 이름').fill('서울')
        assert.ok(n>1 && (await choices.count())===1,'No search filtering')
        await panel.getByRole('button',{name:/서울/}).click()
      }else if(id==='multi-select-sheet'){
        const choice=panel.locator('.ldx-chips [aria-pressed=false]').first()
        const name=await choice.innerText()
        await choice.click()
        assert.equal(await panel.getByText(name,{exact:true}).first().getAttribute('aria-pressed'),'true')
        await panel.locator('.ld-btn.ld-primary').click()
      }else if(id==='expanding-sheet'){
        const handle=panel.getByLabel('시트 높이 조절')
        const before=await handle.getAttribute('aria-expanded')
        await handle.click()
        assert.notEqual(await handle.getAttribute('aria-expanded'),before)
        await page.keyboard.press('Escape')
      }else await panel.locator(id==='action-sheet'?'.ld-actions button':'.ld-box .ld-row .ld-btn').first().click()
    }else await page.keyboard.press('Escape')
    await opened.waitFor({state:'hidden'})
    return
  }
  const demo=box.locator(id.startsWith('pro-')?'.vx.vx-'+id.slice(4):'.ld-kind-'+id)
  await demo.waitFor()
  const before=await demo.evaluate(observable)
  if(id==='date-picker')await demo.locator('input').first().fill('2027-01-10')
  else await demo.locator(select[id]||'button:enabled:not([aria-pressed=true],[aria-selected=true],[aria-current],[inert],[inert] button)').first().click()
  assert.ok(await demo.evaluate(observable)!==before,'No visible state change after interaction')
  if(await demo.locator('dialog[open]').count())await page.keyboard.press('Escape')
}

async function runOne(page,template,{r,surface,id}){
  const web=surface==='web',target=expected(r)
  const edit=target?.id===id?target:null
  const out={project_id:r.project_id,task:r.task,surface,id,inserted:false,interacted:false,reEdited:false,
    preserved:null,edit,stage:'seed'}
  const initialState=initial(template,r,surface)
  try{
    await page.evaluate(([key,project])=>localStorage.setItem(key,JSON.stringify([project])),[storage,initialState])
    await page.reload()
    const q=s=>page.locator(s)
    const click=selector=>q(selector).click()
    const btn=name=>page.getByRole('button',{name,exact:true})
    await q(web?'.wb-editor':'.editor').waitFor()
    const base=await saved(page)
    assert.equal(base.id,initialState.id)
    assert.ok(sections(base,web)[0].locked)
    out.stage='insert'
    await q('.u-nav').getByText('디자인 모음',{exact:true}).click()
    const add=q('.lib-item[data-pattern="'+id+'"] > footer button[aria-label$=" 적용"]')
    await add.waitFor({state:'attached'})
    assert.deepEqual(design(await saved(page)),design(base))
    await add.click()
    await q(web?'.wb-editor':'.editor').waitFor()
    if(await btn('새 버튼을 만들어 연결').count())await btn('새 버튼을 만들어 연결').click()
    await page.waitForFunction(([key,web])=>{
      const p=JSON.parse(localStorage.getItem(key))[0]
      return (web?p.web.pages.find(s=>s.id===p.web.selectedPage).sections:p.screens[0].elements).length===2
    },[storage,web])
    const inserted=await saved(page)
    const el=ui(inserted,web)
    assert.equal(el.overlay?.type||el.type,id)
    const clone=structuredClone(inserted)
    sections(clone,web).pop()
    assert.deepEqual(design(clone),design(base))
    const box=q(web?'.wb-pattern[data-ui="'+id+'"]':'.ph-el[data-element="'+el.id+'"]')
    await box.waitFor()
    out.inserted=true
    out.stage='execute'
    const toggle=mode=>web?click('.wb-play'):btn(mode).click()
    const exec=async()=>{
      await toggle('실행')
      await q(web?'.wb-pattern[data-ui="'+id+'"]:not([inert])':'.ph-scroll[data-live=true]').waitFor()
      await exercise(page,box,id,!!el.overlay)
      await toggle('편집')
      await q(web?'.wb-pattern[data-ui="'+id+'"][inert]':'.ph-scroll[data-live=false]').waitFor()
    }
    await exec()
    out.interacted=true
    assert.deepEqual(design(await saved(page)),design(inserted))
    out.stage='edit'
    const predicted=structuredClone(inserted)
    const after=ui(predicted,web)
    const label=name=>page.getByLabel(name,{exact:true})
    let probe
    if(edit){
      probe=box.locator(id==='bottom-navigation'?'.ld-navbar nav button':id==='pro-ticket'?'.vx-title':'.ld-btn').first()
      const css=()=>probe.evaluate((node,p)=>p==='size'?getComputedStyle(node).fontSize:getComputedStyle(node).color,edit.property)
      out.before=await css()
      if(edit.property==='size'){
        await q('summary').filter({hasText:'글꼴'}).first().click()
        await label('크기').fill(String(edit.value))
        await label('크기').blur()
      }else{
        const control=label(web?'UI 글자색':'글자색')
        await control.fill(edit.value)
      }
      after.style={...after.style,[edit.property]:edit.value}
      out.after=await css()
    }else if(web){
      const control=label('UI 스타일')
      const value=await control.evaluate(c=>[...c.options].find(o=>!o.selected).value)
      await control.selectOption(value)
      after.variant=value
    }else{
      await label('요소 문구').fill('다시 편집 확인')
      after.label='다시 편집 확인'
    }
    await page.waitForFunction(([key,rev])=>JSON.parse(localStorage.getItem(key))[0].revision>rev,[storage,inserted.revision])
    out.stage='preserve'
    const modified=await saved(page)
    assert.deepEqual(design(modified),design(predicted))
    out.preserved=true
    if(edit){
      out.stage='appearance'
      const value=edit.property==='size'?edit.value+'px':'rgb('+edit.value.slice(1).match(/../g).map(c=>parseInt(c,16)).join(', ')+')'
      assert.equal(out.after,value)
      out.stage='replay'
      await exec()
      assert.deepEqual(design(await saved(page)),design(predicted))
    }
    out.reEdited=true
    out.stage='done'
  }catch(error){
    out.error=error.message.slice(0,350)
    if(out.stage==='preserve')out.preserved=false
  }
  return out
}
async function run(){
  const browser=await chromium.launch({channel:'chrome',headless:true})
  const results=[]
  try{
    const queue=[...jobs]
    await Promise.all(Array.from({length:3},async()=>{
      const page=await browser.newPage({viewport:{width:1460,height:940},offline:true,reducedMotion:'reduce',serviceWorkers:'block'})
      page.setDefaultTimeout(2400)
      const templates={},errors=[]
      page.on('pageerror',e=>errors.push(e.message))
      for(const surface of ['app','web','both']){
        templates[surface]=await blank(page,surface)
        await page.evaluate(()=>localStorage.clear())
      }
      while(queue.length){
        const job=queue.shift()
        const result=await runOne(page,templates[job.r.surface],job)
        if(errors.length){result.stage='runtime';result.error=errors.splice(0).join(' / ')}
        results.push(result)
        if(result.stage!=='done')console.error(result.project_id,job.surface,result.id,result.stage,result.error.slice(0,160))
      }
      await page.close()
    }))
    results.sort((a,b)=>a.project_id.localeCompare(b.project_id)||a.surface.localeCompare(b.surface)||a.id.localeCompare(b.id))
    assert.equal(createHash('sha256').update(await readFile(html)).update(input).digest('hex'),signature,'Build changed during test. Rerun after building.')
    return {signature,browser:browser.version(),results}
  }finally{await browser.close()}
}
const evidence=process.argv.includes('--link')?JSON.parse(await readFile(report,'utf8')):await run()
assert.equal(evidence.signature,signature)
const results=evidence.results
assert.equal(results.length,jobs.length)
// A CSV field may contain quoted line breaks (three ranked candidates) and escaped quotes.
function parseCsv(source){
  const rows=[]
  let quoted=false,row=[],col=''
  for(let i=0;i<source.length;i++){
    const ch=source[i]
    if(ch==='"'){
      if(quoted&&source[i+1]==='"'){col+='"';i++}
      else quoted=!quoted
    }else if(!quoted&&ch===','){row.push(col);col=''}
    else if(!quoted&&ch==='\n'){row.push(col);rows.push(row);row=[];col=''}
    else if(ch!=='\r')col+=ch
  }
  if(quoted)throw Error('Incomplete CSV quoting')
  if(col||row.length)rows.push([...row,col])
  const header=rows.shift()
  return rows.filter(r=>r.length>1).map(r=>{
    assert.equal(header.length,r.length,'Column count differs from header')
    return Object.fromEntries(header.map((h,i)=>[h,r[i]]))
  })
}
async function link(){
  let source
  try{source=await readFile(new URL('.local/ai/benchmark/blind.csv',root),'utf8')}
  catch(error){if(error.code==='ENOENT')return null;throw error}
  return parseCsv(source.replace(/^\uFEFF/,'')).map(row=>{
    const request=requests.find(r=>r.text===row['요청']&&r.surface===row['기기']&&r.role===row['이용자'])
    assert.ok(request,'Unrecognized blind row. Use the original comparison sheet.')
    const first=row['추천 순서 및 이유'].split(' · ')[0]
    assert.ok(request.candidate_ids.includes(first),'Unknown candidate in blind sheet')
    const check=id=>{
      const rows=results.filter(r=>r.project_id===request.project_id&&r.id===id)
      const count=request.surface==='both'?2:1
      assert.equal(rows.length,count)
      return Object.fromEntries(rows.map(r=>[r.surface,r.stage]))
    }
    const target=expected(request)
    const proposal=row['수정 내용'].trim().toLowerCase()
    return {evaluation:row['평가 번호'],project_id:request.project_id,task:request.task,first,
      firstUI:check(first),
      ...(target?{requestedUI:check(target.id),proposalMatches:
        proposal==='focus · '+target.property+' = '+target.value}:{}),
      ...(request.task==='clarify'?{questionPresent:!!row['추가 질문'].trim(),followUpVerified:null}:{})}
  })
}
evidence.blind=await link()
evidence.scope=[
  'Offline Chrome, UI PICK app and desktop web previews. One fresh project per case.',
  'Inserted using the library, interacted, returned to edit mode and checked stored design with a locked sibling.',
  'Explicit edits were entered manually on the requested component, compared to computed CSS, then exercised again.',
  'Other candidates were re-edited by changing their app label or web style and checking the saved value.',
  'No score written. Relevance, live answer submission, automatic AI patching, transient runtime input retention, external services and real devices are unverified.'
]
if(evidence.blind)console.log('Blind rows linked:',evidence.blind.length)
await writeFile(report,JSON.stringify(evidence,null,2)+'\n')
console.log('Verified',results.length,'placements, complete:',results.filter(x=>x.stage==='done').length)
if(results.some(x=>x.stage!=='done'))process.exitCode=1
