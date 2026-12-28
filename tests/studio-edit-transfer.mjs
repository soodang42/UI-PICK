// node tests/studio-edit-transfer.mjs   (Node 24, Playwright Chromium or Chrome)
// Exercise the existing single-file build. No server, model calls, SDK or Figma account.
import {strict as assert} from 'node:assert'
import {copyFileSync,existsSync,mkdirSync,mkdtempSync,readFileSync,realpathSync,rmSync,writeFileSync} from 'node:fs'
import {dirname,join} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {crc32} from 'node:zlib'
import {chromium} from 'playwright'

// src/export/zip.ts writes stored entries, with no descriptor or archive comment.
// Decode in memory, then write only our known HTML/CSS/JS filenames.
function storedFiles(buffer){
 const end=buffer.length-22
 assert.equal(buffer.readUInt32LE(end),0x06054b50,'ZIP end record')
 const count=buffer.readUInt16LE(end+10)
 let pos=buffer.readUInt32LE(end+16)
 const files=new Map()
 for(let i=0;i<count;i++){
  assert.equal(buffer.readUInt32LE(pos),0x02014b50,'directory entry')
  assert.equal(buffer.readUInt16LE(pos+10),0,'stored entry')
  const size=buffer.readUInt32LE(pos+24)
  const length=buffer.readUInt16LE(pos+28)
  const name=buffer.toString('utf8',pos+46,pos+46+length)
  const local=buffer.readUInt32LE(pos+42)
  assert.equal(buffer.readUInt32LE(local),0x04034b50,name)
  assert.equal(buffer.toString('utf8',local+30,local+30+length),name)
  const offset=local+30+length+buffer.readUInt16LE(local+28)
  const bytes=buffer.subarray(offset,offset+size)
  assert.ok(!files.has(name)&&bytes.length===size&&size>0,name)
  assert.equal(crc32(bytes),buffer.readUInt32LE(pos+16),name)
  files.set(name,bytes)
  pos+=46+length+buffer.readUInt16LE(pos+30)+buffer.readUInt16LE(pos+32)
 }
 assert.equal(pos,end,'directory size')
 return files
}

