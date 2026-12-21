import {chromium} from 'playwright'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {readFileSync,writeFileSync} from 'node:fs'
const directory='learning-work/',m=JSON.parse(readFileSync('manifest.json')),scenes=JSON.parse(readFileSync(directory+'scene-map.json')),file=pathToFileURL(resolve('preview.html')).href
const b=await chromium.launch({channel:'chrome',headless:true})
const links=[],issues=[],visited=new Set()
try{
 const p=await b.newPage({viewport:{width:1500,height:1000},offline:true,acceptDownloads:false,reducedMotion:'reduce'})
 p.setDefaultTimeout(4900)
 p.on('pageerror',e=>issues.push(e.message))
 await p.goto(file+'?board=1#film')
 await p.waitForSelector('.phone')
 for(const a of m.apps){
 const frames=JSON.parse(readFileSync(directory+'catalog-'+a.key+'.json')).frames
 const targets=frames.filter(s=>s.family!=='base'&&s.variant==='A')
 if(!targets.length)continue
 await p.selectOption('#project',a.key,{force:true})
 for(const item of targets){
 const sid=item.situation
 const results=await p.evaluate(async sid=>{
 const wait=()=>new Promise(r=>requestAnimationFrame(()=>r()))
 const show=async()=>{document.querySelector('[data-scenes]').click();document.querySelector('[data-scene-id="'+sid+'"]').click();await wait()}
 await show()
 const phones=[...document.querySelectorAll('.phone')].filter(n=>n.offsetWidth)
 const buttons=el=>[...el.querySelectorAll('.j-body button')].filter(b=>b.offsetWidth&&!b.disabled&&!b.closest('[inert]'))
 const outline=phones.map(el=>buttons(el).map((b,n)=>({name:(b.getAttribute('aria-label')||b.innerText||b.title||b.dataset.do||'').trim().replace(/\s+/g,' ').slice(0,90),n,priority:b.classList.contains('j-next')?0:b.classList.contains('j-line')?1:2})).filter(v=>v.name&&!/재생 시작|연주 시작|내려받기|다운로드|클립보드|주소 복사|링크 복사|첨부 파일/.test(v.name)).sort((a,b)=>a.priority-b.priority).slice(0,9))
 const out=[]
 for(let j=0;j<Math.max(...outline.map(x=>x.length));j++){
 if(j)await show()
 const steps=phones.map((el,v)=>{
 const act=outline[v][j]
 if(!act)return
 const t=buttons(el)[act.n]
 if(!t||el.querySelector('[data-story]')?.dataset.story!==sid)return
 t.click()
 return act
 })
 await wait()
 phones.forEach((el,v)=>{
 if(!steps[v])return
 const to=el.querySelector('[data-story]')?.dataset.story||el.querySelector('[data-view]')?.dataset.view||'home'
 if(to!==sid)out.push({design:el.dataset.id,from:sid,to,event:'click',control:steps[v].name})
 })
 }
 return out
 },sid)
 for(const e of results)if(scenes[e.to])links.push(e)
 visited.add(sid)
 }
 }
}finally{
 await b.close()
 const out={pages:[...visited],links,issues}
 writeFileSync(directory+'scene-actions.json',JSON.stringify(out))
 console.log('scanned',visited.size,'states',new Set(links.map(e=>e.from)).size,'with outgoing transitions',links.length,'issues',issues.slice(0,3))
 if(issues.length)process.exitCode=1
}
