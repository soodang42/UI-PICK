// Run from any directory: node training/visual_homes/capture.mjs
// Only the bundled, test-only gallery is rendered. No user profile or server.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {chromium} from 'playwright'
import sharp from 'sharp'

const source=new URL('../../experiments/ui-d/screens/',import.meta.url)
const out=new URL('../../.local/visual-home-corpus/',import.meta.url)
const preview=new URL('preview.html',source)
const {apps,screens}=JSON.parse(await readFile(new URL('manifest.json',source),'utf8'))
const byId=new Map(screens.map(s=>[s.id,s]))
const ids=apps.flatMap(a=>a.variants)
assert.equal(apps.length,63)
assert.equal(new Set(apps.map(a=>a.key)).size,apps.length)
assert.equal(ids.length,189)
assert.equal(new Set(ids).size,ids.length)
assert.equal(byId.size,screens.length)
assert.equal(byId.size,ids.length)
for(const app of apps){
  assert.equal(app.variants.length,3)
  for(const id of app.variants){
    assert.match(id,/^[a-z0-9-]+$/)
    assert.equal(byId.get(id)?.appId,app.key,id)
    assert.equal(byId.get(id).status,'test-only',id)
  }
}

// Runs inside a disposable Chromium context. The region table contains
// measurements, never DOM text, input values, titles, classes, hrefs or srcs.
async function measure(appId){
  const root=document.querySelector('main.board')
  if(root?.dataset.key!==appId)throw Error('Wrong gallery app: '+appId)
  const devices=Array.from(root.querySelectorAll('.stage-wrap:not([hidden]) .phone.ios'))
  const pics=devices.flatMap(d=>Array.from(d.querySelectorAll('img')))
  await Promise.all(pics.map(async img=>{
    img.loading='eager'
    await img.decode().catch(()=>{throw Error('Undecodable image in '+appId)})
  }))
  await document.fonts.ready
  await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
  for(const a of document.getAnimations()){
    if(a.effect?.getComputedTiming().iterations===Infinity){a.pause();a.currentTime=0}
    else a.finish()
  }
  const round=n=>Math.round(n*100)/100
  const px=s=>round(parseFloat(s)||0)
  const sides=['Top','Right','Bottom','Left']
  const corners=['TopLeft','TopRight','BottomRight','BottomLeft']
  const semantic={h1:'heading',h2:'heading',h3:'heading',h4:'heading',h5:'heading',h6:'heading',
    header:'banner',footer:'contentinfo',nav:'navigation',button:'button',a:'link',img:'img',
    textarea:'textbox',input:'textbox',select:'combobox',ul:'list',ol:'list',li:'listitem',
    article:'article',main:'main',form:'form',table:'table',section:'region',hr:'separator'}
  const roles=new Set([...Object.values(semantic),'tablist','tab','menu','menuitem','progressbar','slider',
    'switch','search','searchbox','checkbox','radio','toolbar','grid','group','status','figure','separator'])
  function describe(el,s,w,h){
    const tag=el.localName,aria=el.getAttribute('role')
    const role=roles.has(aria)?aria:semantic[tag]||null
    const image=tag==='img'||s.backgroundImage.includes('url(')
    const painted=s.backgroundColor!=='rgba(0, 0, 0, 0)'||s.backgroundImage!=='none'||
      s.boxShadow!=='none'||sides.some(k=>px(s['border'+k+'Width'])>0)
    const isCard=tag==='article'||(w>=90&&h>=62&&w<388&&h<550&&painted&&
      (px(s.borderTopLeftRadius)>0||s.boxShadow!=='none'))
    let kind='container'
    if(tag==='svg')kind=Math.max(w,h)<=60?'icon':'graphic'
    else if(tag==='canvas')kind='graphic'
    else if(['textbox','combobox','searchbox','checkbox','slider','switch','radio'].includes(role))kind='input'
    else if(['navigation','tablist','menu'].includes(role))kind='nav'
    else if(['button','tab','link','menuitem'].includes(role))kind='button'
    else if(role==='heading')kind='heading'
    else if(image)kind='image'
    else if(isCard)kind='card'
    else if(role==='banner')kind='header'
    else if(role==='contentinfo')kind='footer'
    else if(role==='separator'||!el.childNodes.length&&painted)kind='shape'
    return {kind,role,tag,isCard,image}
  }
  return devices.map(phone=>{
    const id=phone.dataset.id
    const spec=window.library.screens.find(s=>s.id===id)
    const body=phone.querySelector(':scope > .device-body')
    if(!body||spec?.appId!==appId||body.querySelector('.auth-page,.start-view,.op-launch'))throw Error('Not home: '+id)
    const frame=body.getBoundingClientRect()
    const {width,height}=frame
    const regions=[]
    const box=r=>({x:round(r.left-frame.left),y:round(r.top-frame.top),w:round(r.width),h:round(r.height)})
    const clipTo=(a,b,cx=true,cy=true)=>{
      const x=cx?Math.max(a.x,b.x):a.x,y=cy?Math.max(a.y,b.y):a.y
      const right=cx?Math.min(a.x+a.w,b.x+b.w):a.x+a.w
      const bottom=cy?Math.min(a.y+a.h,b.y+b.h):a.y+a.h
      return {x,y,w:round(Math.max(0,right-x)),h:round(Math.max(0,bottom-y))}
    }
    // visible is the geometric intersection with the viewport and ancestor
    // overflow boxes. It is not a segmentation mask for overlapping siblings.
    function record(info,b,clip,parent,opacity,s){
      const visible=clipTo(b,clip)
      if(visible.w<=0||visible.h<=0)return null
      const text=info.kind==='text',key=regions.length
      const radius=c=>{
        const v=s['border'+c+'Radius'],min=Math.min(b.w,b.h)
        return round(Math.min(min/2,px(v)*(v.endsWith('%')?min/100:1)))
      }
      regions.push({key,parent,...info,...b,visible,
        visibleRatio:Math.min(1,Math.round(visible.w*visible.h/(b.w*b.h)*10000)/10000),
        fontSize:px(s.fontSize),fontWeight:px(s.fontWeight),lineHeight:s.lineHeight==='normal'?null:px(s.lineHeight),
        letterSpacing:px(s.letterSpacing),color:s.color,backgroundColor:text?'rgba(0, 0, 0, 0)':s.backgroundColor,
        borderRadius:text?[0,0,0,0]:corners.map(radius),padding:sides.map(k=>text?0:px(s['padding'+k])),
        borderWidth:sides.map(k=>text?0:px(s['border'+k+'Width'])),shadow:!text&&s.boxShadow!=='none',
        gradient:!text&&s.backgroundImage.includes('gradient('),opacity:round(opacity),
        display:text?'inline':s.display,gap:text?0:px(s.gap)})
      return key
    }
    function walk(el,clip,parent,alpha){
      const s=getComputedStyle(el),opacity=alpha*Number(s.opacity)
      if(s.display==='none'||s.visibility!=='visible'||opacity<.005)return
      const b=box(el.getBoundingClientRect()),info=describe(el,s,b.w,b.h)
      const key=record(info,b,clip,parent,opacity,s)??parent
      if(['svg','img','canvas','input','select','textarea','video','audio','iframe'].includes(el.localName))return
      const cx=s.overflowX!=='visible',cy=s.overflowY!=='visible'
      if(cx||cy){
        const [t,r,d,l]=sides.map(k=>px(s['border'+k+'Width']))
        clip=clipTo(clip,{x:round(b.x+l),y:round(b.y+t),w:round(b.w-l-r),h:round(b.h-t-d)},cx,cy)
        if(!clip.w||!clip.h)return
      }
      for(const n of el.childNodes){
        if(n instanceof Element)walk(n,clip,key,opacity)
        else if(n instanceof Text&&n.data.trim()){
          const range=document.createRange()
          range.selectNodeContents(n)
          for(const rect of range.getClientRects()){
            record({kind:'text',role:info.role,tag:'#text'},box(rect),clip,key,opacity,s)
          }
        }
      }
    }
    walk(body,box(frame),null,1)
    return {id,appId,width,height,left:frame.left,top:frame.top,regions}
  })
}

