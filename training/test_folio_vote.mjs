// Run from UI-PICK with node training/test_folio_vote.mjs.
// In-memory synthetic PNG fixtures only. No project folders or vote files.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {chromium} from 'playwright'
import sharp from 'sharp'
import {makeVote} from './folio_vote.mjs'

const hash=bytes=>createHash('sha256').update(bytes).digest('hex')
const a='첫 과제 </script><img src="https://example.invalid/not-a-resource"><script>window.bad=true</script>'
const b='두 번째 과제',c='한 장만 있는 과제'
const prompts=[a,b,c],indices=[[1,3,9],[1,2,4,8],[6]]
const input=new Map(),expected=new Map()
for(const [i,numbers] of indices.entries()){
  const round=i+1
  input.set(round+'/request.txt',Buffer.from(prompts[i]))
  for(const index of numbers){
    const bytes=await sharp({create:{width:130,height:240,channels:3,
      background:{r:55*round,g:23*index,b:205}}}).png().toBuffer()
    input.set(round+'/home-'+index+'.png',bytes)
    expected.set(hash(bytes),{round,index,request:prompts[i]})
  }
}
function get(round,name){
  assert.ok(name==='request.txt'||/^home-[1-9]\.png$/.test(name))
  return input.get(round+'/'+name)
}
for(const invalid of [[],['1'],['1','1'],['1','../2'],['2','0'],['1','4'],['1','2','3','3']]){
  await assert.rejects(makeVote(invalid,()=>assert.fail('read on invalid input')),/different round/)
}
await assert.rejects(makeVote(['1','2'],()=>undefined),/Missing/)
await assert.rejects(makeVote(['1','2'],(_,k)=>k==='request.txt'?Buffer.from('x'):undefined),/No home/)
await assert.rejects(makeVote(['1','2'],()=>Buffer.from('<html>')),/PNG/)
const html=await makeVote(['3','1','2'],get)
assert.ok(!html.includes(a))
const same=await makeVote(['1','2'],(r,k)=>r===2
  ?k==='request.txt'?Buffer.from(a+'\r\n'):k==='home-5.png'?get(1,'home-3.png'):undefined:get(r,k))

