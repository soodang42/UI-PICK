import {build,transform} from 'esbuild'
import {readFile,mkdir,writeFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {fileURLToPath} from 'node:url'
import {resolve,dirname} from 'node:path'
import {parseArgs} from 'node:util'
import assert from 'node:assert/strict'

const {values:{output}}=parseArgs({options:{output:{type:'string'}}})
if(!output||!output.endsWith('.html'))throw Error('출력할 HTML 경로를 --output 옵션으로 지정하세요.')
const here=file=>new URL(file,import.meta.url)
const [js,styles,template]=await Promise.all([
 build({entryPoints:[fileURLToPath(here('app.js'))],platform:'browser',format:'iife',target:'es2022',
  write:false,bundle:true,metafile:true,charset:'utf8',minify:true,legalComments:'none'}),
 readFile(here('style.css'),'utf8').then(css=>transform(css,{loader:'css',charset:'utf8',minify:true})),
 readFile(here('shell.html'),'utf8')
])
const inputs=Object.keys(js.metafile.inputs).map(path=>path.split('/').at(-1))
for(const source of ['recommendKit.ts','catalogList.ts','assembly.ts','model.ts'])assert.ok(inputs.includes(source),source)
assert.ok(inputs.every(file=>/\.(?:ts|js|mjs)$/.test(file)),inputs.join(', '))
const script=js.outputFiles[0].text
const version=createHash('sha256').update(script).digest('hex').slice(0,12)
const html=template.replace('%%VERSION%%',version).replace('%%CSS%%',()=>styles.code)
 .replace('%%JS%%',()=>script.replace(/<\/script/gi,'<\\/script'))
const path=resolve(output)
await mkdir(dirname(path),{recursive:true})
await writeFile(path,html,'utf8')
console.log({output:path,version,bytes:Buffer.byteLength(html)})