const button=(scope,name)=>scope.getByRole('button',{name,exact:true})
const brief='친구랑 캠 켜놓고 공부하는 앱을 만들고 싶어. 타이머, 채팅방, 친구 초대, 공부 통계가 필요해.'
const title='달빛 집중실'
const root=fileURLToPath(new URL('../.local/test-studio/',import.meta.url))
mkdirSync(root,{recursive:true})
const dir=mkdtempSync(join(root,'transfer-'))
const privateDir=realpathSync(dir)
const app=join(dir,'studio.html')
const errors=[]
const browser=await chromium.launch({executablePath:process.env.UIPICK_CHROMIUM,headless:true,...(existsSync(chromium.executablePath())?{}:{channel:'chrome'})})
try{
 copyFileSync(new URL('../dist/index.html',import.meta.url),app)
 const context=await browser.newContext({offline:true,serviceWorkers:'block',acceptDownloads:true,reducedMotion:'reduce',viewport:{width:1590,height:919}})
 context.setDefaultTimeout(8000)
 await context.route(/^https?:/,route=>{errors.push('unexpected network request');return route.abort()})
 context.on('page',tab=>tab.on('pageerror',error=>errors.push(error.message)))
 const page=await context.newPage()
 await page.goto(pathToFileURL(app).href)
 await page.getByLabel('서비스 아이디어',{exact:true}).fill(brief)
 await button(page,'시안 만들기').click();await button(page,'없어요, AI에 맡길게요').click()
 await button(page,'이걸로 시작').first().click()
 await page.locator('.editor').waitFor()
 await page.evaluate(()=>document.fonts.ready)
 assert.equal(await page.locator('.dr-log .dr-ask').first().textContent(),brief)

 const editor=page.locator('.ed-center .ed-phone-wrap')
 const heading=editor.locator('.co-story>strong').first()
 const measure=node=>node.evaluate(el=>{
  const css=getComputedStyle(el)
  return {size:parseFloat(css.fontSize),weight:css.fontWeight,color:css.color}
 })
 const before=await measure(heading)
 await editor.locator('.ph-el:has(.co-story>strong)').first().click()
 assert.deepEqual(await measure(heading),before,'selection must preserve title metrics')
 const input=label=>page.getByLabel(label,{exact:true}).first()
 const chat=async request=>{
  await input('디자인 변경 대화').fill(request)
  await button(page,'변경 요청 보내기').click()
  // A clear request is applied at once, and the box empties when it is done.
  await page.waitForFunction(()=>!document.querySelector('textarea[aria-label="디자인 변경 대화"]').value)
 }
 await chat('선택한 글자를 조금 크게 해줘')
 const size=Math.round(before.size)+2
 assert.equal((await measure(heading)).size,size,'relative edit starts from the rendered size')
 const change=async(label,value)=>{
  const control=input(label)
  await control.fill(String(value))
  await control.blur()
 }
 await change('요소 문구',title)
 await change('굵기',600)
 await change('모서리',13)
 await chat('선택한 글자를 보라색으로')
 assert.equal(await heading.textContent(),title)
 assert.equal((await measure(heading)).weight,'600')
 assert.notEqual((await measure(heading)).color,before.color)
 assert.equal(await editor.locator('.co-story').first().evaluate(el=>getComputedStyle(el).borderTopLeftRadius),'13px')
 const right=page.locator('.ed-right')
 const tabs=right.locator('.ed-tabs')
 await button(tabs,'앱 스타일').click()
 await right.locator('summary').filter({hasText:'글꼴과 모서리'}).evaluate(el=>{el.parentElement.open=true})
 const dark=right.locator('[aria-label="앱 다크 모드"]')
 const preview=editor.locator('.ph-frame').first()
 const background=node=>node.evaluate(el=>getComputedStyle(el).backgroundColor)
 if(await dark.getAttribute('aria-checked')==='true')await dark.click()
 const light=await background(preview)
 await dark.click()
 const darkBg=await background(preview)
 assert.notEqual(darkBg,light,'theme must change the composed canvas')
 await button(tabs,'레이어·속성').click()
 const expected=await measure(heading)
 assert.equal(expected.size,size)
 assert.equal(expected.weight,'600')
 assert.equal(await background(editor.locator('.ph-frame')),darkBg)
 await page.reload()
 await editor.waitFor()
 assert.equal(await heading.textContent(),title)
 assert.deepEqual(await measure(heading),expected,'reopen keeps edits')
 const screenCount=await page.evaluate(()=>JSON.parse(localStorage.getItem('uipick.v1.projects'))[0].screens.length)
 assert.ok(screenCount>1)

 await button(page,'내보내기').click()
 // The export page: a tab per destination, then a format, then one save button.
 const download=async(tab,choice,file)=>{
  if(tab)await button(page,tab).click()
  if(choice)await page.locator('.deliver-choice').filter({hasText:choice}).click()
  const [download]=await Promise.all([page.waitForEvent('download',{timeout:30000}),page.locator('.deliver-save button').click()])
  assert.ok(download.suggestedFilename().endsWith(file.endsWith('.html')?'.html':'.zip'),file)
  await download.saveAs(join(dir,file))
  return readFileSync(join(dir,file))
 }
 const figma=storedFiles(await download('Figma','편집 가능한 레이어 ZIP','figma.zip'))
 const plugin=JSON.parse(figma.get('manifest.json').toString())
 assert.equal(plugin.main,'code.js')
 assert.ok(figma.get(plugin.main).includes(title),'Figma plugin carries the edited layer')
 const svg=[...storedFiles(await download(undefined,'화면별 SVG','svg.zip'))].filter(([file])=>file.endsWith('.svg'))
 assert.equal(svg.length,screenCount)
 assert.ok(svg.some(([,bytes])=>bytes.includes(title)),'Figma SVG title')
 const android=storedFiles(await download('Android',undefined,'android.zip'))
 assert.ok(android.has('BUILD-APK.cmd')&&android.has('app/src/main/AndroidManifest.xml'))
 writeFileSync(join(dir,'android.html'),android.get('app/src/main/assets/index.html'))
 const code=storedFiles(await download('코드','개발용 소스 ZIP','code.zip'))
 assert.ok(code.has('index.html')&&code.has('screens.js')&&code.has('styles.css'))
 assert.ok(code.get('index.html').includes(title),'source carries the edited text')
 await download(undefined,'바로 실행하는 HTML','preview.html')

 // The runnable HTML and the Android app run the same renderer as the editor.
 for(const file of ['preview.html','android.html']){
  const tab=await context.newPage()
  await tab.setViewportSize({width:390,height:844})
  await tab.goto(pathToFileURL(join(dir,file)).href)
  const raw=await tab.locator('#app-data').textContent()
  assert.ok(!raw.includes(brief),'original request must stay out of shared data')
  const data=JSON.parse(raw)
  assert.equal(data.screens.length,screenCount)
  assert.equal(data.design.dark,true)
  if(file==='android.html')assert.equal(data.device,'Android')
  const frame=tab.locator('.ph-frame')
  await frame.waitFor()
  assert.equal(await frame.count(),1)
  assert.ok(await tab.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),file+' mobile width')
  assert.equal(await background(frame),darkBg,file)
  assert.deepEqual(await measure(frame.getByText(title,{exact:true}).first()),expected,file)
  await button(tab,'예시로 체험').click()
  await button(tab,'체험 종료').waitFor()
  const current=await frame.getAttribute('data-screen')
  await frame.locator('.uip-dock button').nth(1).click()
  await tab.waitForFunction(old=>document.querySelector('.ph-frame')?.dataset.screen!==old,current)
  await frame.waitFor()
  assert.notEqual(await frame.getAttribute('data-screen'),current)
  await tab.close()
 }
 assert.deepEqual(errors,[])
 console.log('PASS offline editor and transfer ·',screenCount,'screens · Figma layers, SVG, Android project, source ZIP, standalone HTML')
}finally{
 await browser.close()
 // Only the fresh, private directory created by mkdtempSync above.
 assert.equal(realpathSync(dir),privateDir)
 assert.equal(dirname(privateDir),realpathSync(root))
 rmSync(dir,{recursive:true})
}
