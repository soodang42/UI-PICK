// Offline, read-only playback through UI PICK's actual Phone component.
// node training/folio_playback.mjs 2 3     (local synthetic test requests only)
import {build} from 'esbuild'
import {spawnSync} from 'node:child_process'
import {readFileSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'

const rounds=process.argv.slice(2)
assert(rounds.length && new Set(rounds).size===rounds.length && rounds.every(x=>/^[123]$/.test(x)))
const dir='.local/showcase-1221'
const results=rounds.map(n=>{
 const root=dir+'/round-'+n
 const {plan,variants,indices,captures,idea}=JSON.parse(readFileSync(root+'/result.json','utf8'))
 assert(indices.length===variants.length && new Set(indices).size===indices.length)
 const files=indices.filter(i=>captures.includes(i))
 assert(files.length&&files.every(i=>Number.isInteger(i)&&i>=0&&i<9))
 return {n,idea,plan,files,variants:files.map(i=>variants[indices.indexOf(i)]),
  sheet:'data:image/jpeg;base64,'+readFileSync(root+'/sheet.jpg').toString('base64')}
})
// Compare new generation-time checks on independent copies. Never replace
// downloaded original designs, even when the correction appears preferable.
if(process.env.UIPICK_TEST_PYTHON)for(const row of results){
 const cmd=String.raw`
import sys, json
from types import SimpleNamespace
from server.folio import proof
from server.navigation import generated_icon
from server.canvas import audit
from server.visibility_model import obscured
record=json.load(sys.stdin)
req=SimpleNamespace(text=record["idea"],tasteHints=[])
for t in record["plan"].get("tabs") or []:
    t["icon"]=generated_icon(t["icon"],t["label"],t["target"])
for v in record["variants"]:
    page=v["pages"][0]
    saved=page["blocks"]
    result=proof(req,saved)
    if result is not saved:
        audit(result,v["bg"])
        assert not obscured(result)
        page["blocks"]=result
    for b in page["blocks"]:
        p=b["plane"]
        p["icon"]=generated_icon(p["icon"],b["label"],next(iter(b["items"]),""))
json.dump([record["plan"],record["variants"]],sys.stdout)
`
 const proc=spawnSync(process.env.UIPICK_TEST_PYTHON,['-B','-X','utf8','-c',cmd],{
  input:JSON.stringify({idea:row.idea,plan:row.plan,variants:row.variants}),encoding:'utf8',maxBuffer:4*1024*1024})
 assert.equal(proc.status,0,proc.stderr)
 const [plan,variants]=JSON.parse(proc.stdout)
 row.proof=variants
 row.proofPlan=plan
}
const pack=await build({write:false,bundle:true,minify:true,outfile:'play.js',jsx:'automatic',
 target:'chrome114',loader:{'.webp':'dataurl','.woff2':'dataurl'},define:{'process.env.NODE_ENV':'"production"'},
 stdin:{resolveDir:process.cwd(),loader:'tsx',contents:String.raw `
 import {createRoot} from 'react-dom/client'
 import {useState} from 'react'
 import './src/base.css'
 import {Phone} from './src/Phone'
 import {makeProject} from './src/data'
 import {startDesign} from './src/project/model'
 import {buildComposition} from './src/composed/generate'
 import {withArt,commission,subjectsFor} from './src/composed/Commission'
 const data=JSON.parse(document.getElementById('archive').textContent)
 async function start(){
  for(const row of data){
   window.offlineArt=row.sheet
   const subjects=subjectsFor(row.plan,row.idea)
   const art=await commission('local','',subjects,new AbortController().signal,()=>{})
   const originals=row.variants
   const projected=(row.proof||originals).map((v,i)=>withArt(v,art[row.files[i]]))
   row.updated=JSON.stringify(originals)!==JSON.stringify(projected)||!!row.proofPlan&&JSON.stringify(row.proofPlan)!==JSON.stringify(row.plan)
   row.editions=(row.updated?[originals,projected]:[originals]).map((variants,edition)=>{
    return variants.map((v,index)=>buildComposition(startDesign(makeProject(row.idea),'app'),
     {design:{name:row.plan.name,variants},origin:'ai',prompt:row.idea,index,outline:edition&&row.proofPlan?row.proofPlan:row.plan}))
   })
  }
  delete window.offlineArt
  createRoot(document.getElementById('folio')).render(<App/>)
 }
 function App(){
  const [i,set]=useState(data.length-1)
  const [replay,swap]=useState(false)
  const row=data[i],fixed=row.updated&&replay
  return <div className="book">
   <header className="fb-head"><strong>UI PICK</strong><span>홈 시안 검토</span><div>{data.map((d,j)=>
    <button className="fb-tab" key={j} aria-pressed={i===j} onClick={()=>{set(j);swap(false)}}>{d.plan.name}</button>)}</div></header>
   <h1>{row.plan.name} <small>{row.files.length}개</small></h1>
   <p className="fb-brief">{row.idea}</p>
   <details><summary>AI가 기획한 화면 {row.plan.screens.length}개</summary>
    <ol>{row.plan.screens.map(s=><li key={s.name}><b>{s.name}</b> {s.goal}</li>)}</ol></details>
   <div className="fb-note">저장된 AI 홈을 현재 UI PICK으로 재생해요. 홈 안을 스크롤하거나 버튼을 눌러 보세요. 다른 화면은 기획만 되어 있어요. 실제 예약이나 녹음은 일어나지 않아요.</div>
   {row.updated&&<div className="fb-update"><button className="fb-tab" aria-pressed={replay} onClick={()=>swap(!replay)}>{replay?'원본 보기':'자동 보정 후 보기'}</button>
    <span>{replay?'같은 응답에 최신 원화 연결·기호·배치 검사를 적용했어요. 새로 생성한 시안이 아니에요.':'처음 생성된 데이터를 그대로 재생하고 있어요.'}</span></div>}
   <div className="fb-grid">{row.editions[fixed?1:0].map((p,j)=><article key={row.n+'-'+j+'-'+String(fixed)}>
    <div className="fb-title"><span>{String(row.files[j]+1).padStart(2,'0')}</span>{row.variants[j].title}</div>
    <Phone p={p} screen={p.screens[0]} mode="run" onPage={()=>{}}/>
    <p>{row.variants[j].reason}</p>
   </article>)}</div>
  </div>
 }
 start().catch(()=>document.getElementById('folio').textContent='로컬 원화 파일을 다시 확인해 주세요.')
 `},
 plugins:[{name:'local-art',setup(b){
  b.onResolve({filter:/^\.\.\/ai\/connection$/},a=>a.importer.endsWith('Commission.ts')?{namespace:'local-art',path:'archived'}:undefined)
  b.onLoad({filter:/.*/,namespace:'local-art'},()=>({contents:
   "export async function apiFetch(path){if(path!=='/api/plates')throw Error('offline');return {ok:true,json:async()=>({source:'ai',image:window.offlineArt})}}"}))
 }}]})
const part=ext=>pack.outputFiles.find(f=>f.path.endsWith(ext)).text
const css='body{overflow:auto!important;margin:0;background:#f5f7fb;color:#132039}.book{margin:auto;width:min(1110px,96%);padding:22px 0 48px}.fb-head,.fb-update{display:flex;gap:12px;align-items:center;flex-wrap:wrap}.fb-head>strong{color:#2056e8;letter-spacing:-1px;font-size:21px}.fb-head>div{margin-left:auto;display:flex;gap:8px}.fb-head>span,.fb-note,.fb-update{font-size:14px;color:#405274;line-height:1.6}.book>h1{margin:32px 0 6px;font-size:34px;letter-spacing:-1.6px}.book>h1 small{font-size:16px;color:#516491;letter-spacing:0}.fb-brief,.book>details{font-size:15px;line-height:1.7;max-width:790px;word-break:keep-all}.book>details{margin:14px 0}.book>details li{margin:6px}.book>details summary{cursor:pointer;color:#2350bc;font-weight:700}.book button.fb-tab{font-size:14px;color:#223b69;background:white;border:1px solid #dae3f3;padding:10px 16px;border-radius:10px;font-weight:700;cursor:pointer}.book button.fb-tab[aria-pressed=true]{background:#2056e8;color:white}.fb-update{margin-top:12px}.fb-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,338px),1fr));gap:24px 14px;margin-top:23px}.fb-grid>article{display:flex;flex-direction:column;align-items:center;background:#e9eef6;padding:16px 0;border-radius:22px;overflow:hidden}.fb-title{display:flex;align-items:center;gap:10px;font-weight:780;font-size:19px;margin-bottom:14px;letter-spacing:-.5px}.fb-title>span{font-size:14px;font-weight:750;color:#164bcf;border-radius:9px;background:white;padding:5px 7px}.fb-grid>article>p{margin:16px 0 0;font-size:14px;line-height:1.55;width:min(300px,90%);color:#394a68;word-break:keep-all}.fb-grid>article>.ph-frame{max-width:100%}@media(max-width:700px){.book{padding:16px 4px}.fb-head>span{display:none}}'
const encoded=JSON.stringify(results).replace(/[<>&\u2028\u2029]/g,c=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0'))
const filename=resolve(dir+'/UI-PICK-'+rounds.join('-')+'.html')
const html='<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src \'none\';connect-src \'none\';style-src \'unsafe-inline\';script-src \'unsafe-inline\';font-src data:;img-src data:;form-action \'none\';base-uri \'none\'"><title>UI PICK · 홈 검토</title><style>'+part('.css')+css+'</style></head><body><div id="folio">홈을 불러오고 있어요.</div><script type="application/json" id="archive">'+encoded+'</script><script>'+part('.js').replace(/<\/script/gi,'<\\/script')+'</script></body></html>'
writeFileSync(filename,html)
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
 for(const width of [1440,390]){
  const p=await browser.newPage({viewport:{width,height:1040},offline:true,serviceWorkers:'block',reducedMotion:'reduce'})
  p.setDefaultTimeout(12500)
  const issues=[]
  p.on('pageerror',e=>issues.push(e.message))
  p.on('request',req=>{if(/^https?:/.test(req.url()))issues.push('network')})
  await p.goto(pathToFileURL(filename).href)
  for(const [i,row] of results.entries()){
   await p.locator('.fb-head button').nth(i).click()
   await p.locator('.fb-grid .ph-frame').nth(row.files.length-1).waitFor()
   await p.evaluate(()=>document.fonts.ready)
   const fix=p.locator('.fb-update button')
   const check=await fix.count()
   if(check)await fix.click()
   await p.evaluate(()=>Promise.all([...document.images].map(img=>img.decode())))
   await p.waitForTimeout(300)
   const stats=await p.evaluate(()=>[document.documentElement.scrollWidth,...[...document.querySelectorAll('.ph-scroll')].map(x=>x.scrollWidth-x.clientWidth)])
   assert(stats[0]<=width&&stats.slice(1).every(d=>d<=1),'Unexpected overflow '+stats)
   const hit=p.locator('button.canvas-layer').first()
   await hit.click({timeout:3000})
   const notification=p.locator('.ph-info').first()
   await notification.waitFor({timeout:3000})
   const unobstructed=await notification.evaluate(el=>{
    const bar=el.closest('.ph-frame').querySelector('[data-ribbon=bottom]')
    return !bar||el.getBoundingClientRect().bottom<=bar.getBoundingClientRect().top
   })
   assert(unobstructed,'Action hint behind menu')
   await p.mouse.move(1,1)
   await notification.waitFor({state:'hidden',timeout:5000})
   await p.evaluate(()=>scrollTo(0,0))
   await p.waitForTimeout(250)
   await p.screenshot({path:dir+'/replay-'+row.n+'-'+width+'.png',fullPage:true,animations:'disabled'})
   console.log({round:row.n,width,rechecked:!!check,phones:stats.length-1})
  }
  assert.deepEqual(issues,[])
  await p.close()
 }
}finally{await browser.close()}
