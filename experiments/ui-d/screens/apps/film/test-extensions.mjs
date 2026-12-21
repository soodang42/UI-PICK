// Open every embedded feature from its host app and check return to that same view.
// Run from screens: node apps/film/test-extensions.mjs [app keys]
import {chromium} from 'playwright'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const url=new URL('../../preview.html',import.meta.url)
const meta=JSON.parse(readFileSync(new URL('../../manifest.json',import.meta.url),'utf8'))
const search='[data-nav-key=search]',tool='[data-nav-key=tool]',extra='[data-nav-key=extra1]',back='[data-qa=back]',match='[data-find-result]',start='[data-qa=start]',home='[data-nav-key=home]'
const pay=['[data-do=pay]','[data-do=finish]']
const tests={
 film:[search,match,'@reviews','[data-slot=button]','[data-slot=button]',...pay,'@support'],
 stage:[start,'@talk',back,'[aria-label="변경 기록"]','@teamSpace'],
 walk:[extra,'@teamInvite','.wo-record','@talk'],
 clay:[search,match,'@compose','.cl-bar .cl-primary','@teamSpace'],
 campus:[extra,'@taskNew',home,start,'[data-ca=join]','@talk'],
 audio:[tool,'@taskNew',back,extra,'@teamSpace'],
 book:[search,match,'@talk',':교환 제안하기',':이 책으로 제안하기','.bk-times button:enabled',':일정 확정하기','@talk'],
 garden:[search,'[data-find-result]:has-text("방울토마토")','@taskNew','[data-ga=ack]','[data-ga=next]','[data-ga=submit]','@talk'],
 route:[extra,'@savedPlaces',home,search,'.an-row:last-child [data-find-result]','@support'],
 dye:[extra,'@feed',home,'[data-dy=record]','[data-dy=save]','@compose'],
 press:[extra,'@teamSpace',tool,'[data-slot=button]','@compose'],
 orbit:[extra,'@date','.orb-row','@taskNew'],
 basket:['[data-nav-key=extra2]','@teamInvite','@talk'],
 sail:[extra,'@date','.sa-trip','@compose'],
 tide:['[data-ti=nav0]','[data-ti=add]','!beach','[data-ti=save]','@compose','[data-ti=reuse]','[data-ti=glass]','[data-ti=commit]','@date'],
 night:[extra,'@taskNew',home,tool,'@quiet'],
 closet:[extra,'@feed',home,tool,'@compose'],
 boulder:[tool,'@date',home,start,'@compose'],
 rail:[search,'[data-find-result]:has-text("대전역")','.rl-depart','.rl-seating button:enabled','.rl-foot .rl-primary',':결제하고 발급하기',...pay,'@ticketCode','@support'],
 split:[tool,'@teamInvite',home,'[data-qa=split],.xp-action:has-text("정산하기")','@talk']
}
const browser=await chromium.launch({channel:'chrome',headless:true})
const errors=[],tested=[]
const requested=process.argv.slice(2)
const run=async v=>{
 const p=await browser.newPage({viewport:{width:1460,height:1040},offline:true,reducedMotion:'reduce'})
 p.setDefaultTimeout(3000)
 p.on('pageerror',err=>errors.push(err.message.slice(0,120)))
 for(const [key,actions] of Object.entries(tests)){
  if(requested.length&&!requested.includes(key))continue
  let step=''
  const id=meta.apps.find(a=>a.key===key).variants[v]
  await p.goto(url.href+'?board=1&w=360&h=800&os=android&id='+id+'#'+id)
  const phone=p.locator('.phone[data-id="'+id+'"]')
  try{
   await phone.waitFor()
   for(const token of actions){
    step=token
    if(token[0]==='@'){
      const target=token.slice(1)
      const opener=phone.locator(key==='campus'&&target==='talk'?'[aria-label="공부방 채팅"]':'[data-flow="'+target+'"]').first()
      await opener.click()
      const story=phone.locator('[data-story="'+target+'"]')
      await story.waitFor()
      assert((await story.innerText()).trim().length>8,'empty feature')
      await story.locator('[data-dismiss]').click()
      await story.waitFor({state:'detached'})
      await opener.waitFor()
      assert(await opener.evaluate(b=>{
       const r=b.getBoundingClientRect(),s=b.closest('.phone').getBoundingClientRect()
       return r.left>=s.left-1&&r.right<=s.right+1&&r.width>20&&r.height>25&&!b.closest('[inert]')
      }),'button bounds')
      tested.push(id+' '+target)
    }else if(token==='!beach')await phone.getByPlaceholder('해변 이름').fill('바람 해변')
    else if(token[0]===':')await phone.getByRole('button',{name:token.slice(1),exact:true}).click()
    else await phone.locator(token).first().click()
   }
  }catch(e){errors.push({id,step,message:e.message.slice(0,150),content:(await phone.innerText({timeout:500}).catch(()=>'' )).slice(0,155)})}
 }
 await p.close()
}
try{await Promise.all([0,1,2].map(run))}finally{await browser.close()}
console.log(JSON.stringify({passed:tested.length,issues:errors.length,errors},null,2))
if(errors.length)process.exitCode=1
