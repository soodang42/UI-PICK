import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {chromium} from 'playwright'

// Exercise the real app and web renderers with a synthetic, locally-created
// drawing. No network, stored accounts, model call or live project required.
const source=String.raw`
 import {createRoot} from 'react-dom/client'
 import {useState} from 'react'
 import './src/base.css'
 import './src/phone.css'
 import {makeProject} from './src/data'
 import {startDesign} from './src/project/model'
 import {buildComposition} from './src/composed/generate'
 import {validDesign} from './src/composed/schema'
 import {Phone} from './src/Phone'
 import Website from './src/web/Website'
 import {BlockControls} from './src/composed/BlockControls'
 const frame={height:48,top:false,inset:0,bottom:2,radius:12,fill:'none',stroke:'none',active:'#123456',
 ink:'#000000',selected:'#ffffff',size:13,icon:22,gap:3,weight:500,positions:[0,170],widths:[160,190],
 lifts:[0,4],corners:[3,6],icons:[true,false],labels:[true,true],inline:[true,false]}
 const plane={x:11,y:10,w:173,h:90,radius:0,fill:'none',end:'none',stroke:'none',edge:0,
 color:'#000000',size:0,weight:600,align:'c',icon:'',paths:[]}
 const scene=(label,p,route)=>({kind:route?'button':'text',label,items:route?[route]:[],span:'full',plane:{...plane,...p}})
 const title='홈'
 const target='상세'
 const pages=[{name:title,blocks:[
   scene('벡터',{paths:['#123456:#789ABC|#123456|.5|M2 4Q22 90 172 66Z']}),
   scene('긴 이름도 읽을 수 있는지 확인합니다',{y:125,h:34,size:26,icon:'camera',fill:'#dbeefa'},target),
   scene('정보',{x:230,w:100,y:130,h:35,size:16,icon:'chart'}),
   scene('하단 링크',{x:36,w:288,y:670,h:50,size:20,fill:'#1a2299',color:'#ffffff',radius:14},target),
   scene('겹쳐진 장식',{x:138,w:84,y:670,h:40,paths:['none|#ffffff|1|M20 5H64']})
 ]},{name:target,blocks:[{kind:'button',label:'돌아가기',span:'full',items:[title]}]}]
 const design={name:'검증',variants:[{title:'정밀',reason:'검증',bg:'#ffffff',ink:'#000000',accent:'#123456',round:7,
 font:'sans',nav:'bar',canvas:{height:740,nav:frame},pages}]}
 if(!validDesign(design,undefined,1))throw Error('data')
 const outline={name:design.name,bindings:'상태',directions:['1','2','3'],
 tabs:[{target:title,label:title,icon:'home'},{target,label:target,icon:'list'}],screens:pages.map(p=>({name:p.name,goal:p.name}))}
 const p=buildComposition(startDesign(makeProject('동작 확인'),'both'),{design,outline,index:0,origin:'ai',prompt:'동작 확인'})
 function App(){
  const [at,goto]=useState('home')
  const [item,change]=useState(p.screens[0].elements[0])
  const [action,modify]=useState(p.screens[0].elements[1])
  const [web,visit]=useState(p.web.pages[0].id)
  const screen=p.screens.find(s=>s.id===at)
  const copy={...screen,elements:screen.elements.map((e,i)=>i===2?{...e,label:'편집됨',style:{x:10,y:12,color:'#115566',width:88}}:e)}
  return <><div style={{position:'absolute',top:1100,width:300}}>
   <BlockControls el={item} web change={change}/>
   <BlockControls el={action} change={modify}/>
   <output>{JSON.stringify([item,action])}</output>
  </div><Phone p={p} mode="run" screen={screen} onPage={goto}/><Phone p={p} screen={copy} mode="edit"/>
  <Website p={p} web={p.web} page={p.web.pages.find(s=>s.id===web)} running navigate={visit} inspect={()=>{}} insert={()=>{}}/></>
 }
 createRoot(document.getElementById('root')).render(<App/>)
`
const app=await build({stdin:{contents:source,loader:'tsx',resolveDir:process.cwd()},bundle:true,write:false,
 target:'chrome114',outfile:'bundle.js',jsx:'automatic',loader:{'.webp':'empty','.woff2':'dataurl'}})
