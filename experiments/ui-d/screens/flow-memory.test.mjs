import {chromium} from 'playwright'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'chrome',headless:true})
const apps=JSON.parse(readFileSync('manifest.json','utf8')).apps
const file=new URL('preview.html',import.meta.url).href
const errors=[],results=[]
try{
const p=await browser.newPage({offline:true,reducedMotion:'reduce',viewport:{width:1380,height:1010}})
p.on('pageerror',e=>errors.push(e.message))
p.setDefaultTimeout(5100)
for(const key of ['campus','film','rail','garden','basket'])for(let v=0;v<3;v++){
 const id=apps.find(x=>x.key===key).variants[v]
 const s=p.locator('.phone[data-id="'+id+'"]')
 const tap=q=>s.locator(q).first().click()
 const next=()=>tap('.j-view [data-do=next]')
 const close=()=>tap('[data-dismiss]')
 const text=q=>s.locator(q).first().innerText()
 try{
   await p.goto(file+'?w=360&h=800&os=android&id='+id+'#'+id)
   await s.waitFor()
   const search=async(q='')=>{
    await tap('[data-nav-key=search]')
    if(q)await s.locator('.an-field input').fill(q)
    await tap('[data-find-result]')
   }
   if(key==='campus'){
    await search('토익');await tap('[data-ca=join]')
    await tap('[aria-label="공부방 채팅"]')
    assert.match(await text('.cv-name'),/토익 900 도전/)
    await s.locator('.cv-composer input').fill('오늘 목표는 모의고사 한 회')
    await tap('.cv-composer [aria-label=전송]');await close()
    await tap('[aria-label="공부방 채팅"]')
    assert.match(await text('[data-story=talk]'),/모의고사 한 회/)
   }
   if(key==='film'){
    await search();await tap('[data-flow=reviews]');await next()
    await tap('[aria-label="4점"]');await s.locator('.j-view textarea').fill('조작이 간단해서 좋았어요')
    await next();await close();await tap('[data-flow=reviews]')
    assert.match(await text('.ds-discussion'),/조작이 간단해서/)
   }
   if(key==='rail'){
    await search('대전');await tap('.rl-depart');const seat=s.locator('.rl-seating button:enabled').first(),no=await seat.innerText()
    await seat.click();await tap('.rl-foot .rl-primary')
    await s.getByRole('button',{name:'결제하고 발급하기'}).click();await tap('[data-do=pay]');await tap('[data-do=finish]')
    await tap('[data-flow=ticketCode]')
    const ticket=await text('.pt-ticket')
    assert(ticket.includes(no)&&!ticket.includes('상영회'))
    await close();await tap('[data-flow=support]')
    const input=s.locator('.j-view textarea')
    assert((await input.inputValue()).includes(no))
    await input.fill((await input.inputValue())+' 출발역을 바꾸고 싶어요');await next();await next()
    assert.match(await text('.j-body'),/출발역을 바꾸고/)
    await close();await tap('[data-nav-key=mine]');await tap('.mp-tools [data-flow=receipt]')
    assert(!/플러스|이용권/.test(await text('.jp-receipt')))
   }
   if(key==='garden'){
    await search('방울토마토');await tap('[data-flow=taskNew]')
    const input=s.locator('.j-body input').first()
    assert.match(await input.inputValue(),/방울토마토/)
    await input.fill('기록 보존 검사');await next();await close()
    await tap('[data-qa=back]');await tap('[data-account=my]');await tap('.mp-tools [data-flow=agenda]')
    assert.match(await text('.j-body'),/기록 보존 검사/)
   }
   if(key==='basket'){
    await tap('[data-nav-key=extra2]');await tap('[data-flow=talk]')
    await s.locator('.cv-composer input').fill('바구니에 달걀 담았어')
    await tap('.cv-composer [aria-label=전송]');await close()
    await tap('[data-nav-key=home]');await tap('[data-account=my]');await tap('.mp-tools [data-flow=rooms]')
    assert.match(await text('.j-body'),/달걀 담았어/)
   }
   results.push(id)
 }catch(e){errors.push([key,v,e.message.slice(0,160),await s.innerText({timeout:500}).then(t=>t.slice(-150)).catch(()=>null)])}
}
}finally{await browser.close()}
console.log('passed',results.length,JSON.stringify(errors))
if(errors.length)process.exitCode=1
