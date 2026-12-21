/**
 * node training/folio_sheet.mjs 1    (or 2, 3)
 * node training/folio_sheet.mjs --reference    (archived example only)
 * node training/folio_sheet.mjs --check        (in-memory checks, no files)
 * Assemble local screenshots, never request or regenerate a design. Round
 * metadata uses zero-based indices, while the PNG filenames start at one.
 * Only the reference archive predates the per-slot capture manifest.
 */
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import sharp from 'sharp'
import {lstatSync,readFileSync,realpathSync,writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {join,relative} from 'node:path'

const project=realpathSync(fileURLToPath(new URL('../',import.meta.url)))
function requireThat(ok,message){
  if(!ok)throw Error(message)
}
function folder(mode){
  const reference=mode==='--reference'
  requireThat(reference||/^[123]$/.test(mode),'Choose 1, 2, 3 or --reference')
  const parts=reference?['glass','look-sea']:['showcase-1221','round-'+mode]
  let here=project
  for(const part of ['.local',...parts]){
    here=join(here,part)
    requireThat(lstatSync(here).isDirectory()&&realpathSync(here)===here,'Unsafe gallery directory')
  }
  return here
}
function read(path,limit){
  const st=lstatSync(path,{throwIfNoEntry:false})
  if(!st)return
  requireThat(st.isFile()&&st.nlink===1&&st.size<=limit&&realpathSync(path)===path,'Unsafe gallery input')
  const data=readFileSync(path)
  requireThat(data.length===st.size,'Changing gallery input')
  return data
}

// An unconfirmed file may have been written just before a failed capture.
// Do not use it. A missing slot never borrows a neighbour or another run.
function slots(result,reference){
  const variants=result?.variants
  requireThat(Array.isArray(variants)&&variants.length<=9,'Invalid variant list')
  const legacy=reference&&result.indices===undefined&&result.captures===undefined
  if(legacy)requireThat(variants.length===9,'Incomplete legacy manifest')
  const indices=legacy?variants.map((_,i)=>i):result.indices
  const captures=legacy?indices:result.captures
  for(const list of [indices,captures]){
    requireThat(Array.isArray(list)&&list.length<=9&&new Set(list).size===list.length&&
      list.every(i=>Number.isInteger(i)&&i>=0&&i<9),'Invalid gallery indices')
  }
  requireThat(indices.length===variants.length&&captures.every(i=>indices.includes(i)),'Inconsistent gallery')
  return Array.from({length:9},(_,i)=>{
    const at=indices.indexOf(i)
    if(at===-1)return {status:'시안 미생성'}
    const title=variants[at]?.title
    requireThat(typeof title==='string'&&title.trim()&&title.isWellFormed()&&Array.from(title).length<=64&&
      !/[\p{Cc}\u202a-\u202e\u2066-\u2069]/u.test(title),'Invalid design title')
    return {title:title.trim(),status:captures.includes(i)?'':'화면 캡처 미완료'}
  })
}

async function load(dir,reference){
  let result
  try{result=JSON.parse(read(join(dir,'result.json'),16*1024*1024).toString('utf8'))}
  catch{throw Error('Missing or invalid result.json')}
  const entries=slots(result,reference)
  for(const [i,item] of entries.entries()){
    if(item.status)continue
    const png=read(join(dir,'home-'+(i+1)+'.png'),8*1024*1024)
    if(!png){item.status='화면 파일 없음';continue}
    try{
      requireThat(png.subarray(0,8).toString('hex')==='89504e470d0a1a0a','Invalid PNG')
      const img=sharp(png,{failOn:'warning',limitInputPixels:2000000})
      const meta=await img.metadata()
      const {width,height}=meta
      requireThat(meta.format==='png'&&meta.depth==='uchar'&&meta.channels===3&&!meta.orientation&&
        !meta.pages&&width>=180&&width<=1000&&height>=320&&height<=1800,'Invalid capture')
      const raw=await img.raw().toBuffer()
      // Extend the neutral phone surround into the margin, not over the image.
      const color=offset=>'#'+raw.subarray(offset,offset+3).toString('hex')
      Object.assign(item,{width,height,raw,url:'data:image/png;base64,'+png.toString('base64'),
        top:color(0),bottom:color(raw.length-3)})
    }catch{item.status='화면 파일 확인 실패'}
  }
  return entries
}

async function render(items){
  const width=Math.max(479,...items.map(v=>v.width||0))
  const height=Math.max(920,...items.map(v=>v.height||0))
  const margin=30,gap=28,pad=30,header=90
  const w=width+pad*2,h=height+header+pad
  const viewport={width:3*w+2*(margin+gap),height:3*h+2*(margin+gap)}
  const font=readFileSync(join(project,'node_modules/pretendard/dist/web/variable/woff2/PretendardVariable.woff2'))
  const browser=await chromium.launch({channel:'chrome',headless:true,args:[
    '--disable-background-networking','--disable-component-update','--disable-gpu','--no-first-run',
    '--host-resolver-rules=MAP * ~NOTFOUND'
  ]})
  try{
    const ctx=await browser.newContext({offline:true,serviceWorkers:'block',acceptDownloads:false,
      viewport,deviceScaleFactor:1,locale:'ko-KR',reducedMotion:'reduce'})
    let attempts=0
    await ctx.route('**/*',route=>{attempts++;return route.abort()})
    await ctx.routeWebSocket('**/*',socket=>{attempts++;socket.close()})
    const page=await ctx.newPage()
    await page.setContent(`<!doctype html><html lang="ko"><head>
      <meta http-equiv="Content-Security-Policy" content="default-src 'none';img-src data:;style-src 'unsafe-inline'">
      <style>
        *{box-sizing:border-box}
        body{margin:0;display:grid;background:#f5f7fb;font-family:Pretendard,sans-serif;font-synthesis:none}
        article{border-radius:36px;background:#e8edf4}
        header{display:flex;align-items:center;justify-content:center;gap:14px;color:#102345}
        b{font-size:25px;line-height:42px;min-width:54px;text-align:center;border-radius:12px;
          background:#ffffffde;color:#2552dd;font-weight:750;font-variant-numeric:tabular-nums}
        strong{font-size:32px;line-height:1.18;letter-spacing:-.032em;font-weight:740;
          text-align:center;overflow-wrap:anywhere;word-break:keep-all}
        section{display:grid;place-items:center;color:#56637b;font-size:25px;font-weight:570}
        section.empty{border:2px dashed #becadb;border-radius:48px}
        img{display:block}
      </style></head><body></body></html>`)
    // Titles are text nodes only. URLs come exclusively from validated local PNGs.
    const positions=await page.evaluate(async ({items,width,height,margin,gap,pad,header,w,font})=>{
      const face=new FontFace('Pretendard',Uint8Array.from(atob(font),c=>c.charCodeAt(0)).buffer,{weight:'100 900'})
      document.fonts.add(await face.load())
      const px=n=>n+'px'
      Object.assign(document.body.style,{padding:px(margin),gap:px(gap),gridTemplateColumns:'repeat(3,'+px(w)+')'})
      const images=[]
      for(const [i,row] of items.entries()){
        const card=document.createElement('article')
        card.style.padding='0 '+px(pad)+' '+px(pad)
        if(row.url)card.style.background='linear-gradient(#ffffff75,transparent '+px(header)+'),linear-gradient('+row.top+','+row.bottom+')'
        const label=document.createElement('header')
        label.style.height=px(header)
        const number=document.createElement('b')
        number.textContent=String(i+1).padStart(2,'0')
        const title=document.createElement('strong')
        title.textContent=row.title||''
        label.append(number)
        if(row.title)label.append(title)
        const area=document.createElement('section')
        Object.assign(area.style,{width:px(width),height:px(height)})
        if(row.url){
          // Use integer alignment even if captures differ by a single pixel.
          area.style.placeItems='start'
          const img=new Image()
          img.style.marginLeft=px(Math.floor((width-row.width)/2))
          img.style.marginTop=px(Math.floor((height-row.height)/2))
          img.src=row.url
          area.append(img)
          images.push(img)
        }else{
          images.push(null)
          area.className='empty'
          area.textContent=row.status
        }
        card.append(label,area)
        document.body.append(card)
      }
      await Promise.all(images.map(img=>img?.decode()))
      await document.fonts.ready
      for(const title of document.querySelectorAll('strong')){
        for(let n=31;n>=15&&(title.offsetHeight>header-10||title.scrollWidth>title.clientWidth+1);n--)
          title.style.fontSize=px(n)
        if(title.offsetHeight>header-10||title.scrollWidth>title.clientWidth+1)throw Error('Title overflow')
      }
      if(document.body.scrollHeight>innerHeight||document.body.scrollWidth>innerWidth)throw Error('Grid overflow')
      return images.map(img=>{
        if(!img)return null
        const {x,y,width,height}=img.getBoundingClientRect()
        return {left:x,top:y,width,height}
      })
    },{items:items.map(({raw,...row})=>row),width,height,margin,gap,pad,header,w,font:font.toString('base64')})
    const png=await page.screenshot({type:'png',animations:'disabled'})
    requireThat(!attempts,'Blocked network request')
    const raw=await sharp(png).removeAlpha().raw().toBuffer()
    for(const [i,row] of items.entries()){
      const p=positions[i]
      if(!row.raw){requireThat(!p,'Unexpected image');continue}
      requireThat(p&&Number.isInteger(p.left)&&Number.isInteger(p.top)&&
        p.width===row.width&&p.height===row.height,'Capture rescaled')
      for(let y=0;y<p.height;y++){
        const start=((p.top+y)*viewport.width+p.left)*3
        const line=p.width*3
        requireThat(raw.subarray(start,start+line).equals(row.raw.subarray(y*line,(y+1)*line)),'Capture pixels changed')
      }
    }
    return png
  }finally{await browser.close()}
}

async function main(){
  const mode=process.argv[2]
  requireThat(process.argv.length===3,'Choose a single round')
  if(mode==='--check'){
    for(const input of ['0','4','01','../1','1/../../glass/look-sea','--reference/']){
      assert.throws(()=>folder(input),/Choose/)
    }
    const input={variants:[{title:'여덟 번째'},{title:'둘째'}],indices:[7,1],captures:[1]}
    const cards=slots(input,false)
    assert.equal(cards.length,9)
    assert.equal(cards[1].title,'둘째')
    assert.equal(cards[1].status,'')
    assert.equal(cards[7].status,'화면 캡처 미완료')
    assert.equal(cards.filter(v=>v.status==='시안 미생성').length,7)
    for(const invalid of [{indices:[7,7]},{indices:[7,9]},{captures:[2]},{captures:[1,1]},{indices:undefined}]){
      assert.throws(()=>slots({...input,...invalid},false))
    }
    cards[1]={title:'<img src="/invalid">',status:'화면 파일 없음'}
    await render(cards)
    console.log('PASS sparse gallery, invalid paths, manifest checks, text-only titles')
    return
  }
  const dir=folder(mode)
  const items=await load(dir,mode==='--reference')
  const png=await render(items)
  requireThat(folder(mode)===dir,'Changed directory')
  for(let n=1;n<=100;n++){
    const dest=join(dir,n===1?'folio.png':'folio-'+n+'.png')
    try{writeFileSync(dest,png,{mode:0o600,flag:'wx'})}
    catch(err){if(err.code==='EEXIST')continue;throw err}
    console.log(relative(project,dest),items.filter(v=>v.raw).length+'/9 verified')
    return
  }
  throw Error('No unused output filename')
}

await main()
