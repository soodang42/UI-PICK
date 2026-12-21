// Offline, real touch actions on the simulated phone. No training or answer files are read or written.
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {entries} from '../ranker/model.ts'
import {contrast,onAccent,readable} from './features.ts'

const url=new URL(process.argv.includes('--release')?'../preview.html':'../preview.trial.html',import.meta.url)
const screens=[['sj-app-01',320],['sj-keycaps-02',320],['sj-stage-01',390],['sj-rip-02',390]]
const errors=[]
const browser=await chromium.launch({headless:true,channel:'chrome'})

// Check solid text/surface pairs independently of the screenshot checks.
// These are the kit tokens only, not the contrast of every image or overlay.
async function checkTokens(page){
 const themes=await page.evaluate(()=>window.library.screens.map(({id,theme})=>({id,theme})))
 let lowest=Infinity
 for(const {id,theme} of themes){
  const {bg,surface,ink,action,muted}=readable(theme)
  const pairs=[[theme.accent,onAccent(theme)],...[ink,action,muted].flatMap(text=>[[text,bg],[text,surface]])]
  for(const [fg,back] of pairs){
   const ratio=contrast(fg,back)
   if(!(ratio>=4.5))errors.push(id+' contrast '+fg+' / '+back+': '+ratio.toFixed(2))
   lowest=Math.min(lowest,ratio)
  }
 }
 console.log(themes.length+' theme tokens · minimum ratio '+lowest.toFixed(2))
}

function actions(id){
 if(id.endsWith('-sheet'))return ['.kd-choice-line button','.kd-sheet-list button',...(id==='action-sheet'?[]:['.kd-apply'])]
 if(['pro-fab','speed-dial'].includes(id))return ['.kd-apply','.kd-pop button']
 if(['pro-split','split-button'].includes(id))return ['.kd-action-row button+button','.kd-pop button:nth-child(2)']
 if(id==='drawer')return ['.kd-head button','.kd-links button:nth-child(2)']
 if(id==='pro-bridge')return ['.kd-add']
 if(['pro-line','pro-dock','pro-rail','bottom-navigation','sidebar'].includes(id))return ['.kd-entry','.kd-links button:nth-child(2)']
 if(['pro-month','date-picker','pro-dates'].includes(id))return ['.ms-jumps button:nth-child(2)','.ms-main']
 if(id==='pro-week')return ['.ms-week button','.ms-main']
 if(id==='pro-wizard')return ['.ms-main','.ms-times button','.ms-main','.ms-main']
 if(id==='inline-notice')return ['.ms-inline button','.ms-inline div button','.ms-main']
 if(id==='snackbar')return ['.ms-bookmarks button','.ms-floating button']
 if(id==='pro-map-list'||id==='pro-map')return ['.ex-map button','.ex-route button']
 if(id==='pro-products')return ['.ex-heart','.ex-item']
 if(id==='pro-profile')return ['.ex-save','.ex-summary']
 if(id==='pro-thumbnails')return ['.ex-thumbs button','.ex-pages button:last-child']
 if(id==='pro-ticket')return ['.ex-times button','.ex-main']
 if(id==='card')return ['.ex-main']
 if(['waiting-queue','progress-bar','pro-steps','pro-direct','loading-button'].includes(id))return ['.ms-main']
 return ['button:visible:enabled']
}

async function verify([screen,w]){
 const p=await browser.newPage({offline:true,viewport:{width:1420,height:1046},hasTouch:true,reducedMotion:'reduce'})
 p.setDefaultTimeout(3800)
 const where=screen+' '+w+'px'
 p.on('pageerror',e=>errors.push(where+' '+e.message))
 p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(where+' network request')})
 let id='',taps=0
 try{
  await p.goto(url.href+'?os='+(w===320?'android':'ios')+'&w='+w+'&h='+(w===320?690:844)+'#'+screen)
  const phone=p.locator('.phone:visible')
  await phone.waitFor()
  assert.equal(await phone.getAttribute('data-id'),screen)
  assert.equal(await phone.evaluate(el=>el.offsetWidth),w)
  if(screen===screens[0][0])await checkTokens(p)
  await p.getByRole('button',{name:'요소 바꾸기',exact:true}).click()
  await p.locator('.kl-open').click()
  for(const item of entries){
   id=item.id
   await p.locator('.kl select').selectOption({label:item.actions[0]})
   await p.locator('[data-suggest="'+id+'"]').click()
   const demo=phone.locator('[data-ui-demo="'+id+'"]')
   await demo.waitFor()
   const inspect=async()=>{
    const issues=await demo.evaluate(async el=>{
     const area=el.closest('.hk-page')
     const out=[]
     if(area.scrollWidth>area.clientWidth+2)out.push('horizontal overflow')
     for(const pic of el.querySelectorAll('.ex-pic')){
      const box=pic.getBoundingClientRect()
      if(!box.width)continue
      if(!pic.firstElementChild||box.height<12)out.push('empty picture')
      for(const image of pic.querySelectorAll('img')){
       try{await image.decode()}catch{out.push('broken image')}
      }
     }
     for(const button of el.querySelectorAll('button')){
      if(button.clientWidth&&button.scrollWidth>button.clientWidth+3&&!button.matches('.ex-poster,.ex-flip'))out.push('button text overflow '+button.innerText.slice(0,25))
     }
     return out
    })
    for(const issue of issues)errors.push(where+' '+id+' '+issue)
   }
   await inspect()
   for(const selector of actions(id)){
    const target=demo.locator(selector).first()
    try{
     await target.tap()
     taps++
    }catch(e){
     errors.push(where+' '+id+' '+selector+' '+e.message.slice(0,480))
     break
    }
   }
   await inspect()
   await phone.locator('.hk-page>header button').tap()
   const link=phone.locator('.hk-links [data-open-block="ui:'+id+'"]')
   if(!(await link.isVisible()))errors.push(where+' '+id+' missing home link')
   else{
    const ok=await link.evaluate(el=>{
     const r=el.getBoundingClientRect()
     return el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))
    })
    if(!ok)errors.push(where+' '+id+' obscured home link')
   }
  }
  console.log(where+' · '+entries.length+' controls · '+taps+' interactions')
 }catch(e){errors.push(where+' '+id+' '+e.message.slice(0,640))}
 finally{await p.close()}
}

try{await Promise.all(screens.map(verify))}
finally{await browser.close()}
assert.deepEqual([...new Set(errors)],[])
