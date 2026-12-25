// node experiments/layout-trial/build.mjs → preview.html, a single offline file
import {build} from 'esbuild'
import {writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
const here=new URL('.',import.meta.url)
const out=await build({entryPoints:[fileURLToPath(new URL('index.tsx',here))],bundle:true,minify:true,write:false,outfile:'t.js',format:'iife',jsx:'automatic',target:'chrome114',define:{'process.env.NODE_ENV':'"production"'},loader:{'.woff2':'dataurl','.webp':'dataurl'}})
const file=x=>out.outputFiles.find(f=>f.path.endsWith(x)).text
writeFileSync(new URL('preview.html',here),'<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src \'none\';style-src \'unsafe-inline\';script-src \'unsafe-inline\';font-src data:;img-src data:"><title>화면 배치만 가져오기 시험</title><style>'+file('.css')+'</style><div id="root"></div><script>'+file('.js').replace(/<\/script/gi,'<\\/script')+'</script></html>')
console.log('preview.html')
