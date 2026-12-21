// Local-only stress test. From the repository root, e.g.
// node training/folio_condition.mjs .local/glass/editorial-sea 2
// node training/folio_condition.mjs <round directory> <1-based slot> [1-based plane] [--baseline|--proposal|--labels]
// Prints aggregates and writes PNGs and a numeric report in a new private directory.
// The source is read only. Never opens a camera or loads project code from the input.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync, mkdtempSync, writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {join, resolve} from 'node:path'
import {build} from 'esbuild'
import {chromium} from 'playwright'

const root = fileURLToPath(new URL('../', import.meta.url))
const labels = process.argv.includes('--labels')
const proposal = process.argv.includes('--proposal')
const baseline = process.argv.includes('--baseline')
assert([proposal,baseline,labels].filter(Boolean).length<=1,'Use only one comparison mode')
const [src, index, layer] = process.argv.slice(2).filter(s=>!['--proposal','--baseline','--labels'].includes(s))
assert(src && /^[1-9]$/.test(index) && (layer == null || /^[1-9]\d*$/.test(layer)),
  'Expected a local round directory, display number 1..9, and optional layer number')
const source = resolve(src, src.endsWith('.json') ? '' : 'result.json')
const bytes = readFileSync(source)
const dig = b => createHash('sha256').update(b).digest('hex')
const {variants, indices, plan} = JSON.parse(bytes)
const keys = indices ?? variants.map((_,i) => i)
assert(keys.length === variants.length && keys.every(x => Number.isInteger(x) && x >= 0 && x < 9)
  && new Set(keys).size === keys.length, 'Invalid display order')
const v = structuredClone(variants[keys.indexOf(Number(index)-1)])
assert(v?.canvas && v.pages?.length === 1 && v.pages[0].name === '홈', 'Expected one captured home')
const blocks = v.pages[0].blocks
const backdrop = blocks.map(({plane:p},i) => ({
  i, area: Math.max(0, Math.min(p.y+p.h, 540)-Math.max(0,p.y))*p.w,
  media: p.photo && p.photo !== 'none' ? 2 : p.paths?.length && p.w*p.h >= 12000 ? 1 : 0,
})).filter(p => p.media && p.area >= 12000).sort((a,b) => b.area-a.area)
const target = layer ? Number(layer)-1 : backdrop[0]?.i
const surface = blocks[target]?.plane
assert(surface && !surface.size && surface.w > 0 && surface.h > 0,
  'Select the number of a text-free background layer explicitly')
const isPhoto = !!surface.photo && surface.photo !== 'none'
if (/^art[1-9]$/.test(surface.photo))
  assert(surface.artwork?.startsWith('data:image/jpeg;base64,'), 'Captured artwork is missing')

