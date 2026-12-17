import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const b=await chromium.launch({channel:'chrome'})
const issues=[]
try {
 const p=await b.newPage({viewport:{width:1366,height:768},offline:true})
 p.on('pageerror',e=>issues.push(e.message))
 p.on('console',e=>{if(e.type()==='error')issues.push(e.text().slice(0,160))})
 p.on('request',r=>{if(/^https?:/.test(r.url()))issues.push(r.url())})
 p.setDefaultTimeout(16000)
 const q=s=>p.locator(s).first(),btn=name=>p.getByRole('button',{name,exact:true}).first().click()
 const url=pathToFileURL('UI-PICK-Demo.html').href
 const text='# 긴 문서\n앱 이름: 포링\n'+'추가 설명입니다.\n'.repeat(21000)+'포토카드 교환, 지도와 채팅.\n하트는 왼쪽 아래로'
 const doc={name:'long.md',mimeType:'text/markdown',buffer:Buffer.from(text)}
 await p.goto(url)
 // Simulate quota pressure in the isolated test profile only.
 await p.evaluate(()=>{const set=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k.endsWith('projects')&&v.length>390000)throw new DOMException('limit','QuotaExceededError');return set.call(this,k,v)}})
 await q('.home-compose input[type=file]').setInputFiles(doc)
 await q('.ip-file').waitFor()
 await btn('디자인 시작');await q('.fl-board').waitFor()
 const state=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('uipick.v1.projects'))[0])
 const saved=await state()
 assert.equal(saved.name,'포링');assert.equal(saved.compactBrief,true)
 assert.equal(saved.attachments[0].text,text);assert(saved.journey.includes('app-map'))
 await p.reload();await q('.editor').waitFor()
 const restored=await state()
 assert.equal(restored.idea,text);assert.equal(restored.attachments[0].text,text)
 await btn('앱 화면');await btn('말로 디자인 만들기')
 assert.match(await q('.bf-summary').innerText(),/하트/)
 await p.keyboard.press('Escape')
 await q('.u-current').click();await btn('기획 및 운영 규칙');await btn('내 아이디어 수정')
 await btn('long.md 첨부 취소')
 assert(await q('.pkp-actions .primary').isDisabled())
 await q('.pkp-modal input[type=file]').setInputFiles({name:'카페.txt',mimeType:'text/plain',buffer:Buffer.from('동네 카페 맛집을 찾고 지도로 보여줘')})
 await q('.ip-file').waitFor()
 await p.getByLabel('수정한 아이디어로 기획 다시 만들기').check()
 await q('.pkp-actions .primary').click()
 const updated=await state()
 assert.equal(updated.kind,'cafe');assert.equal(updated.attachments[0].name,'카페.txt')
 assert.deepEqual(updated.targets,['iOS','Android']);assert.equal(updated.device,'iOS')
 await p.evaluate(()=>{
   const project=JSON.parse(localStorage.getItem('uipick.v1.projects'))[0]
   for(const name of ['typedIdea','attachments','targets','launch'])delete project[name]
   project.device='Android'
   localStorage.setItem('uipick.v1.projects',JSON.stringify([project]))
 })
 await p.reload();await q('.ip-os').waitFor()
 assert.match(await q('.ip-os').innerText(),/Android/)
 await q('.ip-os').click();await btn('둘 다');await btn('적용')
 assert.deepEqual((await state()).targets,['iOS','Android'])
 await p.getByTitle('디자인 도우미',{exact:true}).first().click()
 await q('.sgg input[type=file]').setInputFiles({name:'색상.txt',mimeType:'text/plain',buffer:Buffer.from('색상 예시. '.repeat(120)+'모든 주요 버튼을 파란색으로 바꿔줘')})
 await q('.sgg .ip-file').waitFor()
 assert.equal(await q('.sgg textarea').getAttribute('maxlength'),null)
 await q('.sgg-preview').waitFor()
 assert.deepEqual(issues,[])
 console.log('PASS',text.length,'characters, quota fallback, refresh, replace, legacy, assistant')
} finally {await b.close()}
