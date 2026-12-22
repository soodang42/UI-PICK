import {chromium} from 'playwright'
import {readFile} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {match,summary} from './score.mjs'
const generated=async(browser,app,index)=>{
 const page=await browser.newPage({offline:true,acceptDownloads:true})
 try{
  await page.goto(pathToFileURL(app).href)
  await page.fill('#query',['월간 달력, 타이머','타이머, 월간 달력, 진행 막대','월간 달력,타이머!'][index])
  for(const key of ['timer','ui:pro-month'])await page.click('[data-key="'+key+'"]')
  await page.click('#evaluate')
  const downloading=page.waitForEvent('download')
  await page.click('#export')
  return JSON.parse(await readFile(await (await downloading).path(),'utf8'))
 }finally{await page.close()}
}
function sample(i){
 const expected=[{key:'timer',name:'타이머',kind:'native'},{key:'ui:pro-month',name:'월간 달력',kind:'ui'}]
 const at='2026-12-22T00:00:00.000Z'
 const query=i===1?'비공개 문장 2':'비공개 문장'
 const groups=expected.map(item=>({text:query,action:'선택',items:[item]}))
 if(i===1)groups.push({action:'추가',text:query,items:[{key:'note',name:'메모'}]})
 const records=[{id:'sample'+i,version:'c001d5c001d5',expected,at,groups,query,...match(expected.map(e=>e.key),groups)}]
 return {format:'ui-pick-field-1',at,topK:3,records,counts:summary(records)}
}
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
 const docs=[]
 for(let i=0;i<3;i++)docs.push(process.argv[2]?await generated(browser,process.argv[2],i):sample(i))
 const errors=[]
 const page=await browser.newPage({offline:true,acceptDownloads:true})
 page.setDefaultTimeout(6000)
 page.on('pageerror',e=>errors.push(e.message))
 page.on('request',r=>{if(/^https?:/i.test(r.url()))errors.push(r.url())})
 await page.goto(new URL('../../../review/multi/summary.html',import.meta.url).href)
 const pick=async(i,data)=>page.locator('input').nth(i).setInputFiles({
  name:'private-name-'+i+'.json',mimeType:'application/json',buffer:Buffer.from(typeof data==='string'?data:JSON.stringify(data))
 })
 await pick(0,docs[0])
 await pick(1,docs[1])
 assert.ok(await page.isDisabled('#run'))
 await pick(2,docs[2])
 await page.click('#run')
 await page.waitForSelector('#result')
 assert.equal(await page.textContent('#first'),'50.0%')
 assert.equal(await page.textContent('#sentence'),'50.0%')
 assert.equal(await page.textContent('#features'),'100.0%')
 const downloading=page.waitForEvent('download')
 await page.click('#save')
 const saved=JSON.parse(await readFile(await (await downloading).path(),'utf8'))
 assert.deepEqual(saved,{format:'ui-pick-field-team-1',topK:3,version:docs[0].records[0].version,duplicates:1,sentences:2,passed:1,expected:4,matched:4,extraGroups:1})
 await page.setViewportSize({width:320,height:700})
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 // Existing JSON can include a match at rank three. Only the top-three
 // sentence metric passes when its first candidate is unrelated.
 for(const i of [0,2]){
  const data=structuredClone(docs[i])
  const row=data.records[0]
  const group=row.groups[0]
  group.items=[{key:'note',name:'메모'},{key:'foo',name:'다른 기능'},group.items[0]]
  Object.assign(row,match(row.expected.map(e=>e.key),row.groups))
  data.counts=summary([row])
  await pick(i,data)
 }
 await page.click('#run')
 await page.waitForSelector('#result')
 assert.equal(await page.textContent('#first'),'0.0%')
 assert.equal(await page.textContent('#firstCount'),'0 / 2문장')
 assert.equal(await page.textContent('#sentence'),'50.0%')
 assert.equal(await page.textContent('#sentenceCount'),'1 / 2문장')
 assert.equal(await page.textContent('#features'),'100.0%')
 await pick(0,docs[0])
 for(const [bad,reason] of [[docs[1],/같은 기록/],['not valid',/읽지 못/],[{...docs[2],records:[{...docs[2].records[0],version:'ffabcdef1234'}]},/버전/]]){
  await pick(2,bad)
  assert.ok(await page.isHidden('#result'))
  await page.click('#run')
  await page.waitForSelector('#alert')
  assert.match(await page.textContent('#alert'),reason)
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 }
 await page.click('#clear')
 assert.ok(await page.isDisabled('#run'))
 assert.ok(await page.isHidden('#alert'))
 assert.deepEqual(errors,[])
 console.log('집계 HTML 확인 완료 · 첫 후보와 상위 3개 구분, 중복 제외, 추가 추천, 기록·형식·버전 오류, 통계만 저장, 초기화 및 320px')
}finally{await browser.close()}
