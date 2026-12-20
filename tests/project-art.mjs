import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {chromium} from 'playwright'

// Exercise real browser JPEG encoding, editing and restoration without any API
// key, generated assets, saved projects, or requests to an external origin.
const source=String.raw`
 import {createRoot} from 'react-dom/client'
 import {useState} from 'react'
 import {BlockControls} from './src/composed/BlockControls'
 import {CanvasLayer} from './src/composed/Canvas'
 import {validPlane,photoId} from './src/composed/CanvasModel'
 import {outlineStyle} from './src/composed/distinct'
 import {splitArtwork,validArtwork} from './src/composed/ProjectArt'
 const plane={x:30,y:10,w:300,h:200,fill:'#042041',end:'none',radius:8,stroke:'none',edge:0,
  color:'#000000',size:0,weight:550,align:'c',icon:'',paths:[],photo:'art5',shade:[10,50]}
 const el={id:'a',type:'card',label:'중앙',block:{kind:'text',span:'full',items:[],label:'중앙',plane}}
 function App({artwork}){
  const [item,change]=useState({...el,block:{...el.block,plane:{...plane,artwork}}})
  const p=item.block.plane
  if(!validPlane(p))throw Error('invalid plane after edit')
  return <>
   <main style={{width:300,height:200}}><CanvasLayer el={item} layer={p} live={false}/></main>
   <BlockControls el={item} change={change}/>
   <output>{JSON.stringify([p.photo,p.shade,p.artwork===artwork])}</output>
  </>
 }
 window.verify=async()=>{
  const sheet=document.createElement('canvas')
  sheet.width=sheet.height=1024
  const ctx=sheet.getContext('2d')
  const xs=[0,354,669,1024],ys=[0,327,696,1024]
  // The ideal cuts at 341 and 683 would leak the adjacent panels.
  ctx.fillStyle='#fff'
  ctx.fillRect(0,0,1024,1024)
  for(let i=0;i<9;i++){
   const r=Math.floor(i/3),c=i%3
   ctx.fillStyle='rgb('+(c*90)+','+(r*90)+',50)'
   ctx.fillRect(xs[c],ys[r],xs[c+1]-xs[c]-4,ys[r+1]-ys[r]-4)
  }
  const tiles=await splitArtwork(sheet.toDataURL('image/jpeg',.98))
  if(tiles.length!==9)throw Error('missing artwork')
  for(const [i,tile] of tiles.entries()){
   if(!validArtwork(tile)||!validPlane({...plane,artwork:tile})||tile.length>45000)throw Error('bad jpeg')
   const img=new Image()
   img.src=tile
   await img.decode()
   const n=img.naturalWidth
   if(img.naturalHeight!==n||n<264)throw Error('bad dimensions')
   ctx.drawImage(img,0,0)
   for(const x of [1,n>>1,n-2])for(const y of [1,n>>1,n-2]){
    const [r,g,b]=ctx.getImageData(x,y,1,1).data
    if(Math.abs(r-i%3*90)+Math.abs(g-Math.floor(i/3)*90)+Math.abs(b-50)>12)throw Error('panel bleed '+i)
   }
  }
  if(!validPlane(plane)||photoId('art0')||photoId('art10')||!photoId('art9'))throw Error('art ids')
  for(const value of ['https://external.invalid/','data:image/svg+xml;base64,AAAA','data:image/jpeg;base64,/9j/AAAA/9k=',
    tiles[0].slice(0,-4),tiles[0]+'A'.repeat(45001)]){
   if(validPlane({...plane,artwork:value}))throw Error('accepted a bad source')
  }
  if(validPlane({...plane,photo:'daily1',artwork:tiles[0]}))throw Error('legacy photo with artwork')
  const nav={labels:[true],icons:[false],inline:[false]}
  const continuity=outlineStyle({title:'홈',canvas:{nav},pages:[{blocks:[{...el.block,plane:{...plane,artwork:tiles[4]}}]}]})
  if(!continuity.includes('@art5')||continuity.includes('base64'))throw Error('unexpected continuity payload')
  const noise=ctx.createImageData(1024,1024)
  for(let i=0;i<noise.data.length;i++)noise.data[i]=i%4===3?255:Math.floor(Math.random()*256)
  ctx.putImageData(noise,0,0)
  const noisy=await splitArtwork(sheet.toDataURL('image/jpeg',.96))
  if(noisy.some(tile=>!validArtwork(tile)||tile.length>45000))throw Error('over budget')
  for(const invalid of [tiles[0],'https://external.invalid/']){
   if(await splitArtwork(invalid).then(()=>true,()=>false))throw Error('untrusted sheet')
  }
  createRoot(document.getElementById('root')).render(<App artwork={tiles[4]}/>)
 }
`
const app=await build({stdin:{contents:source,loader:'tsx',resolveDir:process.cwd()},bundle:true,write:false,
 target:'chrome114',outfile:'bundle.js',jsx:'automatic',loader:{'.webp':'empty','.woff2':'dataurl'}})
const bundle=ext=>app.outputFiles.find(f=>f.path.endsWith(ext)).text
const browser=await chromium.launch({channel:'chrome'})
try{
 const page=await browser.newPage()
 const errors=[]
 page.setDefaultTimeout(4500)
 page.on('pageerror',e=>errors.push(e.message))
 await page.route('**/*',r=>{errors.push('unexpected request');return r.abort()})
 await page.setContent('<div id="root"></div>')
 await page.addStyleTag({content:bundle('.css')})
 await page.addScriptTag({content:bundle('.js')})
 await page.evaluate(()=>window.verify())
 const image=page.locator('main img[data-plate=art]')
 await image.waitFor()
 assert.deepEqual(await image.evaluate(el=>[el.width,el.height,getComputedStyle(el).objectFit]),[300,200,'cover'])
 const state=async()=>JSON.parse(await page.locator('output').textContent())
 await page.locator('.plate-picker summary').click()
 await page.getByLabel('위쪽 어둡게').focus()
 await page.keyboard.press('ArrowRight')
 assert.deepEqual(await state(),['art5',[11,50],true])
 await page.getByRole('button',{name:'축구공',exact:true}).click()
 assert.deepEqual(await state(),['sport5',[11,50],false])
 await page.getByText('처음 만든 이미지로 복원').click()
 assert.deepEqual(await state(),['art5',[11,50],true])
 await page.getByText('사진 빼기').click()
 assert.deepEqual(await state(),[null,null,false])
 await page.getByText('처음 만든 이미지로 복원').click()
 await image.waitFor()
 assert.deepEqual(errors,[])
 console.log('PASS custom project art, irregular seams, source validation, size cap, editing and restoration')
}finally{await browser.close()}
