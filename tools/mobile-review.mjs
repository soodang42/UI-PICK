// node tools/mobile-review.mjs — distribute copies of the same generated HTML.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {chromium} from 'playwright'

const hash=(s,format='hex')=>createHash('sha256').update(s).digest(format)
const file=path=>new URL('../'+path,import.meta.url)

// The first preview stays inside its original gallery. Only the viewport and
// bezel change. No card selection, DOM cloning, crop processing or reranking.
async function capture(browser,brief){
  const page=await browser.newPage({offline:true,serviceWorkers:'block',viewport:{width:1480,height:1560},
    deviceScaleFactor:1,reducedMotion:'reduce',locale:'ko-KR',timezoneId:'Asia/Seoul'})
  const errors=[]
  try{
    page.setDefaultTimeout(10000)
    page.on('pageerror',()=>errors.push('app error'))
    // File navigation uses a clean context. Disallow all other resources.
    const url=file('dist/index.html').href
    await page.route('**/*',r=>{
      if(r.request().isNavigationRequest()&&r.request().url()===url)return r.continue()
      errors.push('unexpected request')
      return r.abort()
    })
    await page.goto(url)
    await page.getByLabel('서비스 아이디어',{exact:true}).fill(brief)
    await page.getByRole('button',{name:'시안 만들기',exact:true}).click()
    const first='.cg-grid > .cg-option:first-child'
    const frame=page.locator(first+' .ph-frame[data-screen=home]')
    await frame.waitFor()
    await page.mouse.move(0,0)
    await page.addStyleTag({content:
      first+' .cg-window{position:relative;z-index:10;max-width:none!important;margin-left:calc(50% - 180px)!important}'+
      first+' .cg-window,'+first+' .cg-phone,'+first+' .ph-frame{width:360px!important;height:760px!important;zoom:1!important;filter:none!important}'+
      first+' .ph-frame{border:0!important;border-radius:0!important;box-shadow:none!important}'})
    await frame.evaluate(async f=>{
      await document.fonts.ready
      await Promise.all(Array.from(f.querySelectorAll('img'),im=>im.decode()))
      await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)))
      const a=f.getBoundingClientRect(),b=f.closest('.cg-scene').getBoundingClientRect()
      if(a.width!==360||a.height!==760||a.left<b.left||a.right>b.right||a.top<b.top||a.bottom>b.bottom||
        !f.querySelector('.ph-scroll .co-block')||f.querySelector('.ph-scroll').scrollTop)throw Error('Invalid preview viewport')
    })
    // Locator screenshots round fractional dialog coordinates outwards, which
    // can add a stray pixel. Select exactly the native phone viewport instead.
    const {x,y,width,height}=await frame.boundingBox()
    assert.ok(x>=0&&y>=0&&x+width<=1480&&y+height<=1560)
    const png=await page.screenshot({scale:'css',clip:{x:Math.round(x),y:Math.round(y),width,height}})
    assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],[360,760])
    assert.deepEqual(errors,[])
    return 'data:image/png;base64,'+png.toString('base64')
  }finally{await page.close()}
}

async function generate(){
  const data=JSON.parse(await readFile(file('tests/fixtures/mobile-hand-review.json'),'utf8'))
  assert.equal(data.length,10)
  assert.equal(new Set(data.map(x=>x.id)).size,10)
  const text=s=>typeof s==='string'&&s.trim().length>0
  assert.ok(data.every(x=>text(x.id)&&text(x.brief)&&Array.isArray(x.checks)&&x.checks.length&&x.checks.every(text)))
  const build=hash(await readFile(file('dist/index.html')))
  const browser=await chromium.launch({channel:'chrome',headless:true})
  const items=[]
  try{
    for(const {id,brief,checks} of data)items.push({id,brief,checks,image:await capture(browser,brief)})
  }finally{await browser.close()}
  assert.equal(hash(await readFile(file('dist/index.html'))),build,'Build changed during capture. Run again.')
  const bundle={build,batch:hash(build+JSON.stringify(items)),items}
  const out=file('.local/mobile-review/')
  await mkdir(out,{recursive:true})
  await writeFile(new URL('UI-PICK-review.html',out),renderReview(bundle))
  console.log('Locked',items.length,'first home previews · 360×760 · batch',bundle.batch.slice(0,12))
}

