import {chromium} from 'playwright';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
const b=await chromium.launch({channel:'chrome',headless:true});
try{
 const root=new URL('../../preview.html',import.meta.url).href
 const meta=JSON.parse(readFileSync(new URL('../../manifest.json',import.meta.url),'utf8'))
 assert.equal(meta.parts,'local','기본 부품 교체 전용 점검입니다. 팀 부품을 검증하려면 정식 통합 검사를 실행하세요.')
 const page=await b.newPage({viewport:{width:1600,height:1080},offline:true,reducedMotion:'reduce'})
 page.setDefaultTimeout(1800)
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
 const evidence=process.argv.includes('--evidence')
 const run=async (app,i,os,w,h)=>{
  const id='sj-'+app+'-0'+i
  await page.goto(root+'?os='+os+'&w='+w+'&h='+h+'&case='+id+'#'+id)
  const s=page.locator('.phone[data-id="'+id+'"]')
  const btn=q=>s.locator(q)
  const click=q=>btn(q).click()
  const verify=async q=>{
   const overflow=await btn(q).evaluate(el=>el.scrollWidth-el.clientWidth)
   assert.ok(overflow<2,q+' '+overflow+'px')
  }
  await click('[data-qa=start]')
  await page.getByRole('button',{name:'요소 바꾸기'}).click()
  const swap=(name,j)=>page.locator('.ui-edit select[aria-label="'+name+'"]').selectOption({index:j})
  if(app==='stage'){
   await click('[data-qa=adjust]')
   const comparisons=[],dialogs=[]
   await click('[data-row="0-930"]')
   for(let j=0;j<3;j++){
    await swap('비교표',j)
    assert.equal(await btn('[data-row="0-930"]').getAttribute('aria-pressed'),'true')
    assert.match(await btn('.st-summary').innerText(),/15:30–16:30/)
    await verify('[data-slot=table]')
    await swap('주요 버튼',j)
    await swap('확인창',j)
    if(evidence){
     await btn('.st-layer:last-of-type .st-content').evaluate(el=>el.scrollTo({top:el.scrollHeight,behavior:'instant'}))
     comparisons.push(await s.screenshot({animations:'disabled'}))
    }
    await click('[data-slot=button]')
    if(evidence)dialogs.push(await s.screenshot({animations:'disabled'}))
    await click('[data-qa=back]:visible')
    assert.equal(await btn('[data-row="0-930"]').getAttribute('aria-pressed'),'true')
   }
   if(evidence){
     const gallery=await b.newPage({viewport:{width:w*3+16,height:h},offline:true})
     for(const [label,captures] of [['swap',comparisons],['dialog',dialogs]]){
       assert.equal(new Set(captures.map(buf=>buf.toString('base64'))).size,3)
       await gallery.setContent('<body style="display:flex;margin:0;gap:8px;background:#e7ecf6">'+captures.map(buf=>'<img src="data:image/png;base64,'+buf.toString('base64')+'">').join(''))
       await gallery.evaluate(()=>Promise.all(Array.from(document.images,i=>i.decode())))
       await gallery.screenshot({path:fileURLToPath(new URL('parts-'+label+'.png',import.meta.url))})
     }
     await gallery.close()
   }
   await click('[data-slot=button]')
   await click('[data-qa=confirm]')
   await click('.st-rest')
  }
  if(app==='audio'){
   await click('[data-qa=trim]')
   await swap('주요 버튼',i-1)
   await click('[data-slot=button]')
   await swap('목록 메뉴',i-1)
   await click('.au-layer .au-track:first-of-type')
   await click('[data-qa=back]')
   await click('[data-qa=start]')
   await swap('확인창',i-1)
   await click('[data-qa=back]')
   await click('[data-qa=confirm]')
  }
  if(app==='route'){
   await swap('목록 메뉴',i-1)
   await swap('비교표',i-1)
   await click('[data-row="park"]')
   await swap('주요 버튼',i-1)
   await click('[data-slot=button]')
   await click('[data-slot=button]')
   await click('.rt-place')
   await swap('확인창',i-1)
   await click('[data-slot=button]')
   await click('[data-qa=confirm]')
   await click('[data-qa=back]')
  }
  console.log(id,os,w+'×'+h,'OK')
 }
 if(evidence)await run('stage',1,'ios',390,844)
 else for(const [os,w,h] of [['ios',390,844],['android',360,800],['ios',375,812],['android',412,915]])for(const app of ['stage','route','audio'])for(let i=1;i<4;i++)await run(app,i,os,w,h)
 assert.deepEqual(errors,[])
}finally{await b.close()}
