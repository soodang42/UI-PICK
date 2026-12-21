// Offline smoke test for a second React host, independent of preview.tsx.
import {build} from 'esbuild'
import {createRequire} from 'node:module'
import {fileURLToPath} from 'node:url'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {createElement} from 'react'
import {renderToStaticMarkup} from 'react-dom/server'

const dir=fileURLToPath(new URL('.',import.meta.url))
const require=createRequire(import.meta.url)
const load=name=>JSON.parse(readFileSync(dir+name,'utf8')).items
for (const [name,entry,file] of [['Part','index.tsx','catalog.json'],['Extension','extensions/index.tsx','extensions/index.json']]){
 const {outputFiles}=await build({
  absWorkingDir:dir,entryPoints:[entry],jsx:'automatic',format:'cjs',platform:'node',
  bundle:true,write:false,outfile:'test.cjs',external:['react','react/*']
 })
 const styles=outputFiles.find(x=>x.path.endsWith('.css')).text
 for(const token of ['bg','surface','ink','muted','accent','on-accent','line','radius','font','gap','duration']){
  assert.ok(styles.includes('--ui-'+token),name+' missing theme property '+token)
 }
 const src=outputFiles.find(x=>x.path.endsWith('.cjs')).text
 const mod={exports:{}}
 new Function('require','module','exports',src)(require,mod,mod.exports)
 const Widget=mod.exports[name]
 const render=(id,props={})=>renderToStaticMarkup(createElement(Widget,{
   id,label:'독립 호스트',items:[{id:'r',label:'전달 이름'}],columns:['이름','시간'],
   rows:[{id:'r',cells:['전달 이름','09:00']}],value:'r',open:true,onAction:()=>assert.fail('event during render'),...props
 }))
 assert.match(render('missing-id'),/role="alert"/)
 for(const {id} of load(file)){
   const html=render(id)
   assert.ok(html.includes('data-part="'+id+'"'),id)
   assert.ok(!html.includes('NaN'),id)
   if(id.startsWith('sh-dialog-'))assert.ok(!render(id,{open:false}).includes('role="dialog"'))
   if(id.startsWith('sh-table-'))assert.match(render(id,{rows:[{id:'r',cells:['열 누락']}]}),/role="alert"/)
 }
 console.log('Independent host',name,load(file).length)
}
