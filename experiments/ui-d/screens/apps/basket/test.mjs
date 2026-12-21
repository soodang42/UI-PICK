import {build} from 'esbuild'
import {chromium} from 'playwright'
import {strict as assert} from 'node:assert'
import {fileURLToPath} from 'node:url'
import {readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {verify} from './flows.mjs'
const cwd=fileURLToPath(new URL('.',import.meta.url))
const src="import App from './index.tsx'; import {createRoot} from 'react-dom/client';for(const n of [0,1,2])createRoot(document.getElementById('v'+n)).render(<App variant={n} os='ios'/>);"
const result=await build({stdin:{contents:src,resolveDir:cwd,loader:'tsx'},outdir:'artifacts',write:false,bundle:true,jsx:'automatic',minify:true})
const contents=ext=>result.outputFiles.find(f=>f.path.endsWith(ext)).text+(ext==='.css'?'body .me-enter[data-account]{display:inline-flex;width:34px;height:34px;justify-content:center;align-items:center;border-radius:50%;background:color-mix(in srgb,currentColor 8%,transparent);flex:none}':'')
const font=readFileSync(resolve(cwd,'../../../../../node_modules/pretendard/dist/web/variable/woff2/PretendardVariable.woff2')).toString('base64')
const browser=await chromium.launch({channel:'chrome',args:['--disable-background-networking']})
try{
  await Promise.all([[390,784],[360,740],[320,640]].map(async ([w,h])=>{
    const ctx=await browser.newContext({viewport:{width:w*3,height:h},offline:true})
    const page=await ctx.newPage(),errors=[]
    page.setDefaultTimeout(2600)
    page.on('pageerror',e=>errors.push(e.message))
    await page.setContent('<html lang="ko"><style>@font-face{font-family:Pretendard;src:url(data:font/woff2;base64,'+font+') format("woff2");font-weight:100 900}body{margin:0;display:grid;grid-template-columns:1fr 1fr 1fr}body>div{min-width:0;height:100vh}'+contents('.css')+'</style><body><div id=v0></div><div id=v1></div><div id=v2></div><script>'+contents('.js')+'</script></body></html>')
    await page.waitForSelector('#v2>div')
    await page.evaluate(()=>document.fonts.ready)
    if(process.argv.includes('--capture')&&(w===390||process.argv.includes('--small')))await page.screenshot({path:resolve(cwd,'qa'+w+'.png')})
    const dims=await page.locator('body>div').evaluateAll(xs=>xs.map(e=>[...e.querySelectorAll('*')].filter(t=>t.scrollWidth>t.clientWidth+1&&t.clientWidth>0&&t instanceof HTMLElement).map(t=>t.className)))
    console.log(w,dims)
    assert.deepEqual(errors,[])
    for(let v=0;v<3;v++)await verify(page.locator('#v'+v),v)
    assert.deepEqual(errors,[])
    await ctx.close()
  }))
}finally{await browser.close()}
