import {build} from 'esbuild'
import {readFileSync,writeFileSync,renameSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {createRequire} from 'node:module'
const root=fileURLToPath(new URL('.',import.meta.url))
const require=createRequire(import.meta.url)
const {outputFiles}=await build({absWorkingDir:root,entryPoints:['preview.tsx'],bundle:true,minify:true,write:false,outfile:'app.js',target:'chrome114',jsx:'automatic',legalComments:'inline',define:{'process.env.NODE_ENV':'"production"'}})
const text=ext=>outputFiles.find(f=>f.path.endsWith(ext)).text
const licenses=['react/LICENSE','react-dom/LICENSE','lucide-react/LICENSE'].map(n=>readFileSync(require.resolve(n.split('/')[0]+'/package.json').replace(/package\.json$/,n.split('/')[1]),'utf8')).join('\n')
const html=`<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline';style-src 'unsafe-inline';img-src data: blob:; media-src blob:"><title>UI PICK · 앱 부품실</title><style>${text('.css')}</style><body style="margin:0"><div id="root"></div><script>${text('.js').replace(/<\/script/gi,'<\\/script')}</script><!--${licenses.replaceAll('--','—')}--></body></html>`
writeFileSync(root+'preview.tmp',html)
renameSync(root+'preview.tmp',root+'preview.html')
console.log('preview.html',Buffer.byteLength(html),'bytes')
