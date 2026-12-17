import {registerHooks} from 'node:module'
import {mkdir,writeFile} from 'node:fs/promises'

// Product labels import illustration assets, which never go into the index.
registerHooks({load(url,context,next){
 return url.endsWith('.webp')?{shortCircuit:true,format:'module',source:'export default ""'}:next(url,context)
}})
const {items}=await import('../src/library/catalog.ts')
const {extras}=await import('../src/visuals/catalog.ts')
const {directory}=await import('../src/library/directory.ts')
const index=directory([...items,...extras])
await mkdir('data',{recursive:true})
await writeFile('data/ui-catalog.json',JSON.stringify(index,null,2)+'\n')
console.log('data/ui-catalog.json',index.items.length,'UI')
