import {chromium} from 'playwright'
import sharp from 'sharp'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {resolve} from 'node:path'

// Read-only visual check. No provider, guest, sign-in or profile controls are invoked.
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const file=process.env.TRIAL||process.argv.includes('--trial')?'preview.trial.html':'preview.html'
const url=pathToFileURL(resolve(file))
const {apps}=JSON.parse(readFileSync('manifest.json','utf8'))
const matrix=[['ios',390,844],['android',360,800],['ios',375,812],['android',412,915]]
const ids=apps.flatMap(a=>a.variants)
if(!apps.length||apps.some(a=>a.variants.length!==3)||new Set(ids).size!==3*apps.length)throw Error('Expected 3 unique variants per app')
const checks=[],events=[],tiles=[]
// 4 groups of three phones per row, in manifest order. Match all-start.png.
const sheet={width:1480,height:260*Math.ceil(apps.length/4),channels:4,background:'#e1e5ec'}
const destination='shots/all-login.png'

function measure({variants,w,h}){
 const frames=Array.from(document.querySelectorAll('.stage-wrap:not([hidden]) .phone'))
 const round=n=>Math.round(n*10)/10
 const visible=el=>el&&el.getClientRects().length&&el.checkVisibility({visibilityProperty:true,opacityProperty:true})
 const clipped=(node,rect)=>{
   for(let el=node.parentElement;el;el=el.parentElement){
     const a=el.getBoundingClientRect(),css=getComputedStyle(el)
     if(css.overflowX!=='visible'&&(rect.left<a.left-1||rect.right>a.right+1))return true
     if(css.overflowY!=='visible'&&(rect.top<a.top-1||rect.bottom>a.bottom+1))return true
   }
   return rect.left<0||rect.top<0||rect.right>innerWidth||rect.bottom>innerHeight
 }
 function headingInfo(heading){
   const text=heading.innerText.trim(),box=heading.getBoundingClientRect()
   // Cluster visible glyphs by line. This also catches a single orphaned syllable.
   const walker=document.createTreeWalker(heading,NodeFilter.SHOW_TEXT)
   const range=new Range(),rows=[]
   for(let node=walker.nextNode();node;node=walker.nextNode()){
     let offset=0
     for(const ch of node.data){
       range.setStart(node,offset);offset+=ch.length;range.setEnd(node,offset)
       if(!ch.trim())continue
       const r=range.getBoundingClientRect()
       if(!r.height||!r.width)continue
       const center=r.top+r.height/2
       let row=rows.find(line=>Math.abs(line.center-center)<r.height*.48)
       if(!row){row={center,text:'',cut:false};rows.push(row)}
       row.center=center // follow the baseline of slightly rotated titles
       row.text+=ch
       row.cut||=clipped(node,r)
     }
   }
   const lines=rows.map(r=>r.text)
   return {text,lines,tag:heading.tagName,cut:!visible(heading)||!rows.length||clipped(heading,box)||rows.some(r=>r.cut)||
    heading.scrollWidth>heading.clientWidth+1||heading.scrollHeight>heading.clientHeight+1,
    wrap:lines.length>2||(lines.length>1&&lines.some(s=>Array.from(s.replace(/[\s\p{P}]/gu,'')).length<2))}
 }
 return variants.map(id=>{
   const phone=frames.find(f=>f.dataset.id===id)
   const login=phone?.querySelector('[data-view=login]')
   const scroll=login?.closest('.auth-scroll')||login?.querySelector('.auth-scroll')
   const errors=[],out={id,errors,providers:[],titles:[]}
   if(frames.length!==3)errors.push('frame count '+frames.length)
   if(!phone||!visible(login)){errors.push('login missing or hidden');return out}
   const rect=phone.getBoundingClientRect()
   out.crop={left:Math.round(rect.x),top:Math.round(rect.y),width:Math.round(rect.width),height:Math.round(rect.height)}
   if(out.crop.width!==w||out.crop.height!==h)errors.push('unexpected phone dimensions')
   if(!scroll)errors.push('auth-scroll missing')
   else{
     out.x=scroll.scrollWidth-scroll.clientWidth;out.y=scroll.scrollHeight-scroll.clientHeight
     if(out.x>1)errors.push('horizontal overflow '+out.x)
     if(out.y>1)errors.push('vertical overflow '+out.y)
   }
   out.layout=login.querySelector('.lg-actions')?.dataset.layout
   out.iconRow=login.querySelectorAll('.lg-rounds .lg-circle').length
   if(out.iconRow&&out.iconRow!==3)errors.push('login icon count')
   for(const [selector,size,weight] of [['h1',25,750],['.lg-btn span,.lg-entry b,.lg-explore',16,640],['.lg-links button',14,590],['.lg-info',12,500]]){
      for(const e of login.querySelectorAll(selector)){
        const css=getComputedStyle(e)
        if(css.fontSize!==size+'px'||css.fontWeight!==String(weight)||!css.fontFamily.startsWith('Pretendard'))errors.push('typography '+selector+' '+css.fontSize+' '+css.fontWeight)
      }
   }
   const titles=login.querySelectorAll('h1,[role=heading][aria-level="1"]')
   if(!titles.length)errors.push('heading missing')
   for(const heading of titles){
     const info=headingInfo(heading)
     out.titles.push(info)
     if(info.wrap)errors.push('heading wrapping '+info.lines.join('/'))
     if(info.cut)errors.push('heading clipping '+info.text)
   }
   const providers=login.querySelectorAll('[data-provider]')
   if(!providers.length)errors.push('provider missing')
   for(const target of providers){
     const button=target.closest('button')||target
     const r=button.getBoundingClientRect()
     const name=target.dataset.provider||button.innerText.trim()
     const blocked=[]
     for(const [x,y] of [[.5,.5],[.12,.5],[.88,.5],[.5,.25],[.5,.75]]){
       const top=document.elementFromPoint(r.x+r.width*x,r.y+r.height*y)
       if(!button.contains(top))blocked.push(top?top.localName+'.'+Array.from(top.classList).join('.'):'outside viewport')
     }
     const cut=!visible(button)||clipped(button,r)||button.scrollWidth>button.clientWidth+1||button.scrollHeight>button.clientHeight+1
     out.providers.push({name,width:round(r.width),height:round(r.height),cut,blocked:[...new Set(blocked)]})
     if(r.width<43.9||r.height<43.9)errors.push(name+' below 44px')
     if(cut)errors.push(name+' clipped')
     if(blocked.length)errors.push(name+' covered by '+blocked[0])
   }
   return out
 })
}

