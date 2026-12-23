// From a built checkout: node tests/mobile-perception.mjs baseline [--all]
// After rebuilding: node tests/mobile-perception.mjs after [--all]
// Baseline is pinned on first use. Use a fresh test directory for a new baseline.
// Diagnostics only. Similar structure does not measure human visual preference.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {copyFile,mkdir,readFile,writeFile,constants} from 'node:fs/promises'
import {chromium} from 'playwright'
import sharp from 'sharp'
import {briefs} from './fixtures/mobile-fold.mjs'

const root=new URL('../',import.meta.url)
const local=new URL('.local/perception/',root)
const tag=process.argv[2]||'after'
assert.match(tag,/^[a-zA-Z0-9_-]+$/)
const all=process.argv.includes('--all')
const reportName=all?'all.json':'probe.json'
const out=new URL(tag+'/',local)
await mkdir(out,{recursive:true})
const bundle=new URL(tag+'.html',local)
await copyFile(new URL('dist/index.html',root),bundle,tag==='baseline'?constants.COPYFILE_EXCL:0)
 .catch(e=>{if(tag!=='baseline'||e.code!=='EEXIST')throw e})
const hash=data=>createHash('sha256').update(data).digest('hex')
const sha=hash(await readFile(bundle))
const prompts=briefs.map(({id,brief})=>({id:'probe-'+id,text:brief}))
if(all){
 const manifest=JSON.parse(await readFile(new URL('experiments/ui-d/screens/manifest.json',root),'utf8'))
 prompts.push(...manifest.apps.map(({key,prompt})=>({id:'team-'+key,text:prompt})))
}
const fixture=hash(JSON.stringify(prompts))
assert.equal(prompts.length,all?78:15)
assert.equal(new Set(prompts.map(t=>t.id)).size,prompts.length)
// Expose all nine phones at 1:1, without changing the internal page layout.
const mat=`
.cg-grid{display:grid!important;grid-template-columns:repeat(3,360px)!important;gap:0!important;position:fixed!important;inset:0 auto auto 0!important;z-index:5000!important;width:1080px!important;min-height:2280px!important;height:2280px!important;padding:0!important;margin:0!important}
.cg-grid :is(.cg-option,.cg-scene,.cg-preview,.cg-window,.cg-phone,.ph-frame){
 display:block!important;position:relative!important;box-sizing:border-box!important;zoom:1!important;content-visibility:visible!important;
 width:360px!important;min-width:360px!important;max-width:360px!important;height:760px!important;min-height:760px!important;max-height:760px!important;transform:none!important;filter:none!important;
 padding:0!important;margin:0!important;border:0!important;border-radius:0!important;box-shadow:none!important}
.cg-grid .ph-frame{display:flex!important}
.cg-grid .cg-scene>:not(.cg-preview),.cg-grid .cg-description{display:none!important}
`
async function inspect(){
 const frames=[...document.querySelectorAll('.cg-grid .ph-frame')]
 await Promise.all(frames.flatMap(f=>[...f.querySelectorAll('img')].map(img=>img.decode())))
 await document.fonts.ready
 await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
 const grid=document.querySelector('.cg-grid').getBoundingClientRect()
 return frames.map((frame,i)=>{
  const f=frame.getBoundingClientRect()
  const box=e=>{
   if(!e)return null
   const r=e.getBoundingClientRect()
   return [r.left-f.left,r.top-f.top,r.width,r.height].map(Math.round)
  }
  const root=frame.querySelector('.ph-scroll')
  const rows=[...root.querySelectorAll('.co-block[data-kind]')]
  const content=rows.find(e=>!['text','button'].includes(e.dataset.kind))
  const cta=frame.querySelector('.co-cta')
  const nav=frame.querySelector('.uip-dock,.co-nav,nav')
  return {slot:i+1,region:[f.left-grid.left,f.top-grid.top,f.width,f.height].map(Math.round),
   title:box(root.querySelector('.co-story strong')),lead:content?.dataset.kind,area:box(content),
   order:rows.map(e=>e.dataset.kind).join('/'),button:box(cta),form:cta?.dataset.form,
   dock:nav?.dataset.dock||nav?.className,nav:box(nav)}
 })
}

