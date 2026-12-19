import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {chromium} from 'playwright'

const source=`
import {useState} from 'react'
import {createRoot} from 'react-dom/client'
import './src/composed/free.css'
import './src/composed/instruments.css'
import {FormField,isRating} from './src/composed/FormField'
function Field({label,kind='input',unit='',keyName,initial='',role='',max=5,step=.5}){
 const [value,set]=useState(initial)
 const attrs=new Map([['key',keyName],['role',role],['max',String(max)]])
 const rating=isRating({title:label,attrs})
 return <div className={'free-node free-'+kind} style={{flexGrow:1}} data-state={value}>
  <FormField label={label} attrs={attrs} kind={rating?'rating':kind} value={value} min={0} max={max} step={step}
   live unit={unit} update={set}/>
 </div>
}
function App(){
 return <section className="free-space">
  <Field label="작품 제목" keyName="title"/>
  <Field label="작가" keyName="author"/>
  <Field label="오래 남은 장면" keyName="sceneNote"/>
  <div className="free-row">
   <Field label="별점" keyName="rating" kind="step" unit="점"/>
   <Field label="읽은 날짜" keyName="day" kind="date" initial="2026-03-03"/>
  </div>
  <Field label="검색어" keyName="searchQuery"/>
  <div className="free-row">
   <Field label="높이" keyName="height" unit="cm"/>
   <Field label="시각" keyName="time" kind="time" initial="12:34"/>
  </div>
  <Field label="몰입" keyName="userRating" kind="step" max={10} step={1}/>
  <Field label="별점" keyName="rating" max={100}/>
  <Field label="문장" keyName="sample" role="memo"/>
 </section>
}
createRoot(document.getElementById('app')).render(<App/>)
`
const built=await build({stdin:{contents:source,resolveDir:process.cwd(),loader:'tsx'},write:false,jsx:'automatic',bundle:true,minify:true,outfile:'fields.js'})
const browser=await chromium.launch({channel:'chrome'})
try{
 for(const width of [320,450,1024]){
  const page=await browser.newPage({viewport:{width,height:1080},reducedMotion:'reduce'})
  await page.route('**/*',r=>r.abort())
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.setDefaultTimeout(3500)
  const colors=width===450?'background:#19191d;color:#f4f0ea;--co-accent:#e56a50':'background:#f6f3ec;color:#252521;--co-accent:#315fe8'
  await page.setContent('<style>body{margin:0;padding:20px;'+colors+';font:15px sans-serif}*{box-sizing:border-box}</style><div id="app"></div>')
  await page.addStyleTag({content:built.outputFiles.find(file=>file.path.endsWith('.css')).text})
  await page.addScriptTag({content:built.outputFiles.find(file=>file.path.endsWith('.js')).text})
  const label=name=>page.getByLabel(name,{exact:true})
  const rate=page.getByRole('slider',{name:'별점'}),ten=page.getByRole('slider',{name:'몰입'})
  const score=()=>rate.getAttribute('aria-valuenow')
  assert.equal(await label('작품 제목').getAttribute('type'),'text')
  assert.equal(await page.locator('textarea').count(),2)
  assert.equal(await page.locator('input[aria-label=별점]').count(),1)
  const bounds=await rate.boundingBox()
  const clickAt=n=>rate.click({position:{x:bounds.width*n/5,y:bounds.height/2}})
  await clickAt(3.25)
  assert.equal(await score(),'3.5')
  await clickAt(3.75)
  assert.equal(await score(),'4')
  await rate.press('ArrowRight')
  assert.equal(await score(),'4.5')
  await rate.press('Home')
  assert.equal(await score(),'0')
  await rate.press('End')
  await rate.press('ArrowLeft')
  assert.equal(await score(),'4.5')
  if(process.env.FORM_FIELD_PREVIEW)console.log('image:'+(await page.screenshot({clip:{x:0,y:0,width,height:640}})).toString('base64'))
  await label('별점 초기화').click()
  assert.equal(await score(),'0')
  await ten.press('End')
  assert.equal(await ten.getAttribute('aria-valuenow'),'10')
  await label('오래 남은 장면').fill('처음 줄\n다음 줄')
  assert.equal(await label('오래 남은 장면').inputValue(),'처음 줄\n다음 줄')
  await label('높이').fill('12.5')
  await label('읽은 날짜').fill('2026-04-05')
  await label('시각').fill('22:58')
  assert.equal(await page.locator('.free-date').getAttribute('data-state'),'2026-04-05')
  assert.equal(await page.locator('.free-time').getAttribute('data-state'),'22:58')
  assert.ok(await page.locator('.free-space').evaluate(e=>e.scrollWidth<=e.clientWidth+1))
  assert.deepEqual(errors,[])
  await page.close()
  console.log(width,'px title, multiline, native date/time and half-star rating OK')
 }
}finally{await browser.close()}