const browser=await chromium.launch({channel:'chrome',headless:true,args:[
  '--disable-background-networking','--disable-component-update','--disable-gpu','--host-resolver-rules=MAP * ~NOTFOUND'
]})
try{
  const ctx=await browser.newContext({offline:true,acceptDownloads:false,serviceWorkers:'block',
    viewport:{width:1320,height:900},locale:'ko-KR'})
  const errors=[]
  await ctx.route('**/*',r=>{errors.push('request');return r.abort()})
  await ctx.routeWebSocket('**/*',s=>{errors.push('socket');s.close()})
  const page=await ctx.newPage()
  page.setDefaultTimeout(4000)
  page.on('pageerror',e=>errors.push(e.name))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,110))})
  async function open(doc){
    await page.setContent(doc)
    await page.locator('.zoom img').first().waitFor()
    await page.evaluate(()=>{
      // Inspect exactly the JSON Blob delivered to the download anchor,
      // without allowing even a synthetic file to be saved on the machine.
      const create=URL.createObjectURL.bind(URL)
      URL.createObjectURL=blob=>{window.result=blob;return create(blob)}
      document.addEventListener('click',event=>{
        if(event.target.matches('a[download]')){
          window.filename=event.target.download
          event.preventDefault()
        }
      })
    })
  }
  async function save(){
    await page.locator('#save').click()
    const {name,text}=await page.evaluate(async()=>({name:window.filename,text:await window.result.text()}))
    assert.match(name,/^ui-pick-vote-[a-f0-9]{12}-\d+\.json$/)
    for(const prompt of prompts)assert.ok(!text.includes(prompt))
    assert.ok(!text.includes('base64'))
    return JSON.parse(text)
  }
  async function verifyWidth(){
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true)
  }
  await open(html)
  await verifyWidth()
  const empty=await save()
  assert.equal(empty.status,'empty')
  assert.equal(empty.summary.unique,8)
  assert.equal(empty.summary.unrated,8)
  assert.equal(empty.summary.uncompared,4)
  assert.equal(empty.summary.needsWork,0)
  const keys=new Map()
  for(const group of empty.groups){
    assert.deepEqual(group.individual,[])
    assert.deepEqual(group.pairs,[])
    for(const item of group.inventory){
      const original=expected.get(item.sha256)
      assert.ok(original)
      assert.equal(group.requestKey,hash(original.request))
      assert.deepEqual([item.round,item.index],[original.round,original.index])
      keys.set(item.sha256,item.key)
    }
  }
  assert.equal(keys.size,8)
  const seen=new Set(),rated=new Set(),answers=new Map()
  let pairs=0
  for(let step=0;step<5;step++){
    assert.equal(await page.locator('#position').textContent(),'비교 '+(step+1)+' / 5')
    const request=await page.locator('#request').textContent()
    const images=await page.locator('.zoom img').evaluateAll(nodes=>nodes.map(n=>n.src))
    const hashes=images.map(s=>hash(Buffer.from(s.split(',')[1],'base64')))
    for(const sha of hashes){
      seen.add(sha)
      assert.equal(expected.get(sha).request,request)
    }
    assert.equal(new Set(hashes).size,hashes.length)
    assert.equal(images.length,request===c?1:2)
    assert.equal(await page.locator('#compare').isVisible(),images.length===2)
    const cards=page.locator('article')
    if(!step){
      await cards.first().locator('.zoom').click()
      assert.equal(await page.locator('dialog').isVisible(),true)
      assert.equal(await page.locator('#big').getAttribute('src'),images[0])
      await page.keyboard.press('Escape')
    }
    if(images.length===2){
      const choice=['left','right','both','neither'][pairs++]
      const key=keys.get(hashes[0]),other=keys.get(hashes[1])
      await page.locator('#choices [data-value="'+choice+'"]').click()
      answers.set(key+'|'+other,choice)
      const partial=await save()
      assert.equal(partial.status,'partial')
      assert.equal(partial.summary.compared,pairs)
      assert.equal(partial.summary.rated,rated.size)
    }
    for(const [j,sha] of hashes.entries()){
      const card=cards.nth(j)
      const yes=card.locator('[data-value="true"]')
      const no=card.locator('[data-value="false"]')
      assert.equal(await yes.getAttribute('aria-pressed'),String(rated.has(sha)))
      if(rated.has(sha))continue
      assert.ok(await card.locator('[data-value="clear"]').isDisabled())
      await no.click()
      await no.click()
      assert.equal(await no.getAttribute('aria-pressed'),'false')
      await yes.click()
      for(const value of ['clear','coherent','polished','dependent'])
        await card.locator('[data-value="'+value+'"]').click()
      await card.locator('[data-value="resilient"]').click()
      assert.equal(await card.locator('[data-value="dependent"]').getAttribute('aria-pressed'),'false')
      rated.add(sha)
    }
    await page.locator('#next').click()
  }
  const full=await save()
  assert.equal(full.key,empty.key)
  assert.equal(full.responseId,empty.responseId)
  assert.ok(full.revision>empty.revision)
  assert.equal(seen.size,expected.size)
  assert.equal(full.status,'complete')
  assert.deepEqual(full.summary,{originals:8,unique:8,rated:8,usable:8,needsWork:0,unrated:0,
    compared:4,uncompared:0,left:1,right:1,both:1,neither:1})
  for(const g of full.groups){
    assert.deepEqual(g.unanswered,{individual:[],pairs:[]})
    for(const pair of g.pairs)assert.equal(pair.choice,answers.get(pair.left+'|'+pair.right))
    for(const answer of g.individual)assert.deepEqual(answer.reasons,{
      firstAction:'clear',layout:'coherent',finish:'polished',art:'resilient'
    })
  }
  const first=page.locator('article').first()
  await first.locator('[data-value="false"]').click()
  assert.equal((await save()).summary.needsWork,1)
  await first.locator('[data-value="false"]').click()
  await page.locator('#next').click()
  await page.locator('#pending').click()
  assert.equal((await save()).summary.unrated,1)
  assert.equal(await page.evaluate(()=>!!window.bad),false)
  await page.setViewportSize({width:360,height:800})
  await open(same)
  await verifyWidth()
  const dedup=await save()
  assert.notEqual(dedup.responseId,empty.responseId)
  assert.equal(dedup.groups.length,1)
  assert.equal(dedup.summary.unique,3)
  assert.equal(dedup.summary.originals,4)
  assert.deepEqual(dedup.groups[0].inventory.find(v=>v.index===3).duplicates,[{round:2,index:5}])
  assert.deepEqual(errors,[])
  console.log('PASS offline blind comparisons, partial/edited answers, grouped SHA-256 export, no real screenshots')
}finally{await browser.close()}
