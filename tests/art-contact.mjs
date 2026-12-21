// node tests/art-contact.mjs
// Offline only. Synthetic JPEG input, local bundled art, in-memory DOM pixels.
import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {chromium} from 'playwright'
import sharp from 'sharp'
import {readFileSync} from 'node:fs'

const source=String.raw`
 import {createRoot} from 'react-dom/client'
 import {flushSync} from 'react-dom'
 import {Photo} from './src/composed/PhotoPlate'
 import {artContact,artContactTile,builtinArtContact} from './src/composed/ArtContact'
 import {splitArtwork,validArtwork} from './src/composed/ProjectArt'

 const root=createRoot(document.querySelector('main'))
 const check=(ok,reason)=>{if(!ok)throw Error(reason)}
 async function decode(url){
  check(validArtwork(url)&&url.length<=45000,'bad preview JPEG')
  const img=new Image()
  img.src=url
  await img.decode()
  check(img.naturalWidth===224&&img.naturalHeight===224,'unexpected preview size')
  return img
 }
 window.synthetic=async()=>{
  const sheet=document.createElement('canvas')
  sheet.width=sheet.height=1024
  const c=sheet.getContext('2d',{willReadFrequently:true})
  c.fillStyle='#fff'
  c.fillRect(0,0,1024,1024)
  const ys=[0,326,692,1024]
  const xs=[[0,353,669,1024],[0,329,695,1024],[0,347,678,1024]]
  for(let j=0;j<9;j++){
   const r=Math.floor(j/3),col=j%3,x=xs[r][col],y=ys[r]
   c.fillStyle='rgb('+(col*90)+','+(r*90)+',58)'
   c.fillRect(x,y,xs[r][col+1]-x-4,ys[r+1]-y-4)
   c.fillStyle='#edf7ff'
   c.fillRect((x+xs[r][col+1])/2-85,(y+ys[r+1])/2-53,36,36)
  }
  const url=sheet.toDataURL('image/jpeg',.98)
  const tiles=await splitArtwork(url)
  const paintings=tiles.map(image=>({image}))
  const previews=[]
  for(let i=1;i<=9;i++){
   const result=await artContact(url,i)
   check(result===await artContact(paintings,i),'editor split mismatch')
   check(result===await artContactTile(tiles[i-1]),'explicit tile mismatch')
   const img=await decode(result)
   previews.push(result)
   c.drawImage(img,0,0)
   for(const x of [1,112,222])for(const y of [1,112,222]){
    const [a,b,d]=c.getImageData(x,y,1,1).data
    check(Math.abs(a-((i-1)%3)*90)+Math.abs(b-Math.floor((i-1)/3)*90)+Math.abs(d-58)<18,
      'wrong cell or visible gutter')
   }
   check(c.getImageData(65,87,1,1).data[2]>230,'rotated or reflected artwork')
  }
  check(new Set(previews).size===9,'duplicate cells')
  const privateCells=Array.from({length:9},(_,i)=>({
   get image(){if(i!==5)throw Error('unrelated cell access');return tiles[i]}
  }))
  check(await artContact(privateCells,6)===previews[5],'looked outside selected cell')
  const text='private-comment',raw=atob(tiles[0].split(',')[1])
  const tagged=raw.slice(0,2)+String.fromCharCode(255,254,0,text.length+2)+text+raw.slice(2)
  const clean=await artContactTile('data:image/jpeg;base64,'+btoa(tagged))
  check(clean&&!atob(clean.split(',')[1]).includes(text),'embedded metadata leaked')
  for(const i of [-1,0,3.2,10,NaN,Infinity,'1',null,undefined]){
   check(await artContact(paintings,i)===undefined,'bad index accepted')
  }
  const unsafe=['https://example.invalid/forbidden','blob:unsafe','file:///not-allowed',
   'data:image/svg+xml;base64,AAAA','data:image/jpeg;base64,/9j/AAAA/9k=',null,undefined]
  for(const item of unsafe){
   check(await artContact(item,3)===undefined,'bad sheet accepted')
   check(await artContactTile(item)===undefined,'bad tile accepted')
   check(await artContact(Array(9).fill({image:item}),4)===undefined,'bad painting accepted')
  }
  check(await artContact(tiles[0],1)===undefined,'unexpected tile used as a sheet')
  check(await artContactTile(url)===undefined,'whole sheet accepted as a tile')
  check(await artContact(paintings.slice(1),2)===undefined,'missing cells fallback')
  for(const id of [...unsafe,'','sea01','sea0','sport10','daily17','art1','daily1/../sea2','sea2\n',1]){
   check(await builtinArtContact(id)===undefined,'invalid media ID accepted')
  }
  return previews.length
 }
 window.show=async(group,n,width,height)=>{
  const ids=Array.from({length:n*n},(_,i)=>group+(i+1))
  const contacts=await Promise.all(ids.map(builtinArtContact))
  check(new Set(contacts).size===ids.length,'duplicate built-in cells')
  await Promise.all(contacts.map(decode))
  const frame={position:'relative',width,height}
  flushSync(()=>root.render(ids.map((id,i)=><div key={id}>
   <section><aside style={frame}><Photo id={id}/></aside></section>
   <section><aside style={frame}><Photo id="art1" artwork={contacts[i]}/></aside></section>
  </div>)))
  const cells=Array.from(document.querySelectorAll('main>div'))
  check(cells.length===ids.length,'missing renderer elements')
  for(const [i,node] of cells.entries()){
   const image=node.querySelector('img')
   await image.decode()
   check(getComputedStyle(image).objectFit==='cover','custom artwork not centre-cropped')
   const plate=node.querySelector('span[data-plate]')
   const host=plate.parentElement.getBoundingClientRect(),box=plate.getBoundingClientRect()
   const dx=host.left+width/2-box.left,dy=host.top+height/2-box.top
   const cell=Math.max(width,height)*1.03
   check(plate.dataset.plate===group&&Math.abs(box.width-n*cell)<.1&&Math.abs(box.height-n*cell)<.1&&
    Math.abs(dx-(i%n+.5)*cell)<.1&&Math.abs(dy-(Math.floor(i/n)+.5)*cell)<.1,
    'changed CSS crop coordinates')
  }
  await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)))
 }
`
const bundle=await build({stdin:{contents:source,loader:'tsx',resolveDir:process.cwd()},
 target:'chrome114',jsx:'automatic',bundle:true,write:false,outfile:'bundle.js',minify:true,
 loader:{'.webp':'dataurl'},define:{'process.env.NODE_ENV':'"production"'}})