const viewport={width:1320,height:900}
async function capture(browser,app){
  const context=await browser.newContext({viewport,deviceScaleFactor:1,offline:true,serviceWorkers:'block',
    locale:'ko-KR',timezoneId:'Asia/Seoul',reducedMotion:'reduce'})
  try{
    const url=new URL(preview)
    url.search=new URLSearchParams({board:'1',app:app.key,os:'ios',w:'390',h:'844'})
    const errors=[]
    await context.route('**/*',r=>{
      if(r.request().isNavigationRequest()&&r.request().url()===url.href)return r.continue()
      errors.push('Unexpected '+r.request().resourceType()+' request blocked')
      return r.abort()
    })
    const page=await context.newPage()
    page.on('pageerror',e=>errors.push(e.message.slice(0,100)))
    page.setDefaultTimeout(15000)
    await page.clock.setFixedTime(new Date('2026-06-17T09:41:00+09:00'))
    await page.goto(url.href)
    await page.waitForSelector('main.board .phone.ios > .device-body')
    const measured=await page.evaluate(measure,app.key)
    assert.deepEqual(measured.map(d=>d.id),app.variants,app.key)
    const board=await page.screenshot({type:'png',scale:'css',caret:'hide'})
    assert.deepEqual(errors,[],app.key+' '+errors.join(', '))
    const results=[]
    for(const [i,d] of measured.entries()){
      const {id,appId,left,top,width,height,regions}=d
      assert.deepEqual([width,height],[390,782],id)
      assert.ok(Number.isInteger(left)&&Number.isInteger(top)&&left>=0&&top>=0&&
        top+height<=viewport.height&&left+width<=viewport.width,id)
      assert.ok(regions.length>=8&&regions.some(r=>r.kind==='text'),id+' empty DOM')
      const file=id+'.png'
      const png=await sharp(board).extract({left,top,width,height}).removeAlpha().png().toBuffer()
      const raw=await sharp(png).raw().toBuffer()
      const sha256=createHash('sha256').update(raw).digest('hex')
      const thumb=await sharp(png).resize(26,52,{fit:'fill'}).removeAlpha().raw().toBuffer()
      const stats=await sharp(png).stats()
      const stdev=Math.max(...stats.channels.map(c=>c.stdev))
      assert.ok(stdev>4,id+' nearly uniform pixels')
      const {title,layout,action,nav,theme}=byId.get(id)
      await writeFile(new URL(file,out),png)
      results.push({row:{id,appId,file,appTitle:app.title,title,variant:i+1,layout,action,nav,theme,
        width,height,sha256},geometry:{id,appId,width,height,regions},thumb,stdev})
    }
    console.log(app.key,results.map(r=>r.row.id).join(' '))
    return results
  }finally{await context.close()}
}

