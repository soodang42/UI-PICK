// node tests/mobile-fold.mjs after building dist. No account, provider or votes.
import {chromium} from 'playwright'
import {copyFileSync,readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {briefs as checks,pottery} from './fixtures/mobile-fold.mjs'
const root=new URL('../',import.meta.url)
const dir=new URL('.local/first-fold/',root)
const read=p=>readFileSync(new URL(p,root),'utf8')
const sample=process.argv[2]!==undefined
const width=sample?Number(process.argv[2]):1440
const height=({1440:1000,1240:800,390:844})[width]
assert.ok(height,'Use no arguments for the 64 examples or 1440, 1240, 390 for 15 separate development probes.')
const out=new URL(sample?'probe-'+width+'/':'gallery/',dir)
mkdirSync(out,{recursive:true})
const bundle=new URL('snapshot.html',out)
copyFileSync(new URL('dist/index.html',root),bundle)
const sha=createHash('sha256').update(readFileSync(bundle)).digest('hex')
const briefs=sample?checks.map(({id,brief})=>({key:id,prompt:brief})):
 [{key:'pottery',prompt:pottery},...JSON.parse(read('experiments/ui-d/screens/manifest.json')).apps]
assert.equal(briefs.length,sample?15:64)
const expected=briefs.length*9
// Keep actual viewport, zoom and device border. Materialise off-screen cards.
const mat='.cg-grid .cg-option{content-visibility:visible!important;}'
const b=await chromium.launch({channel:'chrome'})
const rows=[],errors=[]
const start=Date.now()
const context=await b.newContext({offline:true,serviceWorkers:'block',viewport:{width,height},isMobile:width<600,hasTouch:width<600,reducedMotion:'reduce',timezoneId:'Asia/Seoul',locale:'ko-KR'})
await context.route('**/*',r=>{if(r.request().isNavigationRequest()&&r.request().url()===bundle.href)return r.continue();errors.push(r.request().resourceType());return r.abort()})
await context.clock.setFixedTime(new Date('2026-06-17T09:41:00+09:00'))
async function bench(){
 const page=await context.newPage()
 page.on('pageerror',e=>errors.push(e.message.slice(0,120)))
 page.setDefaultTimeout(12000)
 await page.goto(bundle.href)
 const input=page.getByLabel('서비스 아이디어',{exact:true})
 const more=page.getByRole('button',{name:'시안 3개 더 보기',exact:true})
 const grid=page.locator('.cg-grid')
 for(;;){
  const item=briefs.shift()
  if(!item)break
  const {key,prompt}=item
  try{
   await input.fill(prompt)
   await page.getByText('시안 만들기',{exact:true}).evaluate(el=>el.click())
   for(const i of [3,6])await more.evaluate(el=>el.click())
   await grid.locator('.ph-frame').nth(8).waitFor({state:'attached'})
   const applied=await page.addStyleTag({content:mat})
   await page.waitForFunction(()=>{
    const cards=Array.from(document.querySelectorAll('.cg-grid .cg-phone'))
    return cards.length===9 && cards.every(el=>{
     const w=el.parentElement.clientWidth
     return w>0&&Math.abs(el.getBoundingClientRect().width-Math.min(w,318))<1
    })
   })
   const entries=await page.evaluate(async()=>{
    await document.fonts.ready
    await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
    const rect=e=>e.getBoundingClientRect()
    return [...document.querySelectorAll('.cg-grid .ph-frame')].map((f,i)=>{
     const frame=rect(f),scroll=f.querySelector('.ph-scroll'),nav=f.querySelector('.uip-dock,.co-nav,nav')
     const top=rect(scroll).top,bottom=rect(scroll).bottom
     const relative=r=>[r.left-frame.left,r.top-frame.top,r.width,r.height].map(Math.round)
     const cta=f.querySelector('.co-cta')
     const box=e=>relative(rect(e))
     const rows=[...scroll.querySelectorAll('.co-block[data-kind]')].map(e=>[e.dataset.kind,...box(e)])
     const reporting={scale:frame.width/f.offsetWidth,cssWidth:f.offsetWidth,cssHeight:f.offsetHeight,option:i+1,rows,width:frame.width,height:frame.height,heading:f.querySelector('.co-story strong')?.textContent,scroll:box(scroll),nav:nav&&box(nav),dock:nav?.dataset.dock}
     if(!cta)return {...reporting,missing:true}
     const c=rect(cta)
     let {top:t,left:l,right:r,bottom:d}=c
     for(let p=cta;p&&p!==f.parentElement;p=p.parentElement){
      const st=getComputedStyle(p),q=rect(p)
      if(st.display==='none'||st.visibility!=='visible'||+st.opacity<.05)r=l
      if(st.overflowX!=='visible'){l=Math.max(l,q.left);r=Math.min(r,q.right)}
      if(st.overflowY!=='visible'){t=Math.max(t,q.top);d=Math.min(d,q.bottom)}
     }
     const ratio=Math.max(0,d-t)*Math.max(0,r-l)/Math.max(c.width*c.height,1)
     const overlap=nav?Math.max(0,Math.min(c.bottom,rect(nav).bottom)-Math.max(c.top,rect(nav).top))*Math.max(0,Math.min(c.right,rect(nav).right)-Math.max(c.left,rect(nav).left))/Math.max(c.width*c.height,1):0
     return {...reporting,cta:box(cta),label:cta.textContent,margin:Math.round(bottom-c.bottom),ratio,overlap,visible:ratio>.95&&overlap<.05}
    })
   })
   rows.push(...entries.map(e=>({key,...e})))
   const failed=entries.filter(e=>!e.visible)
   if(key==='pottery'||failed.length)console.log(key,entries.length,failed.map(e=>[e.option,e.margin,e.ratio?.toFixed(2),e.overlap?.toFixed(2)]))
   if(rows.length%90===0)console.log({n:rows.length,bad:rows.filter(r=>!r.visible).length,seconds:(Date.now()-start)/1000})
   writeFileSync(new URL('report.json',out),JSON.stringify({sha,rows,errors},null,1))
   await applied.evaluate(e=>e.remove())
   // The deck opens in place of the home; go back to the request field.
   await page.getByRole('button',{name:'입력 화면으로'}).click()
   await grid.waitFor({state:'detached',timeout:900})
  }catch(e){
   errors.push([key,e.message.slice(0,150)])
   console.warn(key,e.message.slice(0,150))
   await page.reload()
  }
 }
}
try{await Promise.all([bench(),bench()])}finally{
 await b.close()
 console.log(JSON.stringify({n:rows.length,bad:rows.filter(r=>!r.visible).length,errors,time:(Date.now()-start)/1000}))
 writeFileSync(new URL('report.json',out),JSON.stringify({sha,rows,errors},null,1))
}
assert.deepEqual(errors,[])
assert.equal(rows.length,expected)
const distinct=new Map()
for(const {key,rows:blocks} of rows){
 if(!distinct.has(key))distinct.set(key,new Set())
 distinct.get(key).add(blocks.map(row=>row[0]).join('/'))
}
console.log('Within-brief orders including headings',Array.from(distinct.values()).reduce((s,v)=>s+v.size,0))
assert.ok(rows.filter(r=>r.visible).length>=Math.ceil(.99*rows.length),'More than 1% of primary actions clipped')
