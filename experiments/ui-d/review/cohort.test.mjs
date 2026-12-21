import {test} from 'node:test'
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {readFileSync,mkdirSync,mkdtempSync} from 'node:fs'
import {chromium} from 'playwright'
import {digest,reviewers} from './audit.mjs'
import {ui,root,tally} from './check.mjs'
import {makePacket,savePacket,readPacket,collect,selected,name,restorePacket} from './cohort.mjs'

// Synthetic screenshots and mock grades only. Never read an evaluator's JSON or save any grades.
const manifest=JSON.parse(readFileSync(join(ui,'screens','manifest.json'),'utf8'))
const shot=id=>'data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="390" height="790"><rect width="390" height="790" rx="36" fill="#16352c"/><circle cx="195" cy="270" r="132" fill="#a1ede3"/><text x="195" y="480" text-anchor="middle" fill="white" font-size="42">시험 화면 '+(selected.indexOf(id)+1)+'</text></svg>')
const packet=makePacket(manifest,shot)
const {roster,files}=packet
const base=join(root,'.local','review-tests')
mkdirSync(base,{recursive:true})
const scratch=mkdtempSync(join(base,'cohort-'))
const dir=savePacket(packet,scratch)

test('이미 배포한 HTML 세 개로 빈 평가 환경을 다른 PC에 복원',()=>{
  const destination=mkdtempSync(join(base,'packet-'))
  const code=roster.round.slice(0,8)
  assert.throws(()=>restorePacket('../wrong',dir,destination))
  assert.equal(restorePacket(code,dir,destination),join(destination,code))
  assert.equal(readPacket(code,destination).remaining,30)
  assert.equal(restorePacket(code,dir,destination),join(destination,code))
})

test('60개 앱에서 고른 사전 고정 10장 · 앱 순서를 바꿔도 같은 파일',()=>{
  const apps=manifest.apps.slice(0,60)
  const byHash=apps.map(a=>[digest(['D10-home-v1',a.key]),a]).sort()
  assert.deepEqual(byHash.slice(0,10).map(([,a],i)=>a.variants[i%3]),selected)
  const reversed={...manifest,apps:[...manifest.apps].reverse(),screens:[...manifest.screens].reverse()}
  assert.deepEqual(makePacket(reversed,shot),packet)
  assert.equal(savePacket(packet,scratch),dir)
  assert.equal(readPacket(roster.round.slice(0,8),scratch).remaining,30)
  assert.notEqual(makePacket(manifest,id=>shot(id)+'%20').roster.round,roster.round)
})
test('이미지가 없거나 같으면 다른 홈으로 채우지 않음',()=>{
  assert.throws(()=>makePacket(manifest,id=>selected[1]===id?'':shot(id)),/캡처 누락/)
  assert.throws(()=>makePacket(manifest,()=>shot(selected[0])),/같은 홈/)
})
test('세 파일 모두 같은 10장 · 평가자마다 모든 홈의 노출 위치가 다름',()=>{
  for(const person of reviewers){
    const html=files[name(roster.round,person,'html')]
    assert(!selected.some(id=>html.includes(id)))
    assert(!html.includes('"anchor":'))
    assert.deepEqual([...roster.orders[person]].sort(),[...roster.orders.r1].sort())
  }
  for(const id of roster.orders.r1){
    assert.equal(new Set(reviewers.map(p=>roster.orders[p].indexOf(id))).size,3)
  }
})
const mock=person=>({
  file:name(roster.round,person,'json'),
  data:{kind:'home',version:1,reviewer:person,round:roster.round,
    votes:Object.fromEntries(roster.orders[person].map((id,order)=>[id,{
      order,grade:person==='r3'?1:roster.orders.r1.indexOf(id)<8?2:0,known:false,reason:'모의 시험'
    }]))}
})
test('시험용 메모리 입력 · 평가 이유가 빈 경우 결과 보류 · 30표만 집계',()=>{
  const mockups=reviewers.map(mock)
  const result=collect(roster,mockups)
  assert.deepEqual([result.pass,result.done,result.goal],[8,10,true])
  assert(!JSON.stringify(result).includes('모의 시험'))
  Object.values(mockups[0].data.votes)[0].reason=' '
  const partial=collect(roster,mockups)
  assert.deepEqual([partial.done,partial.remaining,partial.pass,partial.goal],[9,1,null,null])
  assert(!partial.rows)
})
test('다른 버전·중복·변조한 시안 순서·등급·응답자 오류 차단',()=>{
  assert.throws(()=>tally(new Map(),{r1:mock('r1').data}),/고정 홈 평가/)
  assert.throws(()=>collect(roster,[mock('r1'),mock('r1')]),/중복/)
  for(const changed of [{round:'stale'},{votes:{}},{reviewer:'r2'}]){
    const f=mock('r1')
    Object.assign(f.data,changed)
    assert.throws(()=>collect(roster,[f]))
  }
  for(const changed of [{grade:3},{order:7},{known:'no'}]){
    const f=mock('r1')
    Object.assign(Object.values(f.data.votes)[0],changed)
    assert.throws(()=>collect(roster,[f]))
  }
})

