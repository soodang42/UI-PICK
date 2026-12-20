// Offline numerical RGB probes for foreground retention, never an image export.
// Called from training.focal_data, with no user-provided path or network.
import {chromium} from 'playwright'
import {build} from 'esbuild'
import {readFileSync} from 'node:fs'
import {once} from 'node:events'

const source=process.argv[2]
const stages={train:['sea','sport','daily'],dev:['after','recheck'],check:['birds','ice','loft','stamps']}
if(!Object.hasOwn(stages,source))throw Error('Unknown partition')
const browser=await chromium.launch({channel:'chrome',headless:true,args:[
  '--disable-background-networking','--disable-component-update','--disable-gpu','--no-first-run'
]})
try {
  const context=await browser.newContext({offline:true,serviceWorkers:'block',acceptDownloads:false})
  await context.route('**/*',route=>route.abort())
  await context.routeWebSocket('**/*',socket=>socket.close())
  const page=await context.newPage()
  await page.setContent('<!doctype html><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; img-src data:">')
  const code=await build({entryPoints:['src/composed/ProjectArt.ts'],bundle:true,write:false,format:'iife',globalName:'tiles'})
  await page.evaluate(code.outputFiles[0].text+'\nwindow.readTiles=tiles;void 0')
  for(const group of stages[source]){
    const n=group==='daily'?4:3
    const local=source==='train'
    const body=readFileSync(new URL(local?'../src/media/'+group+'.webp':'../.local/glass/plate-'+group+'/sheet.jpg',import.meta.url))
    const sheet='data:image/'+(local?'webp':'jpeg')+';base64,'+body.toString('base64')
    const result=await page.evaluate(async({local,n,sheet})=>{
      const pics=local?[sheet]:await window.readTiles.splitArtwork(sheet)
      const canvas=document.createElement('canvas')
      const ctx=canvas.getContext('2d',{willReadFrequently:true})
      const values=[]
      for(let i=0;i<n*n;i++){
        const img=new Image()
        img.src=pics[local?0:i]
        await img.decode()
        const width=img.naturalWidth/(local?n:1),height=img.naturalHeight/(local?n:1)
        const x=local?Math.round((i%n)*width)+4:0,y=local?Math.round(Math.floor(i/n)*height)+4:0
        const sw=local?Math.floor(width)-8:width,sh=local?Math.floor(height)-8:height
        for(const size of (local?[32,224]:[32])){
          canvas.width=canvas.height=size
          ctx.drawImage(img,x,y,sw,sh,0,0,size,size)
          const bytes=ctx.getImageData(0,0,size,size).data
          let s=''
          for(let start=0;start<bytes.length;start+=4096)s+=String.fromCharCode(...bytes.subarray(start,start+4096))
          values.push(btoa(s))
        }
      }
      return values
    },{local,n,sheet})
    for(const value of result)if(!process.stdout.write(Buffer.from(value,'base64')))await once(process.stdout,'drain')
  }
} finally {
  await browser.close()
}