const bundle=ext=>app.outputFiles.find(f=>f.path.endsWith(ext)).text
const b=await chromium.launch({channel:'chrome'})
try{
 const p=await b.newPage({viewport:{width:1330,height:880},reducedMotion:'reduce'})
 p.setDefaultTimeout(4500)
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 const origin='http://127.0.0.1:19130/'
 await p.route('**/*',r=>r.request().url()===origin?r.fulfill({contentType:'text/html',body:'<!doctype html><html lang="ko"><body><div id="root"></div></body></html>'}):r.abort())
 await p.goto(origin)
 await p.addStyleTag({content:bundle('.css')+' #root{display:flex;gap:14px} .wb-site{width:500px}'})
 await p.addScriptTag({content:bundle('.js')})
 await p.locator('.ph-run .canvas-ink').first().waitFor().catch(e=>{console.log(errors);throw e})
 await p.evaluate(()=>document.fonts.ready)
 const run=p.locator('.ph-run')
 const normal=run.locator('.ph-scroll')
 const edit=p.locator('.ph-edit .ph-scroll')
 const web=p.locator('.wb-site .co-page')
 for(const area of [normal,edit,web]){
  assert.equal(await area.locator('[data-plane]').count(),5)
  const rect=await area.boundingBox(),first=await area.locator('[data-plane]').first().boundingBox()
  assert.ok(Math.abs((first.x-rect.x)/rect.width*360-11)<.2)
  assert.ok(Math.abs((first.y-rect.y)/rect.width*360-10)<.2)
  assert.ok(Math.abs(first.width/rect.width*360-173)<.2)
  assert.equal(await area.locator('.canvas-ink linearGradient').count(),1)
  const flaws=await area.locator('.canvas-copy').evaluateAll(nodes=>nodes.map(el=>[el.scrollHeight-el.clientHeight,el.scrollWidth-el.clientWidth]))
  assert.ok(flaws.every(([h,w])=>h<=1&&w<=1),JSON.stringify(flaws))
 }
 const info=edit.locator('[data-plane]').nth(2)
 assert.equal(await info.locator('.canvas-copy').textContent(),'편집됨')
 assert.equal(await info.locator('.canvas-copy').evaluate(el=>getComputedStyle(el).color),'rgb(17, 85, 102)')
 const adjacent=await normal.locator('[data-plane]').nth(2).boundingBox()
 const edited=await info.boundingBox(),container=await edit.boundingBox()
 const sourceBox=await normal.boundingBox()
 assert.ok(Math.abs(edited.y-adjacent.y-12)<.2&&Math.abs(edited.x-container.x-(adjacent.x-sourceBox.x)-10-adjacent.width*.06)<.2)
 assert.equal(await run.locator('.uip-ribbon').count(),1)
 await normal.getByRole('button',{name:'하단 링크'}).click()
 await run.getByRole('button',{name:'돌아가기'}).waitFor()
 await run.locator('.uip-ribbon').getByRole('button',{name:'홈'}).click()
 await normal.locator('[data-plane]').first().waitFor()
 await web.getByRole('button',{name:'하단 링크'}).click()
 await web.getByRole('button',{name:'돌아가기'}).waitFor()
 const controls=p.locator('.co-plane-ctrl')
 assert.equal(await controls.count(),2)
 assert.equal(await controls.locator('.co-ctrl-span').count(),0)
 assert.equal(await controls.getByText('버튼 모양').count(),0)
 await controls.first().getByText('이미지로 바꾸기').click()
 const options=controls.first().locator('.plate-list button')
 assert.equal(await options.count(),34)
 await controls.first().getByRole('button',{name:'별밤'}).click()
 await controls.first().getByLabel('아래쪽 어둡게').fill('72')
 const [photoItem]=JSON.parse(await p.locator('output').textContent())
 assert.equal(photoItem.block.plane.photo,'daily9')
 assert.deepEqual(photoItem.block.plane.shade,[0,72])
 await controls.first().getByRole('button',{name:'그림으로 복원'}).click()
 const [restored]=JSON.parse(await p.locator('output').textContent())
 assert.equal(restored.block.plane.photo,undefined)
 assert.deepEqual(restored.block.plane.paths,photoItem.block.plane.paths)
 await controls.first().getByText('그림과 테두리 색상').click()
 await controls.first().getByLabel('1번 채움 끝색').fill('#fa7185')
 await controls.first().getByLabel('레이어 너비 (%)').fill('130')
 await controls.last().getByLabel('요소 문구').fill('새 동작')
 await controls.last().getByLabel('레이어 아이콘').selectOption('edit')
 const [item,action]=JSON.parse(await p.locator('output').textContent())
 assert.equal(item.style.width,130)
 assert.equal(item.block.plane.paths[0],'#123456:#fa7185|#123456|.5|M2 4Q22 90 172 66Z')
 assert.equal(action.label,'새 동작')
 assert.equal(action.style.icon,'edit')
 assert.equal(action.block.items[0],'상세')
 assert.deepEqual(errors,[])
 console.log('PASS · free coordinates, multiple sizes, text fitting, decoration hit-testing, edit overrides, phone & web links')
}finally{await b.close()}
