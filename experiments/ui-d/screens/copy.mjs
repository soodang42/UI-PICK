// Local only. Serve a fixed set of public, simulated app screenshots for copying between browser tabs.
import http from 'node:http'
import {readFileSync,existsSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {catalog} from './catalog.mjs'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const paths=()=>new Map(catalog.flatMap(({key,title})=>{
 const path=['shots/'+key+'.png','apps/'+key+'/qa390.png'].find(existsSync)
 return path ? [['/'+key+'.png',{path,title}]]:[]
}))
const server=http.createServer((req,res)=>{
 const all=paths()
 res.setHeader('Cache-Control','no-store');res.setHeader('Cross-Origin-Resource-Policy','same-origin')
 if(req.method!=='GET'||req.headers.host!=='127.0.0.1:'+server.address().port){res.writeHead(403);return res.end()}
 if(all.has(req.url)){res.setHeader('Content-Type','image/png');return res.end(readFileSync(all.get(req.url).path))}
 if(req.url!=='/'){res.writeHead(404);return res.end()}
 res.setHeader('Content-Type','text/html;charset=utf-8')
 res.end(`<!doctype html><html lang="ko"><meta charset=utf-8><title>UI PICK 캡처 복사</title>
 <style>body{font-family:system-ui;background:#f3f4f8;margin:32px}main{display:grid;gap:24px;grid-template-columns:repeat(auto-fit,minmax(320px,1fr))}article{background:white;border-radius:16px;padding:16px}img{display:block;width:100%;margin-top:12px}button{padding:12px 16px;background:#274bee;color:white;cursor:pointer;border:none;border-radius:10px;font-weight:bold}span{margin-left:12px}</style>
 <h1>UI PICK · 원본 캡처</h1><main>${[...all].map(([url,{title}])=>'<article><button>'+title+' 복사</button><span role="status"></span><img src="'+url+'"></article>').join('')}</main>
 <script>document.querySelectorAll('button').forEach(btn=>btn.onclick=async()=>{const status=btn.nextElementSibling;try{await navigator.clipboard.write([new ClipboardItem({'image/png':fetch(btn.parentElement.querySelector('img').src).then(res=>res.blob())})]);status.innerText='복사 완료'}catch(e){status.innerText=e.message}})</script></html>`)
})
server.listen(0,'127.0.0.1',()=>console.log('http://127.0.0.1:'+server.address().port+'/'))
process.stdin.on('data',d=>{if(String(d).trim()==='stop') server.close(()=>process.exit(0))})
setTimeout(()=>server.close(()=>process.exit(0)),1000*60*90).unref()