test('오프라인 Chrome · 10장 노출 순서와 초기 공백 · 확대, 자동 저장, 파일 복구, 다른 버전 거절',async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND']})
  try{
    const ctx=await browser.newContext({offline:true,acceptDownloads:true})
    const p=await ctx.newPage()
    p.setDefaultTimeout(3500)
    const errors=[]
    p.on('pageerror',e=>errors.push(e.message))
    p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push('네트워크 요청')})
    let prev
    for(const [width,person] of [[1366,'r1'],[768,'r2'],[360,'r3']]){
      await p.setViewportSize({width,height:890})
      await p.goto(pathToFileURL(join(dir,name(roster.round,person,'html'))).href)
      assert.equal(await p.locator('#who,a').count(),0)
      assert.equal(await p.locator('#count').innerText(),'0 / 10')
      if(prev){
        await p.locator('#file').setInputFiles(prev)
        await p.waitForFunction(()=>document.getElementById('notice').textContent.includes('평가자 번호'))
      }
      for(const code of roster.orders[person]){
        assert.equal(await p.locator('.card').getAttribute('data-ref'),code)
        assert(await p.locator('.preview img').evaluate(async img=>{await img.decode();return img.naturalWidth>0}))
        assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
        assert.equal(await p.locator(':checked[type=radio],:checked[type=checkbox]').count(),0)
        assert.equal(await p.locator('textarea').inputValue(),'')
        assert(await p.locator('#advance').isDisabled())
        if(!await p.locator('#next').isDisabled())await p.locator('#next').click()
      }
      await p.locator('#unfinished').click()
      await p.locator('.preview').click()
      assert(await p.locator('#view').isVisible())
      await p.locator('#close').click()
      await p.locator('.pick').first().click()
      assert(await p.locator('#advance').isDisabled())
      await p.locator('textarea').fill('모의 화면만 평가')
      await p.locator('#advance').click()
      assert.equal(await p.locator('.card').getAttribute('data-ref'),roster.orders[person][1])
      await p.reload()
      assert.equal(await p.locator('#count').innerText(),'1 / 10')
      const promise=p.waitForEvent('download')
      await p.locator('#export').click()
      const file=await promise
      assert.equal(file.suggestedFilename(),name(roster.round,person,'json'))
      prev=await file.path()
      const data=JSON.parse(readFileSync(prev,'utf8'))
      assert.equal(collect(roster,[{file:file.suggestedFilename(),data}]).remaining,29)
      await p.locator('textarea').fill('')
      await p.locator('#file').setInputFiles({name:'bad.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({...data,round:'old'}))})
      await p.waitForFunction(()=>document.getElementById('notice').textContent.includes('다른 버전'))
      assert.equal(await p.locator('#count').innerText(),'0 / 10')
      p.once('dialog',d=>d.accept())
      await p.locator('#file').setInputFiles(prev)
      await p.waitForFunction(()=>document.getElementById('count').textContent==='1 / 10')
    }
    assert.deepEqual(errors,[])
    await ctx.close()
  }finally{await browser.close()}
})