async function run(browser,[os,w,h]){
 const page=await browser.newPage({offline:true,serviceWorkers:'block',reducedMotion:'reduce',viewport:{width:1512,height:1040},deviceScaleFactor:1})
 page.setDefaultTimeout(6500)
 let key=''
 const log=(type,message)=>events.push({app:key,os,w,type,message:String(message).slice(0,260)})
 const external=raw=>{const u=new URL(raw);log('external',u.protocol+'//'+u.host+u.pathname)}
 page.on('pageerror',e=>log('page',e.message))
 page.on('websocket',ws=>external(ws.url()))
 page.on('request',r=>{if(/^https?:/i.test(r.url()))external(r.url())})
 await page.route(/^https?:/i,r=>r.abort('blockedbyclient'))
 try{
   for(const app of apps){
     key=app.key
     const target=new URL(url)
     target.search=new URLSearchParams({login:'1',app:key,w,h,os,board:'1'})
     let batch
     try{
       await page.goto(target.href)
       await page.waitForSelector('main[data-key="'+key+'"] .stage-wrap:not([hidden]) .phone')
       await page.waitForFunction(()=>document.querySelectorAll('.stage-wrap:not([hidden]) [data-view=login]').length>=3,null,{timeout:2500}).catch(()=>{})
       await page.evaluate(async()=>{
         await document.fonts.ready
         await Promise.all([...document.querySelectorAll('[data-view=login] img')].map(img=>img.decode()))
         await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done())))
       })
       batch=await page.evaluate(measure,{variants:app.variants,w,h})
       if(w===390&&batch.every(r=>r.crop)){
         const shot=await page.screenshot({animations:'disabled',caret:'hide'})
         for(const item of batch){
           const n=ids.indexOf(item.id),col=n%12,row=Math.floor(n/12)
           const input=await sharp(shot).extract(item.crop).resize({width:113}).png().toBuffer()
           tiles.push({input,left:9+Math.floor(col/3)*370+(col%3)*119,top:8+row*260})
         }
       }
     }catch(error){
       log('capture',error.message)
       batch??=app.variants.map(id=>({id,errors:['capture failed']}))
     }
     checks.push(...batch.map(row=>({app:key,os,w,h,...row})))
   }
 }finally{await page.close()}
}
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']})
try{
 const outcomes=await Promise.allSettled(matrix.map(size=>run(browser,size)))
 for(const result of outcomes)if(result.status==='rejected')events.push({type:'browser',message:String(result.reason)})
}finally{await browser.close()}
checks.sort((a,b)=>a.w-b.w||ids.indexOf(a.id)-ids.indexOf(b.id))
const failures=checks.filter(c=>c.errors.length)
const expected=matrix.length*ids.length
const providers=checks.flatMap(c=>c.providers||[])
const summary={
 expected,checked:checks.length,passed:checks.length-failures.length,failed:failures.length,events:events.length,
 external:events.filter(e=>e.type==='external').length,overflowX:checks.filter(c=>c.x>1).length,overflowY:checks.filter(c=>c.y>1).length,
 providers:providers.length,covered:providers.filter(p=>p.blocked.length).length,
 headings:checks.flatMap(c=>c.titles||[]).length,headingIssues:checks.filter(c=>c.errors.some(x=>x.startsWith('heading'))).length,
 captured:tiles.length,contactSheet:null
}
if(tiles.length===ids.length){
 try{
   mkdirSync('shots',{recursive:true})
   await sharp({create:sheet}).composite(tiles).png().toFile(destination)
   summary.contactSheet=destination
 }catch(e){events.push({type:'sheet',message:String(e)});summary.events=events.length}
}
const report={date:new Date().toISOString(),file,summary,events,checks}
writeFileSync('login-checks.json',JSON.stringify(report,null,2)+'\n')
console.log(summary)
if(failures.length||events.length||checks.length!==expected||!summary.contactSheet){
 console.error(events.slice(0,6),failures.slice(0,12).map(({id,w,errors})=>({id,w,errors})))
 if(!summary.contactSheet)console.error('No new contact sheet. Existing shots/all-login.png, if any, was not refreshed.')
 process.exitCode=1
}
