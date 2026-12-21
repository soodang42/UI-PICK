import {chromium} from 'playwright'
import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {pathToFileURL,fileURLToPath} from 'node:url'
import {resolve} from 'node:path'
import sharp from 'sharp'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const output='learning-kit',parts='learning-work',file=pathToFileURL(resolve(process.env.UIPICK_TRIAL?'preview.trial.html':'preview.html')).href
const hash=b=>createHash('sha256').update(b).digest('hex')
const {apps,screens}=JSON.parse(readFileSync('manifest.json','utf8')),mode=process.argv[2]||'boards',only=process.argv.slice(3)
const picks={navigation:'tide',assistant:'scanner',forms:'volunteer',team:'crew',wallet:'split',setup:'night',delivery:'ramen',moments:'closet',calls:'campus',plan:'studio',bill:'film',people:'circle',chat:'circle',access:'campus',order:'shelf',booking:'court',discover:'book',social:'rally',media:'tide',notice:'paddle',help:'rail',state:'night',places:'route',personal:'closet',security:'split',reader:'podcast',records:'mission',tasks:'ward',feedback:'cinema'}
const eligible=apps.filter(a=>!only.length||only.includes(a.key))
mkdirSync(output+'/screens',{recursive:true});mkdirSync(parts,{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true})
const fresh=async()=>{const p=await browser.newPage({offline:true,reducedMotion:'reduce',viewport:{width:1460,height:1046},deviceScaleFactor:1});p.on('pageerror',e=>console.error('ERROR',e.message.slice(0,100)));p.setDefaultTimeout(6500);return p}
const frames=[],edges=[]
function info(el){
 const r=el.getBoundingClientRect(),main=el.querySelector('[data-story]')||el.querySelector('[data-view]')||el.querySelector('.device-body')
 const round=Math.round,short=s=>s?.replace(/\s+/g,' ').trim().slice(0,160)||''
 const boxes=[],crop=el=>{const b=el.getBoundingClientRect();return [round(b.x-r.x),round(b.y-r.y),round(b.width),round(b.height)]}
 const nodes=[main,...main.querySelectorAll('*')]
 for(const n of nodes){
 if(!n.matches('button,a,img,input,select,textarea,svg,[role],canvas,h1,h2,h3,h4,label,video')&&![...n.childNodes].some(e=>e.nodeType===3&&e.textContent.trim()))continue
 if(n.closest('svg')&&n.tagName!=='svg')continue
 const s=getComputedStyle(n),rect=crop(n),[x,y,w,h]=rect
 if(!w||!h||x>=r.width||y>=r.height||x+w<=0||y+h<=0||s.visibility==='hidden'||s.opacity==='0')continue
 const tag=n.localName,role=n.getAttribute('role')||tag,control=['button','a','input','select','textarea','switch','checkbox','tab','option','radio','slider'].includes(role)
 const text=short(n.getAttribute('aria-label')||n.getAttribute('alt')||n.placeholder||n.getAttribute('title')||(control?n.innerText:[...n.childNodes].filter(e=>e.nodeType===3).map(e=>e.textContent).join(' ')))
 const item={role,rect,text,fg:s.color,bg:s.backgroundColor,radius:s.borderRadius}
 if(tag==='svg')item.icon=n.getAttribute('class')||'inline'
 else if(tag!=='img'){item.font=[s.fontFamily.split(',')[0],s.fontSize,s.fontWeight,s.lineHeight,s.letterSpacing,s.textAlign]}
 if(control){item.control=true;item.action=n.dataset.navKey||n.dataset.nb||n.dataset.do||n.dataset.qa||n.dataset.go||null;item.disabled=!!n.disabled;item.state=n.getAttribute('aria-current')??n.getAttribute('aria-pressed')??n.getAttribute('aria-checked')??null}
 if(control&&main.classList.contains('device-body')){
 let a=Math.max(0,x),b=Math.max(0,y),c=Math.min(r.width,x+w),f=Math.min(r.height,y+h)
 for(let node=n.parentElement;node&&node!==main;node=node.parentElement){
 const style=getComputedStyle(node),cr=node.getBoundingClientRect()
 if(style.overflowY!=='visible'){b=Math.max(b,round(cr.top-r.y));f=Math.min(f,round(cr.bottom-r.y))}
 if(style.overflowX!=='visible'){a=Math.max(a,round(cr.left-r.x));c=Math.min(c,round(cr.right-r.x))}
 }
 const visible=c>a&&f>b
 const live=visible&&!n.closest('[inert]')&&!item.disabled&&n.contains(document.elementFromPoint(r.x+(a+c)/2,r.y+(b+f)/2))
 item.visibleRect=visible?[a,b,c-a,f-b]:null
 item.actionable=live
 if(n.closest('nav:not(.cl-tools)'))item.region='tabs'
 else if(n.closest('.nb-sheet'))item.region='filter'
 else if(n.matches('input[type=search],.an-field input'))item.region='query'
 else item.region=n.closest('.nb-header')?'header':'content'
 }
 boxes.push(item)
 }
 const nav=main.querySelector('.an-frame nav:not(.cl-tools)')
 const layout=nav?{dock:nav.dataset.dock||nav.className||'native',query:main.querySelector('.an-field')?.getAttribute('data-field'),area:main.querySelector('.an-find')?'search':'app'}:undefined
 const scroll=main.querySelector('.nb-scroll')||main.querySelector('.j-body')||main
 return {layout,left:round(r.x),top:round(r.y),width:round(r.width),height:round(r.height),id:el.dataset.id,view:main.dataset.story||main.dataset.view||'home',label:short(main.querySelector('h1,.j-bar b,h2')?.innerText||main.getAttribute('aria-label')||main.innerText?.split('\n').filter(Boolean)[0]),boxes,scrollable:scroll.scrollHeight>scroll.clientHeight+1}
}
const cache=new Map()
async function record(meta,source,situation,family,blob,action=null){
 if(meta.width!==390||meta.height!==844)throw Error('Unexpected frame '+JSON.stringify([meta.width,meta.height]))
 const spec=screens.find(s=>s.id===meta.id),app=apps.find(a=>a.key===spec.appId)
 const bytes=await sharp(blob).extract({left:meta.left,top:meta.top,width:390,height:844}).webp({quality:92,effort:2}).toBuffer()
 const digest=hash(bytes),sid=spec.id+'-'+digest.slice(0,16)
 if(cache.has(sid))return sid
 cache.set(sid,1)
 const image='screens/'+sid+'.webp'
 if(!existsSync(output+'/'+image))writeFileSync(output+'/'+image,bytes)
 const row={id:sid,layout:meta.layout,app:app.key,design:spec.id,variant:'ABC'[app.variants.indexOf(spec.id)],source,family,situation,label:meta.label,action,viewport:[390,844],os:'ios',image,sha256:digest,scrollable:meta.scrollable,items:meta.boxes,humanRating:null}
 frames.push(row);return sid
}
function commit(k,start,from){const data={frames:frames.slice(start),edges:edges.slice(from)}
 writeFileSync(parts+'/'+k+'.json',JSON.stringify(data));console.log(k,data.frames.length,data.edges.length)}
