import {chromium} from 'playwright'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'

// Follow actual actions inside the app. No catalog links, direct routing or stores.
const routes={
 paddle:v=>['@start','+routeType','.ky-dates button:nth-child(2)','.ky-options button:nth-child(2)','@party','@review','@agree','@confirm','+talk'],
 perks:v=>['@start','4,900원 · 식권 주문','모의 주문임을 확인했어요','가상 식권 발급','내 식권 보기','+stamps','.pkm-tickets .pkm-line','식권 사용','가상 사용 확정','+review'],
 petcam:v=>['@start','+teamSpace','연결 끊김 체험','다시 연결','홈으로','활동 알림','+quiet'],
 podcast:v=>['[data-tab=subs]','+plans','[data-tab=home]',v===2?'@start':'채널 보기','+reviews','.poe-episode','+review'],
 pour:v=>['@start',v!==1&&'@run','@pause','@next','@next','@next','@next','5점','@save','+feed','+compose'],
 rally:v=>['@start','+routeType','함께 달리기','참여 확정','대화방 열기','+callLobby'],
 resale:v=>['.rsl-tabs [aria-label=관심]','+prefs','.rsl-tabs [aria-label=홈]','@start','+talk','경매 종료','종료 확정','+support'],
 scanner:v=>['[data-my-record]','+lockApp','.sn-entry','+teamLink'],
 shelf:v=>[v===1&&'조명',v===2&&'원목 미니 수납장','@start','+placeInfo','나눔 채팅','+support','약속 잡기','17:00','약속 확정','+routeType'],
 shelter:v=>['@start',v===0&&'[data-seat="0"]','+routeType','좌석 예약','체크인하기','+support'],
 sign:v=>['@start',v!==2&&'@quiz','.sq-options button:last-child','@check','@back','[data-my-record]','+taskNew','@retry','+camera'],
 sky:v=>['@start','.skx-pick button:has-text("모레")','@best','@alarm','+taskNew','@save','+quiet'],
 sortit:v=>['@start','가상 인식 시작','배출 일정 확인','+routeType','.srt-guide .srt-line:last-child','+permissions'],
 stadium:v=>['@start','+routeType','응원 팀 선택','.bpg-teams button','.bpg-cheer','직관 체크인','체크인하고 일기 쓰기','즐거웠어요',s=>s.locator('textarea').fill('끝까지 응원했어요'),'일기 저장','+compose'],
 stay:v=>['@start',v===1&&'.stz-result button','+reviews','+talk','날짜와 인원 선택','1월 6일 (수)',async s=>{
  if(!(await s.innerText()).includes('3박'))await s.getByRole('button',{name:'숙박 늘리기'}).click()
  if((await s.locator('.stz-counter').last().innerText()).includes('2명'))await s.getByRole('button',{name:'인원 늘리기'}).click()
 },'객실 고르기','예약서 보기','카드 •• 5573','[role=checkbox]','.stz-foot button','+routeType','체크인하기','객실 열쇠 받기','체크아웃','+review'],
 stitch:v=>['@start',v===2&&'.stt-item','+taskNew','@save','+compose'],
 studio:v=>['@start',v!==0&&'강좌 상세','+reviews','무료 맛보기','+talk','다음 레슨 구독하기',s=>s.locator('.stc-pick').last().click(),'주문 확인하기',s=>s.locator('.stc-pick').first().click(),'[role=checkbox]','171,000원 결제하기','수업 이어보기','다음 레슨','+review'],
 tailor:v=>['@start',v===2&&'.tal-parts button','견적 확인','+talk','피팅 일정 선택',s=>s.locator('.tal-pick').last().click(),'예약 확정','+routeType','피팅 후 치수 확정','수선 시작으로 진행','수선 완료로 진행','+review'],
 volunteer:v=>['@start','+routeType','참여 신청','활동 시간과 준비물을 확인했어요','신청 확정','+talk','출석 확인','활동 장소와 시간을 확인했어요','가상 출석하기','활동 종료와 인증 체험','+review'],
 ward:v=>['@start','+talk','홈으로','돌봄 기록','+teamSpace','알림','+quiet']
}
const a=JSON.parse(readFileSync(new URL('../../manifest.json',import.meta.url),'utf-8')).apps
const file=new URL('../../preview.html',import.meta.url)
const b=await chromium.launch({channel:'chrome',headless:true})
const issues=[],tested=[]
const selected=process.argv.slice(2)
const run=async v=>{
 const p=await b.newPage({offline:true,reducedMotion:'reduce',viewport:{width:1460,height:1030}})
 p.on('pageerror',err=>issues.push(String(err.message)))
 p.setDefaultTimeout(2700)
 for(const [key,build] of Object.entries(routes)){
  if(selected.length&&!selected.includes(key))continue
  const id=a.find(x=>x.key===key).variants[v]
  const steps=build(v).filter(Boolean)
  let attempt='',hits=[]
  const s=p.locator('.phone[data-id="'+id+'"]')
  try{
   await p.goto(file.href+'?board=1&os=android&w=360&h=800&id='+id+'#'+id)
   await s.waitFor()
   await p.evaluate(()=>document.fonts.ready)
   for(const step of steps){
    attempt=String(step)
    if(typeof step==='function'){await step(s);continue}
    if(step[0]==='+'){
     const page=step.slice(1)
     const action=s.locator('button.context-action[data-flow="'+page+'"]').first()
     const last=await action.innerText()
     await action.click()
     const target=s.locator('[data-story="'+page+'"]')
     await target.waitFor()
     assert.ok((await target.innerText()).length>5)
     assert.ok(await target.evaluate(el=>el.scrollWidth<=el.clientWidth+2),'overflow '+page)
     if(page==='routeType'||page==='placeInfo'){
       const location=await target.locator('.jpl-heading h1').innerText()
       assert.ok(location&&!location.includes('물결 상점'),location)
     }
     await target.locator('[data-dismiss]').click()
     await target.waitFor({state:'hidden'})
     assert.equal(await action.innerText(),last)
     hits.push(page)
    }else if(step[0]==='@')await s.locator('[data-qa="'+step.slice(1)+'"]').first().click()
    else if(step.startsWith('.')||step.startsWith('['))await s.locator(step).first().click()
    else await s.getByRole('button',{name:step,exact:true}).first().click()
   }
   const expected=[...readFileSync(new URL('../'+key+'/index.tsx',import.meta.url),'utf-8').matchAll(/<FlowLink to="(\w+)"/g)].map(x=>x[1])
   assert.deepEqual(hits.sort(),expected.sort())
   tested.push({id,hits})
  }catch(err){const item=[id,attempt,err.message.slice(0,180),(await s.innerText().catch(()=>'' )).slice(-140)];issues.push(item);console.log(item)}
 }
 await p.close()
}
try{await Promise.all([0,1,2].map(run))}finally{await b.close()}
console.log('Inside app',tested.length,'variants,',tested.flatMap(x=>x.hits).length,'round trips,',issues.length,'issues')
if(issues.length||!tested.length)process.exitCode=1
