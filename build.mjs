import {build} from 'esbuild'
import {mkdirSync,readFileSync,writeFileSync,copyFileSync,renameSync} from 'node:fs'
const options={bundle:true,minify:true,write:false,outfile:'bundle.js',target:'chrome114',format:'iife',jsx:'automatic',legalComments:'inline',define:{'process.env.NODE_ENV':'"production"'},loader:{'.woff2':'dataurl','.webp':'dataurl'}}
const [result,player,hwp]=await Promise.all([
  build({...options,entryPoints:['src/main.tsx']}),
  build({...options,entryPoints:['src/export/Player.tsx'],minifyIdentifiers:false}),
  build({...options,entryPoints:['src/intake/hwp-worker.ts']})
])
const css = result.outputFiles.find(file => file.path.endsWith('.css')).text
const js = result.outputFiles.find(file => file.path.endsWith('.js')).text
const licenses=['pretendard/dist/LICENSE.txt','react/LICENSE','react-dom/LICENSE','lucide-react/LICENSE','pdfjs-dist/LICENSE','cfb/LICENSE'].map(name=>readFileSync('node_modules/'+name,'utf8')).join('\n')+'\n'+readFileSync('learning/NOTICE.txt','utf8')
// The exported app uses a separate renderer, without the studio or its API client.
const fullPlayer=JSON.stringify({
  js:player.outputFiles.find(f=>f.path.endsWith('.js')).text,
  css:player.outputFiles.find(f=>f.path.endsWith('.css')).text,
  notices:licenses,
}).replaceAll('<','\\u003c')
// Embed shared WebP and WOFF2 data once. Preserve the renderer byte for byte
// when exporting, including resources not shared by the editor.
const media=/data:(?:image\/webp|font\/woff2);base64,[a-zA-Z0-9+/=]+/g
const shared=[...css.match(media)||[],...js.match(media)||[]]
const playerAsset=fullPlayer.replace(media,url=>{
  const index=shared.indexOf(url)
  return index<0?url:'__UIPICK_MEDIA_'+index+'__'
})
if(playerAsset.replace(/__UIPICK_MEDIA_(\d+)__/g,(_,i)=>shared[i])!==fullPlayer)
  throw Error('Renderer asset round-trip failed')
const html = '<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="theme-color" content="#2559ff"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; script-src \'unsafe-inline\'; font-src data:; img-src data: blob:; connect-src \'none\'; media-src blob: data:"><title>UI PICK — 아이디어를 화면으로</title><link rel="icon" href="data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' viewBox=\'0 0 32 32\'%3E%3Crect width=\'32\' height=\'32\' fill=\'%232859ff\' rx=\'9\'/%3E%3Cpath fill=\'white\' d=\'M8 6L26 16L18 18L15 26Z\'/%3E%3C/svg%3E"><style id="studio-style">'+css+'</style></head><body><div id="root"></div><script id="app-renderer" type="application/json">'+playerAsset+'</script><script id="studio-code">'+js.replace(/<\/script/gi,'<\\/script')+'</script><!--\n'+licenses.replaceAll('--','—')+'\n--></body></html>'
mkdirSync('dist',{recursive:true})
const intakeWorkers=[
  ['pdf',readFileSync('node_modules/pdfjs-dist/legacy/build/pdf.worker.min.mjs','utf8')],
  ['hwp',hwp.outputFiles[0].text]
].map(([type,code])=>'<script id="intake-'+type+'-worker" type="application/json">'+JSON.stringify(code).replaceAll('<','\\u003c')+'</script>').join('')
const standalone=html.replace("connect-src 'none'","worker-src blob:; connect-src 'none'")
 .replace('<script id="app-renderer"',()=>intakeWorkers+'<script id="app-renderer"')
writeFileSync('dist/.index-building.html',standalone)
renameSync('dist/.index-building.html','dist/index.html')
console.log('dist/index.html',Buffer.byteLength(standalone),'bytes')
if(process.argv.includes('--demo')){
  mkdirSync('demo',{recursive:true})
  copyFileSync('dist/index.html','demo/.UI-PICK-building.html')
  renameSync('demo/.UI-PICK-building.html','demo/UI-PICK.html')
  console.log('demo/UI-PICK.html')
}