const bundle = await build({
  absWorkingDir:root, write:false, bundle:true, outfile:'condition.js', jsx:'automatic',
  target:'chrome114', loader:{'.webp':'dataurl','.woff2':'dataurl'},
  define:{'process.env.NODE_ENV':'"production"'},
  // Compare the exact same local build, disabling only the camera guard in
  // memory. The application sources and the captured designs are not changed.
  plugins:proposal||baseline||labels?[{name:'before-camera-guard',setup(b){
    b.onLoad({filter:/[\\/]composed[\\/]Block\.tsx$/},({path})=>{
      const current=readFileSync(path,'utf8')
      const prev=current.replace('guard={viewfinder(p,el)}','')
      assert.notEqual(current,prev,'Unexpected render path')
      return {contents:prev,loader:'tsx'}
    })
  }}]:[],
  stdin:{resolveDir:root, loader:'tsx', contents:`
    import {createRoot} from 'react-dom/client'
    import {flushSync} from 'react-dom'
    import './src/base.css'
    import {makeProject} from './src/data'
    import {startDesign} from './src/project/model'
    import {buildComposition} from './src/composed/generate'
    import {validArtwork} from './src/composed/ProjectArt'
    import {Phone} from './src/Phone'

    const root = createRoot(document.querySelector('main'))
    function chart(mode) {
      const canvas = document.createElement('canvas')
      canvas.width = canvas.height = 320
      const ctx = canvas.getContext('2d')
      const put = (x,y,w,h,tone) => {
        ctx.fillStyle='rgb('+tone+','+tone+','+tone+')'
        ctx.fillRect(x,y,w,h)
      }
      if (mode === 'busy') {
        for(let y=0;y<320;y+=10) for(let x=0;x<320;x+=10)
          put(x,y,10,10,[10,246,85,208][((x+y)/10 + Math.floor(x/30) + Math.floor(y/60))%4])
      } else put(0,0,320,320,mode === 'light' ? 246 : 16)
      const img=canvas.toDataURL('image/jpeg',.85)
      if(!validArtwork(img)) throw Error('Invalid synthetic JPEG')
      return img
    }
    const cases = ['original','light','dark','busy']
    const captions = ['원본','밝은 배경','어두운 배경','복잡한 배경']
    const imgs = ['', ...cases.slice(1).map(chart)]
    window.paint = async ({v,tabs,screens,target,freeze}) => {
      const cells=cases.map((key,i)=>{
        const copy=structuredClone(v)
        const bg=copy.pages[0].blocks[target].plane
        if(i && !freeze) {
          // Replace only in-memory artwork. Keep authored shade, shape and interactions.
          Object.assign(bg,{photo:'art1',artwork:imgs[i],paths:[]})
        }
        const design={name:'검토',variants:[copy]}
        const outline={name:design.name,tabs,screens,directions:[],bindings:''}
        const p=buildComposition(startDesign(makeProject('검토'),'app'),
          {design,index:0,origin:'ai',prompt:'검토',outline})
        const screen=p.screens[0]
        // Match by identity before attaching numeric annotations, never by source text.
        const id=screen.elements.find(e=>e.block?.plane===bg)?.id
        if(!id)throw Error('Canvas projection omitted the selected layer')
        return {key,p,screen,id}
      })
      flushSync(()=>root.render(cells.map(({key,p,screen},i)=>
        <section key={key+freeze} data-mode={key}>
          <header>{captions[i]}</header><Phone p={p} mode="run" screen={screen} onPage={()=>{}}/>
        </section>)))
      await document.fonts.ready
      await Promise.all([...document.images].map(el=>el.decode()))
      const wait=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
      await wait()
      for (const [i,{key,id,screen}] of cells.entries()){
        const cell=document.querySelector('section[data-mode='+key+']')
        const node=cell.querySelector('[data-element="'+id+'"]')
        node.dataset.background='1'
        if(i && freeze) {
          // Movement with an unchanged overlay. Retain the real shadow element and
          // cover only the underlying static image. No camera or video APIs.
          const img=node.querySelector('.uip-photo > [data-plate]')
          const fixed=new Image()
          fixed.src=imgs[i]
          await fixed.decode()
          img.style.visibility='hidden'
          Object.assign(fixed.style,{position:'absolute',inset:0,width:'100%',height:'100%',objectFit:'cover'})
          img.after(fixed)
        }
        const els=[...cell.querySelectorAll('[data-plane]')]
        const routes=new Map()
        els.forEach((node,pos)=>{
          const el=screen.elements.find(x=>x.id===node.dataset.element)
          const route=el.block?.items?.[0]
          if(route&&!routes.has(route))routes.set(route,routes.size+1)
          node.dataset.ordinal=String(pos+1)
          if(route)node.dataset.route=String(routes.get(route))
        })
      }
      await wait()
    }
  `},
})

