import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {chromium} from 'playwright'

// Exercise the renderer in isolation, without network or stored preferences.
const source=String.raw`
 import {createRoot} from 'react-dom/client'
 import {HomePanel} from './src/composed/HomePanel'
 import './src/composed/blocks.css'
 const art=['#10202B|none|0|M0 0 L200 0 L200 140 L0 140 Z',
  '#435B76|none|0|M24 18 L110 18 L110 120 L24 120 Z',
  '#FFD276|none|0|M42 40 L90 40 L90 92 L42 92 Z',
  '#ffdab5|none|0|M77 32 Q93 80 138 36 Z']
 const panel={role:'feature',tone:'tint',eyebrow:'오늘의 카드',detail:'저장해 둔 관측 내용을 이어 보세요.',action:'기록 확인하기',icon:'book',art}
 const frames=[{focusX:.22,area:.21},{focusX:.72,area:.16},{focusX:.5,area:.62}]
 const items=frames.map((frame,i)=>({frame,panel:{...panel,tone:['tint','ink','clean'][i]}}))
 items.push({frame:frames[2],panel:{...panel,role:'poster',eyebrow:'',action:'',tone:'solid'}})
 items.push({frame:frames[0],panel:{...panel,role:'story',tone:'paper',art:[]},half:true})
 items.push({frame:frames[0],panel:{...panel,tone:'paper',art:[
  '#4AA093|none|0|M90 15 Q105 8 116 60 L110 125 L70 125 L76 62 Z',
  'none|#FFFFFF|2|M89 27 Q91 22 98 26']}})
 items.push({frame:{...frames[0],focusY:.16},panel:{...panel,role:'search',eyebrow:'',art:[],detail:'기록에서 찾기'}})
 items.push({frame:frames[0],panel:{...panel,role:'shortcut',tone:'solid',art:[]},half:true})
 const original=JSON.stringify(items)
 createRoot(document.getElementById('root')).render(items.map(({frame,panel,half},i)=>
  <div className="co-block" key={i} style={half?{width:'48%'}:undefined}>
   <HomePanel label="밤하늘 관측 기록" panel={panel} frame={frame} half={half} session="test" live={false}
     move={()=>{if(JSON.stringify(items)===original)document.title='ok-'+i}}/>
  </div>))
`
const built=await build({stdin:{contents:source,resolveDir:process.cwd(),loader:'tsx'},bundle:true,write:false,
 target:'chrome114',outfile:'bundle.js',jsx:'automatic',loader:{'.webp':'empty','.woff2':'empty'}})
const bundle=ext=>built.outputFiles.find(f=>f.path.endsWith(ext)).text
const browser=await chromium.launch({channel:'chrome'})
try{
 const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'})
 page.setDefaultTimeout(4500)
 await page.route('**/*',r=>r.abort())
 await page.setContent('<!DOCTYPE html><html lang="ko"><body><div id="root"></div></body></html>')
 await page.addStyleTag({content:bundle('.css')+String.raw`
   *{box-sizing:border-box}
   body{margin:0;font:15px sans-serif}
   #root{--co-card:#fff;--co-bg:#fff;--co-ink:#15212C;--co-accent:#FBBF24;--co-on:#111;--co-r:16px}
   button{font:inherit;border:0}
 `})
 await page.addScriptTag({content:bundle('.js')})
 const tiles=page.locator('.up-home-cell')
 await tiles.nth(7).waitFor()
 assert.equal(await tiles.count(),8)
 assert.equal(await tiles.locator('path[d*="Q93"]').count(),4)
 assert.equal(await tiles.nth(5).locator('[data-object] svg').getAttribute('viewBox'),'64 2 58 129')
 assert.equal(await tiles.nth(6).locator('.up-caption').innerText(),'기록에서 찾기')
 const finishes=new Set()
 for(const craft of ['line','solid','duo','cut']){
  await page.locator('#root').evaluate((e,key)=>e.dataset.craft=key,craft)
  const icon=tiles.nth(7).locator('.up-cell-icon')
  await icon.hover()
  finishes.add(await icon.evaluate(el=>{
   const s=getComputedStyle(el)
   return [s.borderRadius,s.clipPath,s.borderLeft,s.backgroundColor].join('|')
  }))
  assert.equal(await icon.evaluate(el=>getComputedStyle(el).transform),'none','reduced motion')
 }
 assert.equal(finishes.size,4)
 // Yellow on white fails for small type. Measure the actual mixed label color.
 const contrast=await tiles.nth(2).locator('.up-link').evaluate(label=>{
  const ctx=document.createElement('canvas').getContext('2d')
  ctx.fillStyle=getComputedStyle(label).color
  ctx.fillRect(0,0,1,1)
  const [r,g,b]=Array.from(ctx.getImageData(0,0,1,1).data,v=>v/255)
   .map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4)
  return 1.05/(.2126*r+.7152*g+.0722*b+.05)
 })
 assert.ok(contrast>=4.5,'readable small link on a light surface')
 for(const width of [228,268,338]){
  await page.locator('#root').evaluate((e,w)=>e.style.width=w+'px',width)
  const failures=await tiles.evaluateAll(nodes=>{
   const errors=[]
   function bounds(node){return node?.getBoundingClientRect()}
   nodes.forEach((node,i)=>{
    const rect=bounds(node),art=bounds(node.querySelector('.up-drawing')),text=bounds(node.querySelector('.up-copy'))
    if(node.scrollWidth>node.clientWidth+1)errors.push([i,'horizontal overflow'])
    if(i===0&&art.right>text.left+.5)errors.push([i,'leading'])
    if(i===1&&art.left<text.right-.5)errors.push([i,'trailing'])
    if(i===2&&art.bottom>text.top+.5)errors.push([i,'cover'])
    if(i===5&&(art.right>text.left+.5||bounds(node.querySelector('.up-drawing svg')).height<85))errors.push([i,'object'])
    const more=bounds(node.querySelector('.up-more'))
    if(more&&more.left<text.right&&more.top<text.bottom&&more.bottom>text.top)errors.push([i,'arrow overlap'])
    for(const el of node.querySelectorAll('strong,.up-caption,.up-link,.up-kicker')){
     const box=bounds(el)
     if(box.left<rect.left-.5||box.right>rect.right+.5||box.bottom>rect.bottom+.5)errors.push([i,el.textContent])
    }
   })
   return errors
  })
  assert.deepEqual(failures,[],width+'px')
 }
 for(const [i,item] of (await tiles.all()).entries()){
  await item.click()
  assert.equal(await page.title(),'ok-'+i)
 }
 console.log('PASS home artwork, label contrast, text bounds and navigation at 228, 268 and 338 CSS px')
}finally{await browser.close()}