// Serialized verbatim into a single offline document. Only textContent is
// used for imported comments and fixture strings, never HTML interpolation.
function review(){
  const $=id=>document.getElementById(id)
  const {build,batch,items}=JSON.parse($('bundle').textContent)
  const version='ui-pick.review/1',codes=['A','B','C']
  const add=(root,tag,text)=>{
    const n=document.createElement(tag)
    n.textContent=text
    root.append(n)
    return n
  }
  let draft,pos=0
  const key=code=>version+'/'+batch+'/'+code
  const short=batch.slice(0,12)
  $('stamp').textContent='검토판 1 · '+short
  const mark=v=>v===true||v===false||v===null
  const valid=(d,complete)=>d&&d.version===version&&d.build===build&&d.batch===batch&&codes.includes(d.reviewer)&&
    typeof d.responseId==='string'&&/^[a-f0-9-]{36}$/.test(d.responseId)&&Array.isArray(d.answers)&&d.answers.length===items.length&&
    d.answers.every((a,i)=>a&&a.id===items[i].id&&mark(a.usable)&&(!complete||a.usable!==null)&&
      Array.isArray(a.checks)&&a.checks.length===items[i].checks.length&&a.checks.every(mark)&&
      typeof a.reason==='string'&&a.reason.length<=500)
  function save(){
    const done=draft.answers.filter(a=>a.usable!==null).length
    $('count').textContent='검토자 '+draft.reviewer+' · '+done+' / 10개 응답'
    $('download').disabled=done!==10
    try{
      localStorage.setItem(key(draft.reviewer),JSON.stringify(draft))
      $('status').textContent='이 브라우저에 자동 저장됨'
    }catch{$('status').textContent='자동 저장이 차단됐어요. 파일을 내려받을 때까지 창을 열어 두세요.'}
  }
  function show(i){
    pos=i
    const item=items[i],answer=draft.answers[i]
    $('number').textContent=(i+1)+' / 10'
    $('brief').textContent=item.brief
    $('screen').src=item.image
    $('screen').alt=(i+1)+'번째 요청의 첫 화면'
    $('reason').value=answer.reason
    $('prev').disabled=!i
    $('next').disabled=i===9
    $('choices').replaceChildren()
    item.checks.forEach((text,k)=>{
      const label=add($('choices'),'label',text)
      const select=add(label,'select','')
      for(const word of ['미응답','보임','안 보임'])select.add(new Option(word))
      const states=[null,true,false]
      select.selectedIndex=states.indexOf(answer.checks[k])
      select.onchange=()=>{answer.checks[k]=states[select.selectedIndex];save()}
    })
    $('yes').checked=answer.usable===true
    $('no').checked=answer.usable===false
    $('brief').focus({preventScroll:true})
    window.scrollTo(0,0)
    save()
  }
  $('begin').onsubmit=e=>{
    e.preventDefault()
    const reviewer=$('reviewer').value
    if(!codes.includes(reviewer))return
    let saved
    try{saved=JSON.parse(localStorage.getItem(key(reviewer)))}catch{}
    draft=valid(saved,false)&&saved.reviewer===reviewer?saved:{
      version,build,batch,reviewer,responseId:crypto.randomUUID(),
      answers:items.map(x=>({id:x.id,usable:null,checks:x.checks.map(()=>null),reason:''}))}
    $('intro').hidden=true
    $('work').hidden=false
    show(Math.max(0,draft.answers.findIndex(a=>a.usable===null)))
  }
  $('back').onclick=()=>{location.reload()}
  $('yes').onchange=$('no').onchange=()=>{draft.answers[pos].usable=$('yes').checked;save()}
  $('reason').oninput=()=>{draft.answers[pos].reason=$('reason').value;save()}
  $('prev').onclick=()=>show(pos-1)
  $('next').onclick=()=>show(pos+1)
  $('download').onclick=()=>{
    if(!valid(draft,true))return
    const url=URL.createObjectURL(new Blob([JSON.stringify(draft,null,2)],{type:'application/json'}))
    const link=document.createElement('a')
    link.href=url
    link.download='review-v1-'+short+'-'+draft.reviewer+'.json'
    link.click()
    setTimeout(()=>URL.revokeObjectURL(url),1000)
  }
  $('files').onchange=async()=>{
    const files=Array.from($('files').files)
    $('files').value=''
    $('results').replaceChildren()
    $('error').textContent=''
    if(files.length!==3||files.some(f=>f.size>100000))return $('error').textContent='100KB 이하의 응답 JSON 3개를 한 번에 선택하세요.'
    let reviews
    try{reviews=await Promise.all(files.map(async f=>JSON.parse(await f.text())))}catch{}
    if(!reviews?.every(d=>valid(d,true)))return $('error').textContent='이 검토판에서 내려받은 완성된 응답 파일인지 확인하세요.'
    if(new Set(reviews.map(r=>r.reviewer)).size!==3||new Set(reviews.map(r=>r.responseId)).size!==3){
      $('error').textContent='같은 응답이나 검토자 코드가 중복됐습니다. A, B, C가 한 명씩 필요합니다.'
      return
    }
    const counts=items.map((_,i)=>reviews.filter(r=>r.answers[i].usable).length)
    const total=counts.filter(n=>n>=2).length
    const result=$('results')
    add(result,'h2',total+' / 10개 통과 · 목표 '+(total>=8?'달성':'미달'))
    add(result,'p','3명 중 2명 이상이 예를 선택하면 통과합니다. 목표는 10개 중 8개입니다. 확인 항목은 참고용입니다.')
    items.forEach((item,i)=>{
      const detail=add(result,'details','')
      add(detail,'summary',(i+1)+'. '+(counts[i]>=2?'통과':'미통과')+' · 예 '+counts[i]+'/3 · '+item.brief)
      const answers=reviews.map(r=>r.answers[i])
      item.checks.forEach((check,k)=>{
        const votes=answers.map(a=>a.checks[k]).filter(v=>v!==null)
        add(detail,'p',check+' — '+(votes.length?'보임 '+votes.filter(Boolean).length+'/'+votes.length:'미응답'))
      })
      for(const a of answers)if(a.reason.trim())add(detail,'blockquote',(a.usable?'예 · ':'아니요 · ')+a.reason)
    })
  }
}