function validate(all){
  assert.deepEqual(all.map(r=>r.row.id),ids)
  const hashes=new Map(),kinds={},nearDuplicates=[]
  let minDeviation=Infinity
  for(const [i,{row,geometry,thumb,stdev}] of all.entries()){
    assert.ok(!hashes.has(row.sha256),'Identical pixels: '+row.id+' / '+hashes.get(row.sha256))
    hashes.set(row.sha256,row.id)
    minDeviation=Math.min(minDeviation,stdev)
    for(const r of geometry.regions){
      assert.ok(r.parent===null||r.parent<r.key)
      const {x,y,w,h}=r.visible
      assert.ok(x>=0&&y>=0&&x+w<=row.width+.01&&y+h<=row.height+.01&&w>0&&h>0,row.id)
      kinds[r.kind]=(kinds[r.kind]||0)+1
    }
    for(let j=0;j<i;j++){
      const other=all[j].thumb
      let sum=0
      for(let k=0;k<thumb.length;k++)sum+=Math.abs(thumb[k]-other[k])
      const diff=sum/thumb.length
      if(diff<2)nearDuplicates.push({id:row.id,other:all[j].row.id,meanAbsDiff:diff})
    }
  }
  return {apps:apps.length,homes:all.length,uniquePixels:hashes.size,minDeviation,nearDuplicates,kinds,
    duplicateCheck:'Exact RGB pixel hashes; near if 26x52 RGB mean absolute difference < 2 / 255.',
    regions:'CSS px, origin at device body. visible intersects the viewport and overflow ancestors; sibling occlusion excluded. Padding and borders TRBL, radius TL TR BR BL, lineHeight null = normal. Kinds are DOM/style heuristics.'}
}

const esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
function collage(rows){
  const groups=apps.map(app=>'<section><h2>'+esc(app.title)+' <small>'+esc(app.key)+'</small></h2><div>'+
    rows.filter(r=>r.appId===app.key).map(r=>'<a href="'+r.file+'"><img loading="lazy" width="'+r.width+
      '" height="'+r.height+'" alt="'+esc(r.title)+'" src="'+r.file+'"><b>'+('ABC'[r.variant-1])+' · '+esc(r.title)+
      '</b><small>'+r.id+'</small></a>').join('')+'</div></section>').join('')
  return '<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+
    '<title>UI PICK 홈 화면</title><style>*{box-sizing:border-box}body{font:14px system-ui;background:#f3f4f7;color:#171a29;margin:2vw}'+
    'main{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,535px),1fr));gap:20px}'+
    'section{background:white;border-radius:12px;padding:14px}h2{font-size:17px;margin:0 0 12px}div{display:grid;grid-template-columns:repeat(3,1fr);gap:9px}'+
    'a{color:inherit;text-decoration:none;min-width:0}img{width:100%;height:auto;outline:1px solid #0002}a:hover img{outline:2px solid #4564de}'+
    'b{display:block;margin-top:6px;word-break:keep-all}small{color:#696e7f;font-weight:400;overflow-wrap:anywhere}</style>'+
    '<h1>UI PICK 홈 화면</h1><p>앱 '+apps.length+'개 · 시안 '+rows.length+'개 · 390 × 782 px · 이미지를 누르면 원본이 열립니다.</p><main>'+groups+'</main></html>'
}

await mkdir(out,{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
  const results=[]
  for(const app of apps)results.push(...await capture(browser,app))
  const report=validate(results)
  const rows=results.map(r=>r.row)
  const save=(name,value)=>writeFile(new URL(name,out),value)
  await save('regions.json',JSON.stringify(results.map(r=>r.geometry))+'\n')
  await save('validation.json',JSON.stringify(report,null,2)+'\n')
  await save('index.html',collage(rows))
  await save('index.json',JSON.stringify(rows,null,2)+'\n')
  console.log(report)
}finally{await browser.close()}
