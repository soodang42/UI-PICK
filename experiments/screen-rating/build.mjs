// node build.mjs [--scan]  →  화면평가.html (--scan re-reads every phone's menu bar into menus.json)
import {build} from 'esbuild'
import {existsSync as has,readFileSync as read,readdirSync,writeFileSync as write} from 'node:fs'
import {dirname,resolve} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {catalog} from '../ui-d/screens/catalog.mjs'
const here=dirname(fileURLToPath(import.meta.url)),src=resolve(here,'../ui-d/screens'),root=resolve(here,'../..'),out=resolve(here,'화면평가.html')
const skip=['cue','keycaps','rip'] // not in the published gallery of 60 apps
const extend=readdirSync(src+'/apps').filter(k=>has(`${src}/apps/${k}/meta.json`)).sort().map(k=>JSON.parse(read(`${src}/apps/${k}/meta.json`,'utf8').replace(/^\uFEFF/,'')))
const apps=[...catalog,...extend].filter(a=>has(`${src}/apps/${a.key}/index.tsx`)&&!skip.includes(a.key))
const cat=JSON.parse(read(src+'/../parts/catalog.json','utf8').replace(/^\uFEFF/,'')).items,ext=JSON.parse(read(src+'/../parts/extensions/index.json','utf8')).items
const widgets=['multi','list','profile','week','sort'].filter(k=>has(`${src}/../parts/extensions/${k}/index.tsx`))
const registry=apps.map((a,i)=>`import * as m${i} from "./apps/${a.key}/index.tsx";`+(a.icon?`import {${a.icon} as icon${i}} from "lucide-react";`:'')).join('\n')+
 `\nexport const entries=[${apps.map((a,i)=>`{...${JSON.stringify(a)},...m${i}}`)}];export const extra={${apps.map((a,i)=>a.icon?`${JSON.stringify(a.key)}:{...entries[${i}],Icon:icon${i}}`:'').filter(Boolean)}};`+
 `export const parts=${JSON.stringify(cat)};export {Part} from "../parts/index.tsx";`+widgets.map(k=>`import w_${k} from "../parts/extensions/${k}/index.tsx";`).join('')+
 `export const widgets={${widgets.map(k=>k+':w_'+k)}};export const extensions=${JSON.stringify(ext.filter(x=>widgets.includes(x.family)))};export const settings=${JSON.stringify(ext.filter(x=>x.family==='settings'))};`+
 `import "../parts/extensions/extensions.css";export {default as SettingsPart} from "../parts/extensions/settings/index.tsx";`
async function make(){
 const r=await build({absWorkingDir:here,entryPoints:['main.tsx'],outdir:'x',write:false,bundle:true,minify:true,charset:'utf8',jsx:'automatic',target:'chrome110',loader:{'.webp':'dataurl','.png':'dataurl','.svg':'dataurl','.woff2':'dataurl'},
  plugins:[{name:'registry',setup(b){b.onResolve({filter:/^studio:registry$/},()=>({path:'registry',namespace:'local'}));b.onLoad({filter:/.*/,namespace:'local'},()=>({contents:registry,resolveDir:src}))}}]})
 const get=e=>r.outputFiles.find(f=>f.path.endsWith(e)).text,font=read(root+'/node_modules/pretendard/dist/web/variable/woff2/PretendardVariable.woff2').toString('base64')
 const licenses=['react','react-dom','lucide-react'].map(p=>p+'\n'+read(`${root}/node_modules/${p}/LICENSE`,'utf8')).concat(read(src+'/Pretendard-OFL.txt','utf8')).join('\n\n').replace(/--/g,'- -')
 write(out,`<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data: blob:; font-src data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; media-src data: blob:"><title>UI PICK 화면 평가</title><style>@font-face{font-family:Pretendard;src:url(data:font/woff2;base64,${font}) format("woff2");font-weight:45 920}${get('.css')}</style><div id="root"></div><!--\n${licenses}\n--><script>${get('.js').replace(/<\/script/gi,'<\\/script')}</script></html>`)
}
if(process.argv.includes('--scan')){
 const {chromium}=await import('playwright')
 write(here+'/menus.json','{}');await make()
 const b=await chromium.launch({channel:'chrome'}),url=pathToFileURL(out).href+'?who=A&screen=',found={}
 const p0=await b.newPage();await p0.goto(url);const ids=await p0.evaluate(()=>ratingTools.screens),queue=[...ids]
 await Promise.all([0,1,2,3].map(async()=>{const p=await b.newPage({viewport:{width:1300,height:950}});let id
  while(id=queue.shift()){await p.goto(url+id);await p.waitForTimeout(250);found[id]=await p.evaluate(()=>ratingTools.tabs(document.querySelector('.phone')).map(ratingTools.label))}}))
 await b.close();write(here+'/menus.json',JSON.stringify(Object.fromEntries(ids.map(i=>[i,found[i]])),null,1)+'\n')
}
await make();console.log(apps.length*3+' screens → '+out)
