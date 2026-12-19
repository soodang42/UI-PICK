import {chromium} from 'playwright'
import {build} from 'esbuild'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

const trial=process.argv.includes('--study')
const art=trial?JSON.parse(readFileSync('.local/glass/fresh/result.json','utf8')).variants.map((v,i)=>
 v.pages[0].blocks.find(b=>b.panel?.art?.length).panel.art):[]
const source=String.raw`
 import {createRoot} from 'react-dom/client'
 import {useArt,PaintedPaths} from './src/composed/ArtLayers'
 const fixture=['#0B4649|none|0|M31 75 Q50 14 108 28 Q176 48 156 91 Q88 152 31 75 Z',
  '#3AB29F|none|0|M42 66 Q76 25 112 46 Q87 79 66 95 L41 80 Z',
  '#FFAA49|none|0|M111 45 Q154 50 155 83 L95 107 Q110 80 111 45 Z',
  'none|#FEFFF1|2|M53 57 L81 40']
 const examples=__EXAMPLES__
 function Sample({i,art,small}){
  const model=useArt(art,'clear',true,false,i)
  return <svg data-test={i} width={small?82:278} height={small?62:204} viewBox={model.view}>
   <PaintedPaths model={model}/>
  </svg>
 }
 function Study(){
  return Array.from({length:9},(_,i)=><article key={i}><header>{i}</header>
   <Sample i={i} art={examples[i]||fixture}/>
   <Sample i={i} art={fixture} small/>
  </article>)
 }
 createRoot(document.getElementById('scene')).render(<Study/>)
`
const bundle=await build({stdin:{loader:'tsx',resolveDir:process.cwd(),contents:source.replace('__EXAMPLES__',JSON.stringify(art))},
 jsx:'automatic',target:'chrome114',bundle:true,write:false})
const browser=await chromium.launch({channel:'chrome'})
try{
 const page=await browser.newPage({viewport:{width:1170,height:720}})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.route('**/*',r=>r.abort())
 await page.setContent('<!doctype html><style>body{margin:0;background:#eef1f7}main{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;padding:10px}article{position:relative;background:white;border-radius:14px;padding:6px;display:flex;align-items:center;justify-content:center}header{position:absolute;top:10px;left:14px}</style><main id="scene"></main>')
 await page.addScriptTag({content:bundle.outputFiles[0].text})
 await page.locator('article').nth(8).waitFor({timeout:7000})
 assert.equal(await page.locator('svg').count(),18)
 assert.equal(new Set(await page.locator('[data-illustration]').evaluateAll(all=>all.map(el=>el.dataset.illustration))).size,8)
 assert.equal(await page.locator('image').count(),2)
 const ids=await page.locator('svg [id]').evaluateAll(all=>all.map(el=>el.id))
 assert.equal(new Set(ids).size,ids.length)
 assert.deepEqual(await page.evaluate(()=>Array.from(document.querySelectorAll('svg [fill],svg [clip-path]')).flatMap(el=>
    ['fill','clip-path'].map(attr=>el.getAttribute(attr)?.match(/^url\(#(.+)\)$/)?.[1])).filter(id=>id&&!document.getElementById(id))),[])
 assert.equal(await page.locator('svg[data-test="1"] path[stroke="#FEFFF1"]').count(),trial?1:2)
 assert.deepEqual(errors,[])
 if(trial)await page.screenshot({path:'.local/glass/fresh/art-plates.png'})
 console.log('PASS 9 illustration treatments, original path marks, fragment isolation and small icons')
}finally{await browser.close()}
