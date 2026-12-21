import {chromium} from 'playwright'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import sharp from 'sharp'
import {mkdirSync,readFileSync,writeFileSync,existsSync} from 'node:fs'
import {replaceFile} from './replace-file.mjs'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const url=pathToFileURL(resolve('preview.html')).href
const {apps}=JSON.parse(readFileSync('manifest.json','utf8'))
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
 mkdirSync('shots',{recursive:true})
 const p=await browser.newPage({viewport:{width:1460,height:958},reducedMotion:'reduce',offline:true})
 await p.goto(url)
 await p.evaluate(()=>document.fonts.ready)
 await p.screenshot({path:'shots/_overview.png'})
 await p.goto(url+'?board&os=ios')
 for(const a of apps){
 if(process.argv[2]&&!process.argv.slice(2).includes(a.key))continue
 await p.selectOption('#project',a.key,{force:true})
 await p.waitForFunction(k=>document.querySelector('main').dataset.key===k,a.key)
 await p.evaluate(async()=>{await document.fonts.ready;await Promise.all(Array.from(document.images).map(im=>im.decode().catch(()=>{})));await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))})
 for(const id of a.variants)await p.locator('.phone[data-id="'+id+'"]').screenshot({animations:'disabled',path:'shots/'+id+'.png'})
 await p.screenshot({path:'shots/'+a.key+'.png',clip:{x:0,y:0,width:1206,height:844},animations:'disabled'})
 console.log(a.key)
 }
 const thumbs={}
 for(const a of apps){
  const shot='shots/'+a.key+'.png'
  if(existsSync(shot))thumbs[a.key]='data:image/webp;base64,'+(await sharp(shot).resize({width:552}).webp({quality:81,effort:5}).toBuffer()).toString('base64')
 }
 const content=readFileSync('preview.html','utf8').replace(/<script id="home-shots">[\s\S]*?<\/script>/,'')
 const html=content.replace('<div id="root">','<script id="home-shots">window.homeShots='+JSON.stringify(thumbs)+'</script><div id="root">')
 const next='preview.next-'+process.pid+'.html'
 writeFileSync(next,html)
 await replaceFile(next,'preview.html')
}finally{await browser.close()}
