// node experiments/ui-d/screens/project.mjs (after build.mjs)
// Only projects visible, measured layers from the local mobile experiment. No writes to the editor.
import {readFileSync,writeFileSync,renameSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {tsImport} from 'tsx/esm/api'
import {chromium} from 'playwright'

const {validDesign,validPlane}=await tsImport('../../../src/composed/schema.ts',import.meta.url)
const {overlap}=await tsImport('../../../src/composed/distinct.ts',import.meta.url)
const dir=fileURLToPath(new URL('.',import.meta.url))
const manifest=JSON.parse(readFileSync(join(dir,'manifest.json'),'utf8').replace(/^\uFEFF/,''))
const {apps,screens,slots=[]}=manifest
assert.ok(screens.length&&apps.length,'먼저 screens/build.mjs를 실행해 주세요.')
assert.equal(new Set(screens.map(s=>s.id)).size,screens.length,'중복된 화면 ID')
const report={
 version:1,
 input:{manifest:'manifest.json',render:'preview.html',viewport:'Android 360×800',sourceCount:screens.length},
 format:'src/composed/schema.ts · Design',
 scope:'홈과 첫 조작 뒤 보이는 화면의 실측 좌표, 단색 면, 글자, 확인한 첫 이동 영역을 추출한 부분 변환본',
 limits:[
   '표와 교체 부품은 동작을 보존할 수 없어 제외했다. 앱 상태, 애니메이션, 입력 처리, 데이터 변경과 두 번째 이후 이동도 제외했다.',
   '글꼴은 계열로, 탐색은 빈 리본으로 표현했다. 원본 탐색 위치와 터치 동작은 미리보기에서 확인한다.',
   '이미지와 직접 그린 도형, 반투명 효과, 화면 밖 요소는 생략했다. 사라진 배경 위 글자는 원래 대비와 다를 수 있다.',
   'overlap은 같은 앱의 변환된 첫 화면 구조에만 적용한다. false는 실제 시각적 차이나 사람 선호를 보장하지 않는다.'
 ],
 groups:[],omissions:[],comparisons:[]
}
const log=(id,section,why,count=1)=>report.omissions.push({id,section,why,count})
const within=(n,lo,hi)=>Math.min(hi,Math.max(lo,Math.round(n)))

// Executed in an isolated, offline Chrome context. No page screenshots or camera frames are stored.
function inspect(root,primary){
 const origin=root.getBoundingClientRect(),height=Math.round(origin.height),count={},layers=[]
 const skip=why=>{count[why]=(count[why]||0)+1}
 const hex=(value)=>{
   const match=value.match(/^rgb\((\d+), (\d+), (\d+)\)$/)
   return match?'#'+match.slice(1).map(n=>Number(n).toString(16).padStart(2,'0')).join('').toUpperCase():'none'
 }
 const box=r=>{
   const x=Math.round(r.left-origin.left),y=Math.round(r.top-origin.top)
   const w=Math.round(r.right-origin.left)-x,h=Math.round(r.bottom-origin.top)-y
   if(w<1||h<1)return null
   if(x<0||y<0||x+w>360||y+h>height){skip('가려지거나 화면을 벗어난 레이어');return null}
   return {x,y,w,h}
 }
 const link=root.querySelector(primary)
 const seen=el=>{
   if(el.closest('[inert], [hidden], [data-slot], table'))return false
   if(!el.checkVisibility({checkOpacity:true,checkVisibilityCSS:true}))return false
   return true
 }
 const hit=(el,r)=>{
   const underneath=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)
   return !!underneath&&(el===underneath||el.contains(underneath)||underneath.contains(el))
 }
 for(const el of root.querySelectorAll('*')){
   if(el.matches('[data-slot],table'))skip('교체 부품 또는 표')
   if(el instanceof SVGElement&&!(el instanceof SVGSVGElement))continue
   if(!seen(el))continue
   if(el.matches('svg,img,video,audio,canvas,picture')){skip('이미지·아이콘·SVG·미디어');continue}
   if(el.matches('input,textarea,select')){skip('입력 컨트롤');continue}
   const s=getComputedStyle(el),r=el.getBoundingClientRect(),size=box(r)
   const color=hex(s.color),fill=hex(s.backgroundColor),radius=parseFloat(s.borderTopLeftRadius)||0
   const stroke=hex(s.borderTopColor),edge=parseFloat(s.borderTopWidth)||0
   const empty={fill:'none',end:'none',stroke:'none',radius:0,edge:0,color:color==='none'?'#101010':color,size:0,weight:500,icon:'',paths:[],align:'l'}
   if(s.backgroundImage!=='none'||s.boxShadow!=='none'||(s.backgroundColor!=='rgba(0, 0, 0, 0)'&&fill==='none'))skip('그라데이션·그림자·반투명 효과')
   if(size&&s.transform==='none'&&(fill!=='none'||edge>0&&stroke!=='none')&&hit(el,r)){
     const solid={...empty,...size,fill,stroke:edge?stroke:'none',edge:Math.min(6,Math.round(edge)),radius:Math.round(Math.min(radius,size.w/2,size.h/2))}
     layers.push({label:el.matches('button')?'버튼 바탕':'단색 면',p:solid})
   }
   for(const node of el.childNodes){
     if(node.nodeType!==Node.TEXT_NODE||!node.textContent.trim())continue
     const text=node.textContent.trim()
     const range=document.createRange();range.selectNodeContents(node)
     const rects=Array.from(range.getClientRects()).filter(x=>x.width&&x.height)
     if(rects.length!==1||[...text].length>64||color==='none'){skip('여러 줄·긴 글자·반투명 글자');continue}
     const single=box(rects[0])
     if(!single||!hit(el,rects[0])){skip('보이지 않는 글자');continue}
     layers.push({label:text,p:{...empty,...single,align:s.textAlign==='center'?'c':s.textAlign==='right'?'r':'l',size:Math.round(parseFloat(s.fontSize)),weight:Math.round(+s.fontWeight)}})
   }
   if(el.matches('button,a')&&el!==link)skip('보조 동작')
   if(el===link&&size&&hit(el,r)&&!el.disabled){
     const label=el.getAttribute('aria-label')||el.innerText?.split('\n').find(t=>t.trim())||''
     layers.push({link:true,label:label.trim(),p:{...empty,...size}})
   }
 }
 return {count,layers,height,linked:layers.some(l=>l.link)}
}

