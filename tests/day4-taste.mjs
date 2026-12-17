// Offline browser check for the taste dialog and its actual app/web renderers.
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {build} from 'esbuild'
import {chromium} from 'playwright'

const dst=new URL('../.local/qa/',import.meta.url)
await mkdir(dst,{recursive:true})
const bundle=await build({stdin:{resolveDir:fileURLToPath(new URL('../src/',import.meta.url)),loader:'tsx',contents:`
  import {createRoot} from 'react-dom/client'
  import {useState} from 'react'
  import './base.css'
  import {Phone} from './Phone'
  import Website from './web/Website'
  import './web/web.css'
  import {makeProject} from './data'
  import {startDesign} from './project/model'
  import {applyTaste,cleanTaste,compare,starterStyles} from './preference/model'
  import {Tournament} from './preference/Tournament'
  const project=startDesign(makeProject('도서관에서 관심 도서를 모아 읽고 정리하는 서비스'),'both')
  project.screens[0].elements[0].locked=true
  const source=JSON.stringify(project)
  function Fixture(){
    const [p,save]=useState(project)
    const [visible,show]=useState(true)
    window.state=p
    window.source=source
    window.original=project
    const entries=starterStyles(false)
    window.validation=cleanTaste({...entries[0].taste,color:'not-a-color'})===undefined
    window.invariants=[...['first','second','both','neither','skip']].every(choice=>{
      const v=compare(entries,[choice,choice,choice,choice])
      return !!cleanTaste(v.result)&&((choice==='neither'||choice==='skip')?v.total===0:v.total>0)
    })
    return <>
      <button onClick={()=>show(true)}>비교 열기</button>
      <div style={{display:'flex',alignItems:'start'}}>
        <Phone p={p} mode="edit" screen={p.screens[0]}/>
        <div style={{width:960}}>
          <Website p={p} web={p.web} page={p.web.pages[0]} running={false} inspect={()=>{}} navigate={()=>{}} insert={()=>{}}/>
        </div>
      </div>
      {visible&&<Tournament large={innerWidth<500} initial={p.taste} close={()=>show(false)}
        confirm={value=>{save(applyTaste(p,value));show(false)}}/>}
    </>
  }
  createRoot(document.getElementById('root')).render(<Fixture/>)
`},bundle:true,write:false,outfile:'taste.js',jsx:'automatic',minify:true,target:'chrome114',
  define:{'process.env.NODE_ENV':'"production"'},loader:{'.woff2':'dataurl','.webp':'dataurl'}})
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
 for(const width of [1366,390,320]){
  const page=await browser.newPage({viewport:{width,height:width===320?640:850},offline:true})
  const url='https://ui-pick.test/'
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.setDefaultTimeout(3200)
  await page.route(url,r=>r.fulfill({contentType:'text/html',body:'<!doctype html><html lang="ko"><body><div id="root"></div></body></html>'}))
  await page.goto(url)
  for(const file of bundle.outputFiles){
    if(file.path.endsWith('.css'))await page.addStyleTag({content:file.text})
    else await page.addScriptTag({content:file.text})
  }
  const dialog=page.getByRole('dialog')
  const button=name=>dialog.getByRole('button',{name,exact:true})
  const choose=i=>dialog.locator('.tp-choice').nth(i).click()
  const capture=async label=>{
    await page.waitForTimeout(550)
    await page.screenshot({path:fileURLToPath(new URL('day4-taste-'+width+'-'+label+'.png',dst))})
    assert.ok(await dialog.evaluate(d=>d.scrollWidth<=d.clientWidth+1),'Dialog overflow')
  }
  await dialog.waitFor()
  await page.evaluate(()=>document.fonts.ready)
  assert.ok(await page.evaluate(()=>window.validation&&window.invariants))
  await capture('compare')
  const oldMotion=await dialog.locator('.tp-mock-list').first().elementHandle()
  await button('움직임 다시 보기').click()
  assert.ok(await oldMotion.evaluate(node=>!node.isConnected))
  await choose(1)
  assert.ok((await dialog.locator('.tp-cap').first().textContent()).includes('정원 수첩'))
  await button('둘 다 좋아요').click()
  await button('건너뛰기').click()
  await button('둘 다 싫어요').click()
  await dialog.locator('.tp-result').waitFor()
  await button('다시 시작').click()
  for(let i=0;i<4;i++)await button('건너뛰기').click()
  await dialog.locator('.tp-result').waitFor()
  assert.ok(await page.evaluate(()=>!window.state.taste))
  await page.keyboard.press('Escape')
  await dialog.waitFor({state:'hidden'})
  assert.ok(await page.evaluate(()=>!window.state.taste&&JSON.stringify(window.original)===window.source))
  await page.getByText('비교 열기').click()
  await button('둘 다 좋아요').click()
  await button('직접 설정').click()
  await dialog.locator('.tp-conflict').waitFor()
  await capture('review')
  assert.equal(await dialog.getByRole('switch').getAttribute('aria-checked'),String(width<500))
  for(const name of ['정원 수첩','명조','각지게','넉넉하게','목록형','서서히'])await button(name).click()
  if(width>500)await dialog.getByRole('switch').click()
  await button('이 설정으로 적용').click()
  await dialog.waitFor({state:'hidden'})
  await page.evaluate(async()=>{await Promise.allSettled(document.getAnimations().filter(a=>a instanceof CSSTransition).map(a=>a.finished))})
  const result=await page.evaluate(()=>{
    const a=document.querySelector('.ph-frame'),w=document.querySelector('.wb-site')
    const css=(base,selector)=>getComputedStyle(base.querySelector(selector))
    return {
      taste:window.state.taste,unchanged:JSON.stringify(window.original)===window.source,
      app:[a.dataset.taste,css(a,'.ph-scroll').gap,css(a,'.ph-scroll').zoom,css(a,'.ph-el:not([data-element=ship]) .ph-button').backgroundColor,css(a,'.ph-button').fontFamily,css(a,'.ph-button').borderRadius],
      web:[w.dataset.taste,css(w,'.wb-cards').gridTemplateColumns,css(w,'.wb-site-cta').backgroundColor,css(w,'.wb-site-cta').borderRadius,css(w,'.wb-site-cta').fontFamily,css(w,'article').animationName],
      locked:window.state.screens[0].elements[0].locked,history:window.state.history.length===window.original.history.length
    }
  })
  assert.deepEqual(result.taste,{color:'#216353',font:'Batang',radius:0,spacing:22,structure:'list',motion:'페이드',large:true})
  assert.ok(result.unchanged&&result.history&&result.locked)
  assert.deepEqual(result.app,['list','22px','1.11','rgb(33, 99, 83)','Batang','0px'])
  assert.equal(result.web[1].split(' ').length,1)
  assert.deepEqual(result.web.slice(2),['rgb(33, 99, 83)','0px','Batang','preferenceFade'])
  await page.getByText('비교 열기').click()
  await button('직접 설정').click()
  await button('카드형').click()
  await button('둥글게').click()
  await button('이 설정으로 적용').click()
  await page.locator('.wb-site[data-taste=cards]').waitFor()
  assert.equal(await page.locator('.ph-frame').getAttribute('data-taste'),'cards')
  assert.deepEqual(errors,[])
  console.log(width,'px: comparison, conflict, replay, cancellation, saved defaults, app + web styles passed')
  await page.close()
 }
}finally{await browser.close()}
