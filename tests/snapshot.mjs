import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {build} from 'esbuild'
import {chromium} from 'playwright'
import sharp from 'sharp'

const contents=`
 import './src/base.css'
 import {createRoot} from 'react-dom/client'
 import {Preview} from './src/concepts/Gallery'
 import {makeProject} from './src/data'
 import {startDesign} from './src/project/model'
 import {buildComposition} from './src/composed/generate'
 import {snapshot,snapshotIssue} from './src/composed/snapshot'
 const variant={title:'밤의 기록',reason:'관측 정보를 기록해요',nav:'bar',accent:'#E79551',ink:'#f8f2ee',bg:'#141932',round:14,
  pages:[{name:'홈',blocks:[
   {kind:'layout',label:'하늘의 기록',span:'full',items:['0|text|오늘의 하늘|size=25 weight=780','0|text|북동쪽 · 11월 16일|size=13']},
   {kind:'illustration',label:'달빛',span:'full',items:['#394B93|none|0|M0 0 L320 0 L320 180 L0 180 Z','#EDB883|none|0|M70 40 C140 40 140 120 70 120 C0 120 0 40 70 40 Z']},
   {kind:'button',label:'관측 일지 열기',span:'full',items:['관측 일지']}
  ]},{name:'관측 일지',blocks:[{kind:'text',label:'관측 일지',items:[],span:'full'}]}]}
 const project=buildComposition(startDesign(makeProject('밤 하늘 관측'), 'both'),{origin:'ai',index:0,design:{name:'우주 노트',variants:[variant]}})
 createRoot(document.getElementById('qa')).render(<>{[false,true].map(web=>
  <div key={String(web)} className="cg co-gallery" data-web={web} style={{width:web?470:340}}>
   <div className="cg-scene"><Preview web={web} project={project}/><button className="cg-hit">제외할 버튼</button></div>
  </div>)}</>)
 Object.assign(window,{snapshot,snapshotIssue})
`
const app=await build({stdin:{contents,loader:'tsx',resolveDir:process.cwd()},bundle:true,write:false,outfile:'main.js',
 target:'chrome114',format:'iife',jsx:'automatic',loader:{'.woff2':'empty','.webp':'empty'}})
const bundle=suffix=>app.outputFiles.find(f=>f.path.endsWith(suffix)).text
const path='.local/qa'
await mkdir(path,{recursive:true})
const browser=await chromium.launch({channel:'chrome'})
try{
 const page=await browser.newPage({viewport:{width:1150,height:860},reducedMotion:'reduce',serviceWorkers:'block'})
 const requests=[],errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.route('**/*',route=>{
  if(route.request().url()==='http://127.0.0.1:19191/')return route.fulfill({contentType:'text/html',body:'<!doctype html>'})
  requests.push(route.request().url());return route.abort()
 })
 await page.goto('http://127.0.0.1:19191/')
 await page.setContent('<meta charset="utf-8"><style>'+bundle('.css')+'#qa{display:flex;gap:20px}.cg-hit{display:none!important}</style><div id="qa"></div>')
 await page.addScriptTag({content:bundle('.js')})
 await page.locator('.wb-site[data-composed]').waitFor({timeout:3500}).catch(e=>{console.error(errors);throw e})
 await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))
 for(const [name,selector,w,h] of [['phone','.ph-frame',96,160],['web','.cg[data-web=true] .cg-scene',160,100]]){
  const root=page.locator(selector)
  const original=await root.screenshot({animations:'disabled',path:path+'/snapshot-'+name+'-reference.png'})
  const result=await root.evaluate(async(el,[w,h])=>{
   const data=await window.snapshot(el,w,h)
   return {pixels:data?Array.from(data.data):null,issue:window.snapshotIssue(el)}
  },[w,h])
  assert.ok(result.pixels,result.issue)
  const actual=sharp(Buffer.from(result.pixels),{raw:{width:w,height:h,channels:4}}).flatten({background:'#eef1f8'})
  await actual.png().toFile(path+'/snapshot-'+name+'.png')
  const pixels=await actual.raw().toBuffer()
  const expected=await sharp(original).resize(w,h,{fit:'fill'}).removeAlpha().raw().toBuffer()
  const mae=expected.reduce((sum,x,i)=>sum+Math.abs(x-pixels[i]),0)/expected.length
  console.log(name,'mean absolute RGB error',mae.toFixed(2),'of 255')
  assert.ok(mae<22,'preview colors should be close to a browser capture')
 }
 const safety=await page.locator('.ph-frame').evaluate(async el=>{
  const preview=el.closest('.cg-preview')
  const original=await window.snapshot(el,96,160)
  const field=document.createElement('input')
  field.value='PRIVATE'
  const signature=document.createElement('div')
  signature.dataset.signature='true'
  signature.textContent='PRIVATE'
  signature.style.cssText='position:absolute;inset:0;background:red'
  const overlay=signature.cloneNode(true)
  delete overlay.dataset.signature
  overlay.className='cg-hit'
  overlay.style.setProperty('display','block','important')
  el.append(field,document.createElement('canvas'),document.createElement('video'),signature,overlay)
  const sanitized=await window.snapshot(el,96,160)
  preview.dataset.live='true'
  const live=await window.snapshot(el,96,160)
  return {unchanged:sanitized.data.every((x,i)=>x===original.data[i]),refused:live===null&&!!window.snapshotIssue(el)}
 })
 assert.deepEqual(safety,{unchanged:true,refused:true})
 assert.deepEqual(requests,[])
 assert.deepEqual(errors,[])
}finally{await browser.close()}