// Measure actual first-frame hit testing and text boxes, not design coordinates.
function annotate({proposal,labels}){
  const box=node=>{
    const b=node.getBoundingClientRect()
    return {x:b.left,y:b.top,w:b.width,h:b.height}
  }
  const area=({w,h})=>w*h
  function intersect(a,b){
    const x=Math.max(a.x,b.x),y=Math.max(a.y,b.y)
    return {x,y,w:Math.max(0,Math.min(a.x+a.w,b.x+b.w)-x),h:Math.max(0,Math.min(a.y+a.h,b.y+b.h)-y)}
  }
  const groups=[]
  const summary=[]
  if(labels){
    const root=document.createElement('div')
    root.style.position='absolute'
    root.innerHTML='<svg width="0" height="0">'+[8,13].map(limit=>{
      const levels=Array.from({length:51},(_,i)=>i<=limit?0:(1-limit/i).toFixed(5)).join(' ')
      return '<filter id="testtone'+limit+'" color-interpolation-filters="linearRGB">'+
        '<feColorMatrix type="luminanceToAlpha"/><feComponentTransfer><feFuncA type="table" tableValues="'+levels+'"/>'+
        '</feComponentTransfer><feComposite operator="over" in2="SourceGraphic"/></filter>'
    }).join('')+'</svg>'
    document.body.append(root)
  }
  const rgb=value=>value.match(/[\d.]+/g).slice(0,3).map(Number)
  for (const cell of document.querySelectorAll('section[data-mode]')) {
    const key=cell.dataset.mode
    const scroll=cell.querySelector('.ph-scroll')
    const view=box(scroll)
    const bg=cell.querySelector('[data-background]')
    const art=intersect(box(bg),view)
    if(!area(art))throw Error('No visible background in the initial viewport')
    const shadow=bg.querySelector('.photo-shadow')
    const controls=[]
    const row={key,scrollOverflow:scroll.scrollHeight-scroll.clientHeight,
      shadow:!shadow?'none':getComputedStyle(shadow).backgroundImage.startsWith('url(')?'adaptive':'gradient',
      controls,unmeasured:[]}
    summary.push(row)
    function mark(node,type,color,minimum,extra={}){
      const layer=node.closest('[data-plane]')
      const ordinal=Number(layer.dataset.ordinal)
      const rect=intersect(intersect(box(node),view),box(layer))
      if(!area(rect)){
        row.unmeasured.push({ordinal,type,reason:'outside'})
        return
      }
      // Separate passes prevent an overlapping label contributing another's ink.
      let slot=groups.findIndex(items=>!items.some(m=>area(intersect(m.rect,rect))>0))
      if(slot<0)slot=groups.push([])-1
      groups[slot].push({key,ordinal,type,color,minimum,rect,
        overBackdrop:area(intersect(art,rect))>0,...extra})
      node.dataset.probe=String(slot)
    }
    for (const el of cell.querySelectorAll('[data-plane]')) {
      const ordinal=Number(el.dataset.ordinal)
      const copy=el.querySelector('.canvas-copy')
      if(copy){
        if(labels && area(intersect(box(copy),art)) && rgb(getComputedStyle(copy).color).every(v=>v>=248)){
          const px=parseFloat(getComputedStyle(copy).fontSize)
          const limit=px>=24||px>=18.67&&Number(getComputedStyle(copy).fontWeight)>=700?13:8
          Object.assign(copy.style,{position:'relative',isolation:'isolate'})
          const layer=document.createElement('span')
          Object.assign(layer.style,{position:'absolute',inset:'0 -7px',pointerEvents:'none',zIndex:-1,
            backdropFilter:'url(#testtone'+limit+')',maskComposite:'intersect',
            maskImage:'linear-gradient(to right, transparent, black 7px, black calc(100% - 7px), transparent), linear-gradient(transparent,black 3px,black calc(100% - 3px),transparent)'})
          copy.prepend(layer)
        }
        if(proposal && area(intersect(box(copy),art))){
          Object.assign(copy.style,{background:'#05101c99',borderRadius:'9px',boxShadow:'0 0 0 5px #05101c99'})
        }
        const style=getComputedStyle(copy)
        const size=parseFloat(style.fontSize),weight=Number(style.fontWeight)
        mark(copy,'text',rgb(style.color),size>=24||size>=18.67&&weight>=700?3:4.5,{
          fontPx:+size.toFixed(2),overflow:copy.scrollHeight>copy.clientHeight+1||copy.scrollWidth>copy.clientWidth+1,
        })
      }
      // Focus brackets and single-colour line art only. Do not rate filled
      // illustrations, gradient masks or the replacement photo itself as text.
      const svg=el.querySelector('svg.canvas-ink')
      if(el!==bg && svg && area(intersect(box(svg),art))){
        const paths=[...svg.querySelectorAll(':scope > path:not([data-keyline])')]
        const strokes=new Set(paths.map(p=>getComputedStyle(p).stroke))
        if(paths.length && paths.every(p=>getComputedStyle(p).fill==='none')
           && strokes.size===1 && [...strokes][0].startsWith('rgb(')){
          if(proposal)for(const p of paths){
            const edge=p.cloneNode()
            edge.dataset.keyline=''
            edge.setAttribute('stroke','#071420b3')
            edge.setAttribute('stroke-width',String(parseFloat(getComputedStyle(p).strokeWidth)+2))
            p.before(edge)
          }
          mark(svg,'stroke',rgb([...strokes][0]),3)
        }else row.unmeasured.push({ordinal,type:'drawing',reason:'complex'})
      }
      const btn=el.querySelector('button.canvas-layer')
      if(!btn)continue
      const b=box(btn),shown=area(intersect(b,view))/area(b)
      const hit=(dx,dy)=>{
        const winner=document.elementFromPoint(b.x+dx*b.w,b.y+dy*b.h)?.closest('[data-plane]')
        return winner===el?2:el.dataset.route&&winner?.dataset.route===el.dataset.route?1:0
      }
      let direct=0,same=0
      for(let y=1;y<=9;y++)for(let x=1;x<=9;x++){
        const h=hit(x/10,y/10)
        if(h===2)direct++
        if(h>0)same++
      }
      const center=hit(.5,.5)
      controls.push({ordinal,visible:+shown.toFixed(3),center:!!center,centerDirect:center===2,
        direct81:direct,route81:same,shortSidePx:+Math.min(b.w,b.h).toFixed(1)})
    }
  }
  return {groups,summary}
}

