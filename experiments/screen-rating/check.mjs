// Opens the built page the way a rater does: rate, close, reopen, save the file, load it elsewhere.
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
const url=new URL('화면평가.html',import.meta.url).href,shots=process.argv[2]
const total=Object.values(JSON.parse(readFileSync(new URL('menus.json',import.meta.url)))).flat().length
const b=await chromium.launch({channel:'chrome'})
const ctx=await b.newContext({viewport:{width:1366,height:768},acceptDownloads:true,offline:true}),p=await ctx.newPage(),errors=[]
p.on('pageerror',e=>errors.push(e.message))
await p.goto(url);if(shots)await p.screenshot({path:shots+'/r0.png'})
await p.getByRole('button',{name:/서현/}).click()
await p.getByRole('button',{name:'전체 목록'}).click();if(shots)await p.screenshot({path:shots+'/r1.png'})
await p.locator('.all').getByRole('button',{name:/빨래.* B /}).click()
assert.deepEqual(await p.locator('.row .menu').allTextContents(),['예보','시간 찾기','내 알림','MY'])
const row=t=>p.getByRole('group',{name:t+' 평가'}),on=()=>p.locator('.row.on .menu').textContent()
await p.waitForFunction(()=>document.querySelector('.row.on .menu')?.textContent==='예보')
// tapping inside the phone moves the marker, and the phone really works
await p.locator('.phone .xpl-nav').getByRole('button',{name:'내 알림'}).click();assert.equal(await on(),'내 알림')
await row('예보').getByRole('button',{name:'좋음'}).click();await p.waitForTimeout(200);assert.equal(await on(),'시간 찾기')
await row('시간 찾기').getByRole('button',{name:'수정 필요'}).click();await p.getByLabel('시간 찾기 고칠 점').fill('글자가 작아요')
await row('내 알림').getByRole('button',{name:'별로'}).click();await p.waitForTimeout(250)
assert.equal(await on(),'MY');await p.locator('.phone .mp-root').waitFor()
if(shots){await p.locator('.row .menu').nth(1).click();await p.waitForTimeout(500);await p.screenshot({path:shots+'/r2.png'})}
await row('MY').getByRole('button',{name:'좋음'}).click();await row('MY').getByRole('button',{name:'좋음'}).click() // undo
assert.match(await p.locator('.count').textContent(),new RegExp('^3 / '+total))
// close and reopen: same person, same place, same answers; another person starts empty
await p.close();const q=await ctx.newPage();await q.goto(url);await q.getByRole('button',{name:/수진/}).click()
assert.match(await q.locator('.count').textContent(),/^0 /);await q.getByRole('button',{name:'평가자 바꾸기'}).click()
await q.getByRole('button',{name:/서현.*3개/}).click();assert.match(await q.locator('.title').textContent(),/B/)
assert.equal(await q.getByLabel('시간 찾기 고칠 점').inputValue(),'글자가 작아요')
const [d]=await Promise.all([q.waitForEvent('download'),q.getByRole('button',{name:'결과 저장'}).click()])
assert.match(d.suggestedFilename(),/^화면평가_B_서현_\d{4}_\d{4}\.json$/)
const f=await d.path(),data=JSON.parse(readFileSync(f,'utf8'))
assert.equal(data.ratings.length,total);assert.equal(data.done,3);assert.equal(data.evaluator.name,'서현')
assert.deepEqual(data.ratings.filter(r=>r.grade).map(r=>[r.app,r.variant,r.menu,r.grade,r.note]),[['sky','B','예보','좋음',''],['sky','B','시간 찾기','수정 필요','글자가 작아요'],['sky','B','내 알림','별로','']])
// another computer, phone-sized window
const c2=await b.newContext({viewport:{width:390,height:844}}),m=await c2.newPage();await m.goto(url)
const file={name:'a.json',mimeType:'application/json',buffer:readFileSync(f)},put=x=>m.locator('input[type=file]').setInputFiles(x)
await m.getByRole('button',{name:/수진/}).click();await put(file);await m.getByText('서현의 결과 파일이에요').waitFor()
await m.getByRole('button',{name:'평가자 바꾸기'}).click();await m.getByRole('button',{name:/서현/}).click();await put(file);await m.getByText('평가 3개를 불러왔어요').waitFor()
await put({...file,buffer:Buffer.from('x')});await m.getByText('평가 결과 파일이 아니에요').waitFor()
assert.ok(await m.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));if(shots)await m.screenshot({path:shots+'/r3.png',fullPage:true})
assert.deepEqual(errors,[]);await b.close();console.log('PASS',total,'menus')
