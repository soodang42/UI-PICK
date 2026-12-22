// node scripts/mobile-compare.mjs after [--baseline=.local/perception/baseline] [--out=.local/results.html]
// Run tests/mobile-perception.mjs for each build first. No bundle or model is needed here.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {resolve,dirname,relative,sep,isAbsolute} from 'node:path'
import {fileURLToPath} from 'node:url'
import {parseArgs} from 'node:util'
import {briefs} from '../tests/fixtures/mobile-fold.mjs'

const {values,positionals}=parseArgs({allowPositionals:true,
 options:{baseline:{type:'string'},out:{type:'string'}}})
const [tag]=positionals
assert.ok(positionals.length===1&&/^[a-zA-Z0-9_-]+$/.test(tag),'Specify one capture tag')
const local=fileURLToPath(new URL('../.local/',import.meta.url))
const here=resolve(local,'perception')
const out=values.out?resolve(values.out):resolve(here,'UI-PICK-'+tag+'.html')
const rel=relative(local,out)
assert.ok(!isAbsolute(rel)&&!rel.startsWith('..'+sep)&&rel.endsWith('.html'),'Output must be a .local HTML file')
assert.ok(!['baseline',tag].some(name=>out.toLowerCase()===resolve(here,name+'.html').toLowerCase()),
 'Do not overwrite the captured application')