const clip=(left,top,width,height)=>({clip:{x:left,y:top,width,height},animations:'disabled',caret:'hide'})
async function boards(){
 const p=await fresh()
 await p.goto(file+'?board=1&os=ios#film')
 await p.waitForSelector('.phone')
 const base=['home','intro','login','my','settings','privacy','signup','edit','clear','logout','splash']
 const all=await p.evaluate(()=>[...document.querySelectorAll('[data-scene-id]')].map(b=>[b.dataset.sceneId,b.innerText.trim()||b.textContent.trim(),b.closest('section')?.querySelector('h3,h4,b,h2')?.textContent.trim()]))
 const {build}=await import('esbuild')
 const res=await build({entryPoints:['stories.ts'],bundle:true,platform:'node',format:'cjs',write:false,minify:true})
 const mod={exports:{}};new Function('module','exports',res.outputFiles[0].text)(mod,mod.exports)
 const {scenes}=mod.exports
 if(all.length!==Object.keys(scenes).length)throw Error('Scene menu incomplete')
 const {indexOfScenes}=mod.exports
 writeFileSync(parts+'/scene-map.json',JSON.stringify(Object.fromEntries(Object.entries(scenes).map(([id,m])=>[id,{...m,group:indexOfScenes[m.section].name}]))))
 for(const a of eligible){
 const start=frames.length,from=edges.length
 await p.selectOption('#project',a.key,{force:true})
 await p.waitForFunction(k=>document.querySelector('main').dataset.key===k,a.key)
 const items=[...base,...Object.keys(scenes).filter(id=>picks[scenes[id].section]===a.key)]
 for(const id of items){
 await p.evaluate(id=>{document.querySelector('[data-scenes]').click();document.querySelector('[data-scene-id="'+id+'"]').click()},id)
 await p.waitForFunction(([key,id])=>[...document.querySelectorAll('.phone')].filter(e=>e.offsetWidth).every(el=>(el.querySelector('[data-story]')?.dataset.story||el.querySelector('[data-view]')?.dataset.view||'home')===id),[a.key,id])
 await p.evaluate(async()=>{await document.fonts.ready;await new Promise(r=>requestAnimationFrame(r))})
 const meta=await p.locator('.phone:visible').evaluateAll(els=>els.length)
 if(meta!==3)throw Error('Expected 3')
 const states=await Promise.all([0,1,2].map(i=>p.locator('.phone:visible').nth(i).evaluate(info)))
 const blob=await p.screenshot(clip(0,0,1206,844))
 if(id==='splash'&&await p.locator('[data-view=splash]:visible').count()!==3)throw Error('Splash elapsed '+a.key)
 for(const row of states){if(row.view!==id)throw Error('Wrong scene '+id);await record(row,'catalog',id,scenes[id].section,blob)}
 }
 commit('catalog-'+a.key,start,from)
 }
 await p.close()
}
async function navigation(){
 const {routeStep}=await import('./home-routes.mjs')
 const p=await fresh()
 await p.goto(file+'?board=1&os=ios#film')
 await p.waitForSelector('.an-frame')
 for(const a of eligible){
 const start=frames.length,from=edges.length,previous=[]
 await p.selectOption('#project',a.key,{force:true})
 await p.waitForFunction(k=>document.querySelector('main').dataset.key===k,a.key)
 const run=step=>p.evaluate(routeStep,[a.key,step])
 const settle=()=>p.evaluate(async()=>{await document.fonts.ready;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))})
 await settle()
 const layout=await run('home')
 const capture=async(id,actions,event='click',mask=null)=>{
 await settle()
 const states=await Promise.all([0,1,2].map(i=>p.locator('.phone:visible').nth(i).evaluate(info)))
 const image=await p.screenshot(clip(0,0,1206,844))
 for(const [v,raw] of states.entries()){
 if(mask&&!mask[v])continue
 const name=actions[v]
 const next=await record(raw,'navigation',id,'navigation',image,name)
 if(previous[v]&&next!==previous[v])edges.push({from:previous[v],to:next,event,control:name})
 previous[v]=next
 }
 }
 await capture('home',layout.map(()=>null))
 const labels=await run('start')
 await capture(a.key==='sky'?'weatherPicker':'inAppSearch',labels)
 const words=await run('type')
 await capture(a.key==='sky'?'forecastDay':'inAppResults',words,a.key==='sky'?'click':'fill')
 const types=await run('open')
 if(types.includes('linked'))await capture('inAppTarget',words,'click',types.map(x=>x==='linked'))
 const data={frames:frames.slice(start),edges:edges.slice(from),layout,labels,words,types}
 writeFileSync(parts+'/nav-'+a.key+'.json',JSON.stringify(data));console.log('nav-'+a.key,data.frames.length,data.edges.length)
 }
 await p.close()
}
async function flows(){
 const p=await fresh()
 for(const a of eligible){
 const verify=(await import('./apps/'+a.key+'/flows.mjs')).verify,start=frames.length,from=edges.length
 for(const [v,id] of a.variants.entries()){
 await p.goto(file+'?id='+id+'&os=ios#'+id)
 const s=p.locator('.phone[data-id="'+id+'"]');await s.waitFor();await p.evaluate(()=>document.fonts.ready)
 await p.addStyleTag({content:'.phone-wrap,.fitbox,.phone{border-radius:0!important;box-shadow:none!important} .phone *{animation-duration:0s!important;transition-duration:0s!important;caret-color:transparent!important}'})
 const snap=async action=>{
 await p.evaluate(()=>new Promise(r=>requestAnimationFrame(r)))
 const meta=await s.evaluate(info)
 const buffer=await p.screenshot(clip(meta.left,meta.top,390,844))
 meta.left=0;meta.top=0
 return await record(meta,'interaction',meta.view==='home'?(action?'afterAction':'home'):meta.view,'app',buffer,action)
 }
 let last=await snap(null)
 const wrap=loc=>new Proxy(loc,{get(target,prop){
 const m=target[prop]
 if(typeof m!=='function')return m
 if(['click','fill','press','check','selectOption','tap','uncheck'].includes(prop))return async(...args)=>{
 const name=await target.first().evaluate(el=>(el.getAttribute('aria-label')||el.innerText||el.placeholder||el.title||el.dataset.qa||el.localName).trim().slice(0,100)).catch(()=>String(prop))
 const result=await m.apply(target,args)
 const next=await snap(name)
 if(next!==last){edges.push({from:last,to:next,event:String(prop),control:name});last=next}
 return result}
 if(['first','last','nth','locator','filter','getByRole','getByLabel','getByText','getByPlaceholder','getByTitle','getByTestId','getByAltText','or','and'].includes(prop))return(...args)=>wrap(m.apply(target,args))
 return m.bind(target)
 }})
 await verify(wrap(s),v)
 }
 commit('flow-'+a.key,start,from)
 }
 await p.close()
}
try{if(mode==='boards')await boards();else if(mode==='nav')await navigation();else await flows()}finally{await browser.close()}
