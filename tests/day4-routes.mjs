import {build} from 'esbuild'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'

// Test the actual route editor against a local two-surface project. No server or API.
const result=await build({
 stdin:{resolveDir:process.cwd(),loader:'tsx',contents:`
  import {createRoot} from 'react-dom/client'
  import {useState} from 'react'
  import {makeProject} from './src/data'
  import {startDesign,normalizeProject} from './src/project/model'
  import {generateFlow} from './src/screens/flow'
  import {Board} from './src/screens/Board'
  import {Routes} from './src/routes/Routes'
  import './src/base.css'
  import './src/web/web.css'
  function App(){
   const [p,set]=useState(()=>startDesign(generateFlow(makeProject('반려동물 미용실 예약 앱')),'both'))
   const [done,finish]=useState('')
   if(done==='board')return <Board p={p} update={x=>set(normalizeProject(x))} reveal={()=>{}}/>
   return done?<><output>{done}</output><button onClick={()=>finish('board')}>화면 순서</button></>:<Routes p={p} commit={x=>set(normalizeProject(x))}
    close={()=>finish('closed')} edit={(area,id)=>finish(area+':'+id)}/>
  }
  createRoot(document.querySelector('#root')).render(<App/>)
 `},
 bundle:true,minify:true,write:false,outfile:'routes.js',target:'chrome114',format:'iife',
 jsx:'automatic',define:{'process.env.NODE_ENV':'"production"'},loader:{'.woff2':'dataurl','.webp':'dataurl'}
})
const browser=await chromium.launch({channel:'chrome'})
const errors=[]
try{
 for(const mobile of [false,true]){
  const page=await browser.newPage({offline:true,isMobile:mobile,hasTouch:mobile,
   viewport:mobile?{width:390,height:844}:{width:1360,height:860}})
  page.on('pageerror',e=>errors.push(e.message))
  page.setDefaultTimeout(4300)
  const q=s=>page.locator(s).first()
  await page.route('**/*',route=>route.fulfill({status:200,contentType:'text/html',
   body:'<meta name="viewport" content="width=device-width, initial-scale=1"><div id="root"></div>'}))
  await page.goto('https://ui-pick.test/')
  await page.addStyleTag({content:result.outputFiles.find(x=>x.path.endsWith('.css')).text})
  await page.addScriptTag({content:result.outputFiles.find(x=>x.path.endsWith('.js')).text})
  assert.deepEqual(errors,[])
  await q('.rm-lines>path').waitFor({state:'attached'}).catch(async e=>{
   console.error(errors,(await page.locator('body').innerText()).slice(0,320))
   throw e
  })
  const width=await q('.rm-shell').evaluate(x=>x.scrollWidth-x.clientWidth)
  assert.equal(width,0)
  if(process.env.UI_PICK_ROUTE_SHOTS)await page.screenshot({path:process.env.UI_PICK_ROUTE_SHOTS+(mobile?'mobile':'desktop')+'.png'})
  const to=q('.rm-edge select')
  assert.equal(await to.inputValue(),'app-onboard')
  await to.selectOption('app-login')
  assert.equal(await to.inputValue(),'app-login')
  if(!mobile){
   await q('.rm-arrow').dragTo(q('[data-route-node="app-onboard"]'))
   assert.equal(await to.inputValue(),'app-onboard')
  }
  await to.selectOption('external')
  assert.equal(await to.inputValue(),'external')
  await to.selectOption('app-onboard')
  await page.getByLabel('정상 종료',{exact:true}).check()
  await page.getByLabel('로그인 필요',{exact:true}).check()
  await page.getByLabel('로그인 상태').selectOption('out')
  assert.equal(await page.locator('[data-route-node="app-splash"]').count(),0)
  await page.getByLabel('로그인 상태').selectOption('in')
  await page.getByLabel('이용자 역할').selectOption('admin')
  assert.equal(await q('.rm-card').getAttribute('data-route-node'),'manage')
  await page.getByLabel('이용자 역할').selectOption('a')
  await q('.rm-issues').click()
  await q('.rm-problem').click()
  await page.getByRole('button',{name:'웹',exact:true}).click()
  assert.equal(await page.locator('.rm-site').count(),2)
  if(process.env.UI_PICK_ROUTE_SHOTS)await page.screenshot({path:process.env.UI_PICK_ROUTE_SHOTS+(mobile?'web-mobile':'web-desktop')+'.png'})
  await to.selectOption('external')
  assert.equal(await to.inputValue(),'external')
  await q('.rm-thumb').click()
  assert.match(await q('output').textContent(),/^web:/)
  await page.getByRole('button',{name:'화면 순서'}).click()
  await q('[data-page="app-onboard"] .fl-copy').click()
  const cards=page.locator('.fl-card')
  const duplicate=await cards.nth(2).getAttribute('data-page')
  assert.notEqual(duplicate,'app-onboard')
  await cards.nth(2).locator('.fl-copy').press('Alt+ArrowRight')
  assert.equal(await cards.nth(3).getAttribute('data-page'),duplicate)
  await cards.nth(3).locator('.fl-title button:last-child').click()
  await page.getByRole('button',{name:'취소',exact:true}).click()
  assert.equal(await cards.nth(3).getAttribute('data-page'),duplicate)
  assert.deepEqual(errors,[])
  await page.close()
  console.log('PASS · route diagnostics, roles, editing, '+(mobile?'mobile':'desktop drag'))
 }
}finally{await browser.close()}