function convert(state,spec,name,target){
 for(const [why,count] of Object.entries(state.count))log(spec.id,name,why,count)
 const blocks=[]
 const links=[]
 for(const {label,p,link} of state.layers){
   if(link&&!target){log(spec.id,name,'검증되지 않은 화면 이동');continue}
   if(!validPlane(p)){log(spec.id,name,'레이어 수치가 편집기 허용 범위 밖');continue}
   const block={kind:link?'button':'text',label:[...(label||(link?spec.action:'단색 면'))].slice(0,64).join(''),items:link?[target]:[],span:'full',plane:p}
   if(link)links.push(block);else blocks.push(block)
 }
 if(blocks.length+links.length>64){
   const n=blocks.length+links.length-64
   log(spec.id,name,'화면당 64개 레이어 초과',n)
   let rest=n
   for(let i=blocks.length-1;i>=0&&rest;i--)if(!blocks[i].plane.size){blocks.splice(i,1);rest--}
   if(rest)blocks.splice(-rest)
 }
 return {name,blocks:blocks.concat(links)}
}
const wrap=(s,height,pages)=>{
 const t=s.theme
 const nav={height:44,inset:0,bottom:0,radius:0,top:false,fill:'none',stroke:'none',active:'none',
   ink:t.ink,selected:t.accent,size:12,icon:18,gap:0,weight:500,positions:[],widths:[],lifts:[],corners:[],labels:[],icons:[],inline:[]}
 return {title:s.title,reason:[s.action,s.layout,s.nav].join(' · '),bg:t.bg,ink:t.ink,accent:t.accent,
   round:within(parseFloat(t.radius),0,36),font:/mono/i.test(t.font)?'mono':/(^|[^-])serif/i.test(t.font)?'serif':'sans',nav:/탭|필터/.test(s.nav)?'tabs':'bar',
   canvas:{height,nav},pages}
}
function enough(v){
 const regions=new Set()
 for(const {plane:p,kind} of v.pages[0].blocks){
   if((p.size||kind==='button')&&p.y<555&&p.w>=8&&p.h>=6)regions.add([p.x,p.y,p.w,p.h].join(','))
 }
 return regions.size>=3
}

