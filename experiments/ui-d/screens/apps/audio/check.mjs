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
  if(family==='button')return <button className="au-cta" data-btn disabled={disabled} onClick={()=>onAction("activate")}>{label}</button>
  if(family==='dialog')return <div style={{position:'absolute',zIndex:100,inset:0,background:'#0007',display:'grid',placeItems:'center'}}><div style={{padding:20,background:'var(--ui-bg)'}}>{label}<button className="au-cta" data-confirm onClick={()=>onAction("confirm")}>확정</button><button className="au-cta" data-cancel onClick={()=>onAction('cancel')}>취소</button></div></div>
  if(family==='table')return <div>{rows.map(x=><button key={x.id} data-row={x.id} aria-pressed={x.id===value} style={{padding:10,color:x.id===value?'var(--ui-accent)':'inherit'}} onClick={()=>onAction('select',x.id)}>{x.cells.join(' / ')}</button>)}</div>
  return <div style={{display:'flex',gap:15}}>{items.map(x=><button key={x.id} data-nav={x.id} onClick={()=>onAction('navigate',x.id)}>{x.label}</button>)}</div>
 }
 const root=createRoot(document.getElementById('app'))
 window.run=(os,width,height)=>root.render([0,1,2].map(v=><div key={v+os} style={{height,width,overflow:'hidden'}}><App variant={v} os={os} slot={Part}/></div>))
`
const bund=await build({stdin:{contents:entry,loader:'tsx',resolveDir:dir},outdir:'virtual',write:false,bundle:true,jsx:'automatic'})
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
 await page.locator('.au-app').first().waitFor()
 await page.evaluate(()=>document.fonts.ready)
 await page.waitForTimeout(150)
 assert.equal(await page.locator('[data-account=my]').count(),3)
 assert.equal(await page.locator('[data-my-record]').count(),3)
 const snap=async name=>{if(process.argv.includes('--shots'))await page.screenshot({path:join(dir,os+name+'.png')})}
 if(os==='ios'&&process.argv.includes('--qa')){await page.screenshot({path:join(dir,'qa390.png')});break}
 await snap('home')
 const cards=page.locator('.au-app')
 const click=async selector=>{for(const card of await cards.all())await card.locator(selector).click()}
 const measure=async()=>console.log(os,await page.locator('.au-app :is(.au-scroll,.au-layer):not([inert])').evaluateAll(arr=>arr.map(el=>[el.scrollWidth-el.clientWidth,el.scrollHeight-el.clientHeight])))
 await measure()

 await click('[data-qa=start]')
 await snap('detail')
 await measure()
 await click('[data-qa=trim]')
 await snap('adjust')
 await measure()
 for(const card of await cards.all()){
   await card.locator('input[type=range]').first().press('ArrowRight')
   await card.locator('input[type=range]').last().press('ArrowLeft')
   const name=card.locator('.au-label input')
   await name.fill('')
   assert.equal(await card.locator('[data-btn]').isDisabled(),true)
   await name.fill('조용한 해변에서 녹음한 굉장히 긴 이름의 현장 소리 보호 테스트')
   await card.locator('.au-preview').click()
   await card.locator('.au-preview').click()
 }
 await click('[data-btn]')
 await snap('done')
 assert.equal(await page.locator('.au-saved').count(),3)
 await click('.au-layer .au-track:first-of-type')
 await click('.au-layer .au-track:first-of-type')
 await click('[data-qa=back]')
 await click('[data-qa=start]')
 await click('[data-qa=back]')
 await click('[data-confirm]')
 assert.equal(await page.locator('.au-layer').count(),0)
}
assert.deepEqual(errors,[])
console.log('audio OK')
}finally{await browser.close()}
