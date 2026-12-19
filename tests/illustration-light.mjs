import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {chromium} from 'playwright'

const entry=String.raw`
 import {createRoot} from 'react-dom/client'
 import {prepareArt,PaintedPaths} from './src/composed/ArtLayers'
 const art=[
  '#682D59|none|0|M10 90 Q46 5 88 10 L178 32 Q170 134 88 128 Z',
  '#893880|none|0|M35 82 L90 18 L110 62 Z',
  'none|#FFEEE9|2|M50 78 L90 37',
  '#EC9AC2|none|0|M91 61 L139 71 L120 110 Z'
 ]
 const original=JSON.stringify(art)
 const layers=['clear','metal','satin','flat','clear'].map((m,i)=>prepareArt(art,m,true,i===4))
 const before=HTMLCanvasElement.prototype.getContext
 HTMLCanvasElement.prototype.getContext=()=>null
 layers.push(prepareArt(art.slice(1),'clear',true))
 HTMLCanvasElement.prototype.getContext=before
 if(JSON.stringify(art)!==original)throw Error('Mutated illustration')
 createRoot(document.body.appendChild(document.createElement('div'))).render(
  layers.map((model,i)=><svg key={i} viewBox={model.view} id={'art'+i}>
    <PaintedPaths model={model} animation={i===4?{transform:'translateX(42px)'}:undefined}/>
  </svg>))
`
const app=await build({stdin:{contents:entry,resolveDir:process.cwd(),loader:'tsx'},bundle:true,
 target:'chrome114',write:false,jsx:'automatic'})
const browser=await chromium.launch({channel:'chrome'})
try{
 const page=await browser.newPage()
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.route('**/*',r=>{errors.push('Unexpected network request');return r.abort()})
 await page.setContent('<!DOCTYPE html><html><body></body></html>')
 await page.addScriptTag({content:app.outputFiles[0].text})
 await page.waitForSelector('#art5',{timeout:6000})
 const pixels=await page.locator('#art0 image').evaluate(async el=>{
   const img=new Image()
   img.src=el.getAttribute('href')
   await img.decode()
   const canvas=document.createElement('canvas')
   canvas.width=img.width
   canvas.height=img.height
   const ctx=canvas.getContext('2d')
   ctx.drawImage(img,0,0)
   const data=ctx.getImageData(0,0,img.width,img.height).data
   const tints=new Set()
   for(let i=0;i<data.length;i+=4)if(data[i+3]>220)tints.add(data[i])
   return [img.width,img.height,tints.size,data[3]]
 })
 assert.equal(Math.max(pixels[0],pixels[1]),480)
 assert.ok(pixels[2]>45)
 assert.equal(pixels[3],0)
 for(const i of [1,2]){
  assert.ok(await page.locator('#art'+i+' linearGradient').count()>0)
  assert.equal(await page.locator('#art'+i+' path[stroke="#FFEEE9"]').count(),1)
 }
 assert.equal(await page.locator('#art3 linearGradient, #art3 image, #art4 image, #art5 image').count(),0)
 assert.equal(await page.locator('#art3 path').count(),4)
 assert.equal(await page.locator('#art4 path').last().evaluate(el=>el.style.transform),'translateX(42px)')
 assert.equal(await page.locator('#art5 path').count(),3)
 assert.deepEqual(errors,[])
 console.log('PASS material passes, authored strokes, flat style, animation, canvas fallback and offline rendering')
}finally{await browser.close()}