// Decode unedited gallery screenshots at native resolution. Discard colour,
// status/nav and device chrome. Count horizontal and vertical boundaries in
// 30px and 60px cells. The square roots normalize for overall edge density.
function profile({data,info},[x,y]){
 const {channels,width}=info,stride=channels*width
 const bins=Array(480+120).fill(0)
 for(let j=0;j<600;j++)for(let i=0;i<360;i++){
  const p=(j+y+40)*stride+(x+i)*channels
  for(let axis=0;axis<2;axis++){
   if(axis?j===599:i===359)continue
   const q=p+(axis?stride:channels)
   const delta=Math.max(Math.abs(data[p]-data[q]),Math.abs(data[p+1]-data[q+1]),Math.abs(data[p+2]-data[q+2]))
   if(delta<16)continue
   bins[2*(12*Math.floor(j/30)+Math.floor(i/30))+axis]++
   bins[480+2*(6*Math.floor(j/60)+Math.floor(i/60))+axis]++
  }
 }
 const sum=bins.reduce((a,b)=>a+b,0)
 assert.ok(sum>1000,'Phone capture appears blank')
 return bins.map(n=>Math.sqrt(n/sum))
}

function overlap([x,y,w,h],[u,v,a,b]){
 const common=Math.max(0,Math.min(x+w,u+a)-Math.max(x,u))*Math.max(0,Math.min(y+h,v+b)-Math.max(y,v))
 return common/(w*h+a*b-common)
}
const midpoint=box=>[box[0]+box[2]/2,box[1]+box[3]/2]
const dist=(a,b)=>a&&b?Math.round(Math.hypot(...midpoint(a).map((v,i)=>v-midpoint(b)[i]))):!a&&!b?0:null
const decimal=v=>Number(v.toFixed(4))
function compare(a,b,p,q){
 const similarity=p.reduce((s,v,i)=>s+v*q[i],0)
 const leadIoU=a.area&&b.area?overlap(a.area,b.area):0
 const headingShift=dist(a.title,b.title),buttonShift=dist(a.button,b.button)
 const sameFrame=leadIoU>=.8&&buttonShift!==null&&buttonShift<=36&&
  Math.abs(a.button[2]-b.button[2])<=36&&headingShift!==null&&headingShift<=36
 return {a:a.slot,b:b.slot,edges:decimal(similarity),headingShift,buttonShift,leadIoU:decimal(leadIoU),
  sameLead:a.lead===b.lead,sameForm:a.form===b.form,sameDock:a.dock===b.dock,sameOrder:a.order===b.order,
  sameFrame,repeated:sameFrame&&a.lead===b.lead}
}

const browser=await chromium.launch({channel:'chrome',headless:true})
const chrome=browser.version(),errors=[],cases=[]
const context=await browser.newContext({offline:true,serviceWorkers:'block',viewport:{width:1500,height:2450},
 reducedMotion:'reduce',locale:'ko-KR',timezoneId:'Asia/Seoul',deviceScaleFactor:1})