const part=ext=>bundle.outputFiles.find(f=>f.path.endsWith(ext)).text
const js=part('.js'),css=part('.css')
const sheets={sea:3,sport:3,daily:4}
for(const name of Object.keys(sheets)){
 const b64=readFileSync('src/media/'+name+'.webp').toString('base64')
 assert.equal((css+js).split(b64).length,2,'sheet must be bundled exactly once')
}
const browser=await chromium.launch({channel:'chrome',headless:true,args:[
 '--disable-background-networking','--disable-component-update','--disable-gpu','--host-resolver-rules=MAP * ~NOTFOUND'
]})
try{
 const ctx=await browser.newContext({offline:true,acceptDownloads:false,serviceWorkers:'block',
  viewport:{width:1792,height:896},deviceScaleFactor:1})
 let requests=0,errors=0
 await ctx.route('**/*',route=>{requests++;return route.abort()})
 await ctx.routeWebSocket('**/*',socket=>{requests++;socket.close()})
 const page=await ctx.newPage()
 page.on('pageerror',()=>errors++)
 await page.setContent(`<!doctype html><meta http-equiv="Content-Security-Policy"
  content="default-src 'none';img-src data:;style-src 'unsafe-inline'">
  <style>body{margin:0}main{display:flex;flex-wrap:wrap}main>div{display:flex}
   section{position:relative;width:224px;height:224px}${css}</style><main></main>`)
 await page.evaluate(js)
 assert.equal(await page.evaluate(()=>window.synthetic()),9)
 // Compare rendered CSS to re-encoded JPEG in memory. JPEG loss and the
 // browser's fractional CSS edge rounding preclude byte-for-byte equality.
 let count=0,worst=0
 for(const [group,n] of Object.entries(sheets))for(const [w,h] of [[224,224],[224,112],[112,224]]){
  await page.evaluate(args=>window.show(...args),[group,n,w,h])
  const {data,info}=await sharp(await page.screenshot()).removeAlpha().raw().toBuffer({resolveWithObject:true})
  for(let i=0;i<n*n;i++){
   const left=448*(i%4),top=224*Math.floor(i/4)
   let diff=0
   for(let y=top;y<top+h;y++){
    const row=(y*info.width+left)*3
    for(let x=row;x<row+w*3;x++)diff+=Math.abs(data[x]-data[x+224*3])
   }
   const error=diff/(w*h*3)
   assert.ok(error<12,'visible crop differs from '+group+(i+1)+' (mean error '+error.toFixed(2)+')')
   worst=Math.max(error,worst)
   count++
  }
 }
 assert.equal(count,102)
 assert.equal(errors,0)
 assert.equal(requests,0)
 console.log('PASS 9 custom cells, 34 built-ins × 3 aspect ratios, single embedding, no network. Worst RGB MAE',worst.toFixed(2))
}finally{
 await browser.close()
}
