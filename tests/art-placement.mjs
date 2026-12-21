// node tests/art-placement.mjs [--round2]
// Offline only. The optional regression fixture is read into memory, never
// written back, embedded in the test, or exchanged with any server.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {build} from 'esbuild'
import {chromium} from 'playwright'

const source=String.raw`
 import {commission,withArt} from './src/composed/Commission'
 import {artOrder,cellContent} from './src/composed/ArtPlacement'
 import {splitArtwork} from './src/composed/ProjectArt'
 import {artContactTile} from './src/composed/ArtContact'
 import {visualRequest} from './src/composed/VisualRequest'
 const check=(ok,msg)=>{if(!ok)throw Error(msg)}
 const ids=Array.from({length:9},(_,i)=>i)
 const expected=[0,1,2,6,7,8,3,4,5]
 const flags=positions=>ids.map(i=>positions.includes(i))
 const content=positions=>flags(positions).map(on=>on?'drawn':'paper')
 const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
 window.unit=()=>{
  const last=flags([6,7,8]),mid=content([3,4,5])
  check(same(artOrder(last,mid),expected),'ordered displacement')
  check(same(artOrder(flags([0,6,7,8]),content([0,3,4,5])),expected),'keep confirmed match')
  check(same(artOrder(flags([0,1]),content([6,7])),[6,7,2,3,4,5,0,1,8]),'earlier target')
  const unsure=mid.slice()
  unsure[6]='unclear'
  const cases=[
   [flags(ids),mid],[flags(ids),content(ids)],[last,content(ids)],
   [last,content([6,7,8])],[last,content([0,4,5])],[last,content([3,4])],
   [last,content([0,3,4,5])],[last,content([5,7,8])],[last,unsure],
   [flags([0,2,4]),content([6,7,8])],[flags([4,7,8]),content([1,2,4])],
   [flags([4,5,6]),mid],[last.slice(1),mid],[last,mid.slice(1)]
  ]
  for(const [req,cells] of cases)check(same(artOrder(req,cells),ids),'uncertain or full sheet moved')
  const sample=new Uint8ClampedArray(3600).fill(255)
  check(cellContent(sample)==='paper','white')
  for(const k of [55,145,220]){
   for(let i=0;i<900;i++)sample.set([k,k,70,255],4*i)
   check(cellContent(sample)==='unclear','dark or saturated flat art')
  }
  for(let i=0;i<900;i++){
   const k=(i%30)*8
   sample.set([k,k,k,255],4*i)
  }
  check(cellContent(sample)==='unclear','smooth gradient')
  check(cellContent(sample.slice(1))==='unclear','wrong sample size')
  return cases.length
 }
 function sheet(filled){
  const c=document.createElement('canvas')
  c.width=c.height=1024
  const ctx=c.getContext('2d')
  for(const i of ids){
   const x=Math.round((i%3)*1024/3),y=Math.round(Math.floor(i/3)*1024/3)
   ctx.fillStyle='rgb(248,241,'+(238-i*3)+')'
   ctx.fillRect(x,y,342,342)
   if(filled.includes(i)){
    ctx.fillStyle='rgb('+(12+i*13)+',31,85)'
    for(let j=0;j<6;j++)ctx.fillRect(x+26+j*50,y+35,26,265)
   }
  }
  return c.toDataURL('image/jpeg',.94)
 }
 window.regression=async original=>{
  const partial=ids.map(i=>i<6?'none':'scene '+i)
  const all=ids.map(i=>'scene '+i)
  const inspect=async (url,order)=>{
   window.sheetFixture=url
   const read=subjects=>commission('test','test',subjects,new AbortController().signal,()=>{})
   const split=await splitArtwork(url),baseline=await read(all),restored=await read(partial)
   const plan={sketches:partial.map(art=>({art,beat:'scene'}))}
   for(const i of ids){
    const j=order[i]
    check(baseline[i].image===split[i],'all requested moved '+i)
    check(restored[i].image===split[j],'wrong source cell '+i)
    check(same(restored[i].palette,baseline[j].palette),'wrong palette')
    const body=JSON.parse(await visualRequest({},true,plan,i,restored))
    if(i<6){
     check(!body.artContact&&!body.vision,'unrequested art exposed')
     continue
    }
    const preview=await artContactTile(split[j])
    check(preview&&body.artContact===preview&&body.vision,'wrong visual input')
    const plane=Object.freeze({photo:'art'+(i+1)})
    const old={plane:{photo:'sea1',locked:true}}
    const home={pages:[{blocks:[{plane},old]}]}
    const [block,untouched]=withArt(home,restored[i]).pages[0].blocks
    check(block.plane.photo===plane.photo&&block.plane.artwork===split[j],'wrong placed artwork')
    check(untouched===old&&!plane.artwork,'mutated an existing layer')
   }
   return order.slice(6).map(i=>i+1)
  }
  if(original)return inspect(original,expected)
  await inspect(sheet(ids),ids)
  await inspect(sheet([6,7,8]),ids)
  await inspect(sheet([0,4,5]),ids)
  return inspect(sheet([3,4,5]),expected)
 }
`
const bundle=await build({stdin:{contents:source,loader:'ts',resolveDir:process.cwd()},
 target:'chrome114',bundle:true,write:false,loader:{'.webp':'empty'},
 plugins:[{name:'offline-fixture',setup(build){
  build.onResolve({filter:/^\.\.\/ai\/connection$/},()=>({path:'fixture',namespace:'offline'}))
  build.onLoad({filter:/.*/,namespace:'offline'},()=>({contents:`
   export async function apiFetch(path){
    if(path!=='/api/plates')throw Error('unexpected endpoint')
    return {ok:true,json:async()=>({source:'ai',image:window.sheetFixture})}
   }`}))
 }}]})
const browser=await chromium.launch({channel:'chrome',headless:true,args:[
 '--disable-background-networking','--disable-component-update','--disable-gpu','--host-resolver-rules=MAP * ~NOTFOUND'
]})
try{
 const ctx=await browser.newContext({offline:true,serviceWorkers:'block',acceptDownloads:false})
 let requests=0,errors=0
 await ctx.route('**/*',route=>{requests++;return route.abort()})
 await ctx.routeWebSocket('**/*',socket=>{requests++;socket.close()})
 const page=await ctx.newPage()
 page.on('pageerror',()=>errors++)
 await page.setContent(`<!doctype html><meta http-equiv="Content-Security-Policy" content="default-src 'none';img-src data:">`)
 await page.evaluate(bundle.outputFiles[0].text)
 const guards=await page.evaluate(()=>window.unit())
 assert.deepEqual(await page.evaluate(()=>window.regression()),[4,5,6])
 console.log('PASS',guards,'preservation cases, 4 synthetic grids, palettes, previews and editable layers')
 if(process.argv.includes('--round2')){
  const bytes=readFileSync('.local/showcase-1221/round-2/sheet.jpg')
  const mapped=await page.evaluate(url=>window.regression(url),'data:image/jpeg;base64,'+bytes.toString('base64'))
  assert.deepEqual(mapped,[4,5,6])
  console.log('PASS local round 2 read-only, source cells',mapped,'for requested 7-9')
 }
 assert.equal(errors,0)
 assert.equal(requests,0)
}finally{
 await browser.close()
}
