// Output a self-contained template. The offline issuer adds the training fold only.
import {build} from 'esbuild'
import {readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
const here=fileURLToPath(new URL('.',import.meta.url))
const font=readFileSync(new URL('../../../../node_modules/pretendard/dist/web/variable/woff2/PretendardVariable.woff2',import.meta.url)).toString('base64')
const out=await build({absWorkingDir:here,entryPoints:['ballot-view.tsx'],outdir:'unused',write:false,
 bundle:true,format:'iife',minify:true,jsx:'automatic',target:'chrome115',legalComments:'none',loader:{'.webp':'dataurl'},
 define:{'process.env.NODE_ENV':'"production"'}})
const content=ext=>out.outputFiles.find(f=>f.path.endsWith(ext)).text
const page=`<!DOCTYPE html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; font-src data:; base-uri 'none'; form-action 'none'">
<title>UI PICK · 요소 사용성 평가</title>
<style>@font-face{font-family:Pretendard;font-weight:100 900;src:url(data:font/woff2;base64,${font}) format('woff2');font-display:swap}
${content('.css')}</style></head>
<body><div id="root"></div><script id="data" type="application/json">__TRAIN_BALLOT_PAYLOAD__</script>
<script>${content('.js').replace(/<\/script/gi,'<\\/script')}</script></body></html>`
process.stdout.write(page)
