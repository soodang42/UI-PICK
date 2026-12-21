import {readFileSync} from 'node:fs'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'

const file=new URL('./preview.html',import.meta.url).href
const {apps}=JSON.parse(readFileSync(new URL('./manifest.json',import.meta.url)))
const browser=await chromium.launch({channel:'chrome',headless:true})
const errors=[]
async function check([os,w,h]){
 const p=await browser.newPage({viewport:{width:1630,height:1120},offline:true,reducedMotion:'reduce',hasTouch:true})
 p.setDefaultTimeout(7000)
 p.on('pageerror',e=>errors.push(e.message))
 let total=0,afterScroll=0
 try{
  for(const a of apps){
   await p.goto(file+'?os='+os+'&w='+w+'&h='+h+'&case='+a.key+'#'+a.key)
   await p.locator('.phone:visible').first().waitFor()
   await p.evaluate(()=>document.fonts.ready)
   await p.waitForTimeout(340)
   const result=await p.evaluate(({w,h})=>{
    function assertSize(phone){if(phone.offsetWidth!==w||phone.offsetHeight!==h)throw Error('Incorrect phone dimensions')}
    const selector='button:not(:disabled),a[href],[role=button],input,select'
    return Array.from(document.querySelectorAll('.phone')).filter(x=>x.offsetWidth).map(phone=>{
     assertSize(phone)
     const buttons=Array.from(phone.querySelectorAll(selector)).filter(x=>x.offsetWidth&&x.offsetHeight&&!x.closest('[inert]')&&getComputedStyle(x).pointerEvents!=='none'&&getComputedStyle(x).visibility==='visible')
     const label=x=>x?.getAttribute('aria-label')||x?.textContent?.trim().slice(0,24)||x?.className?.toString()?.slice(0,30)||'-'
     const failures=[]
     let scrolled=0
     for(const el of buttons){
      const hit=()=>{
       // A carousel can expose only the edge of its adjacent item.
       const r=el.getBoundingClientRect(),p=phone.getBoundingClientRect(),y=r.top+r.height/2
       const left=Math.max(r.left,p.left),right=Math.min(r.right,p.right)
       if(right-left<8||y<p.top||y>p.bottom)return null
       const x=(left+right)/2
       return document.elementFromPoint(x,y)
      }
      if(el.contains(hit()))continue
      const parents=[]
      for(let node=el.parentElement;node&&node!==phone;node=node.parentElement){
       const style=getComputedStyle(node)
       if((node.scrollHeight>node.clientHeight&&/scroll|auto/.test(style.overflowY))||(node.scrollWidth>node.clientWidth&&/scroll|auto/.test(style.overflowX))){
        parents.push([node,node.scrollLeft,node.scrollTop])
        const r=el.getBoundingClientRect(),b=node.getBoundingClientRect()
        const k=b.width/node.offsetWidth
        node.scrollBy({left:(r.x+r.width/2-b.x-b.width/2)/k,top:(r.y+r.height/2-b.y-b.height/2)/k,behavior:'instant'})
       }
      }
      const target=hit()
      if(!el.contains(target))failures.push([label(el),label(target?.closest(selector)||target),el.className,parents.map(([n])=>n.className)])
      else scrolled++
      for(const [n,left,top]of parents)n.scrollTo({left,top,behavior:'instant'})
     }
     return {id:phone.dataset.id,count:buttons.length,scrolled,failures}
    })
   },{w,h})
   assert.deepEqual(result.map(s=>s.id),a.variants)
   for(const r of result){
    afterScroll+=r.scrolled;total+=r.count
    if(r.failures.length)errors.push([w,r.id,r.failures])
   }
  }
 }finally{await p.close()}
 console.log(w,total,'controls checked including',afterScroll,'after scrolling')
}
try{
 await Promise.all([['ios',320,568],['android',360,640],['ios',390,844]].map(check))
 if(errors.length){console.log(JSON.stringify(errors));process.exitCode=1}
}finally{await browser.close()}
