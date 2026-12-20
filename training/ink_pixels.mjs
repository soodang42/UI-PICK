/**
 * Offline measurements only. Read the same crop twice, at the final viewport
 * size and as the 100px preview passed to the shading model. No network,
 * screenshots, external documents or customer materials.
 *   node training/ink_pixels.mjs learn|dev|check   (binary stdout)
 */
import { chromium } from 'playwright'
import { build } from 'esbuild'
import { once } from 'node:events'
import { readFileSync } from 'node:fs'

const groups = {
  learn: ['sea','sport','daily'],
  dev: ['after','recheck'],
  check: ['birds','ice','loft','stamps']
}
const stage=process.argv[2]
if (!Object.hasOwn(groups,stage)) throw Error('Missing study partition')
const viewports = {
  learn: [[300,200],[320,320],[336,480],[280,160]],
  dev: [[304,380],[384,230],[352,286]],
  check: [[328,254],[312,448],[392,392],[364,194]]
}
const browser=await chromium.launch({channel:'chrome', headless:true, args:['--disable-background-networking','--disable-component-update','--disable-gpu','--no-first-run']})
const file=path=>new URL(path,import.meta.url)
try {
  const ctx=await browser.newContext({offline:true,serviceWorkers:'block',acceptDownloads:false})
  await ctx.route('**/*',route=>route.abort())
  await ctx.routeWebSocket('**/*',socket=>socket.close())
  const page=await ctx.newPage()
  await page.setContent('<!doctype html><meta http-equiv="Content-Security-Policy" content="default-src \'none\';img-src data:">')
  const bundle=await build({
    bundle:true,entryPoints:['src/composed/ProjectArt.ts'],write:false,format:'iife',globalName:'art'
  })
  await page.evaluate(bundle.outputFiles[0].text+'\nwindow.localArt=art;void 0')
  for (const group of groups[stage]) {
    const owned=stage==='learn'
    const raw=readFileSync(file(owned?'../src/media/'+group+'.webp':'../.local/glass/plate-'+group+'/sheet.jpg'))
    const n=group==='daily'?4:3
    await page.evaluate(async({sheet,n,owned})=>{
      window.tiles=[]
      if(!owned) {
        window.tiles=await window.localArt.splitArtwork(sheet)
        return
      }
      const img=new Image()
      img.src=sheet
      await img.decode()
      const w=img.naturalWidth/n,h=img.naturalHeight/n
      const c=document.createElement('canvas')
      const brush=c.getContext('2d')
      c.width=c.height=Math.min(330,Math.floor(Math.min(w,h))-10)
      for(let y=0;y<n;y++)for(let x=0;x<n;x++){
        brush.drawImage(img,Math.round(x*w)+5,Math.round(y*h)+5,Math.floor(w)-10,Math.floor(h)-10,
                        0,0,c.width,c.height)
        const tile=[.92,.86,.78,.68,.52,.34,.18].map(q=>c.toDataURL('image/jpeg',q))
          .find(s=>window.localArt.validArtwork(s))
        if(!tile)throw Error('Unexpected size or encoding')
        window.tiles.push(tile)
      }
    },{sheet:'data:image/'+(owned?'webp':'jpeg')+';base64,'+raw.toString('base64'),n,owned})
    for(let tile=0;tile<n*n;tile++)for(const [width,height] of viewports[stage]){
      const encoded=await page.evaluate(async({tile,width,height})=>{
        const img=new Image()
        img.src=window.tiles[tile]
        await img.decode()
        const c=document.createElement('canvas')
        const brush=c.getContext('2d',{willReadFrequently:true})
        const aspect=width/height
        const w=img.naturalWidth*Math.min(1,aspect),h=img.naturalHeight*Math.min(1,1/aspect)
        const measure=(x,y)=>{
          c.width=x;c.height=y
          brush.drawImage(img,(img.naturalWidth-w)/2,(img.naturalHeight-h)/2,w,h,0,0,x,y)
          const arr=brush.getImageData(0,0,x,y).data
          let s=''
          for(let i=0;i<arr.length;i+=4096) s+=String.fromCharCode(...arr.subarray(i,i+4096))
          return btoa(s)
        }
        return [measure(100,100),measure(width,height)]
      },{tile,width,height})
      const line=JSON.stringify({group,tile,width,height})+'\n'
      for(const buf of [Buffer.from(line),...encoded.map(s=>Buffer.from(s,'base64'))]){
        if(!process.stdout.write(buf)) await once(process.stdout,'drain')
      }
    }
  }
} finally { await browser.close() }
