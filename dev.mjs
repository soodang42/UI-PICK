import {createServer} from 'node:http'
import {readFileSync,watch} from 'node:fs'
import {execFileSync} from 'node:child_process'

const host='127.0.0.1'
const port=Number(process.env.PORT||5173)
let dirty=true
function build(){
  if(!dirty)return
  execFileSync(process.execPath,['build.mjs'],{stdio:'inherit'})
  dirty=false
}
build()
watch('src',{recursive:true},()=>{dirty=true})
watch('build.mjs',()=>{dirty=true})
// Only serve this build, never the repository, local drafts or environment files.
createServer((req,res)=>{
  if(!['/','/index.html'].includes(req.url?.split('?')[0])||!['GET','HEAD'].includes(req.method)){
    res.writeHead(404).end();return
  }
  try {
    build()
    res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'})
    res.end(readFileSync('dist/index.html'))
  }catch{
    res.writeHead(500,{'Content-Type':'text/plain; charset=utf-8'})
    res.end('빌드에 실패했습니다. 터미널의 오류를 확인해 주세요.')
  }
}).listen(port,host,()=>console.log('UI PICK  http://'+host+':'+port+'  ·  변경 후 브라우저를 새로고침하세요.'))
