import {build} from 'esbuild'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'

const app=await build({stdin:{loader:'tsx',resolveDir:fileURLToPath(new URL('../src/',import.meta.url)),contents:`
 import {createRoot} from 'react-dom/client'
 import {useState} from 'react'
 import './base.css'
 import './phone.css'
 import './composed/surfaces.css'
 import './composed/app-navigation.css'
 import {RibbonNav} from './composed/Ribbon'
 const tabs=['홈','첫 번째','후보 비교','보관함','내 정보'].map((label,i)=>({label,target:'view-'+i,icon:['home','image','compare','bookmark','user'][i]}))
 function Device({top,compact,sample}){
  const [current,open]=useState('view-0')
  const r={height:compact?44:66,inset:compact?30:10,bottom:6,radius:29,top,
   fill:top?'#E9EFF0':'#131B31',stroke:'none',active:top?'#2A5A59':'#F8C651',
   ink:top?'#3D5361':'#E1E8FF',selected:top?'#ffffff':'#131B31',
   size:compact?15:12,icon:compact?26:22,gap:compact?9:4,weight:600,
   glyphs:['M3 10H21V20H3Z','M5 10L12 4L19 10L12 20Z','','','M3 12L9 18L21 5'],
   positions:[14,100,154,225,282],widths:[82,52,70,55,63],lifts:[0,0,top?0:16,0,0],corners:[24,25,14,9,0],
   labels:[true,false,true,true,false],icons:[true,true,true,false,true],inline:[true,false,false,true,false]}
  return <div className="ph-frame" data-composed="bar" data-craft="duo">
   <RibbonNav tabs={tabs} recipe={r} current={current} open={open} mode={sample?'sample':'run'} nav="bar"
    tabIcons={top?{'view-1':'home'}:undefined}/>
   <div className="ph-stats"><b>9:41</b><i/></div>
   <output className="ph-scroll">{current}</output><i className="ph-line"/>
  </div>
 }
 createRoot(document.getElementById('root')).render(<><Device top/><Device/><Device top compact/><Device compact sample/></>)`},
 bundle:true,write:false,minify:true,loader:{'.woff2':'dataurl','.webp':'dataurl'},jsx:'automatic',outfile:'app.js',target:'chrome114'})
const source=s=>app.outputFiles.find(f=>f.path.endsWith(s)).text
const browser=await chromium.launch({channel:'chrome'})
try{
 const page=await browser.newPage({viewport:{width:920,height:520},reducedMotion:'reduce'})
 page.setDefaultTimeout(5000)
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.route('**/*',r=>r.abort())
 await page.setContent('<meta charset="utf-8"><style>'+source('.css')+
  '#root{display:grid;grid-template-columns:auto auto;justify-content:center;padding:15px;gap:18px}.ph-frame{width:var(--w);height:222px;--co-bg:white;--co-ink:#172034}</style><main id="root"></main>')
 await page.addScriptTag({content:source('.js')})
 const ribbons=page.locator('.uip-ribbon')
 await ribbons.last().waitFor()
 await page.evaluate(()=>document.fonts.ready)
 for(const w of [360,260,306]){
  await page.evaluate(w=>document.body.style.setProperty('--w',w+12+'px'),w)
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))
  const rows=await ribbons.evaluateAll(items=>items.map(el=>{
   const bounds=el.getBoundingClientRect()
   const rects=[...el.querySelectorAll('button')].map(b=>b.getBoundingClientRect())
   const pane=el.parentNode.querySelector('.ph-scroll').getBoundingClientRect()
   const symbols=[...el.querySelectorAll('button>svg,button>span')]
   return [bounds.width,
    el.dataset.ribbon==='top'?bounds.bottom<=pane.top+.5:bounds.top>=pane.bottom-.5,
    rects.every((r,i)=>r.width>=43.9&&r.height>=43.9&&r.top>=bounds.top-.5&&r.bottom<=bounds.bottom+.5&&
      r.left>=bounds.left-.5&&r.right<=bounds.right+.5&&(!i||r.left>=rects[i-1].right-.5)),
    symbols.every(s=>{
     const a=s.getBoundingClientRect(),b=s.parentElement.getBoundingClientRect()
     return a.left>=b.left-.5&&a.top>=b.top-.5&&a.right<=b.right+.5&&a.bottom<=b.bottom+.5
    })]
  }))
  assert.deepEqual(rows,Array(4).fill([w,true,true,true]))
  if(w===306&&process.argv.includes('--shot'))await page.screenshot({path:'.local/canvas-ribbon.png'})
 }
 assert.equal(await ribbons.last().locator('button:disabled').count(),5)
 const first=ribbons.first().locator('button')
 assert.equal(await first.nth(1).locator('span').textContent(),'첫 번째')
 assert.equal(await first.nth(1).locator('svg').getAttribute('data-glyph'),'home')
 assert.equal(await first.first().locator('svg').getAttribute('data-glyph'),'home')
 assert.equal(await first.last().locator('svg').getAttribute('data-glyph'),'user')
 assert.equal(await first.locator('span').count(),5)
 assert.equal(await ribbons.nth(1).locator('button').nth(1).locator('svg[data-drawn] path').getAttribute('d'),'M5 10L12 4L19 10L12 20Z')
 const indicator=ribbons.first().locator('.uip-indicator')
 const selection=await indicator.boundingBox()
 await first.last().click()
 const moved=await indicator.boundingBox()
 assert.ok(moved.x>selection.x+100)
 assert.equal(await first.last().getAttribute('aria-current'),'page')
 assert.equal(await page.locator('output').first().textContent(),'view-4')
 await first.last().press('ArrowRight')
 assert.ok(await first.first().evaluate(el=>el===document.activeElement))
 await first.first().press('Enter')
 assert.equal(await page.locator('output').first().textContent(),'view-0')
 assert.deepEqual(errors,[])
 console.log('Passed ribbon placement, variable target widths, responsive bounds, edit overrides, sample and keyboard navigation')
}finally{await browser.close()}
