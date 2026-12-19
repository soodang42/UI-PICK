// Local offline measurements of the sanitized HCB corpus. No remote media or scripts.
import {chromium} from 'playwright'
import {readFileSync, writeFileSync,mkdirSync} from 'node:fs'
import sharp from 'sharp'

const root='.local/designer'
const records=Object.entries(JSON.parse(readFileSync(root+'/static.json','utf8')))
const target=root+'/frames'
mkdirSync(target,{recursive:true})
const b=await chromium.launch({channel:'chrome'})
const output={}
try {
  const c=await b.newContext({viewport:{width:1280,height:800},javaScriptEnabled:false,offline:true,
    reducedMotion:'reduce',serviceWorkers:'block',acceptDownloads:false})
  await c.route('**/*',r=>r.abort())
  async function render(){
    const page=await c.newPage()
    page.setDefaultTimeout(6500)
    while(records.length){
      const [key,html]=records.pop()
      if(!/^[a-f0-9-]{36}$/.test(key)||!html.startsWith('<!DOCTYPE html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy"'))throw Error('Unexpected data')
      await page.setContent(html,{waitUntil:'load'})
      // Read visible layout properties. No text or identifiers leave this training directory.
      output[key]=await page.evaluate(()=>{
        const sizes=[],weights=[],radii=[],shades=new Set()
        let pictures=0,chrome=0,ink=0,depth=0
        for(const el of document.querySelectorAll('body *')){
          const r=el.getBoundingClientRect()
          if(!r.width||!r.height||r.right<=0||r.left>=1280||r.bottom<=0||r.top>=800)continue
          const style=getComputedStyle(el)
          if(style.visibility!=='visible'||Number(style.opacity)<.08)continue
          const area=(Math.min(1280,r.right)-Math.max(0,r.left))*(Math.min(800,r.bottom)-Math.max(0,r.top))/(1280*800)
          if(['svg','IMG'].includes(el.tagName))pictures+=area
          if([ ...el.childNodes ].some(t=>t.nodeType===3&&t.textContent.trim())){
            sizes.push(parseFloat(style.fontSize))
            weights.push(parseFloat(style.fontWeight))
            shades.add(style.color)
            ink+=area
          }
          if(area>.002 && (style.backgroundColor!=='rgba(0, 0, 0, 0)'||style.borderTopWidth!=='0px')){
            radii.push(Math.min(50,parseFloat(style.borderTopLeftRadius)||0))
            chrome++
          }
          if(area>.004&&style.boxShadow!=='none')depth++
        }
        const q=(values,p)=>values.length?values.sort((a,b)=>a-b)[Math.floor(p*(values.length-1))]:0
        return {nodes:sizes.length,body:q(sizes,.5),title:q(sizes,1),weights:new Set(weights).size,
          colorSteps:shades.size,radius:q(radii,.5),chrome,depth,ink:+ink.toFixed(3),pictures:+pictures.toFixed(3)}
      })
      const snap=await page.screenshot({animations:'disabled'})
      await sharp(snap).resize(160,100).png().toFile(target+'/'+key+'.png')
    }
  }
  await Promise.all([render(),render(),render()])
  writeFileSync(root+'/measures.json',JSON.stringify(output))
  console.log('Screens measured',Object.keys(output).length,'with visible text',Object.values(output).filter(v=>v.nodes>=3).length)
} finally {await b.close()}
