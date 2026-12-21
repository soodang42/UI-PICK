import {build} from 'esbuild'
import {chromium} from 'playwright'
import {mkdirSync,readdirSync,readFileSync as read,writeFileSync as write,existsSync as has} from 'node:fs'
import {replaceFile} from './replace-file.mjs'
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
const available=hasSettings?JSON.parse(read('../parts/extensions/index.json','utf8')).items:[]
const settings=available.filter(x=>x.family==='settings')
const widgets=['multi','list','profile','week','sort'].filter(k=>hasSettings&&has('../parts/extensions/'+k+'/index.tsx'))
const extensions=available.filter(x=>widgets.includes(x.family))
for(const k of widgets)assert.deepEqual(extensions.filter(x=>x.family===k).map(x=>x.id),[1,2,3].map(n=>'sh-'+k+'-0'+n))
const registry=apps.map((a,i)=>'import * as m'+i+' from "./apps/'+a.key+'/index.tsx"').join('\n')+
 '\nexport const entries=['+apps.map((a,i)=>'{...'+JSON.stringify(a)+',...m'+i+'}').join(',')+'];'+
 apps.map((a,i)=>a.icon?'import {'+a.icon+' as icon'+i+'} from "lucide-react";':'').join('')+
 'export const extra={'+apps.map((a,i)=>a.icon?JSON.stringify(a.key)+':{...entries['+i+'],Icon:icon'+i+'},':'').join('')+'};'+
 'export const parts='+JSON.stringify(parts)+';'+(external?'export {Part} from "../parts/index.tsx";':'export const Part=null;')+
 widgets.map(k=>'import w_'+k+' from "../parts/extensions/'+k+'/index.tsx";').join('')+
 'export const widgets={'+widgets.map(k=>k+':w_'+k).join(',')+'};export const extensions='+JSON.stringify(extensions)+';'+
 'export const settings='+JSON.stringify(settings)+';'+(hasSettings?
 'import "../parts/extensions/extensions.css"; export {default as SettingsPart} from "../parts/extensions/settings/index.tsx";':'export const SettingsPart=null;')
const assistant=process.argv.includes('--assistant')
if(assistant){
 assert.ok(external&&has('preview.html')&&has('manifest.json'),'먼저 팀 통합 검사를 실행하세요.')
 assert.ok(!process.argv.includes('--trial')&&apps.length===catalog.length+extend.length&&apps.length>=63,'정식 앱 목록으로 실행하세요.')
}
const out=await build({absWorkingDir:process.cwd(),entryPoints:[resolve('index.tsx')],outdir:'out',write:false,bundle:true,charset:'utf8',minify:true,jsx:'automatic',target:'chrome110',
 loader:{'.webp':'dataurl','.png':'dataurl','.svg':'dataurl','.woff2':'dataurl'},plugins:[{name:'modules',setup(b){
 if(assistant)b.onResolve({filter:/^\.\/optional-plan$/},()=>({path:resolve('../assistant/Planner.tsx')}))
 b.onResolve({filter:/^studio:registry$/},()=>({path:'registry',namespace:'local'}))
 b.onLoad({filter:/.*/,namespace:'local'},()=>({contents:registry,resolveDir:process.cwd()}))
}}]})
const file=ext=>out.outputFiles.find(f=>f.path.endsWith(ext)).text
const font=read('../../../node_modules/pretendard/dist/web/variable/woff2/PretendardVariable.woff2').toString('base64')
const licenses=['react','react-dom','lucide-react'].map(pkg=>pkg+'\n'+read('../../../node_modules/'+pkg+'/LICENSE','utf8')).concat([read('Pretendard-OFL.txt','utf8')]).join('\n\n')
const html='<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; img-src data: blob:; font-src data:; style-src \'unsafe-inline\'; script-src \'unsafe-inline\'; media-src data: blob:"><title>UI PICK · 앱 디자인 스튜디오</title><style>@font-face{font-family:Pretendard;src:url(data:font/woff2;base64,'+font+') format("woff2");font-weight:45 920;font-display:swap}'+file('.css')+'</style><body><div id="root"></div><script>'+file('.js').replaceAll(/<\/script/gi,'<\\/script')+'</script><template id="licenses">'+licenses.replaceAll('&','&amp;').replaceAll('<','&lt;')+'</template></body></html>'
const next='.candidate-'+process.pid+'.html'
let payload=html
if(assistant){
 const thumbs=read('preview.html','utf8').match(/<script id="home-shots">window\.homeShots=([\s\S]*?)<\/script>/)
 assert.ok(thumbs,'통합 검사의 홈 캡처가 없습니다.')
 const data=JSON.parse(thumbs[1])
 assert.ok(apps.every(a=>typeof data[a.key]==='string'&&/^data:image\/webp;base64,[A-Za-z0-9+/=]+$/.test(data[a.key])))
 payload=html.replace('<div id="root">',()=>thumbs[0]+'<div id="root">')
}
write(next,payload)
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
 if(assistant){
  assert.deepEqual(m,JSON.parse(read('manifest.json','utf8')),'앱 목록을 다시 검증하세요.')
  mkdirSync('../../../.local/mobile-ai',{recursive:true})
  await replaceFile(next,'../../../.local/mobile-ai/studio.html')
  console.log('개인 PC용 분석 포함 · .local/mobile-ai/studio.html')
 }else{
 if(!trial)write('manifest.json',JSON.stringify(m,null,2)+'\n')
 await replaceFile(next,trial?'preview.trial.html':'preview.html')
 }
 console.log(m.screens.length+'개 홈, '+Math.round(html.length/1024)+'KB · '+(external?'팀 부품':'기본 요소')+' · '+apps.map(a=>a.key).join(', '))
}finally{await browser.close()}
