// Offline Chrome, no AI credits. Add --archive to verify the four locally
// saved direct responses, if present. No original output is modified.
import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {chromium} from 'playwright'
import {mkdtempSync,readFileSync,unlinkSync,rmdirSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'

const archive=process.argv.includes('--archive')
const fixture='<!doctype html><html lang="ko"><body><div style="height:32px"></div><h1 style="font-size:25px;color:#1b386b">첫 모임</h1><button id="join">입장 <span>오늘</span></button><div id="status"></div><script>document.getElementById("join").onclick=()=>document.getElementById("status").textContent="참가했어요";document.getElementById("status").textContent="준비";</script></body></html>'
const host='http://127.0.0.1:19127/'
const entry=[
 "import {createRoot} from 'react-dom/client'",
 "import {useState} from 'react'",
 "import {Frame,validEdit,downloadHome} from './src/direct/Frame'",
 'window.show=(html,active=true)=>root.render(<Show key={++seq} html={html} active={active}/>)',
 "let seq=0;const root=createRoot(document.querySelector('#root'))",
 'function Show({html,active}){',
 'const [edits,set]=useState([]),[pick,select]=useState(null),[inspect,toggle]=useState(false)',
 'return <><Frame width={390} height={844} scale={0.75} title="Terra 01" active={active} html={html} edits={edits} onPick={inspect?select:undefined}/>',
 '<button id="inspect" onClick={()=>toggle(!inspect)}>toggle</button><div id="result">{pick?.text}</div>',
 '<button id="update" onClick={()=>set([...edits,{...pick,text:window.testText,color:"#255ab8",size:33}])}>update</button>',
 '<button id="undo" onClick={()=>set([])}>undo</button>',
 '<button id="export" onClick={()=>downloadHome(html,edits,"시안.html")}>download</button></>}',
 'window.validEdit=validEdit'
].join('\n')
const out=await build({stdin:{contents:entry,resolveDir:process.cwd(),loader:'tsx'},bundle:true,minify:true,jsx:'automatic',target:'chrome114',write:false,outfile:'tmp.js',define:{'process.env.NODE_ENV':'"production"'}})
const part=ext=>out.outputFiles.find(x=>x.path.endsWith(ext)).text
const shell='<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; script-src \'unsafe-inline\'; font-src data:; img-src data: blob:; connect-src \'self\'; media-src blob: data:"><style>'+part('.css')+'</style></head><body><div id="root"></div><script>'+part('.js').replaceAll('</script','<\\/script')+'</script></body></html>'
const browser=await chromium.launch({channel:'chrome'})
const tmp=mkdtempSync(join(tmpdir(),'uipick-frame-'))
const artifact=join(tmp,'시안.html')
try{
 const context=await browser.newContext({offline:true,serviceWorkers:'block',permissions:[],acceptDownloads:true})
 const unexpected=[]
 await context.route('**/*',route=>{
  const req=route.request()
  if(req.url()===host&&req.isNavigationRequest()&&!req.frame().parentFrame())return route.fulfill({body:shell,contentType:'text/html'})
  unexpected.push(req.resourceType())
  return route.abort()
 })
 const page=await context.newPage()
 page.setDefaultTimeout(4000)
 const errors=[]
 page.on('pageerror',err=>errors.push(err.message))
 await page.goto(host)
 const render=async (html,active=true)=>{
  await page.evaluate(([h,a])=>window.show(h,a),[html,active])
  await page.locator('iframe').waitFor()
  const f=page.frameLocator('iframe')
  await f.locator('body').waitFor({state:'attached'})
  await page.waitForTimeout(160)
  return f
 }
 const allowed=await page.evaluate(()=>{
  const v={text:"편집",color:"#123456",size:16,id:"1.0"}
  return [v,{...v,id:"#root"},{...v,text:"a".repeat(501)},{...v,size:108},{...v,color:"white"},{...v,id:4},undefined].map(window.validEdit)
 })
 assert.deepEqual(allowed,[true,false,false,false,false,false,false])
 const f=await render(fixture)
 // Playwright does not map locator.click() across a transformed frame.
 const clickInside=async selector=>{
  const hostBox=await page.locator('iframe').boundingBox()
  const {x,y}=await f.locator(selector).evaluate(el=>{
   const b=el.getBoundingClientRect()
   return {x:b.left+b.width/2,y:b.top+b.height/2}
  })
  await page.mouse.click(hostBox.x+x*0.75,hostBox.y+y*0.75)
 }
 assert.equal(await f.locator('#status').textContent(),'준비')
 assert.equal(await page.locator('iframe').getAttribute('title'),'Terra 01')
 assert.deepEqual(await f.locator('body').evaluate(()=>[innerWidth,innerHeight]),[390,844])
 assert.equal(await f.locator('body').evaluate(()=>self.origin),'null')
 assert.equal(await page.locator('iframe').getAttribute('sandbox'),'allow-scripts')
 assert.equal(await page.locator('iframe').evaluate(el=>el.contentDocument),null)
 assert.deepEqual(await f.locator('body').evaluate(()=>['camera','microphone','geolocation','payment','display-capture'].filter(x=>document.featurePolicy?.allowsFeature(x))),[])
 assert.deepEqual(await f.locator('body').evaluate(()=>({rtc:typeof window.RTCPeerConnection,storage:(()=>{try{localStorage.getItem('x');return true}catch{return false}})()})),{rtc:'undefined',storage:false})
 await clickInside('#join')
 assert.equal(await f.locator('#status').textContent(),'참가했어요')
 await page.locator('#inspect').click()
 await clickInside('h1')
 await page.locator('#result').getByText('첫 모임').waitFor()
 const literal='수정한 글자 & <strong>제목</strong>'
 await page.evaluate(text=>window.testText=text,literal)
 await page.locator('#update').click()
 await f.getByText(literal).waitFor()
 assert.equal(await f.locator('strong').count(),0)
 assert.equal(await f.locator('h1').evaluate(n=>getComputedStyle(n).color),'rgb(37, 90, 184)')
 assert.equal(await f.locator('h1').evaluate(n=>getComputedStyle(n).fontSize),'33px')
 await page.locator('#undo').click()
 await f.getByText('첫 모임').waitFor()
 assert.equal(await f.locator('h1').evaluate(n=>getComputedStyle(n).fontSize),'25px')
 await clickInside('#join span')
 await page.locator('#result').getByText('오늘').waitFor()
 await page.locator('#update').click()
 await f.getByText(literal).waitFor()
 const [outFile]=await Promise.all([page.waitForEvent('download'),page.locator('#export').click()])
 assert.equal(outFile.suggestedFilename(),'시안.html')
 await outFile.saveAs(artifact)
 const raw=readFileSync(artifact,'utf8')
 assert(!raw.includes('<strong>제목</strong>'))
 const standalone=await context.newPage()
 await standalone.setViewportSize({width:390,height:844})
 standalone.setDefaultTimeout(4000)
 const testURL=pathToFileURL(artifact).href
 await standalone.route(testURL,route=>route.continue())
 await standalone.goto(testURL)
 const child=standalone.frameLocator('iframe')
 await child.getByText(literal).waitFor()
 assert.deepEqual(await child.locator('body').evaluate(()=>[innerWidth,innerHeight]),[390,844])
 assert.equal(await child.locator('#status').textContent(),'준비')
 assert.equal(await child.locator('body').evaluate(()=>self.origin),'null')
 await child.locator('#join').click()
 assert.equal(await child.locator('#status').textContent(),'참가했어요')
 await standalone.close()
 // A generated layout may reference a remote image or an external link.
 // Neither may contact a server or navigate the user's app.
 const restricted=await render('<html><body><img src="/omitted.png"><a href="/omitted">더보기</a><form action="/omitted"><button>제출</button></form></body></html>')
 await clickInside('a')
 await clickInside('button')
 assert.equal(await restricted.locator('body').evaluate(()=>location.href),'about:srcdoc')
 assert.equal(await restricted.locator('img').evaluate(el=>el.naturalWidth),0)
 assert.equal(page.url(),host)
 await render(fixture,false)
 assert(await page.locator('.direct-frame').evaluate(e=>e.inert&&getComputedStyle(e).pointerEvents==='none'))
 if(archive){
  // Historical files remain readable. Only new requests are restricted to Terra.
  for(const name of ['luna','terra','sol','astra']){
   const html=readFileSync('.local/cam-direct/'+name+'.html','utf8')
   const view=await render(html)
   const stats=await view.locator('body').evaluate(body=>({width:innerWidth,height:innerHeight,overflow:document.documentElement.scrollWidth-innerWidth,length:body.innerText.trim().length,controls:body.querySelectorAll('button').length}))
   console.log(name,stats)
   assert(stats.width===390&&stats.height===844&&stats.overflow<=1&&stats.controls>0&&stats.length>80)
  }
 }
 assert.deepEqual(errors,[])
 assert.deepEqual(unexpected,[])
 console.log('PASS isolated direct frames, editing, undo, sandboxed HTML download and inert previews')
}finally{
 await browser.close()
 try{unlinkSync(artifact)}catch(e){if(e.code!=='ENOENT')throw e}
 rmdirSync(tmp)
}
