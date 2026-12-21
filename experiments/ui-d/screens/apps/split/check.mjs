import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {chromium} from 'playwright'
import {readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {dirname,join} from 'node:path'
const dir=dirname(fileURLToPath(import.meta.url))
const font=readFileSync('node_modules/pretendard/dist/web/variable/woff2/PretendardVariable.woff2').toString('base64')
const entry=`import React from 'react'
 import {createRoot} from 'react-dom/client'
 import App from './index.tsx'
 function Part({family,label,columns,rows,items,onAction,value,disabled}){
  if(family==='button')return <button className="xp-cta" data-btn disabled={disabled} onClick={()=>onAction("activate")}>{label}</button>
  if(family==='dialog')return <div style={{position:'absolute',zIndex:100,inset:0,background:'#0007',display:'grid',placeItems:'center'}}><div style={{padding:20,background:'var(--ui-bg)'}}>{label}<button className="xp-cta" data-confirm onClick={()=>onAction("confirm")}>확정</button><button className="xp-cta" data-cancel onClick={()=>onAction('cancel')}>취소</button></div></div>
  if(family==='table')return <div>{rows.map(x=><button key={x.id} data-row={x.id} aria-pressed={x.id===value} style={{padding:10,color:x.id===value?'var(--ui-accent)':'inherit'}} onClick={()=>onAction('select',x.id)}>{x.cells.join(' / ')}</button>)}</div>
  return <div style={{display:'flex',gap:15}}>{items.map(x=><button key={x.id} data-nav={x.id} onClick={()=>onAction('navigate',x.id)}>{x.label}</button>)}</div>
 }
 const root=createRoot(document.getElementById('app'))
 window.run=(os,width,height)=>root.render([0,1,2].map(v=><div key={v+os} style={{height,width,overflow:'hidden'}}><App variant={v} os={os} slot={Part}/></div>))
`
const bund=await build({stdin:{contents:entry,loader:'tsx',resolveDir:dir},outdir:'virtual',write:false,loader:{".webp":"dataurl"},bundle:true,jsx:'automatic'})
const js=bund.outputFiles.find(f=>f.path.endsWith('.js')).text
const css=bund.outputFiles.find(f=>f.path.endsWith('.css')).text
const browser=await chromium.launch({channel:'chrome',headless:true})
const page=await browser.newPage({offline:true,reducedMotion:'reduce'})
const errors=[]
page.on('pageerror',e=>errors.push(e.message))
page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
page.setDefaultTimeout(1600)
try{
await page.setContent(`<meta charset=utf-8><style>@font-face{font-family:Pretendard;src:url(data:font/woff2;base64,${font}) format('woff2');font-weight:100 900}body{margin:0;background:#A0AAB0}#app{display:flex;gap:8px}${css}.me-enter{padding:0;border:none;display:inline-flex;align-items:center;justify-content:center;width:34px;height:34px;border-radius:50%;background:color-mix(in srgb,currentColor 8%,transparent);color:inherit}</style><div id=app></div>`)
await page.addScriptTag({content:js})
for (const [os,width,height] of [['ios',390,778],['android',360,732],['small',320,610]]){
 await page.setViewportSize({width:width*3+16,height})
 await page.evaluate(args=>window.run(...args),[os,width,height])
 await page.locator('.xp-app').first().waitFor()
 await page.evaluate(()=>document.fonts.ready)
 await page.waitForTimeout(150)
 assert.equal(await page.locator('[data-account=my]').count(),3)
 assert.equal(await page.locator('[data-my-record]').count(),3)
 const snap=async name=>{if(process.argv.includes('--shots'))await page.screenshot({path:join(dir,os+name+'.png')})}
 if(os==='ios'&&process.argv.includes('--qa')){await page.screenshot({path:join(dir,'qa390.png')});break}
 await snap('home')
 const cards=page.locator('.xp-app')
 const click=async selector=>{for(const card of await cards.all())await card.locator(selector).click()}

 const measure=async()=>assert.deepEqual(await page.locator('.xp-body').evaluateAll(arr=>arr.map(el=>el.scrollWidth-el.clientWidth)),[0,0,0])
 await measure()
 await click('[data-qa=start]')
 await snap('detail')
 await click('[data-qa=back]')
 await click('[data-my-record]')
 await click('[data-qa=split]')
 await snap('adjust')
 await click('[data-qa=confirm]')
 await snap('done')
 await click('[data-qa=undo]')
 await click('[data-qa=restore]')
 const {verify}=await import('./flows.mjs')
 for(let v=0;v<3;v++)await verify(cards.nth(v),v)
 await measure()
}
assert.deepEqual(errors,[])
const {tsImport}=await import('tsx/esm/api')
const {shares,settle,sample}=await tsImport('./math.ts',import.meta.url)
for(let i=1;i<16;i++){
 const who=[0,1,2,3].filter(k=>i&(1<<k))
 for(let by=0;by<4;by++)for(const value of [1,2,3,4,9,37,100,5141,999999999]){
  const row={by,who,value}
  const n=shares(row)
  assert.deepEqual(n,shares({...row,who:who.slice().reverse()}))
  assert.equal(n.reduce((a,b)=>a+b.value,0),value)
  const {balance,tx}=settle([...sample,row])
  for(const {from,to,value} of tx){
   assert.ok(Number.isInteger(value)&&value>0)
   balance[from]+=value
   balance[to]-=value
  }
  assert.deepEqual(balance,[0,0,0,0])
 }
}
console.log('split OK · 540 amount / participant combinations')
}finally{await browser.close()}
