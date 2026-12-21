import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {routeStep} from './home-routes.mjs'

const apps=JSON.parse(readFileSync(new URL('./manifest.json',import.meta.url),'utf8')).apps
 .filter(x=>!process.argv[2]||process.argv.slice(2).includes(x.key))
assert.ok(apps.length)
const browser=await chromium.launch({channel:'chrome',headless:true})
const issues=[],counts={variants:0,dock:0,field:0,withoutField:0}

// Run the actual editor selects and measure the active phone after React commits each change.
// Keep the visible controls' IDs and labels as the reference. The saved design must not reorder destinations.
async function vary([id,control,labels,word]){
 const on=el=>!!el?.offsetWidth&&el.offsetHeight&&!el.closest('[inert]')
 const expect=(ok,msg)=>{if(!ok)throw Error(id+' '+control+' '+msg)}
 const select=document.querySelector('.ui-edit select[aria-label="'+(control==='dock'?'하단 메뉴':'검색창')+'"]')
 const phone=document.querySelector('.phone[data-id="'+id+'"]')
 expect(on(phone),'phone hidden')
 if(word===null&&control==='field'){
   expect(!select,'a date picker must not be replaced by a text field')
   return 0
 }
 expect(select,'select missing')
 const options=Array.from(select.options,o=>o.value)
 expect(new Set(options).size===options.length&&options.length>=4,'expected at least 4 different options')
 const native=options[0]==='original'
 const original=select.value
 // Compact phone regressions: a single-line wordmark, its list action and a readable selected tab.
 const title=phone.querySelector('.mi-racehead')
 if(title){
  const wordmark=title.querySelector('strong'),counter=title.querySelector('b'),list=title.querySelector('.mi-listbtn')
  expect(title.scrollWidth<=title.clientWidth+2,'race header clipped')
  for(const el of [wordmark,counter,list]){
   const text=document.createRange()
   text.selectNodeContents(el)
   const lines=[...text.getClientRects()].filter(x=>x.height>1)
   expect(lines.length&&Math.max(...lines.map(x=>x.bottom))-Math.min(...lines.map(x=>x.top))<parseFloat(getComputedStyle(el).fontSize)*1.8,'race header wrapped')
  }
 }
 const shapes=new Set()
 const choose=async value=>{
   select.value=value
   select.dispatchEvent(new Event('change',{bubbles:true}))
   await Promise.resolve()
 }
 for(const opt of [...options.slice(1),options[0]]){
  await choose(opt)
  const frame=phone.querySelector('.an-frame')
  const attr=frame.getAttribute('data-custom-'+control)
  expect(select.value===opt&&attr===(opt===options[0]?null:opt),'change failed '+opt)
  if(control==='dock'){
   const navs=[...phone.querySelectorAll('nav:not(.cl-tools)')].filter(on)
   expect(navs.length===1,'duplicate or absent dock')
   const nav=navs[0]
   if(!native)expect(nav.dataset.dock===opt,'active menu not changed')
   const tabs=[...nav.querySelectorAll('button')].filter(on)
   const names=tabs.map(n=>n.getAttribute('aria-label')||n.textContent.trim())
   expect(JSON.stringify(names)===JSON.stringify(labels),'tab order or labels changed '+opt)
   const outer=phone.getBoundingClientRect()
   const signal=nav.querySelector('.xpl-signal button[aria-current]')
   if(signal){
    const canvas=document.createElement('canvas').getContext('2d',{willReadFrequently:true})
    const luminance=color=>{
     canvas.fillStyle=color
     canvas.fillRect(0,0,1,1)
     const rgb=Array.from(canvas.getImageData(0,0,1,1).data).slice(0,3)
     return rgb.map(x=>x/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4)
      .reduce((a,x,i)=>a+x*[.2126,.7152,.0722][i],.05)
    }
    const style=getComputedStyle(signal),fg=luminance(style.color),bg=luminance(style.backgroundColor)
    expect(Math.max(fg/bg,bg/fg)>=3,'low contrast on selected signal tab')
   }
   const marks=tabs.map(b=>{
    const word=b.querySelector('.xpl-word'),r=b.getBoundingClientRect()
    expect(!word?.offsetWidth||word.scrollWidth<=word.clientWidth+1,'clipped '+b.textContent+' '+opt)
    expect(r.left>=outer.left-1&&r.right<=outer.right+1&&r.bottom<=outer.bottom+1,'outside '+b.textContent+' '+opt)
    expect(Math.min(r.width,r.height)>=34,'too small '+opt)
    expect(b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)),'covered '+b.textContent+' '+opt)
    const style=getComputedStyle(b)
    return [style.color,style.backgroundColor,style.borderRadius,style.flexDirection,Math.round(r.height),getComputedStyle(b,'::after').content,getComputedStyle(nav).boxShadow]
   })
   if(opt!==options[0])shapes.add(JSON.stringify(marks))
  }else{
   const input=[...phone.querySelectorAll('input:not([type=range]):not([type=file]):not([type=number]):not([type=checkbox])')].find(on)
   // Native single-line inputs strip line breaks in multi-line poster titles.
   expect(input&&input.value===word.replace(/[\r\n]/g,''),'search state lost '+opt)
   const box=input.matches('.au-layer>input,.st-query input')?input:input.parentNode
   if(!native)expect(box.dataset.field===opt,'active search not changed')
   const r=box.getBoundingClientRect(),outer=phone.getBoundingClientRect()
   expect(r.left>=outer.left-1&&r.right<=outer.right+1,'search clipped '+opt)
   const style=getComputedStyle(box)
   if(opt!==options[0])shapes.add([style.backgroundColor,style.borderBottom,style.borderRadius,style.boxShadow,Math.round(r.top)].join(' '))
  }
 }
 if(control==='field'||native)expect(shapes.size===options.length-1,'duplicate appearance '+[...options])
 expect(select.value===original,'original not restored')
 // Leave one alternative active to check the next function with the new design.
 await choose(options[1])
 return options.length
}
async function run(os,w,h){
 const page=await browser.newPage({offline:true,reducedMotion:'reduce',viewport:{width:1540,height:1080}})
 page.setDefaultTimeout(3600)
 page.on('pageerror',e=>issues.push([os,e.message.slice(0,150)]))
 const step=(key,name)=>page.evaluate(routeStep,[key,name])
 try{
  const url=new URL('./preview.html',import.meta.url)
  url.search='board=1&w='+w+'&h='+h+'&os='+os
  url.hash='film'
  await page.goto(url.href)
  await page.waitForSelector('.an-frame')
  await page.evaluate(()=>document.fonts.ready)
  const mode=i=>page.locator('.ui-mode button').nth(i).evaluate(b=>b.click())
  for(const [appIndex,{key,variants}] of apps.entries()){
   // Bound the number of simultaneously mounted devices in the stress test.
   if(appIndex&&appIndex%10===0){await page.reload();await page.waitForSelector('.an-frame');await page.evaluate(()=>document.fonts.ready)}
   try{
    await page.selectOption('#project',key,{force:true})
    await page.waitForFunction(k=>document.querySelector('.studio')?.dataset.key===k,key)
    const home=await step(key,'home')
    assert.equal(home.length,3)
    let queries=[]
    for(const field of ['dock','field']){
      if(field==='field'){await step(key,'start');queries=await step(key,'type')}
      for(const [i,id] of variants.entries()){
        await mode(i+1)
        await page.locator('button[aria-label="요소 바꾸기"]').evaluate(b=>b.click())
        const n=await page.evaluate(vary,[id,field,home[i].tabs,key==='sky'?null:queries[i]])
        counts[field]+=n
        if(field==='field'&&!n)counts.withoutField++
      }
      await mode(0)
    }
    await step(key,'open')
    assert.equal(await page.locator('.phone:visible .an-find').count(),0)
    counts.variants+=3
   }catch(e){issues.push([key,os,e.message.slice(0,210)])}
  }
 }finally{await page.close()}
}
const sizes=[['android',320,740],['android',360,800],['ios',390,844]]
try{await Promise.all(sizes.map(size=>run(...size)))}finally{await browser.close()}
console.log(JSON.stringify({...counts,issues:issues.length}))
if(issues.length){console.error(JSON.stringify(issues.slice(0,12)));process.exitCode=1}
assert.equal(counts.variants,apps.length*3*sizes.length)
