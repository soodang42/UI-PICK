import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {chromium} from 'playwright'

// Same synthetic contours for all seven materials. This fixture is never
// included in the product or the AI prompt.
const print={paper:'#F7EAD4',light:'#FFF8E4',marks:[
 '#efbaa1|none|0|M202 17A79 79 0 1 1 201.99 17Z',
 '#a33232:#641330|none|0|M0 208L320 169V320H0Z',
 '#f7ad36:#fa5a16|none|0|M165 117Q194 49 256 60Q235 113 165 117Z',
 '#096452|none|0|M156 125Q73 144 29 59Q103 35 156 125Z',
 'none|#113f49|2.5|M168 159Q160 97 54 69M176 153Q153 118 230 75',
 '#fff5d8:#efb66a|none|0|M102 111Q107 143 101 157C95 180 61 191 59 222Q56 262 105 276Q147 287 193 276Q231 263 229 226C222 188 193 185 181 159Q172 144 188 111Z',
 '#184565:#153554|none|0|M102 110C117 101 163 101 188 110C179 123 118 124 102 110Z',
 '#1d6bac:#103c66|none|0|M86 178Q141 209 199 182Q208 189 213 195Q134 233 74 191Z',
 'none|#14425a|2|M72 200Q139 239 220 203M69 208Q130 248 222 211',
 '#173e49|none|0|M196 221Q215 194 249 202Q281 213 271 243Q263 262 231 270Q203 268 194 246Q192 238 196 221Z',
 '#ed754a:#ae162a|none|0|M217 247C240 229 275 245 286 263Q295 289 261 299Q218 311 206 274Q202 260 217 247Z',
 '#fcd266|none|0|M224 234Q210 210 245 209Q249 228 224 234Z'
]}
const script=await build({stdin:{contents:`
 import {paintPrint} from './src/composed/Printmaking'
 import {validArtwork} from './src/composed/ProjectArt'
 window.paintPrint=paintPrint
 window.validArtwork=validArtwork`,loader:'ts',resolveDir:process.cwd()},bundle:true,write:false})
const browser=await chromium.launch({channel:'chrome'})
try{
 const page=await browser.newPage({viewport:{width:1040,height:1120}})
 await page.setContent('<style>body{margin:0;background:#dad9d5;display:grid;grid-template-columns:repeat(3,336px);gap:8px;padding:8px}figure{margin:0}img{display:block}figcaption{text-align:center;font:600 16px/26px system-ui}</style>')
 await page.addScriptTag({content:script.outputFiles[0].text})
 const summary=await page.evaluate(async print=>{
  const ground='#183752|none|0|M0 0 L320 0 L320 320 L0 320 Z'
  const render=marks=>window.paintPrint({...print,technique:'flat',marks})
  if(render([...print.marks,ground])!==render([ground,...print.marks]))throw Error('opaque field hides art')
  const inset='#183752|none|0|M0 0 L307 0 L307 320 L0 320 Z'
  if(render([...print.marks,inset])===render([inset,...print.marks]))throw Error('partial fill reordered')
  const techniques=['flat','cutpaper','engraving','porcelain','glass','gouache','risograph']
  const out=[],unique=new Set()
  for(const technique of techniques){
   const params={...print,technique}
   const start=performance.now()
   const result=window.paintPrint(params)
   const ms=Math.round(performance.now()-start)
   if(!window.validArtwork(result))throw Error('invalid JPEG')
   if(window.paintPrint(params)!==result)throw Error('not deterministic')
   unique.add(result)
   const figure=document.createElement('figure')
   const caption=document.createElement('figcaption')
   const img=new Image()
   img.src=result
   await img.decode()
   if(img.naturalWidth!==336||img.naturalHeight!==336)throw Error('unexpected output size')
   caption.textContent=technique
   figure.append(img,caption)
   document.body.append(figure)
   out.push({technique,ms,bytes:result.length})
  }
  if(unique.size!==techniques.length)throw Error('materials collapsed')
  for(const wide of [true,false]){
   const params={...print,technique:'flat',marks:[
    '#0050cc|none|0|M0 170H320V320H0Z',
    '#ff1010|none|0|M10 10H310V310H10Z'
   ]}
   const shape=wide?{w:300,h:150}:{w:150,h:300}
   const img=new Image()
   img.src=window.paintPrint(params,shape)
   await img.decode()
   const canvas=document.createElement('canvas')
   canvas.width=canvas.height=336
   const c=canvas.getContext('2d')
   c.drawImage(img,0,0)
   const red=(a,b)=>c.getImageData(wide?a:b,wide?b:a,1,1).data[1]<45
   // The central band of the tile is visible after cover. A closely framed
   // object should fit into that band, without occupying every edge.
   if(!red(168,168)||red(168,86)||red(168,250)||red(65,168))throw Error('bad cover framing')
   const frame=document.createElement('figure')
   Object.assign(img.style,{width:shape.w+'px',height:shape.h+'px',objectFit:'cover'})
   frame.append(img)
   document.body.append(frame)
  }
  for(const bad of [{paper:'url(example)'},{technique:'drop'},{marks:[]},{marks:['none|none|0|M0 0']},
    {marks:['#000000|none|0|M-15000 45L150 160']},{marks:Array(65).fill(print.marks[0])}]){
   let rejected=false
   try{window.paintPrint({...print,technique:'gouache',...bad})}catch{rejected=true}
   if(!rejected)throw Error('invalid input accepted')
  }
  return out
 },print)
 assert.equal(summary.length,7)
 console.table(summary)
 if(process.env.UIPICK_PRINT_PROOF)await page.screenshot({path:process.env.UIPICK_PRINT_PROOF})
}finally{await browser.close()}
