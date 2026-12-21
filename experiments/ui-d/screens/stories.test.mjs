import {chromium} from 'playwright'
import {writeFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
const b=await chromium.launch({channel:'chrome',headless:true}),file=pathToFileURL(resolve('preview.html')).href,issues=[],tested=[],routes=[]
try{
 const make=async(width,height)=>{const p=await b.newPage({offline:true,reducedMotion:'reduce',viewport:{width,height}})
 p.setDefaultTimeout(2700);p.on('pageerror',e=>issues.push(e.message.slice(0,100)));return p}
 const run=async(w,h,key,os)=>{
 const p=await make(1440,990)
 await p.goto(file+'?board=1&os='+os+'&w='+w+'&h='+h+'#'+key);await p.waitForSelector('.phone')
 const ids=await p.locator('[data-scene-id]').evaluateAll(els=>els.map(e=>e.dataset.sceneId))
 // Navigation now lives inside the 180 original apps. Test those in navigation.test.mjs.
 const {build}=await import('esbuild')
 const src=await build({entryPoints:['stories.ts'],bundle:true,platform:'node',format:'cjs',write:false})
 const m={exports:{}}
 new Function('module','exports',src.outputFiles[0].text)(m,m.exports)
 assert.deepEqual(ids.slice().sort(),Object.keys(m.exports.scenes).sort())
 assert(!ids.includes('browse')&&!await p.locator('[data-nav-preview]').count())
 const jump=async id=>{
 await p.evaluate(id=>{document.querySelector('[data-scenes]').click();document.querySelector('[data-scene-id="'+id+'"]').click()},id)
 await p.waitForFunction(id=>[...document.querySelectorAll('.stage-wrap:not([hidden]) .phone')].every(el=>(el.querySelector('[data-story]')?.dataset.story||el.querySelector('[data-view]')?.dataset.view||'home')===id),id,{timeout:2000})
 }
 for(const id of ids){
 try{await jump(id)
 const out=await p.evaluate(()=>[...document.querySelectorAll('.phone')].filter(el=>el.offsetWidth).map(el=>{
 const root=el.querySelector('[data-story]')||el.querySelector('[data-view]')||el.querySelector('.device-body')
 const sc=root.querySelector('.j-body')||root
 const broken=[...root.querySelectorAll('img')].filter(e=>e.complete&&!e.naturalWidth)
 const max=sc.scrollWidth-sc.clientWidth,nb=Number(root.matches('button'))+root.querySelectorAll('button,input,textarea,select').length
 return {id:el.dataset.id,max,nb,broken:broken.length,text:root.innerText.trim().slice(0,20)}
 }))
 if(out.length!==3)throw Error('wrong phone count '+out.length)
 for(const x of out)if(x.max>1||x.broken||!x.nb||/NaN|undefined|\[object Object\]/.test(x.text))issues.push({id,w,...x});else tested.push([x.id,id,w])
 }catch(e){issues.push([id,w,e.message.slice(0,110)]);if(issues.length>36)break}
 }
 const phones=p.locator('.phone:visible')
 const flow=async(id,actions)=>{
 await jump(id)
 for(let i=0;i<3;i++){
 const one=phones.nth(i), steps=[]
 for(const [q,to,value,expected] of actions){
 const el=one.locator("[data-story]").locator(q).first()
 const msg=await el.evaluate(el=>el.getAttribute('aria-label')||el.innerText||el.placeholder||el.getAttribute('data-do'))
 if(typeof value==='string')await el.fill(value);else await el.click()
 const scene=one.locator('[data-story="'+to+'"]')
 await scene.waitFor({state:'visible'})
 if(expected)for(const phrase of expected)await scene.getByText(phrase,{exact:false}).first().waitFor({state:'visible'})
 steps.push({action:msg,to})
 }
 routes.push({key,id,v:i,steps})
 }
 }
 const next='[data-do=next]',pay='[data-do=pay]',finish='[data-do=finish]'
 const tests=[
 ['assist',[
   [next,'promptText'],['textarea','promptText','모임 준비 내용을 정리해 줘'],
   ['button.j-line','includeFile'],['.j-card button:nth-child(2)','includeFile'],[next,'promptText',null,['독서 모임 공지']],
   [next,'clarify',null,['모임 준비 내용을 정리해 줘','세 줄 요약']],['button.j-line','replyStyle'],
   ['.as-formats button:nth-child(3)','replyStyle'],[next,'clarify',null,['짧은 메시지']],
   [next,'thinking'],[next,'suggestion',null,['다들 확인 부탁해요','바닷가의 하루']],
   [next,'historyList',null,['모임 준비 내용을 정리해 줘','독서 모임 공지']],
   ['button.j-line','suggestion',null,['짧은 메시지','바닷가의 하루']]
 ]],
 ['formStart',[
   [next,'formFields'],[next,'formInvalid',null,['선택하지 않은 필수 항목']],
   ['button:has-text("겨울")','formInvalid'],['button:has-text("오후 2시")','formInvalid',null,['필수 항목을 모두 채웠어요']],
   [next,'formPick'],['button:has-text("기능 실습")','formPick'],['[data-do=leave]','formClose'],
   [next,'formDraft',null,['겨울','오후 2시','기능 실습']],[next,'formComment'],
   ['button:has-text("자막 요청")','formComment'],[next,'formReview'],['.frs-agree','formReview'],
   [next,'formSent',null,['신청을 마쳤어요','겨울','오후 2시','기능 실습','자막 요청']],
   ['[data-do=withdraw]','formCancel'],['.j-warn','formStart',null,['4명','신청 시작']]
 ]],
 ['teamSpace',[
   ['.stm-actions button:has-text("초대")','teamInvite'],['button.stm-row:has-text("지호")','teamInvite'],
   [next,'teamRole'],['button.j-line:has-text("댓글")','teamRole'],[next,'teamList',null,['지호','댓글 권한']],
   ['button:has-text("수락해 보기")','teamList',null,['멤버 4명']],
   ['button.stm-row:has-text("지호")','teamRole'],['button.j-line:has-text("편집")','teamRole'],
   [next,'teamList',null,['멤버 4명']],['button.j-line:has-text("소유권 이전")','teamOwner'],
   ['button.stm-row:has-text("지호")','teamOwner'],['button.j-line:has-text("권한을 확인")','teamOwner'],
   [next,'teamSpace',null,['지호님으로 바뀌었어요']],['button:has-text("공유 공간 나가기")','teamLeave'],
   ['.j-warn','teamSpace',null,['공유 공간을 나왔어요']]
 ]],
 ['plans',[[next,'checkout'],['[data-do=coupon]','coupon'],['[data-do=coupon-1]','coupon'],[next,'checkout'],['[data-do=method]','method'],['[data-do=method-2]','method'],[next,'checkout'],[pay,'payFail'],[next,'checkout'],[pay,'paid'],[finish,'member'],['.j-red','endPlan'],[next,'cancelPlan'],['.j-warn','ended'],[next,'member']]],
 ['receipt',[[next,'refund'],['.j-warn','refunded']]],
 ['terms',[['[data-do=all]','terms'],[next,'verifyPhone'],[next,'verifyCode'],['input','verifyCode','111111'],[next,'wrongCode'],['[data-do=paste]','wrongCode'],[next,'userName'],['input','userName','하늘'],['.j-foot [data-do=next]','nameTaken'],['.j-grid button','nameTaken'],['.j-foot [data-do=next]','ready']]],
 ['camera',[['[data-do=snap]','crop'],[next,'upload'],[next,'files'],['.j-red','trash'],['.j-warn','recover'],[next,'files']]],
 ['talk',[['.cv-composer input','talk','같이 갈게!'],['.cv-composer [aria-label=전송]','talk'],['.cv-sim','unsent'],[next,'talk'],['[aria-label="채팅 검색"]','findChat']]],
 ['inbox',[['button.j-line','noticeDetail'],[next,'findAccount'],[next,'verifyCode']]],
 ['support',[['textarea','support','사진을 올릴 때 오류가 나요.'],[next,'sent'],[next,'tickets'],['button.j-line','answer']]],
 ['passes',[[next,'ticketCode'],[next,'scanTicket'],[next,'ticketDone'],[next,'stamps'],[next,'stamps'],[next,'reward'],[next,'rewardDone']]],
 ['taskNew',[['input','taskNew','공방 연습'],['button.j-line:nth-child(2)','repeat'],['button.j-line:nth-child(2)','repeat'],[next,'taskNew'],[next,'taskDetail'],['.j-foot button','agenda']]],
 ['insights',[['.j-foot button','activityNew'],['input','activityNew','연습'],[next,'activityDetail'],['.j-red','eraseRecord'],['.j-warn','activityList']]],
 ['collections',[['.mo-folders button','collection'],['.mo-bar button:last-child','quickMenu'],['.mo-sheet button.j-line:nth-of-type(3)','selectMany'],['.mo-grid button,.mo-list button','selectMany'],['.j-foot .j-next','moveTo'],['button.j-line','moved'],['.mo-toast button','collection']]],
 ['callLobby',[[next,'videoMeet'],['.tc-party','callPeople'],[next,'callInvite'],['button.j-line','callInvite'],[next,'videoMeet'],['.tc-end','callLeave'],['.j-warn','callDone']]],
 ['denied',[[next,'permissions'],['button.j-line','permission'],[next,'camera']]]
 ]
 for(const t of tests)try{await flow(...t)}catch(e){issues.push([w,t[0],e.message.slice(0,230)])}
 await p.close()
 }
 await Promise.all([run(390,844,'studio','ios'),run(360,800,'circle','android')])
 for(const width of [320,390,850,1360]){
 const p=await make(width,836)
 await p.goto(file+'#circle');await p.click('[data-scenes]');await p.waitForSelector('.sc-main nav')
 assert.equal(await p.evaluate(()=>[...document.querySelectorAll('.sc-main nav button')].every(el=>el.scrollWidth<=el.clientWidth+1)),true,'분류 이름 크기 '+width)
 await p.fill('.sc-modal input','결제 실패');await p.click('[data-scene-id=payFail]')
 await p.waitForSelector('[data-story=payFail]')
 await p.selectOption('#project','rail');await p.waitForSelector('[data-id^=sj-] [data-story=payFail]')
 await p.click('[data-scenes]');await p.click('[data-scene-id=home]');await p.waitForSelector('[data-story]',{state:'hidden'})
 await p.close()
 }
}finally{
 await b.close();writeFileSync('story-report.json',JSON.stringify({tested,routes,issues},null,1))
 console.log('states',tested.length,'flows',routes.length,'issues',issues.length)
 if(issues.length){console.log(issues.slice(0,6));process.exitCode=1}
}
