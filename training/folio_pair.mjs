// Inspect saved mobile variants through the real gallery. No network.
import {chromium} from 'playwright'
import {build} from 'esbuild'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const round=process.argv[2]
assert(['2','3'].includes(round))
const root='.local/showcase-1221/round-'+round
const {idea,model,plan,variants,indices}=JSON.parse(readFileSync(root+'/result.json','utf-8'))
const app=await build({write:false,bundle:true,minify:true,outfile:'probe.js',jsx:'automatic',
 loader:{'.webp':'dataurl','.woff2':'dataurl'},define:{'process.env.NODE_ENV':'"production"'},
 stdin:{resolveDir:process.cwd(),loader:'tsx',contents:`
 import {createRoot} from 'react-dom/client'
 import './src/base.css'
 import {Choices} from './src/composed/Choices'
 import {startDesign} from './src/project/model'
 import {makeProject} from './src/data'
 const root=createRoot(document.querySelector('main'))
 window.show=({idea,model,plan,variants,indices})=>{
   const p=startDesign(makeProject(idea),'app')
   const draft={design:{name:plan.name,variants},index:0,origin:'ai',model,prompt:idea,outline:plan}
   const omitted=new Set(Array.from({length:9},(_,i)=>i).filter(i=>!indices.includes(i)))
   root.render(<Choices p={p} omitted={omitted} draft={draft} homePick={(v,i)=>window.chosen=i} close={()=>{}} apply={()=>{}}/>)
 }
 `}})
const file=ext=>app.outputFiles.find(f=>f.path.endsWith(ext)).text
const b=await chromium.launch({channel:'chrome'})
try{
 for(const width of [1440,390]){
  const p=await b.newPage({viewport:{width,height:980},offline:true,serviceWorkers:'block'})
  p.setDefaultTimeout(5000)
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('request',req=>{if(/^https?:/.test(req.url()))errors.push('network')})
  await p.setContent('<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src \'none\';font-src data:;img-src data:;style-src \'unsafe-inline\'"></head><body><main></main></body></html>')
  await p.addStyleTag({content:file('.css')})
  await p.evaluate(()=>{let next=0; crypto.randomUUID??=()=> 'local-'+String(++next)})
  await p.evaluate(file('.js'))
  await p.evaluate(v=>window.show(v),{idea,model,plan,variants,indices})
  await p.locator('.cg-grid .cg-option').nth(variants.length-1).waitFor()
  await p.evaluate(()=>document.fonts.ready)
  await p.waitForTimeout(600)
  await p.getByRole('button',{name:'구성이 다른 두 안 비교'}).click()
  await p.locator('.fp-sides .ph-frame').nth(1).waitFor()
  await p.waitForTimeout(500)
  const pair=await p.locator('.fp-sides b:first-child').evaluateAll(els=>els.filter(el=>el.parentNode.parentNode.classList.contains('fp-sides')).map(el=>el.textContent))
  const k=variants.findIndex(v=>v.title===pair[0])
  assert(pair.length===2&&k>=0)
  await p.locator('.fp-wrap').screenshot({path:root+'/pair-'+width+'.png',animations:'disabled'})
  await p.locator('.fp-sides button.fp-button').first().click()
  await p.locator('.cg-try .ph-frame').waitFor()
  await p.locator('.cg-try .cg-aside .btn.primary').click()
  assert.equal(await p.evaluate(()=>window.chosen),k)
  assert.deepEqual(errors,[])
  console.log('PASS',width,pair)
  await p.close()
 }
}finally{await b.close()}
