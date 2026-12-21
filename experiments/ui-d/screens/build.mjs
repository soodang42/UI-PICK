import {build} from 'esbuild'
import {chromium} from 'playwright'
import {readdirSync,readFileSync as read,writeFileSync as write,existsSync as has,renameSync as rename} from 'node:fs'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {catalog} from './catalog.mjs'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const extend=readdirSync('apps').filter(key=>has('apps/'+key+'/meta.json')).sort().map(key=>{
 const meta=JSON.parse(read('apps/'+key+'/meta.json','utf8').replace(/^\uFEFF/,''))
 assert.equal(key,meta.key)
 assert.match(key,/^[a-z0-9]+$/)
 assert.match(meta.icon,/^[A-Z][a-zA-Z0-9]+$/)
 for(const fld of ['brands','headlines','login','start'])assert.equal(meta[fld].length,3,key+' / '+fld)
 return meta
})
const apps=[...catalog,...extend].filter(a=>has('apps/'+a.key+'/index.tsx')&&!process.argv.includes('--skip-'+a.key))
const external=has('../parts/index.tsx')||has('../parts/catalog.json')
const families=['table','button','nav','dialog']
const parts=external?JSON.parse(read('../parts/catalog.json','utf8').replace(/^\uFEFF/,'')).items:[]
if(external){
 assert.ok(has('../parts/index.tsx')&&parts.length,'부품 폴더를 확인해 주세요')
 assert.equal(new Set(parts.map(p=>p.id)).size,parts.length)
 for (const p of parts) assert.ok(/^sh-/.test(p.id)&&p.baseId&&families.includes(p.family)&&p.devices.some(d=>['iOS','Android'].includes(d)),p.id)
 for(const family of families)for(const d of ['iOS','Android'])assert.ok(parts.some(p=>p.family===family&&p.devices.includes(d)),family+' / '+d)
}
const hasSettings=external&&has('../parts/extensions/settings/index.tsx')&&has('../parts/extensions/index.json')
const settings=hasSettings?JSON.parse(read('../parts/extensions/index.json','utf8')).items.filter(x=>x.family==='settings'):[]
const registry=apps.map((a,i)=>'import * as m'+i+' from "./apps/'+a.key+'/index.tsx"').join('\n')+
 '\nexport const entries=['+apps.map((a,i)=>'{...'+JSON.stringify(a)+',...m'+i+'}').join(',')+'];'+
 apps.map((a,i)=>a.icon?'import {'+a.icon+' as icon'+i+'} from "lucide-react";':'').join('')+
 'export const extra={'+apps.map((a,i)=>a.icon?JSON.stringify(a.key)+':{...entries['+i+'],Icon:icon'+i+'},':'').join('')+'};'+
 'export const parts='+JSON.stringify(parts)+';'+(external?'export {Part} from "../parts/index.tsx";':'export const Part=null;')+
 'export const settings='+JSON.stringify(settings)+';'+(hasSettings?
 'import "../parts/extensions/extensions.css"; export {default as SettingsPart} from "../parts/extensions/settings/index.tsx";':'export const SettingsPart=null;')
const out=await build({absWorkingDir:process.cwd(),entryPoints:[resolve('index.tsx')],outdir:'out',write:false,bundle:true,charset:'utf8',minify:true,jsx:'automatic',target:'chrome110',
 loader:{'.webp':'dataurl','.png':'dataurl','.svg':'dataurl','.woff2':'dataurl'},plugins:[{name:'modules',setup(b){
 b.onResolve({filter:/^studio:registry$/},()=>({path:'registry',namespace:'local'}))
 b.onLoad({filter:/.*/,namespace:'local'},()=>({contents:registry,resolveDir:process.cwd()}))
}}]})
const file=ext=>out.outputFiles.find(f=>f.path.endsWith(ext)).text
const font=read('../../../node_modules/pretendard/dist/web/variable/woff2/PretendardVariable.woff2').toString('base64')
const licenses=['react','react-dom','lucide-react'].map(pkg=>pkg+'\n'+read('../../../node_modules/'+pkg+'/LICENSE','utf8')).concat([read('Pretendard-OFL.txt','utf8')]).join('\n\n')
const html='<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; img-src data: blob:; font-src data:; style-src \'unsafe-inline\'; script-src \'unsafe-inline\'; media-src data: blob:"><title>UI PICK · 앱 디자인 스튜디오</title><style>@font-face{font-family:Pretendard;src:url(data:font/woff2;base64,'+font+') format("woff2");font-weight:45 920;font-display:swap}'+file('.css')+'</style><body><div id="root"></div><script>'+file('.js').replaceAll(/<\/script/gi,'<\\/script')+'</script><template id="licenses">'+licenses.replaceAll('&','&amp;').replaceAll('<','&lt;')+'</template></body></html>'
const next='.candidate-'+process.pid+'.html'
write(next,html)
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
 const page=await browser.newPage({offline:true}),errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.goto(pathToFileURL(resolve(next)).href)
 await page.waitForSelector('.phone',{timeout:4000}).catch(e=>{throw Error(errors.join(', ')||e.message)})
 const m=await page.evaluate(()=>window.library)
 assert.equal(m.screens.length,apps.length*3)
 assert.equal(new Set(m.screens.map(s=>s.id)).size,m.screens.length)
 for(const a of apps){await page.selectOption('#project',a.key); await page.waitForFunction(k=>document.querySelector('.studio')?.dataset.key===k,a.key,{timeout:2000})}
 assert.deepEqual(errors,[])
 const trial=process.argv.includes('--trial')
 if(!trial)write('manifest.json',JSON.stringify(m,null,2)+'\n')
 rename(next,trial?'preview.trial.html':'preview.html')
 console.log(m.screens.length+'개 홈, '+Math.round(html.length/1024)+'KB · '+(external?'팀 부품':'기본 요소')+' · '+apps.map(a=>a.key).join(', '))
}finally{await browser.close()}