await context.clock.setFixedTime(new Date('2026-06-17T09:41:00+09:00'))
await context.route('**/*',r=>{
 if(r.request().isNavigationRequest()&&r.request().url()===bundle.href)return r.continue()
 errors.push(r.request().resourceType())
 return r.abort()
})
try{
 const page=await context.newPage()
 page.setDefaultTimeout(9000)
 page.on('pageerror',e=>errors.push(e.message.slice(0,140)))
 await page.goto(bundle.href)
 await page.addStyleTag({content:mat})
 for(const {id,text} of prompts){
  assert.match(id,/^[a-zA-Z0-9_-]+$/)
  await page.getByLabel('서비스 아이디어',{exact:true}).fill(text)
  await page.getByText('시안 만들기',{exact:true}).evaluate(e=>e.click())
  const grid=page.locator('.cg-grid')
  for(const n of [3,6]){
   await grid.locator('.ph-frame').nth(n-1).waitFor()
   await page.getByRole('button',{name:'시안 3개 더 보기',exact:true}).evaluate(e=>e.click())
  }
  await grid.locator('.ph-frame').nth(8).waitFor()
  const homes=await page.evaluate(inspect)
  assert.equal(homes.length,9)
  for(const [i,item] of homes.entries()){
   assert.deepEqual(item.region,[i%3*360,Math.floor(i/3)*760,360,760])
   assert.ok(item.button&&item.area,id+' empty layout '+item.slot)
  }
  const shot=await grid.screenshot({animations:'disabled'})
  await writeFile(new URL(id+'.png',out),shot)
  const decoded=await sharp(shot).raw().toBuffer({resolveWithObject:true})
  assert.deepEqual([decoded.info.width,decoded.info.height],[1080,2280])
  const edges=homes.map(h=>profile(decoded,h.region))
  const pairs=[]
  for(let i=0;i<8;i++)for(let j=i+1;j<9;j++)pairs.push(compare(homes[i],homes[j],edges[i],edges[j]))
  pairs.sort((a,b)=>b.edges-a.edges)
  cases.push({id,homes,pairs})
  if(cases.length%15===0)console.log('Measured',cases.length)
  // The deck opens in place of the home; go back to the request field.
  await page.getByRole('button',{name:'입력 화면으로'}).evaluate(e=>e.click())
  await grid.waitFor({state:'detached'})
 }
}finally{await browser.close()}
assert.deepEqual(errors,[])

function metrics(group,n){
 const rows=group.map(r=>r.pairs.filter(p=>p.b<=n))
 const pairs=rows.flat()
 const mean=p=>decimal(p.reduce((v,j)=>v+j.edges,0)/p.length)
 return {briefs:group.length,pairs:pairs.length,meanEdges:mean(pairs),meanClosest:mean(rows.map(row=>row[0])),
  sameOrder:pairs.filter(p=>p.sameOrder).length,sameFrame:pairs.filter(p=>p.sameFrame).length,
  repeated:pairs.filter(p=>p.repeated).length,withRepeats:rows.filter(r=>r.some(p=>p.repeated)).length}
}
const summary={}
for(const group of ['probe','team']){
 const part=cases.filter(r=>r.id.startsWith(group+'-'))
 if(!part.length)continue
 for(const n of [3,9])summary[group+n]=metrics(part,n)
 const top=part.map(r=>[r.id,r.pairs[0]]).sort((a,b)=>b[1].edges-a[1].edges).slice(0,5)
 console.log(group+' closest spatial edges',top.map(([id,p])=>id+' '+p.a+'/'+p.b+' '+p.edges))
}
console.table(summary)
const repeats=cases.flatMap(r=>r.pairs.filter(p=>p.repeated).map(p=>
 `${r.id} ${p.a}/${p.b} ${r.homes[p.a-1].lead} ${p.edges}`))
if(repeats.length)console.log('Similar frames with the same leading component',repeats.slice(0,12))
const report={sha,fixture,chrome,summary,cases}
await writeFile(new URL(reportName,out),JSON.stringify(report,null,2)+'\n')
if(all){
 const subset=cases.filter(r=>r.id.startsWith('probe-'))
 const inputs=prompts.filter(r=>r.id.startsWith('probe-'))
 const probe={sha,fixture:hash(JSON.stringify(inputs)),chrome,
  summary:{probe3:summary.probe3,probe9:summary.probe9},cases:subset}
 await writeFile(new URL('probe.json',out),JSON.stringify(probe,null,2)+'\n')
}
if(tag!=='baseline'){
 const base=JSON.parse(await readFile(new URL('baseline/'+reportName,local),'utf8'))
 assert.equal(base.fixture,fixture,'Input corpus changed')
 assert.equal(base.chrome,chrome,'Different browser versions')
 const before=base.summary
 console.log('Change from baseline. Lower similarity suggests a different structure. Human preference requires separate evaluation.')
 console.table(Object.fromEntries(Object.entries(summary).map(([k,row])=>[k,Object.fromEntries(
  Object.entries(row).slice(2).map(([name,v])=>[name,decimal(v-before[k][name])])
 )])))
}
