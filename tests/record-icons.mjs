// node tests/record-icons.mjs. Synthetic designs only, offline Chrome, no device access.
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'
import { chromium } from 'playwright'

const root = fileURLToPath(new URL('../', import.meta.url))
const bundle = await build({
  absWorkingDir: root, bundle: true, write: false, format: 'iife', outfile: 'icons.js',
  jsx: 'automatic', define: { 'process.env.NODE_ENV': '"production"' },
  loader: { '.webp': 'empty' },
  stdin: { resolveDir: root, loader: 'jsx', contents: `
    import {useState} from 'react'
    import {createRoot} from 'react-dom/client'
    import {CanvasLayer} from './src/composed/Canvas'
    import {validPlane} from './src/composed/CanvasModel'
    import {AppNavigation} from './src/composed/AppNavigation'
    import {RibbonNav} from './src/composed/Ribbon'
    import {IconPicker} from './src/composed/IconPicker'

    const recipe = {top:false,height:64,inset:0,bottom:0,radius:12,size:12,icon:21,gap:3,weight:600,
      ink:'#111111',selected:'#ffffff',fill:'#ffffff',stroke:'none',active:'#111111',
      positions:[0,120,240],widths:[120,120,120],lifts:[0,12,0],corners:[0,0,0],
      icons:[true,true,true],labels:[true,true,true],inline:[false,false,false],
      glyphs:['','M0 0L22 22L0 22Z','']}
    function Screen({base}) {
      const [icon,choose]=useState()
      const tabs=[['홈','home'],['녹음',base],['보관함','bookmark']].map(([label,icon])=>({label,target:label,icon}))
      const nav={tabs,current:'녹음',mode:'run',nav:'tabs',open:()=>{},tabIcons:icon?{녹음:icon}:undefined}
      const layer={x:10,y:40,w:290,h:54,fill:'#112244',end:'none',stroke:'none',radius:10,
        edge:0,icon:base,paths:[],color:'#ffffff',weight:700,align:'c',size:17}
      if(!validPlane(layer)||validPlane({...layer,icon:'unknown-key'}))throw Error('invalid symbol allowlist')
      return <section id={base}>
        <IconPicker label="녹음 기호" hint="녹음" base={base} value={icon} choose={choose}/>
        <CanvasLayer el={{label:'새 소리 녹음',style:{icon}}} layer={layer} live move={()=>{}}/>
        <AppNavigation {...nav} dock="split"/>
        <RibbonNav {...nav} recipe={recipe}/>
      </section>
    }
    createRoot(document.querySelector('main')).render(<><Screen base="mic"/><Screen base="camera"/></>)
  ` },
})

const browser = await chromium.launch({ channel: 'chrome', headless: true,
  args: ['--disable-background-networking','--disable-component-update','--disable-gpu','--host-resolver-rules=MAP * ~NOTFOUND'] })
try {
  const context = await browser.newContext({offline:true,serviceWorkers:'block',viewport:{width:360,height:820}})
  const errors = []
  await context.route('**/*', route => { errors.push('unexpected request'); return route.abort() })
  const page = await context.newPage()
  page.on('pageerror',error=>errors.push(error.message))
  await page.setContent('<!doctype html><html lang="ko"><head>' +
    '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'">' +
    '<style>body{margin:0}main{container-type:inline-size}section{position:relative}</style>' +
    '</head><body><main></main></body></html>')
  await page.addStyleTag({content:bundle.outputFiles.find(f=>f.path.endsWith('.css')).text})
  await page.evaluate(bundle.outputFiles.find(f=>f.path.endsWith('.js')).text)
  const check = async (screen,icon) => {
    const section=page.locator('#'+screen)
    await section.locator('summary [data-glyph="'+icon+'"]').waitFor({state:'attached',timeout:3000})
    const keys=await section.locator('.canvas-layer svg,nav [aria-label="녹음"] svg').evaluateAll(
      els=>els.map(svg=>svg.getBBox().width>8&&svg.getBBox().height>8?svg.dataset.glyph:'empty'))
    assert.deepEqual(keys,[icon,icon,icon])
  }
  await check('mic','mic')
  await check('camera','camera')
  for (const [screen,option,expected] of [
    ['mic','카메라','camera'],['camera','마이크','mic'],['mic','아이콘 자동 선택','mic'],['camera','아이콘 자동 선택','camera'],
  ]) {
    const section=page.locator('#'+screen)
    await section.locator('summary').click({timeout:3000})
    await section.getByRole('button',{name:option,exact:true}).click({timeout:3000})
    await check(screen,expected)
  }
  assert.deepEqual(errors,[])
  console.log('Recording glyphs passed for generated, saved, changed and reset buttons and tabs.')
} finally {
  await browser.close()
}