// Two screenshots of black and white glyphs reveal where the browser
// actually painted ink after font fitting, clipping and compositing.
async function measure({images,marks}) {
  const pixels=await Promise.all(images.map(async source=>{
    const img=new Image()
    img.src='data:image/png;base64,'+source
    await img.decode()
    const c=document.createElement('canvas')
    c.width=img.naturalWidth;c.height=img.naturalHeight
    const ctx=c.getContext('2d')
    ctx.drawImage(img,0,0)
    return ctx.getImageData(0,0,c.width,c.height)
  }))
  const [under,black,white]=pixels
  const scale=under.width/innerWidth
  const channel=n=>n<=10?n/(255*12.92):((n/255+.055)/1.055)**2.4
  const lum=(r,g,b)=>.2126*channel(r)+.7152*channel(g)+.0722*channel(b)
  return marks.map(({rect,color,...item})=>{
    const foreground=lum(...color)
    const ratios=[]
    for(let y=Math.floor(scale*rect.y);y<Math.ceil(scale*(rect.y+rect.h));y++)
      for(let x=Math.floor(scale*rect.x);x<Math.ceil(scale*(rect.x+rect.w));x++){
        const i=4*(y*under.width+x)
        if(white.data[i]-black.data[i]<128)continue
        const bg=lum(under.data[i],under.data[i+1],under.data[i+2])
        ratios.push((Math.max(foreground,bg)+.05)/(Math.min(foreground,bg)+.05))
      }
    ratios.sort((a,b)=>a-b)
    const pct=q=>ratios.length?+ratios[Math.floor(q*(ratios.length-1))].toFixed(3):null
    return {...item,inkPixels:ratios.length,p05:pct(.05),median:pct(.5),
      lowPct:ratios.length?+(100*ratios.filter(r=>r<item.minimum).length/ratios.length).toFixed(2):null}
  })
}

