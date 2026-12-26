// node experiments/mix-trial/build.mjs → 화면섞기.html, a single offline file
import {build} from 'esbuild'
import {readFileSync,readdirSync,writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
const at=f=>fileURLToPath(new URL(f,import.meta.url)),thumbs=Object.fromEntries(readdirSync(at('thumbs')).map(f=>[f.slice(0,-5),'data:image/webp;base64,'+readFileSync(at('thumbs/'+f)).toString('base64')]))
const out=await build({entryPoints:[at('index.tsx')],bundle:true,minify:true,write:false,outfile:'t.js',format:'iife',jsx:'automatic',charset:'utf8',target:'chrome114',define:{'process.env.NODE_ENV':'"production"'},
 plugins:[{name:'t',setup(b){b.onResolve({filter:/^thumbs$/},()=>({path:'t',namespace:'t'}));b.onLoad({filter:/.*/,namespace:'t'},()=>({contents:JSON.stringify(thumbs),loader:'json'}))}}]})
const get=x=>out.outputFiles.find(f=>f.path.endsWith(x)).text,font=readFileSync(at('../../node_modules/pretendard/dist/web/variable/woff2/PretendardVariable.woff2')).toString('base64')
writeFileSync(at('화면섞기.html'),`<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>화면 섞기 시험</title><style>@font-face{font-family:Pretendard;src:url(data:font/woff2;base64,${font}) format("woff2");font-weight:45 920}${get('.css')}</style><div id="root"></div><script>${get('.js').replace(/<\/script/gi,'<\\/script')}</script></html>`)
