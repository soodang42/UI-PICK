import {build} from 'esbuild'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
const here=path=>new URL(path,import.meta.url)
const {outputFiles}=await build({entryPoints:[fileURLToPath(here('./summary.js'))],bundle:true,write:false,
 platform:'browser',format:'iife',charset:'utf8',legalComments:'none',minify:true,target:'es2022'})
const template=await readFile(here('./summary-template.html'),'utf8')
const html=template.replace('%%BUNDLE%%',()=>outputFiles[0].text.replace(/<\/script/gi,'<\\/script'))
const dest=here('../../../review/multi/')
await mkdir(dest,{recursive:true})
await writeFile(new URL('summary.html',dest),html,'utf8')