const file=ext=>bundle.outputFiles.find(x=>x.path.endsWith(ext)).text
const browser=await chromium.launch({channel:'chrome',headless:true,args:[
  '--disable-background-networking','--disable-component-update','--disable-gpu',
  '--host-resolver-rules=MAP * ~NOTFOUND',
]})
try{
  const context=await browser.newContext({offline:true,acceptDownloads:false,serviceWorkers:'block',
    viewport:{width:1362,height:694},deviceScaleFactor:2,locale:'ko-KR',reducedMotion:'reduce',
    permissions:[]})
  let blocked=0
  await context.route('**/*',r=>{blocked++;return r.abort()})
  await context.routeWebSocket('**/*',s=>{blocked++;s.close()})
  const page=await context.newPage()
  const errors=[]
  page.on('pageerror',e=>errors.push(e.name))
  await page.setContent(`<!doctype html><html lang="ko"><head>
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; font-src data:; style-src 'unsafe-inline'">
    </head><body><main></main><style id="probe"></style></body></html>`)
  await page.addStyleTag({content:file('.css')+`
    body{margin:0;background:#edf0f3}main{display:flex;gap:18px;padding:0 18px}
    section[data-mode]{width:318px}section[data-mode]>header{height:51px;display:grid;
      place-items:center;font:700 16px Pretendard;color:#12243a}
    *{animation:none!important;transition:none!important}
  `})
  // about:blank is intentionally not an HTTP origin. Only the ephemeral
  // project ID needs a substitute in this isolated document.
  await page.evaluate(()=>{
    let local=0
    crypto.randomUUID??=()=> '00000000-0000-4000-8000-'+String(++local).padStart(12,'0')
  })
  await page.evaluate(file('.js'))
  const audit={slot:Number(index),plane:target+1,proposal,baseline,labels,originalKind:isPhoto?'photo':'other',
    sourceUnchanged:false,blocked:0,runs:{}}
  const files=[]
  for(const mode of (isPhoto?['fixed','updated']:['updated'])){
    await page.evaluate(payload=>window.paint(payload),{v,tabs:plan.tabs,target,
      screens:plan.screens.map(({name})=>({name,goal:''})),freeze:mode==='fixed'})
    await page.mouse.move(0,0)
    const {groups,summary}=await page.evaluate(annotate,{proposal,labels})
    files.push([mode+'.png',await page.screenshot({scale:'css'})])
    const readings=[]
    for(const [k,marks] of groups.entries()){
      const images=[]
      for(const color of ['transparent','black','white']){
        await page.evaluate(({k,color})=>{
          const sel='[data-probe="'+k+'"]'
          document.querySelector('#probe').textContent=
            '.canvas-copy'+sel+'{-webkit-text-fill-color:'+color+'!important;text-shadow:none!important}'+
            'svg.canvas-ink'+sel+'>path:not([data-keyline]){stroke:'+color+'!important}'
        },{k,color})
        images.push((await page.screenshot()).toString('base64'))
      }
      await page.evaluate(()=>{document.querySelector('#probe').textContent=''})
      readings.push(...await page.evaluate(measure,{images,marks}))
    }
    for(const row of summary){
      row.readings=readings.filter(m=>m.key===row.key)
      row.centerBlocked=row.controls.filter(c=>c.visible>=.99&&!c.center).length
      row.partlyHidden=row.controls.filter(c=>c.visible<.99).length
    }
    audit.runs[mode]=summary
  }
  assert.equal(errors.length,0,'Rendering error')
  assert.equal(blocked,0,'Unexpected external request')
  assert.equal(dig(bytes),dig(readFileSync(source)),'Input changed while auditing')
  audit.sourceUnchanged=true
  const dir=mkdtempSync(join(root,'.local','night-1221','folio-condition-'+index+'-'))
  for(const [name,b] of [...files,['metrics.json',JSON.stringify(audit,null,2)]]){
    writeFileSync(join(dir,name),b,{flag:'wx',mode:0o600})
  }
  console.log(dir)
  for(const [mode,rows] of Object.entries(audit.runs))for(const row of rows){
    const values=row.readings.filter(r=>r.overBackdrop)
      .map(r=>[r.type,r.ordinal,r.p05,r.lowPct].join('/'))
    console.log(mode,row.key,row.shadow,'blocked',row.centerBlocked,'clipped',row.partlyHidden,...values)
  }
}finally{await browser.close()}