const titles={
 swim:'수영장 레인 예약',museum:'미술관 오디오 가이드',sourdough:'사워도우 발효 기록',
 bees:'벌통별 수확 기록',rehearse:'외국어 면접 연습',lockerroom:'이삿짐 정리',
 boardgame:'보드게임 점수판',foodbank:'냉장고 재료 관리',poetry:'시 쓰기 노트',
 subtitles:'번역 자막 편집',litter:'동네 불편 신고',kites:'연날리기 날씨',
 yoga:'요가 루틴',debate:'온라인 토론회',repot:'향수 시향 기록'
}
const prompts=briefs.map(({id,brief})=>({id:'probe-'+id,text:brief}))
assert.equal(prompts.length,15)
const fixture=createHash('sha256').update(JSON.stringify(prompts)).digest('hex')
async function readSet(dir){
 const report=JSON.parse(await readFile(resolve(dir,'probe.json'),'utf8'))
 assert.equal(report.fixture,fixture,'Briefs differ. Recapture '+dir)
 const images=[]
 for(const {id} of prompts){
  const entry=report.cases.find(r=>r.id===id)
  assert.equal(entry?.homes.length,9,id)
  entry.homes.forEach((h,i)=>{
   assert.equal(h.slot,i+1)
   assert.deepEqual(h.region,[i%3*360,Math.floor(i/3)*760,360,760])
  })
  const bytes=await readFile(resolve(dir,id+'.png'))
  assert.equal(bytes.subarray(0,8).toString('hex'),'89504e470d0a1a0a')
  assert.deepEqual([bytes.readUInt32BE(16),bytes.readUInt32BE(20)],[1080,2280])
  images.push('data:image/png;base64,'+bytes.toString('base64'))
 }
 return {images,chrome:report.chrome,sha:report.sha}
}
const before=await readSet(values.baseline?resolve(values.baseline):resolve(here,'baseline'))
const after=await readSet(resolve(here,tag))
assert.equal(before.chrome,after.chrome,'Browser versions differ')
const data=briefs.map(({id,brief},i)=>{
 assert.ok(titles[id])
 return {title:titles[id],brief,images:[before.images[i],after.images[i]]}
})
const html=String.raw`<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<title>UI PICK · 앱 시안 비교</title>
<style>
*{box-sizing:border-box}
:root{--ink:#171f37;--sub:#56647d;--line:#dfe5ef;--blue:#2854ed;--soft:#edf2ff;--paper:#f5f7fb;--head:62px;--side:238px}
html{color:var(--ink);background:var(--paper);font:15px/1.45 -apple-system,BlinkMacSystemFont,"Pretendard","Malgun Gothic",sans-serif;letter-spacing:-.032em;word-break:keep-all}
body,h1,p{margin:0}
button{-webkit-appearance:none;appearance:none}button,select{border:0;padding:0;border-radius:9px;background:none;color:inherit;font:inherit;font-weight:600;letter-spacing:inherit;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent}
button:focus-visible,select:focus-visible{outline:3px solid #678aff;outline-offset:2px}
button{display:flex;align-items:center;justify-content:center;gap:6px}
button:hover{background:#ebeff7;color:var(--ink)}
button,svg{flex-shrink:0}
svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
[hidden]{display:none!important}
header,nav,.flex,.brand,.bar,.cluster,.head,.sideTitle,.caption,.modalTop{display:flex;align-items:center}
header,.bar,.head,.sideTitle,.caption,.modalTop{justify-content:space-between}
header{height:var(--head);padding:0 24px;background:white;border-bottom:1px solid var(--line)}
.brand{font:bold 20px/1 Arial,sans-serif;letter-spacing:-.052em;gap:9px}
.brand svg{width:30px;height:30px;stroke:none}
.brand span{font:700 15px/1.25 -apple-system,BlinkMacSystemFont,"Malgun Gothic",sans-serif;letter-spacing:-.035em;color:#44516a;border-left:1px solid var(--line);padding-left:17px;margin-left:9px}
.segment{display:flex;align-items:center;gap:2px;background:#eaeef5;border-radius:11px;padding:3px}
.segment button{padding:0 12px;height:32px;font-size:13px;color:var(--sub)}
.segment button[aria-pressed=true]{background:white;color:var(--blue);box-shadow:0 1px 4px #2537641c}
aside{position:fixed;background:white;inset:var(--head) auto 0 0;width:var(--side);padding:18px 14px 14px;border-right:1px solid var(--line);overflow:auto}
.sideTitle{padding:4px 12px 13px;font-size:13px;font-weight:700;color:var(--sub)}
.sideTitle span{font-size:12px;letter-spacing:0}
#menu{display:grid;gap:3px}
#menu button{gap:13px;height:clamp(36px,calc((100dvh - 195px)/15),47px);padding:0 12px;justify-content:flex-start;font-size:14px;font-weight:500;color:#394661}
#menu b{font:500 12px Arial;color:#79859a;letter-spacing:.02em}
#menu [aria-current=true]{font-weight:700;background:var(--soft);color:var(--blue)}
#menu [aria-current=true] b{color:inherit;font-weight:700}
#menu svg{margin-left:auto;width:14px;visibility:hidden}
#menu [aria-current=true] svg{visibility:visible}
main{margin-left:var(--side);padding:22px 32px 24px}
.wrap{max-width:1040px;margin:auto}
h1{font-size:23px;letter-spacing:-.055em}
#selector{display:none}
nav{gap:6px}
nav button,.icon{width:33px;height:33px;background:white;border:1px solid var(--line)}
#brief{font-size:15px;line-height:1.58;color:#46536c;margin:7px 0 16px}
.bar{display:grid;grid-template-columns:1fr auto 1fr;gap:10px;border-top:1px solid var(--line);padding-top:14px;margin-bottom:13px}
.cluster{gap:9px}
#count{justify-self:start}#count button{padding:0 10px}.hint{justify-self:end}.bar:has(#numbers[hidden]) .hint{grid-column:3}
#numbers{display:flex;gap:4px}
#numbers button{width:33px;height:33px;border-radius:9px;font-size:14px;font-weight:600;font-variant-numeric:tabular-nums;color:#505e77}
#numbers button[aria-pressed=true]{background:var(--blue);color:white;box-shadow:0 2px 5px #2854ed29}
.hint{font-size:12px;color:var(--sub);gap:5px}
.pair{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:clamp(20px,4vw,60px);margin:auto;max-width:calc(var(--w)*2 + clamp(20px,4vw,60px));--w:min(360px,max(212px,calc((100dvh - 308px)*.47368)))}
.caption{height:37px;padding:0 4px 7px;gap:6px;font-size:14px;font-weight:700}
.caption span{display:flex;align-items:center;gap:8px}
.caption span::before{content:"";background:#8997ae;width:8px;height:8px;border-radius:50%}
article + article .caption span::before{background:var(--blue)}
.caption button{font-size:12px;color:var(--sub);height:30px;padding:0 3px;font-weight:500}
.caption svg{width:16px}
.sheet,.crop{position:relative}
.sheet{display:grid;grid-template-columns:1fr;border-radius:23px;box-shadow:0 0 0 1px #202c471a,0 8px 23px #1c345310;overflow:hidden;background:white}
.crop{aspect-ratio:9/19;width:100%;overflow:hidden;border-radius:inherit;cursor:zoom-in}
.crop img{position:absolute;width:300%;height:300%;left:var(--x);top:var(--y);display:block;pointer-events:none}
.crop:focus-visible{outline-offset:-4px}
.grid{--w:min(450px,max(202px,calc((100dvh - 364px)*.47368)));gap:28px;max-width:calc(var(--w)*2 + 28px)}.grid.short{max-width:100%}
.grid .sheet{grid-template-columns:repeat(3,minmax(0,1fr));gap:26px 8px;padding-top:19px;border-radius:0;overflow:visible;background:none;box-shadow:none}
.grid .crop{border-radius:6px;box-shadow:0 0 0 1px #1a2b4717;overflow:visible}.crop .clip{display:block;position:absolute;inset:0;overflow:hidden;border-radius:inherit}
.grid .crop:hover,.grid .crop.match{outline:2px solid var(--blue);outline-offset:-2px}
.grid .crop:after{content:attr(data-n);position:absolute;top:-20px;left:50%;transform:translateX(-50%);color:#586580;border-radius:6px;padding:0 6px;font-size:11px;line-height:16px}
.grid .crop.match:after{background:var(--blue);color:white}
body:has(dialog[open]){overflow:hidden}
dialog{border:0;border-radius:20px;background:white;max-width:100vw;max-height:98dvh;width:min(460px,97vw);padding:12px;overflow:auto;color:var(--ink)}
dialog::backdrop{background:#111c39b3}
.modalTop{position:sticky;top:0;z-index:1;background:white;gap:6px;margin-bottom:10px}
.modalTop .segment button{padding:0 8px}
#zoom{width:min(100%,max(220px,calc((95dvh - 82px)*.47368)));margin:auto;border-radius:13px;overflow:hidden;box-shadow:0 0 0 1px var(--line)}
#zoom .crop{cursor:zoom-out}
#zoomId{font-size:13px;white-space:nowrap;font-variant-numeric:tabular-nums;min-width:34px;text-align:center}
@media (max-width:1000px){
 aside,h1,.hint{display:none}
 main{margin:0;padding:15px 20px}
 #selector{display:block;max-width:calc(100% - 86px);font-size:18px;font-weight:700}
 .bar{display:flex;justify-content:center}
}
@media (max-width:620px){
 :root{--head:54px}
 header{padding:0 12px}
 .brand{font-size:17px;gap:6px}
 .brand svg{width:26px;height:26px}
 .brand span,.segment svg{display:none}
 .segment button{font-size:12px;padding:0 9px}
 main{padding:13px 12px 19px}
 #selector{font-size:16px}
 #brief{font-size:13px;margin:8px 2px 11px}
 .bar{justify-content:flex-start;gap:7px;flex-wrap:wrap;margin-bottom:8px;padding-top:9px}
 #numbers{order:1;width:100%;gap:0;justify-content:space-between}
 #numbers button{width:min(11%,39px);height:35px}
 .hint{display:flex;margin-left:auto;font-size:11px}
 .hint svg{display:none}
 .pair{gap:10px}
 .sheet{border-radius:13px}
 .caption{height:34px;font-size:13px;padding:0 1px 6px}
 .caption button{font-size:11px;gap:3px}
 .caption span{gap:5px}
 .grid{grid-template-columns:1fr;gap:16px;max-width:100%}
 #numbers:has(button[hidden]){justify-content:flex-start}
}
@media (min-width:621px) and (max-height:800px){
 main{padding-top:12px;padding-bottom:10px}
 #brief{margin:5px 0 10px}
 .bar{padding-top:8px;margin-bottom:6px}
 .pair{--w:min(360px,max(212px,calc((100dvh - 271px)*.47368)))}
 .grid{--w:min(450px,max(202px,calc((100dvh - 322px)*.47368)))}
}
@media (max-width:355px){.modalTop{gap:3px}.modalTop .segment button{padding:0 5px}dialog{padding:8px}.modalTop .icon{width:28px}}
</style>
</head>
<body>
<svg style="display:none" aria-hidden="true">
 <symbol id="next" viewBox="0 0 24 24"><path d="m9 5 7 7-7 7"/></symbol>
 <symbol id="prev" viewBox="0 0 24 24"><path d="m15 5-7 7 7 7"/></symbol>
 <symbol id="more" viewBox="0 0 24 24"><circle cx="10" cy="10" r="7"/><path d="M7 10h6m-3-3v6m5 2 6 6"/></symbol>
</svg>
<header>
 <div class="brand"><svg viewBox="0 0 30 30" aria-hidden="true"><rect width="30" height="30" rx="9" fill="#2854ed"/><path d="M7 6v11q0 6 6 6" fill="none" stroke="white" stroke-width="3"/><path d="M11 6 26 13 19 15 16 22Z" fill="white"/></svg>UI PICK<span>시안 비교</span></div>
 <div class="segment" role="group" aria-label="보기 방식" id="view">
  <button><svg viewBox="0 0 24 24"><rect x="2" y="4" width="8" height="16" rx="2"/><rect x="14" y="4" width="8" height="16" rx="2"/></svg>한 장씩</button>
  <button><svg viewBox="0 0 24 24"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>모아 보기</button>
 </div>
</header>
<aside>
 <div class="sideTitle">앱 요청<span id="total"></span></div>
 <div id="menu"></div>
</aside>
<main>
 <div class="wrap">
  <div class="head">
   <h1></h1>
   <select id="selector" aria-label="앱 요청"></select>
   <nav aria-label="앱 요청 이동">
    <button aria-label="이전 요청"><svg><use href="#prev"/></svg></button>
    <button aria-label="다음 요청"><svg><use href="#next"/></svg></button>
   </nav>
  </div>
  <p id="brief"></p>
  <div class="bar">
   <div class="segment" id="count" role="group" aria-label="시안 개수"><button>첫 3개</button><button>전체 9개</button></div>
   <div id="numbers" role="group" aria-label="시안 번호"></div>
   <div class="hint flex" id="hint"></div>
  </div>
  <div class="pair"></div>
 </div>
</main>
<dialog aria-label="시안 확대">
 <div class="modalTop">
  <div class="segment" id="side" role="group" aria-label="버전"><button>수정 전</button><button>수정 후</button></div>
  <div class="flex"><button class="icon" id="back" aria-label="이전 시안"><svg><use href="#prev"/></svg></button>
   <span id="zoomId"></span><button id="forward" class="icon" aria-label="다음 시안"><svg><use href="#next"/></svg></button>
  </div>
  <button class="icon" id="close" aria-label="닫기"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M6 18 18 6"/></svg></button>
 </div>
 <div id="zoom"></div>
</dialog>
<script>
const data=${JSON.stringify(data).replaceAll('<','\\u003c')}
const $=query=>document.querySelector(query)
const names=['수정 전','수정 후']
const dialog=$('dialog'),pair=$('.pair'),menu=$('#menu'),selector=$('#selector')
const state={index:0,slot:0,count:9,grid:false,side:0}
const button=(name,onClick)=>{
 const b=document.createElement('button')
 b.textContent=name
 b.onclick=onClick
 return b
}
const glyph=id=>'<svg aria-hidden="true"><use href="#'+id+'"/></svg>'
const select=(group,index,attr='aria-pressed')=>Array.from($(group).children).forEach((b,i)=>b.setAttribute(attr,i===index))
const bind=(group,onClick)=>Array.from($(group).children).forEach((b,i)=>b.onclick=()=>onClick(i))
const seq=i=>String(i+1).padStart(2,'0')
$('#total').textContent=data.length+'개'
data.forEach(({title},i)=>{
 const b=button(title,()=>change(i))
 b.insertAdjacentHTML('afterbegin','<b>'+seq(i)+'</b>')
 b.insertAdjacentHTML('beforeend',glyph('next'))
 menu.append(b)
 selector.add(new Option(seq(i)+'  '+title,i))
})
for(let i=0;i<9;i++){
 const b=button(i+1,()=>choose(i))
 b.setAttribute('aria-label','시안 '+(i+1))
 $('#numbers').append(b)
}
function change(index){
 state.index=(index+data.length)%data.length
 selector.selectedIndex=state.index
 const item=data[state.index]
 $('h1').textContent=item.title
 $('#brief').textContent=item.brief
 select('#menu',state.index,'aria-current')
 menu.children[state.index].scrollIntoView({block:'nearest'})
 render()
}
function choose(index){
 state.slot=(index+state.count)%state.count
 if(dialog.open)displayZoom()
 else render()
}
function crop(side,slot,enlarged=false){
 const b=button('',()=>enlarged?dialog.close():openZoom(side,slot))
 b.className='crop'
 b.setAttribute('aria-label',enlarged?'확대 닫기':names[side]+' '+(slot+1)+'번 시안 확대')
 b.dataset.n=slot+1
 b.style.setProperty('--x',-(slot%3)*100+'%')
 b.style.setProperty('--y',-Math.floor(slot/3)*100+'%')
 const img=new Image()
 img.src=data[state.index].images[side]
 img.draggable=false
 img.alt=data[state.index].title+' '+names[side]+' '+(slot+1)+'번'
 const clip=document.createElement('span')
 clip.className='clip'
 clip.append(img)
 b.append(clip)
 if(state.grid&&!enlarged){
  const mark=on=>pair.querySelectorAll('[data-n="'+(slot+1)+'"]').forEach(e=>e.classList.toggle('match',on))
  b.onmouseenter=b.onfocus=()=>mark(true)
  b.onmouseleave=b.onblur=()=>mark(false)
 }
 return b
}
function render(){
 select('#view',Number(state.grid))
 select('#count',Number(state.count===9))
 select('#numbers',state.slot)
 $('#numbers').hidden=state.grid
 Array.from($('#numbers').children).forEach((b,i)=>b.hidden=i>=state.count)
 $('#hint').textContent=state.grid?'누르면 확대할 수 있어요':'같은 번호끼리 비교해 보세요'
 pair.classList.toggle('grid',state.grid)
 pair.classList.toggle('short',state.count===3)
 pair.replaceChildren()
 names.forEach((name,side)=>{
  const section=document.createElement('article')
  section.innerHTML='<div class="caption"><span>'+name+'</span></div><div class="sheet"></div>'
  const cap=section.querySelector('.caption'),sheet=section.querySelector('.sheet')
  if(state.grid){
   for(let i=0;i<state.count;i++)sheet.append(crop(side,i))
  }else{
   const more=button('확대',()=>openZoom(side,state.slot))
   more.setAttribute('aria-label',name+' 확대')
   more.insertAdjacentHTML('afterbegin',glyph('more'))
   cap.append(more)
   sheet.append(crop(side,state.slot))
  }
  pair.append(section)
 })
}
function openZoom(side,slot){
 state.side=side
 state.slot=slot
 displayZoom()
 dialog.showModal()
}
function displayZoom(){
 select('#side',state.side)
 $('#zoomId').textContent=(state.slot+1)+' / '+state.count
 $('#zoom').replaceChildren(crop(state.side,state.slot,true))
}
selector.onchange=()=>change(selector.selectedIndex)
bind('nav',i=>change(state.index+(i?1:-1)))
bind('#view',i=>{state.grid=!!i;render()})
bind('#count',i=>{state.count=i?9:3;if(state.slot>=state.count)state.slot=0;render()})
bind('#side',i=>{state.side=i;displayZoom()})
$('#back').onclick=()=>choose(state.slot-1)
$('#forward').onclick=()=>choose(state.slot+1)
$('#close').onclick=()=>dialog.close()
dialog.onclose=()=>{
 if(!state.grid){
  const focus=pair.contains(document.activeElement)
  render()
  if(focus)pair.children[state.side].querySelector('.crop').focus({preventScroll:true})
 }
}
dialog.onclick=e=>{
 const r=dialog.getBoundingClientRect()
 if(e.target!==dialog)return
 if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close()
}
document.addEventListener('keydown',e=>{
 if(e.target===selector||e.ctrlKey||e.altKey||e.metaKey)return
 const dir=e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0
 if(!dir)return
 e.preventDefault()
 if(dialog.open||(!state.grid&&!e.shiftKey))choose(state.slot+dir)
 else change(state.index+dir)
})
change(0)
</script>
</body>
</html>`
await mkdir(dirname(out),{recursive:true})
await writeFile(out,html)
console.log(out,Buffer.byteLength(html),'bytes',before.sha.slice(0,12),'->',after.sha.slice(0,12))