const browser=await chromium.launch({channel:'chrome',headless:true})
try{
 const page=await browser.newPage({viewport:{width:1460,height:930},reducedMotion:'reduce',offline:true})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.setDefaultTimeout(3500)
 const url=new URL('preview.html',import.meta.url)
 url.search='board&os=android&w=360&h=800'
 await page.goto(url.href)
 const loaded=await page.evaluate(()=>window.library)
 assert.deepEqual(loaded,manifest,'미리보기와 manifest가 다릅니다. build.mjs를 다시 실행해 주세요.')
 for(const app of apps){
   await page.selectOption('#project',app.key,{force:true})
   await page.waitForFunction(k=>document.querySelector('main').dataset.key===k,app.key)
   await page.evaluate(async()=>{await document.fonts.ready;await Promise.all(Array.from(document.images).map(i=>i.decode().catch(()=>{})))})
   const ids=[],design={name:app.title,variants:[]}
   const group={appId:app.key,ids,design,valid:false}
   for(const s of screens.filter(x=>x.appId===app.key)){
     const selector='.phone[data-id="'+s.id+'"] .device-body'
     const root=page.locator(selector)
     await root.waitFor()
     const a=await root.evaluate(inspect,'[data-qa=start]')
     let b=null
     if(a.linked){
       await root.locator('[data-qa=start]').first().click()
       await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))))
       const next=await root.evaluate(inspect,'[data-qa=back]')
       if(next.layers.some(l=>l.p.size)&&JSON.stringify(next.layers.filter(l=>!l.link))!==JSON.stringify(a.layers.filter(l=>!l.link)))b=next
     }
     const pages=[convert(a,s,'홈',b?'첫 이동':null)]
     if(b)pages.push(convert(b,s,'첫 이동','홈'))
     else log(s.id,'홈','시작 버튼 또는 전환된 레이어를 확인하지 못해 홈만 변환')
     if(b&&!b.linked)log(s.id,'첫 이동','복귀 영역 미확인')
     for(const slot of slots.filter(x=>x.screenId===s.id))log(s.id,'앱 동작',slot.family+' 부품 '+slot.partId)
     const v=wrap(s,a.height,pages)
     if(!validDesign({name:app.title,variants:[v]},undefined,1)){
       log(s.id,'변환','validDesign 검사 미통과로 변환 제외')
       continue
     }
     ids.push(s.id)
     design.variants.push(v)
   }
   group.valid=validDesign(design,undefined,design.variants.length)
   if(!group.valid){log(app.key,'앱','호환되는 시안 없음');continue}
   report.groups.push(group)
   for(let i=0;i<ids.length;i++)for(let j=i+1;j<ids.length;j++){
     const a=design.variants[i],b=design.variants[j]
     const result=enough(a)&&enough(b)?overlap(a,b):null
     report.comparisons.push({ids:[ids[i],ids[j]],overlap:result,...(result===null?{reason:'비교할 레이어 부족'}:{})})
   }
 }
 assert.deepEqual(errors,[])
 assert.ok(report.groups.length,'유효한 부분 변환본이 없습니다.')
}finally{await browser.close()}

const variants=report.groups.flatMap(g=>g.design.variants)
report.summary={accepted:variants.length,omitted:screens.length-variants.length,
 firstTransitions:variants.filter(v=>v.pages.length===2).length,
 pairs:report.comparisons.filter(c=>c.overlap!==null).length,
 matchingPairs:report.comparisons.filter(c=>c.overlap===true).length}
const file=join(dir,'projection.json')
const scratch=file+'.'+process.pid+'.tmp'
writeFileSync(scratch,JSON.stringify(report,null,2)+'\n')
renameSync(scratch,file)
console.log('편집기 부분 변환',report.summary)