// Exported for isolated form checks using disposable, non-production data.
export function renderReview(bundle){
  // HTML parsers normalize line endings before verifying the CSP digest.
  const code='('+review.toString().replace(/\r\n?/g,'\n')+')()'
  const data=JSON.stringify(bundle).replaceAll('<','\\u003c')
  return `<!doctype html><html lang="ko"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; script-src 'sha256-${hash(code,'base64')}'; base-uri 'none'; form-action 'none'">
<title>모바일 홈 화면 검토</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#f2f4f7;color:#172438;font:16px/1.6 system-ui,sans-serif;word-break:keep-all;overflow-wrap:anywhere}
main{max-width:1000px;margin:auto;padding:20px}#intro{max-width:690px;margin:6vh auto}section,details{background:white;border-radius:16px;padding:24px;margin-bottom:14px}
header,footer,.row,#choices label{display:flex;align-items:center;gap:12px;flex-wrap:wrap;justify-content:space-between}header{margin-bottom:14px}
h1,h2,p{margin:0 0 16px}h1{font-size:26px}h2{font-size:20px}small,p{color:#52627a}small{font-size:14px}
button,select,input,textarea{font:inherit;accent-color:#214fc9}button,select,textarea,input[type=file]{border:1px solid #bdc8d6;border-radius:9px;background:white;color:inherit;padding:9px 14px;max-width:100%}
button,select,summary{cursor:pointer}button,legend,summary{font-weight:650}.primary{background:#214fc9;color:white;border-color:#214fc9}button:disabled{opacity:.45;cursor:default}
.grid{display:grid;grid-template-columns:360px 1fr;gap:24px;align-items:start}img{width:100%;max-width:360px;height:auto;display:block;box-shadow:0 0 0 1px #d3dce7;margin:auto}
#choices label{padding:10px 0;border-bottom:1px solid #e2e8f0;font-size:15px}#choices select{margin-left:auto;padding:6px}
fieldset{border:0;padding:0;margin:18px 0}legend{margin-bottom:8px}fieldset label{display:inline-block;padding:8px 26px 8px 12px;background:#eff3f8;border-radius:8px;cursor:pointer}
textarea{width:100%;resize:vertical;display:block;margin:6px 0 18px}details details{padding:14px 0;border-top:1px solid #dce2eb;border-radius:0;margin:0}summary{padding-bottom:10px}blockquote{white-space:pre-wrap;margin-left:16px}#error{color:#ae2222}
#stamp{text-align:center;display:block;margin:22px auto}#status{display:block;margin-top:10px}
@media(max-width:830px){main{padding:12px}.grid{display:flex;flex-direction:column;gap:14px}.grid section{width:100%}section,details{padding:16px}#intro{margin-top:8px}h1{font-size:23px}}
</style>
<main>
<div id="intro">
<section><h1>모바일 홈 화면 검토</h1>
<p>요청 10개와 각 앱의 첫 화면을 살펴보세요. 무엇을 할 수 있는지, 어디서 시작하면 좋을지 화면만 보고 판단해 주세요. 이미지의 버튼은 작동하지 않습니다.</p>
<p>세 분이 같은 파일을 각자 다른 브라우저 프로필이나 기기에서 열고, 서로의 의견을 보기 전에 평가해 주세요. 중간에 멈추면 같은 기기에서 같은 파일과 코드로 이어갈 수 있습니다.</p>
<form id="begin" class="row"><label>배정받은 코드 <select id="reviewer" required><option value="">선택</option><option>A</option><option>B</option><option>C</option></select></label><button class="primary">검토 시작 또는 이어하기</button></form></section>
<details><summary>담당자용 · 응답 3개 집계</summary><p>같은 검토판에서 서로 다른 세 사람이 내려받은 JSON 파일을 함께 선택하세요. 이 브라우저에서만 읽습니다.</p>
<input id="files" type="file" multiple accept=".json,application/json" aria-label="응답 JSON 3개"><p role="alert" id="error"></p><div aria-live="polite" id="results"></div></details>
</div>
<div id="work" hidden><header><button id="back">처음으로</button><b id="count" aria-live="polite"></b></header>
<div class="grid"><img id="screen" width="360" height="760" alt=""><section>
<small>사용자 요청 · <span id="number"></span></small><h2 id="brief" tabindex="-1"></h2>
<b>화면에서 확인할 항목</b> <small>선택 사항</small><div id="choices"></div>
<fieldset><legend>이 홈 화면은 실제로 쓸 만한가요?</legend><label><input type="radio" id="yes" name="usable"> 예</label> <label><input type="radio" id="no" name="usable"> 아니요</label></fieldset>
<label>그렇게 판단한 이유 <small>선택 사항 · 500자 이내</small><textarea rows="2" maxlength="500" id="reason" placeholder="개인정보는 적지 마세요."></textarea></label>
<footer><button id="prev">이전</button><button id="next">다음</button><button class="primary" id="download" disabled>응답 JSON 저장</button></footer>
<small id="status"></small><small>열 화면에 모두 답한 뒤 JSON을 저장해 담당자에게 전달하세요.</small>
</section></div></div><small id="stamp"></small></main>
<script type="application/json" id="bundle">${data}</script><script>${code}</script></html>`
}

if(import.meta.main)await generate()
