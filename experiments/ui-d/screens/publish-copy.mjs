import {readFileSync,writeFileSync,existsSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'
import {createHash} from 'node:crypto'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const out=resolve('../../../../uipick-live-gallery/dist')
if(!existsSync(out)) throw Error('비교본 전용 dist 폴더가 필요합니다.')
const page=readFileSync('preview.html','utf8')
const m=JSON.parse(readFileSync('manifest.json','utf8'))
if(/sk-proj-|OPENAI_API_KEY|@gmail\.com|C:\\Users|<iframe\s|<script src/i.test(page)||m.parts!=='local')throw Error('공개 범위 확인 필요')
const version=createHash('sha256').update(page).digest('hex').slice(0,12)
const sync=`<script>
(function(){
let visible=false
const update=async()=>{
 if(document.hidden||visible)return
 try{
 const res=await fetch('./gallery.json?t='+Date.now(),{cache:'no-store'})
 if(!res.ok)return
 const next=await res.json()
 if(next.version==='${version}'||!next.count)return
 visible=true
 const box=document.createElement('div'),btn=document.createElement('button'),later=document.createElement('button')
 box.style.cssText='position:fixed;z-index:10000;left:50%;bottom:16px;transform:translateX(-50%);background:#15243a;color:white;padding:10px 14px;white-space:nowrap;border-radius:18px;box-shadow:0 3px 15px #15243a33;font-size:14px;display:flex;align-items:center;gap:10px'
 box.setAttribute('role','status');box.append('새 버전 · 시안 '+next.count+'개')
 btn.style.cssText='color:#15243a;background:#fff;padding:9px 12px;border-radius:10px';btn.textContent='새로 보기';btn.onclick=()=>location.reload()
 later.textContent='닫기';later.onclick=()=>box.remove();box.append(btn,later);document.body.append(box)
 }catch{}
}
setInterval(update,45000);document.addEventListener('visibilitychange',update)
})()
</script>`
writeFileSync(out+'/index.html',page.replace("default-src 'none';","default-src 'none'; connect-src 'self';").replace('<title>','<meta name="robots" content="noindex,nofollow"><title>').replace('</body>',sync+'</body>'))
writeFileSync(out+'/gallery.json',JSON.stringify({version,count:m.screens.length}))
console.log('시안',m.screens.length,'개',version)
