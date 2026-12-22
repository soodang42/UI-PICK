// node --import tsx training/home_contrast/sample.mjs .local/before12
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {fold,distance} from '../../src/composed/measureLayout.ts'
import {contrastFeatures} from '../../src/composed/homeContrast.ts'

const read=p=>JSON.parse(fs.readFileSync(p,'utf8'))
const {localComposition}=await import(pathToFileURL(resolve(process.argv[2],'src/composed/local.ts')).href)
const samples=[]
const source=read('.local/perception/baseline/all.json')
assert.equal(source.fixture,'1935ee8605243ec8e8ff803054a9befb0bfb87a1657c05e3d133caf9b4cc2832')
assert.equal(source.sha,'5023df2fef155a82941868335d264bf496d4fd291448641b9b145d6b6324b096')
const apps=read('experiments/ui-d/screens/manifest.json').apps
assert.equal(new Set(apps.map(t=>t.key)).size,63)
for(const {key,prompt} of apps){
 const scene=source.cases.find(t=>t.id==='team-'+key)
 assert.equal(scene.homes.length,9)
 const draft=localComposition(prompt,'app',9)
 const views=draft.variants.map((v,i)=>{
  const blocks=v.pages[0].blocks
  assert.equal(blocks.map(b=>b.kind).join('/'),scene.homes[i].order)
  return fold(blocks,{form:v.proportions,nav:v.nav,brief:prompt})
 })
 assert.deepEqual(scene.pairs.map(p=>[p.a,p.b]).sort(),views.flatMap((_,i)=>views.slice(i+1).map((_,j)=>[i+1,i+j+2])).sort())
 for(const {a,b,edges} of scene.pairs.slice().sort((u,v)=>u.a-v.a||u.b-v.b)){
  const x=views[a-1],y=views[b-1]
  samples.push({group:key,a,b,target:edges,legacy:distance(x,y),features:contrastFeatures(x,y)})
 }
}
assert.equal(samples.length,2268)
const fields=Object.keys(samples[0].features)
const lines=samples.map(({group,a,b,target,legacy,features})=>{
 assert.match(group,/^[a-z0-9_-]+$/)
 return [group,a,b,target,legacy,...fields.map(key=>features[key])].join(',')
})
fs.writeFileSync('training/home_contrast/pairs.csv',[
 ['group','a','b','target','legacy',...fields].join(','),...lines,''
].join('\n'))
