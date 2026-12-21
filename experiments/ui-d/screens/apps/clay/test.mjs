import {build} from 'esbuild'
import {verify} from './flows.mjs'
import {chromium} from 'playwright'
import {strict as assert} from 'node:assert'
import {fileURLToPath} from 'node:url'
import {readFileSync} from 'node:fs'
import {resolve} from 'node:path'
const cwd=fileURLToPath(new URL('.',import.meta.url))
const src="import App from './index.tsx'; import {createRoot} from 'react-dom/client';for(const n of [0,1,2])createRoot(document.getElementById('v'+n)).render(<App variant={n} os='ios'/>);"
const result=await build({stdin:{contents:src,resolveDir:cwd,loader:'tsx'},outdir:'artifacts',write:false,bundle:true,jsx:'automatic',minify:true,loader:{'.webp':'dataurl'}})
const contents=ext=>result.outputFiles.find(f=>f.path.endsWith(ext)).text+(ext==='.css'?'body .me-enter[data-account]{display:inline-flex;width:34px;height:34px;justify-content:center;align-items:center;border-radius:50%;background:color-mix(in srgb,currentColor 8%,transparent);flex:none}':'')
const font=readFileSync(resolve(cwd,'../../../../../node_modules/pretendard/dist/web/variable/woff2/PretendardVariable.woff2')).toString('base64')
const browser=await chromium.launch({channel:'chrome',args:['--disable-background-networking']})
try{
  for(const [w,h] of [[390,784],[360,740],[320,640]]){
    const ctx=await browser.newContext({viewport:{width:w*3,height:h},offline:true})
    const page=await ctx.newPage(),errors=[]
    page.setDefaultTimeout(2500)
    page.on('pageerror',e=>errors.push(e.message))
    await page.setContent('<html lang="ko"><style>@font-face{font-family:Pretendard;src:url(data:font/woff2;base64,'+font+') format("woff2");font-weight:100 900}body{margin:0;display:grid;grid-template-columns:1fr 1fr 1fr}body>div{min-width:0;height:100vh}'+contents('.css')+'</style><body><div id=v0></div><div id=v1></div><div id=v2></div><script>'+contents('.js')+'</script></body></html>')
    await page.waitForSelector('.cl-photo')
    await page.evaluate(()=>document.fonts.ready)
    await page.waitForTimeout(250)
    if(process.argv.includes('--capture')&&(w===390||process.argv.includes('--small')))await page.screenshot({path:resolve(cwd,'qa'+w+'.png')})
    const dims=await page.locator('.cl-scroll').evaluateAll(xs=>xs.map(e=>[e.scrollWidth-e.clientWidth,e.scrollHeight-e.clientHeight]))
    console.log(w,dims)
    for(const n of [0,1,2])await verify(page.locator('#v'+n),n)
    assert.deepEqual(errors,[])
    await ctx.close()
  }
}finally{await browser.close()}
