// Run after building the reviewer. Test responses stay in ephemeral Playwright contexts.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'

const url=process.env.REVIEW_FILE?pathToFileURL(process.env.REVIEW_FILE):new URL('../../review/multi/design.html',import.meta.url)
const voteOrder=['usable','revise','skip']
const fixtureNote='<img src=x onerror=alert(1)> & 글자가 조금 작아요.'
const upload=data=>({name:'test.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))})
async function download(page,selector){
 const [file]=await Promise.all([page.waitForEvent('download'),page.click(selector)])
 const body=await file.createReadStream()
 const chunks=[]
 for await(const chunk of body)chunks.push(chunk)
 return JSON.parse(Buffer.concat(chunks).toString('utf8'))
}
async function fits(page,selector){
 for(const width of [320,390,768,1366]){
  await page.setViewportSize({width,height:800})
  const fits=await page.locator(selector).evaluate(el=>el.scrollWidth<=el.clientWidth+1&&document.documentElement.scrollWidth<=innerWidth)
  assert(fits,selector+' '+width)
 }
}

test('A self-contained review accepts independent answers and computes per-screen majorities',async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true})
 const errors=[]
 async function load(){
  const p=await b.newPage({offline:true,viewport:{width:1366,height:900},reducedMotion:'reduce',acceptDownloads:true})
  p.on('pageerror',e=>errors.push(e.message))
  p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
  p.setDefaultTimeout(5000)
  await p.goto(url.href)
  await p.evaluate(()=>document.fonts.ready)
  return p
 }
 try{
  const p=await load()
  assert.equal(await p.locator('#people [aria-pressed=true]').count(),0)
  assert(await p.isDisabled('#export'))
  assert.equal(await p.locator('#jump button').count(),10)
  assert.equal(await p.locator('#dataset').evaluate(el=>new Set(JSON.parse(el.textContent).shots.map(s=>s.app)).size),10)
  await fits(p,'#solo')
  await p.click('#zoom')
  assert(await p.isVisible('dialog[open]'))
  await p.keyboard.press('Escape')
  const select=id=>p.locator('#people button').filter({hasText:id}).click()
  const choose=vote=>p.locator('.choices label').nth(voteOrder.indexOf(vote)).click()
  const jump=i=>p.locator('#jump button').nth(i).click()
  await select('A')
  await p.fill('#note',fixtureNote)
  await choose('usable')
  await p.reload()
  assert.equal(await p.inputValue('#note'),fixtureNote)
  assert(await p.isChecked('[value=usable]'))
  await jump(9)
  assert(await p.isDisabled('#export'))
  await p.click('#next')
  assert.match(await p.innerText('#counter'),/^02/)
  const files=[]
  for(const id of ['A','B','C']){
   await select(id)
   await jump(0)
   if(id!=='A')assert.equal(await p.inputValue('#note'),'')
   for(let i=0;i<10;i++){
    const vote=id==='A'?(i<9?'usable':'skip'):id==='B'?(i<8?'usable':'revise'):i<9?'skip':'revise'
    await choose(vote)
    // Locator captures round fractional layout coordinates to the next device pixel.
    assert(await p.locator('#capture').evaluate(async img=>{
     await img.decode()
     return [780,782].includes(img.naturalWidth)&&[1688,1690].includes(img.naturalHeight)
    }))
    if(i<9){
     assert(await p.isDisabled('#export'))
     await p.click('#next')
    }
   }
   const data=await download(p,'#export')
   assert.equal(data.reviewer,id)
   assert.equal(data.answers.length,10)
   files.push(data)
  }
  await select('B')
  await jump(7)
  await choose('skip')
  const changed=await download(p,'#export')
  await p.close()

  const team=await load()
  await team.click('#teamTab')
  await fits(team,'#team')
  const importFiles=async(...files)=>{
   await team.evaluate(()=>{document.getElementById('fileStatus').textContent=''})
   await team.setInputFiles('#picker',files.map(upload))
   await team.waitForSelector('#fileStatus:not(:empty)')
  }
  await importFiles(files[0],{...files[1],set:'other'})
  assert.equal(await team.locator('.file[data-ready=true]').count(),0)
  assert.match(await team.innerText('#fileStatus'),/다른 화면/)
  await importFiles({...files[0],answers:[]})
  assert.match(await team.innerText('#fileStatus'),/누락/)
  await importFiles(files[0],files[0])
  assert.match(await team.innerText('#fileStatus'),/중복/)
  assert(await team.isHidden('#results'))
  await importFiles(...files)
  assert.equal(await team.innerText('#score'),'8 / 10 통과')
  assert.equal(await team.innerText('#status'),'목표 달성')
  assert.equal(await team.locator('details[data-grade=undecided]').count(),1)
  assert.equal(await team.locator('details[data-grade=revise]').count(),1)
  await team.locator('summary').first().click()
  assert.equal(await team.locator('details[open] img').count(),1)
  assert((await team.locator('details[open]').innerText()).includes(fixtureNote))
  await fits(team,'#team')
  const report=await download(team,'#report')
  assert.deepEqual([report.total,report.goal,report.passed,report.met],[10,8,8,true])
  assert.equal(report.screens[0].skip,1)
  assert.equal(report.screens[0].usable,2)
  assert.equal(report.screens[8].grade,'undecided')
  await team.click('[aria-label="B 답변 빼기"]')
  assert(await team.isHidden('#results'))
  await importFiles(files[0])
  assert.match(await team.innerText('#fileStatus'),/중복/)
  await importFiles(changed)
  assert.equal(await team.innerText('#score'),'7 / 10 통과')
  assert.equal(await team.innerText('#status'),'목표 미달')
  await team.reload()
  await team.click('#teamTab')
  assert.equal(await team.locator('.file[data-ready=true]').count(),0)
  assert(await team.isHidden('#results'))
  assert.deepEqual(errors,[])
 }finally{await b.close()}
})
