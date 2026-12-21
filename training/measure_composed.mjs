/**
 * Offline typography replay. stdin is one array of private study pages.
 * Each page contains just its block metadata. Emit geometry, never strings.
 * Render CanvasLayer itself so icon slots, word breaks and the actual Copy
 * fitting loop are exercised. Images are excluded. No HTML or code in stdin.
 */
import {build} from 'esbuild'
import {chromium} from 'playwright'
import {readFileSync} from 'node:fs'

const input = JSON.parse(readFileSync(0,'utf8'))
if (!Array.isArray(input) || !input.length || input.some(page =>
  !Array.isArray(page) || page.length>64 || page.some(b =>
    typeof b.label!=='string'||b.plane.artwork||b.plane.photo||typeof b.plane.size!=='number'
  ))) throw Error('Need archived typography only')
const result = await build({
  stdin: {contents: [
    "import {createRoot} from 'react-dom/client'",
    "import {flushSync} from 'react-dom'",
    "import {legibility} from './src/composed/CanvasFit'",
    "import {CanvasLayer,layerStyle} from './src/composed/Canvas'",
    "const root=createRoot(document.body.appendChild(document.createElement('div')))",
    "window.replay=function(pages,width) {",
    " const main=pages.map((blocks,k)=>{",
    " const els=blocks.map((block,i)=>({id:String(i),label:block.label,style:{},block}))",
    " const hints=legibility(els,'#ffffff')",
    " return <section key={k} style={{containerType:'inline-size',position:'relative',width,height:1800}}>",
    " {els.map((el,i)=>{const p=el.block.plane",
    " return p.size>0?<article key={i} data-i={i} style={{...hints.get(el.id),...layerStyle(p)}}>",
    " <CanvasLayer flat el={el} layer={p} live={false} move={el.block.items.length?()=>{}:undefined}/>",
    " </article>:null})}</section>})",
    " flushSync(()=>root.render(<>{main}</>))",
    "}",
    "window.clearStudy=()=>flushSync(()=>root.render(null))"
  ].join('\n'),resolveDir:process.cwd(),loader:'tsx'},
  define:{'process.env.NODE_ENV':'"production"'},jsx:'automatic',bundle:true,write:false,format:'iife',
  loader:{'.css':'empty','.webp':'empty','.png':'empty','.jpg':'empty','.svg':'empty'}
})
const read=path=>readFileSync(new URL('../'+path,import.meta.url))
const font=read('node_modules/pretendard/dist/web/variable/woff2/PretendardVariable.woff2')
const css=read('src/composed/Canvas.css').toString()
if (/@import|url\s*\(/i.test(css))throw Error('Unexpected dependency')
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking','--disable-component-update','--disable-gpu','--no-first-run']})
try {
  const ctx=await browser.newContext({offline:true,serviceWorkers:'block',acceptDownloads:false,locale:'ko-KR',deviceScaleFactor:1})
  await ctx.route('**/*',route=>route.abort())
  await ctx.routeWebSocket('**/*',socket=>socket.close())
  const page=await ctx.newPage()
  await page.setContent("<!doctype html><html lang='ko'><meta http-equiv='Content-Security-Policy' content=\"default-src 'none';style-src 'unsafe-inline'\"><style>*{box-sizing:border-box}body{margin:0;visibility:hidden;font-family:Pretendard,'Malgun Gothic',system-ui,sans-serif;font-synthesis:none;-webkit-font-smoothing:antialiased}button{font:inherit;letter-spacing:inherit;color:inherit;border:0;background:none;padding:0}</style><body></body></html>")
  await page.evaluate(async({css,data})=>{
    const face=new FontFace('Pretendard',Uint8Array.from(atob(data),c=>c.charCodeAt(0)).buffer,{weight:'100 900'})
    await face.load()
    document.fonts.add(face)
    const rules=document.createElement('style')
    rules.textContent=css
    document.head.appendChild(rules)
    await document.fonts.ready
    if(!document.fonts.check('500 15px Pretendard','한글'))throw Error('Font unavailable')
  },{css,data:font.toString('base64')})
  await page.evaluate(result.outputFiles[0].text)
  const measures=[]
  for(const width of [320,360,390]){
    const stats=[]
    for(let i=0;i<input.length;i+=8){
      const batch=await page.evaluate(async ({pages,width})=>{
        window.replay(pages,width)
        await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
        const output=Array.from(document.querySelectorAll('section'), section=>{
          const rc=section.getBoundingClientRect()
          const unit=360/width
          const rect=r=>[r.x-rc.x,r.y-rc.y,r.right-rc.x,r.bottom-rc.y].map(v=>+(v*unit).toFixed(3))
          return Array.from(section.querySelectorAll('article'),box=>{
            const copy=box.querySelector('.canvas-copy')
            const range=document.createRange()
            range.selectNodeContents(copy)
            const lines=Array.from(range.getClientRects()).filter(r=>r.width>0).map(rect)
            const size=parseFloat(getComputedStyle(copy).fontSize)
            const base=parseFloat(getComputedStyle(copy.parentElement).fontSize)
            const outside=copy.scrollHeight>copy.clientHeight||copy.scrollWidth>copy.clientWidth
            const glyph=copy.previousElementSibling
            return {i:+box.dataset.i,px:+(size*unit).toFixed(3),ratio:+(size/base).toFixed(4),box:rect(box.getBoundingClientRect()),lines,outside,
              icon:glyph&&glyph.tagName==='SPAN'?rect(glyph.getBoundingClientRect()):null}
          })
        })
        window.clearStudy()
        return output
      },{pages:input.slice(i,i+8),width})
      stats.push(...batch)
    }
    measures.push({width,stats})
  }
  process.stdout.write(JSON.stringify(measures))
} finally {
  await browser.close()
}
