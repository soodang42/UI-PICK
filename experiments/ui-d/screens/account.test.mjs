import {chromium} from 'playwright'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const m=JSON.parse(readFileSync('manifest.json','utf8'))
const url=pathToFileURL(resolve(process.env.TRIAL?'preview.trial.html':'preview.html')).href, b=await chromium.launch({channel:'chrome',headless:true})
const matrix=[['ios',390,844],['android',360,800],['ios',375,812],['android',412,915]]
const dirs='shots/member'
mkdirSync(dirs,{recursive:true})
let verified=[],issues=[]
try{
 const run=async([os,w,h])=>{
  const page=await b.newPage({offline:true,reducedMotion:'reduce',viewport:{width:1512,height:1040}})
  page.setDefaultTimeout(3300)
  page.on('pageerror',e=>issues.push([os,w,String(e.message)]))
  for(const app of m.apps.filter(a=>!process.argv[2]||process.argv.slice(2).includes(a.key))){
   try{
    await page.goto(url+'?os='+os+'&w='+w+'&h='+h+'&app='+app.key)
    await page.waitForSelector('main[data-key='+app.key+'] .phone')
    await page.evaluate(()=>document.fonts.ready)
    const result=await page.evaluate(async()=>{
     const frames=[...document.querySelectorAll('.stage-wrap:not([hidden])')]
     if(frames.length!==3)throw Error('count '+frames.length)
     const problem=[],pause=()=>new Promise(r=>requestAnimationFrame(()=>r()))
     const all=(q,fn)=>frames.forEach(f=>{const e=f.querySelector(q)
      if(!e)throw Error(f.querySelector('.phone').dataset.id+' · missing '+q)
      if(fn)fn(e,f)})
     const press=async q=>{all(q,e=>e.click());await pause();await pause()}
     const goto=p=>press('[data-go='+p+']')
     const back=()=>press('.mp-root [data-qa=back]')
     const check=state=>all('[data-view='+state+']',(e,f)=>{if(e.scrollWidth>e.clientWidth+1)problem.push(f.querySelector('.phone').dataset.id+' width '+state)})
     all('[data-account=my]',(el,f)=>{
       const q=el.getBoundingClientRect(),c=document.elementFromPoint(q.x+q.width/2,q.y+q.height/2)
       if(!el.contains(c))problem.push(f.querySelector('.phone').dataset.id+' MY covered '+c?.tagName+'.'+c?.className)
     })
     await press('.try-app');check('splash')
     await goto('splash');check('intro')
     all('.start-view',(e,f)=>{
       const id=f.querySelector('.phone').dataset.id
       if(e.scrollHeight>e.clientHeight+2)problem.push(id+' welcome height '+e.scrollHeight+'/'+e.clientHeight)
       for(const target of ['signin','alternative']){
         const btn=e.querySelector('[data-go='+target+']'),q=btn.getBoundingClientRect()
         if(!btn.contains(document.elementFromPoint(q.left+q.width/2,q.top+q.height/2)))problem.push(id+' covered '+target)
       }
     })
     const openLogin=async()=>{all('.start-view',(el)=>{const a=el.querySelector('[data-go=alternative]');(a.textContent.includes('없이')?el.querySelector('[data-go=signin]'):a).click()});await pause();await pause();check('login')}
     await openLogin();await goto('more');await goto('signup');check('signup')
     all('[data-mp-input]',el=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,'산호');el.dispatchEvent(new Event('input',{bubbles:true}))})
     await pause();await goto('save');check('my')
     await goto('home');await press('[data-account=my]');check('my')
     await goto('edit');check('edit')
     all('[data-mp-input]',(el,f)=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,'파도'+f.querySelector('.phone').dataset.id.slice(-1));el.dispatchEvent(new Event('input',{bubbles:true}))})
     await pause();await goto('save')
     all('.mp-prof b',(el,f)=>{if(el.textContent!=='파도'+f.querySelector('.phone').dataset.id.slice(-1))throw Error('nickname')})
     await goto('inbox');check('inbox')
     await goto('prefs');check('settings')
     await press('[role=switch]')
     all('[role=switch]',e=>{if(e.getAttribute('aria-checked')!=='false')throw Error('toggle')})
     await back();await back();await goto('privacy');check('privacy')
     await goto('clear');check('clear');await goto('cancel');await back()
     await goto('help');check('help');await press('summary');await back()
     await goto('settings');await goto('logout');await goto('confirm')
     await press('[data-account=my]');await goto('login');check('login')
     await goto('more');await goto('apple');await goto('continue');await press('[data-account=my]');await goto('privacy');await goto('clear');await goto('confirm');check('intro')
     await openLogin();await goto('guest');await press('[data-account=my]');check('my')
     const before=frames.map(f=>f.querySelector('.device-body').firstElementChild.textContent)
     await goto('record');await pause()
     frames.forEach((f,i)=>{if(f.querySelector('.mp-root')||f.querySelector('.device-body').firstElementChild.textContent===before[i])problem.push(f.querySelector('.phone').dataset.id+' record not opened')})
     return problem
    })
    if(result.length)issues.push([app.key,w,...result]);else verified.push(...app.variants.map(id=>({id,w,os})))
   }catch(e){issues.push([app.key,w,e.message.slice(0,150)])}
  }
  await page.close()
 }
 await Promise.all(matrix.map(run))
 console.log(verified.length+' passed · '+issues.length+' issues',issues.slice(0,15))
 if(!process.argv[2])writeFileSync('member-checks.json',JSON.stringify({date:new Date().toISOString(),verified,issues},null,2))
 assert.equal(issues.length,0)
}finally{await b.close()}
