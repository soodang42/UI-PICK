import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {build} from 'esbuild'
import {chromium} from 'playwright'

const docks=['classic','focus','split','island','underline','ribbon','stack','segment']
const tabs=[
 {label:'홈',target:'홈',icon:'home'},
 {label:'탐색',target:'주제 탐색',icon:'compass'},
 {label:'촬영',target:'사진 촬영',icon:'camera'},
 {label:'보관함',target:'내 보관함',icon:'bookmark'},
 {label:'마이',target:'마이페이지',icon:'user'}
]
// Same icons, labels, colors, navigation fallback and device for all designs.
// Styling comes directly from AppNavigation; the fixture only emulates its parent.
const app=await build({stdin:{loader:'tsx',resolveDir:fileURLToPath(new URL('../src/',import.meta.url)),contents:`
 import {createRoot} from 'react-dom/client'
 import {useState} from 'react'
 import './base.css'
 import {AppNavigation} from './composed/AppNavigation'
 const docks=${JSON.stringify(docks)},tabs=${JSON.stringify(tabs)}
 function Phone({dock,count,mode='run'}){
  const [current,open]=useState(tabs[0].target)
  return <div className="ph-frame" data-count={count} data-mode={mode} data-variant={dock}>
   <output>{current}</output>
   <AppNavigation current={current} open={open} mode={mode} nav="tabs" dock={dock} tabs={tabs.slice(0,count)}/>
   <i className="ph-line"/>
  </div>
 }
 createRoot(document.getElementById('root')).render(<>
  {docks.map(dock=><section key={dock}><b>{dock}</b>
   {[3,4,5].map(count=><Phone dock={dock} count={count} key={count}/>)}
  </section>)}
  <Phone dock="classic" count={5} mode="sample"/>
 </>)`},
 bundle:true,write:false,loader:{'.woff2':'dataurl'},jsx:'automatic',outfile:'app.js',minify:true,target:'chrome114'})
const bundle=suffix=>app.outputFiles.find(f=>f.path.endsWith(suffix)).text
const fixture='body{padding:12px}section{display:grid;grid-template-columns:90px repeat(3,var(--phone));align-items:center;gap:8px;margin-bottom:8px}'+
 '.ph-frame{display:flex;flex-direction:column;position:relative;width:var(--phone);height:110px;'+
 '--co-bg:#f3f5fa;--co-ink:#182237;--co-accent:#2955c8;--co-card:white;background:var(--co-bg)}'+
 '.ph-frame output{padding:6px 12px;font-size:12px;flex:1}.ph-line{height:8px}'

// Use rendered bounds rather than DOM class names or colors to compare layouts.
async function measure(page,width){
 const rows=await page.locator('.ph-frame[data-mode=run]').evaluateAll(frames=>frames.map(frame=>{
  const nav=frame.querySelector('.uip-dock')
  const box=frame.getBoundingClientRect()
  const round=n=>Math.round(n/2)*2
  const buttons=[...nav.querySelectorAll('button')]
  const rects=buttons.map(b=>b.getBoundingClientRect())
  return {dock:frame.dataset.variant,count:Number(frame.dataset.count),
   width:box.width,overflow:Math.max(frame.scrollWidth-frame.clientWidth,nav.scrollWidth-nav.clientWidth),
   fits:rects.every((r,i)=>r.left>=box.left-1&&r.right<=box.right+1&&r.width>0&&r.height>0&&
    (!i||r.left>=rects[i-1].right-1)),
   selected:buttons.flatMap((b,i)=>b.getAttribute('aria-current')==='page'?[i]:[]),
   geometry:rects.map(r=>[r.left-box.left,r.top-box.top,r.width,r.height].map(round))}
 }))
 assert.equal(rows.length,docks.length*3)
 for(const row of rows){
  const id=row.dock+' '+row.count+' tabs at '+width+'px'
  assert.equal(row.width,width,id)
  assert.ok(row.overflow<=1,id+' overflow '+row.overflow)
  assert.ok(row.fits,id+' out-of-bounds or overlapping buttons '+JSON.stringify(row.geometry))
  assert.equal(row.geometry.length,row.count,id)
  assert.equal(row.selected.length,1,id)
 }
 return rows
}

const browser=await chromium.launch({channel:'chrome'})
try{
 for(const width of [340,260]){
  const page=await browser.newPage({viewport:{width:1250,height:1140},reducedMotion:'reduce',
   hasTouch:width===260,serviceWorkers:'block'})
  page.setDefaultTimeout(5000)
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.route('**/*',route=>route.abort())
  await page.setContent('<meta charset="utf-8"><style>'+bundle('.css')+fixture+'</style>'+
   '<body style="--phone:'+width+'px"><main id="root"></main></body>')
  await page.addScriptTag({content:bundle('.js')})
  await page.locator('.ph-frame[data-mode=sample] .uip-dock').waitFor()
  assert.equal(await page.locator('[data-mode=sample] .uip-dock button:disabled').count(),5)
  const before=await measure(page,width)
  for(const dock of docks){
   for(const count of [3,4,5]){
    const phone=page.locator('.ph-frame[data-mode=run][data-count="'+count+'"][data-variant="'+dock+'"]')
    const nav=phone.locator('.uip-dock[data-dock="'+dock+'"]')
    const buttons=nav.locator('button')
    const active=nav.locator('button[aria-current=page]')
    assert.equal(await active.getAttribute('aria-label'),tabs[0].label)
    const dest=tabs[count-1]
    const target=nav.getByRole('button',{name:dest.label,exact:true})
    if(dock==='split'&&count%2)assert.equal(await buttons.nth(Math.floor(count/2)).getAttribute('aria-label'),'촬영')
    if(width===260)await target.tap()
    else await target.click()
    assert.equal(await active.getAttribute('aria-label'),dest.label)
    assert.equal(await phone.locator('output').textContent(),dest.target)
    if(width===340&&count===5){
     await buttons.last().press('ArrowRight')
     assert.ok(await buttons.first().evaluate(b=>document.activeElement===b))
     await page.keyboard.press('Enter')
     assert.equal(await active.getAttribute('aria-label'),tabs[0].label)
     assert.equal(await phone.locator('output').textContent(),tabs[0].target)
    }
   }
  }
  const after=await measure(page,width)
  const signatures=[3,4,5].map(count=>new Set(before.flatMap((r,i)=>r.count===count?
   [JSON.stringify([r.geometry,after[i].geometry])]:[])).size)
  assert.ok(Math.max(...signatures)>=3,'button bounds differ in fewer than three designs: '+signatures)
  assert.deepEqual(errors,[])
  console.log('PASS dock variants',width+'px',docks.length+' styles, distinct button layouts for 3/4/5 tabs:',signatures)
  await page.close()
 }
}finally{await browser.close()}
