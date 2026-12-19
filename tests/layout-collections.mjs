import {build} from 'esbuild'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'

// Mount two independently routed layouts against one project. No HTTP or provider.
const source=`
import {useState} from 'react'
import {createRoot} from 'react-dom/client'
import {FreeLayout} from './src/composed/FreeLayout'
const edit=[
 '0|input|기록명|key=name','0|input|값|key=x unit=m','0|switch|추가|key=enabled',
 '0|col||when=enabled:1','1|input|비고|key=note',
 '0|derive|두 배|key=twice fields=x,2 op=mul unit=m',
 '0|stage|장면|h=110','1|mark||shape=circle x=x y=55 r=10 fill=#1177FF',
 '0|save|저장|key=notes fields=name,twice,note required=name,note,twice mode=update',
 '0|reset|새로 쓰기|','0|button|보기|target=내 기록'
]
const history=[
 '0|read|개수|key=notes unit=건','0|read|최근|key=twice log=notes',
 '0|derive||key=total log=notes fields=twice op=add','0|read|총합|key=total',
 '0|calc|평균|log=notes fields=twice op=avg','0|plot|변화|log=notes fields=twice',
 '0|log|기록장|key=notes','0|button|돌아가기|target=편집'
]
function App(){
 const [page,route]=useState('편집')
 return <FreeLayout key={page} library={[...edit,...history]} session="test" label={page} live navigate={route} items={page==='편집'?edit:history}/>
}
createRoot(document.body.appendChild(document.createElement('div'))).render(<App/>)
`
const out=await build({stdin:{contents:source,loader:'tsx',resolveDir:process.cwd()},bundle:true,minify:true,write:false,outfile:'test.js',jsx:'automatic',loader:{'.webp':'empty','.woff2':'empty'}})
const browser=await chromium.launch({channel:'chrome'})
try{
 for(const width of [320,1024]){
  const p=await browser.newPage({viewport:{width,height:900}})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.setDefaultTimeout(3000)
  await p.route('**/*',r=>r.abort())
  await p.setContent('<style>:root{--co-accent:#1466ef;--co-on:#fff} *{box-sizing:border-box}</style><body></body>')
  await p.addStyleTag({content:out.outputFiles.find(x=>x.path.endsWith('.css')).text})
  await p.addScriptTag({content:out.outputFiles.find(x=>x.path.endsWith('.js')).text})
  const label=name=>p.getByLabel(name,{exact:true})
  const btn=name=>p.getByRole('button',{name,exact:true})
  const press=name=>btn(name).press('Enter')
  const save=()=>p.locator('.free-save').click()
  const readings=async()=>p.locator('.free-read b,.free-calc b').allTextContents()
  await label('기록명').fill('초기')
  await label('값').fill('12')
  await p.getByRole('switch').click()
  await save()
  assert.match(await p.getByRole('status').innerText(),/비고/)
  await label('비고').fill('숨겨질 내용')
  await p.getByRole('switch').click()
  await save()
  await label('기록명').fill('다음')
  await label('값').fill('31')
  await p.getByRole('switch').click()
  await label('비고').fill('공개')
  await save()
  await press('보기')
  await p.locator('.free-log').waitFor()
  assert.deepEqual(await readings(),['2건','62m','86','43'])
  assert.equal(await p.locator('.free-plot svg').getAttribute('aria-label'),'24, 62')
  assert.doesNotMatch(await p.locator('.free-log').innerText(),/숨겨질/)
  await label('기록 검색').fill('초기')
  assert.equal(await p.locator('.free-entry').count(),1)
  await press('1번 기록 비교')
  await label('기록 검색').fill('')
  await press('2번 기록 비교')
  assert.match(await p.getByRole('table').innerText(),/\+38m/)
  assert.deepEqual(await p.locator('.fl-pair circle').evaluateAll(nodes=>nodes.map(n=>n.getAttribute('cx'))),['12','31'])
  assert.ok(await p.locator('.free-space').evaluate(x=>x.scrollWidth<=x.clientWidth+1))
  await btn('불러오기').last().click()
  await press('돌아가기')
  assert.equal(await label('값').inputValue(),'12')
  assert.equal(await label('비고').count(),0)
  await label('값').fill('4')
  await save()
  await press('보기')
  await p.locator('.free-log').waitFor()
  assert.deepEqual(await readings(),['2건','62m','70','35'])
  await btn('기록 삭제').first().click()
  assert.deepEqual(await readings(),['1건','8m','8','8'])
  await press('돌아가기')
  await press('새로 쓰기')
  await label('기록명').fill('세 번째')
  await label('값').fill('0')
  await save()
  await press('보기')
  await p.locator('.free-log').waitFor()
  assert.deepEqual(await readings(),['2건','0m','8','4'])
  assert.deepEqual(errors,[])
  await p.close()
  console.log(width,'px log search, compare, stage, restore, edit, aggregates OK')
 }
}finally{await browser.close()}
