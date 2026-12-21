<!doctype html>
<html lang="ko">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:; font-src data:; base-uri 'none'; form-action 'none'">
<title>첫인상 · UI PICK 팀 리뷰</title>
<style>
*{box-sizing:border-box}
:root{--ink:#192d30;--teal:#016759;--mute:#526768;--fog:#eef2f0;--line:#dde4df;--paper:#f7f8f5;--mint:#daf1e9}
body{margin:0;font:15px/1.5 Pretendard,"Apple SD Gothic Neo","Malgun Gothic",sans-serif;color:var(--ink);background:var(--paper);letter-spacing:-.032em}
button,a,textarea,select{font:inherit;color:inherit;letter-spacing:inherit;accent-color:var(--teal)}
button,select,a,.pick{display:inline-flex;align-items:center;justify-content:center;gap:7px;padding:0 14px;min-height:42px;border:1px solid var(--line);border-radius:11px;cursor:pointer;white-space:nowrap;background:white;font-weight:670;text-decoration:none;font-size:14px}
button:disabled{opacity:.4;cursor:default}
button:enabled:hover,a:hover,select:hover,.pick:hover{background:var(--fog);color:var(--teal)}
:focus-visible,.pick:has(:focus-visible){outline:3px solid #ffad4b;outline-offset:3px}
h1,h2,p,figure{margin:0}
header{background:#fff;border-bottom:1px solid var(--line)}
.wrap{max-width:1280px;margin:0 auto;padding:0 36px}
.row{display:flex;align-items:center;gap:10px}
.head{min-height:76px}
.logo{gap:11px;font-size:19px;font-weight:830;letter-spacing:-.07em}
.logo svg{width:33px;height:33px}
.sub{font-size:13px;color:var(--mute);font-weight:550}
.head .sub{padding-left:16px;margin-left:8px;border-left:1px solid var(--line)}
.push{margin-left:auto}
.solid,.solid:enabled:hover{background:var(--teal);color:white;border-color:var(--teal)}
.solid:enabled:hover{background:#004c41}
.solid svg{width:17px}
.top{padding:35px 0 23px;display:flex;justify-content:space-between;gap:22px;align-items:flex-end}
h1{font-size:clamp(23px,2.2vw,32px);letter-spacing:-.06em;line-height:1.35;margin:9px 0}
#prompt{font-size:16px;max-width:790px;word-break:keep-all;color:#455c5d}
.kicker{color:var(--teal);font-weight:740;font-size:13px;display:flex;align-items:center;gap:9px}
.kicker:before{content:"";height:7px;width:7px;background:#119579;border-radius:50%}
.number{font-variant-numeric:tabular-nums}
.progress{background:#e3e9e3;border-radius:99px;height:5px;overflow:hidden;margin:11px 0;min-width:175px}
#bar{height:100%;background:#02866f;transition:width .2s}
#count{font-size:14px;font-weight:750}
#saved{font-size:12px;color:var(--mute);text-align:right}
nav{border-block:1px solid var(--line);padding:12px 0;justify-content:space-between;font-size:14px;margin-bottom:20px;display:flex;gap:15px;align-items:center}
nav button{width:40px;min-height:40px;padding:0;font:22px/1 Arial}
nav select{max-width:240px}
#cards{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:18px;align-items:start}
.card{border:1px solid var(--line);border-radius:22px;padding:16px;background:white;box-shadow:0 2px 4px #0d302408}
.card .letter{font-size:14px;font-weight:780;display:grid;place-items:center;width:29px;height:29px;border-radius:9px;background:#e9efec}
.status{font-size:13px;font-weight:650;color:var(--mute)}
.done .status{color:var(--teal)}
.done .letter{background:var(--mint);color:var(--teal)}
.card>.row a{border:0;min-height:32px;font-size:13px;padding:0 5px;color:var(--teal)}
.preview{display:flex;align-items:center;justify-content:center;background:#f0f2ef;width:100%;border:0;border-radius:14px;min-height:240px;position:relative;margin:12px 0 15px;padding:14px;cursor:zoom-in}
.preview:hover{background:#e8ece7!important}
.preview img{display:block;width:auto;max-width:100%;height:clamp(330px,49svh,594px);object-fit:contain;cursor:zoom-in;filter:drop-shadow(0 4px 6px #142d2517)}
.zoom{position:absolute;bottom:10px;right:10px;border-radius:50%;background:white;display:grid;place-items:center;width:31px;height:31px;border:1px solid var(--line);box-shadow:0 1px 3px #192d300a}
.zoom svg{width:17px}
fieldset{margin:0;border:0;padding:0;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:5px}
.pick{position:relative;padding:0 3px;font-size:13px;min-height:40px;border-radius:9px}
.pick input{position:absolute;inset:0;opacity:0;cursor:pointer}
.pick:has(:checked){color:white;border-color:var(--teal);background:var(--teal)}
.pick:nth-child(2):has(:checked){background:#fff0dc;color:#834100;border-color:#efa64b}
.pick:nth-child(3):has(:checked){background:#4d5357;color:white;border-color:#4d5357}
textarea{width:100%;display:block;resize:vertical;border:1px solid var(--line);border-radius:10px;padding:10px 12px;margin:10px 0 7px;min-height:66px;font-size:14px}
textarea::placeholder{color:#657775}
.known{display:flex;align-items:center;gap:5px;font-size:13px;color:var(--mute);cursor:pointer;min-height:27px}
.known input{width:16px;height:16px;margin:0 3px}
.bottom{padding:22px 0 36px}
details{color:var(--mute);margin:16px auto 36px;font-size:14px;border-top:1px solid var(--line);padding-top:18px}
summary{font-weight:700;cursor:pointer;color:var(--ink)}
details p{margin:10px 0}
dialog{max-height:96svh;max-width:97vw;border:0;border-radius:22px;padding:16px;background:#f6f7f5;color:var(--ink)}
dialog::backdrop{background:#092521bd}
dialog img{display:block;margin:14px auto 0;max-width:84vw;max-height:80svh}
#extra{display:grid;gap:10px;margin-top:12px}
#extra section{background:white;border-radius:13px;padding:15px}
#extra section b{color:var(--teal)}
.empty{grid-column:1/-1;background:white;padding:48px 22px;border-radius:18px;text-align:center}
[hidden]{display:none!important}
@media(max-width:1000px){.wrap{padding:0 20px}.head .sub{display:none}#cards{gap:10px}.card{padding:10px}.preview{padding:10px}.pick{font-size:12px}}
@media(max-width:840px){#cards{grid-template-columns:1fr;max-width:465px;margin:auto}.card{padding:15px}.pick{font-size:14px}.top{align-items:stretch;flex-direction:column;gap:16px;padding:22px 0 12px}.top aside{display:flex;align-items:center;gap:11px}.progress{flex:1;min-width:38px}.preview img{height:min(66svh,620px)}nav,.bottom{align-items:flex-start;flex-direction:column;gap:12px}.bottom button{width:100%}nav select{flex:1;min-width:0;max-width:none}nav>.row{width:100%}.wrap{padding:0 13px}.head{gap:6px;min-height:64px}.logo{gap:5px;font-size:15px}.logo svg{width:25px}.head select,.head button{padding:0 9px;font-size:13px}.head button svg{display:none}nav{margin-bottom:14px}.sub{font-size:12px}}
body.fixed .wrap{max-width:1000px}
.fixed #cards{display:block}
.fixed .top{padding:24px 0 16px}
.fixed .head strong{padding:6px 12px;border-radius:20px;font-size:14px;color:var(--teal);background:var(--fog)}
.fixed .sub,.fixed h2{word-break:keep-all}
.fixed h2{font-size:19px;letter-spacing:-.045em;line-height:1.35;margin:6px 0 9px}
.fixed .card .letter{border-radius:100%;font-size:13px}
.fixed .card .rubric p{font-size:14px;color:var(--mute);margin:0 0 14px}
.fixed .bottom{padding-bottom:10px}
.fixed #advance{margin-top:14px;justify-self:stretch}
.fixed nav{margin-bottom:12px}
@media(min-width:841px){
 .fixed .card{display:grid;grid-template-columns:minmax(290px,1fr) minmax(365px,1.08fr);grid-template-rows:auto auto auto auto auto auto;column-gap:32px;align-content:center;padding:18px 30px 18px 18px;align-items:center}
 .fixed .preview{grid-column:1;grid-row:1/7;margin:0;min-height:100%}
 .fixed .preview img{height:clamp(415px,54svh,626px)}
 .fixed .card>.row{align-self:end}
 .fixed textarea{min-height:86px;margin:14px 0}
 .fixed .pick{min-height:46px;font-size:14px}
 .fixed #advance{align-self:start}
}
@media(max-width:840px){
 .fixed .head strong{font-size:12px;padding:6px 9px}
 .fixed .row.bottom{max-width:465px;margin:auto}
 .fixed #advance{width:100%}
 .fixed nav .sub{display:none}
 .fixed .top{padding:16px 0 10px;gap:10px}
 .fixed h1{font-size:20px;margin:5px 0}
 .fixed .preview img{height:min(57svh,540px)}
 .fixed .pick{font-size:clamp(11px,3.5vw,14px)}
 .fixed .card{padding:11px}
 .fixed #prompt{font-size:14px}
}
</style>
<header>
  <div class="row wrap head">
    <div class="logo row"><svg viewBox="0 0 36 36" aria-hidden="true"><rect width="36" height="36" fill="#016759" rx="11"/><path fill="#fff" d="M8 9h19L17 28Z"/><circle cx="22" cy="20" r="6" fill="#92e5bb"/></svg>UI PICK</div>
    <span class="sub">홈 화면 리뷰</span>
    <select id="who" class="push" aria-label="평가자 선택"><option value="r1">평가자 1</option><option value="r2">평가자 2</option><option value="r3">평가자 3</option></select>
    <button class="solid" id="export"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/></svg>평가 저장</button>
  </div>
</header>
<main class="wrap">
  <div class="top">
    <div><div class="kicker" id="kicker">화면 검토</div><h1 id="title">시안을 준비하고 있어요</h1><p id="prompt"></p></div>
    <aside><div class="row"><span class="sub">평가 완료</span><span id="count" class="push number"></span></div><div class="progress"><div id="bar"></div></div><p id="saved" aria-live="polite">이 브라우저에 자동 저장</p></aside>
  </div>
  <nav>
    <div class="row"><button id="prev" aria-label="이전 앱">‹</button><select id="apps" aria-label="앱 선택"></select><button id="next" aria-label="다음 앱">›</button></div>
    <div class="sub">눌러서 확대해 보세요. 각 시안에 대한 생각을 독립적으로 남겨 주세요.</div>
  </nav>
  <div id="cards"></div>
  <div class="row bottom"><p class="sub">완료 기준은 시안별 사용 의향과 이유 한 줄이에요. 마음에 드는 안이 없어도 괜찮아요.</p><button id="unfinished" class="push">남은 시안 보기 →</button></div>
  <details><summary>평가 방법과 파일 보관</summary>
  <p>세 사람이 각자 다른 번호로 시작해 주세요. 순서가 섞여 있고 화면을 다시 열어도 내 답변은 유지돼요. 직접 만든 안을 알아봤다면 표시해 주세요.</p>
  <p>‘써 볼래요’는 지금 그대로 사용할 의향이 있는 경우에만 골라 주세요. 사진 대신 다른 사진이 들어가도 첫 행동이 분명한지, 글씨와 버튼이 어울리는지 살펴보세요. ‘직접 체험’은 같은 폴더의 앱 비교본을 열어요. 시안을 독립적으로 평가한 뒤 조작을 확인하면 좋아요.</p>
  <p>오른쪽 위 ‘평가 저장’을 누르면 내 평가 파일을 받아요. 창을 닫기 전에 파일로 꼭 저장해 주세요. 부분 저장한 파일에는 미평가 항목이 남아요. 이 기기 밖으로 전송되는 데이터는 없어요.</p>
  <button id="restore">내 저장 파일 불러오기</button><input id="file" type="file" accept=".json" hidden><p id="notice" role="status"></p>
  </details>
  <details><summary>같은 기능의 부품과 사용 조건</summary><div id="extra"></div></details>
</main>
<dialog id="view"><div class="row"><b id="viewerTitle"></b><button class="push" id="close">닫기</button></div><img id="large" alt="크게 보기"></dialog>
<script type="application/json" id="bundle">__REVIEW__</script>
<script>
'use strict'
const $=id=>document.getElementById(id)
const {apps,shots,bridges,preview,parts,fixed}=JSON.parse($('bundle').textContent)
const active=apps.filter(a=>a.shots.length)
const ids=active.flatMap(a=>a.shots)
let person=fixed?.reviewer??$('who').value, pos=0, votes={}, memory={}
if(fixed){
  document.body.classList.add('fixed')
  const badge=document.createElement('strong')
  badge.className='push';badge.textContent='평가자 '+person.slice(1)
  $('who').replaceWith(badge)
  document.querySelector('.head .sub').textContent='홈 10장 · '+fixed.round.slice(0,8)
  $('extra').closest('details').hidden=true
  const tips=$('restore').closest('details').querySelectorAll('p')
  tips[0].textContent='홈 10장 · 버전 '+fixed.round.slice(0,8)+' · 각자 받은 파일 한 개만 열고 다른 사람의 평가를 보기 전에 답해 주세요.'
  tips[1].textContent='지금 그대로 사용할 의향이 있을 때만 ‘써 볼래요’를 선택해 주세요. 직접 만든 홈을 알아봤다면 표시해 주세요.'
  document.title='홈 10장 · 평가자 '+person.slice(1)+' · UI PICK'
}
const complete=id=>votes[id]?.grade!=null&&votes[id].reason?.trim()
const key=()=> 'uipick-home-v1-'+person+(fixed?'-'+fixed.round:'')
const valid=v=>v&&[null,0,1,2].includes(v.grade)&&typeof v.reason==='string'&&typeof v.known==='boolean'&&Number.isInteger(v.order)
function persist(){
  memory[key()]=votes
  try{localStorage.setItem(key(),JSON.stringify(votes));$('saved').textContent='이 브라우저에 자동 저장됨'}
  catch{$('saved').textContent='파일로 저장해 주세요'}
  update()
}
function load(){
  try{votes=JSON.parse(localStorage.getItem(key())||'{}')}catch{votes=memory[key()]||{}}
  if(!votes||typeof votes!=='object'||Array.isArray(votes))votes={}
  ids.forEach((id,i)=>{
    if(!valid(votes[id])||(fixed&&votes[id].order!==i))
      votes[id]={grade:null,reason:'',known:false,order:fixed?i:crypto.getRandomValues(new Uint32Array(1))[0]}
  })
  pos=0
  persist()
  render()
}
function update(){
  const n=ids.filter(complete).length
  $('count').textContent=n+' / '+ids.length
  $('bar').style.width=(ids.length?n*100/ids.length:0)+'%'
  $('export').disabled=!ids.length
  $('unfinished').disabled=n===ids.length
  if(fixed&&$('advance')){
    $('advance').disabled=!complete(ids[pos])
    $('advance').textContent=n===ids.length?'완료 · 평가 파일 저장':pos===active.length-1?'미완료 시안 이어서 보기 →':'다음 시안 →'
  }
  document.querySelectorAll('.card').forEach(card=>{
    const id=card.dataset.ref
    card.classList.toggle('done',!!complete(id))
    card.querySelector('.status').textContent=complete(id)?'평가 완료':votes[id].grade!=null?'이유를 적어 주세요':'평가 전'
  })
}
function render(){
  $('cards').replaceChildren()
  $('prev').disabled=pos===0
  $('next').disabled=pos>=active.length-1
  $('apps').disabled=!active.length
  $('apps').selectedIndex=pos
  const app=active[pos]
  if(!app){
    $('prompt').textContent='아직 평가할 홈 캡처가 없어요. 캡처를 받은 뒤 리뷰를 다시 만들면 이곳에 표시돼요.'
    $('cards').innerHTML='<div class="empty">준비된 시안이 없어요</div>'
    update()
    return
  }
  $('kicker').textContent='앱 '+String(pos+1).padStart(2,'0')+' / '+String(active.length).padStart(2,'0')
  $('title').textContent=app.title
  $('prompt').textContent=app.prompt
  const sorted=[...app.shots].sort((a,b)=>votes[a].order-votes[b].order)
  sorted.forEach((id,i)=>{
    const letter=fixed?String(pos+1).padStart(2,'0'):String.fromCharCode(65+i),shot=shots[id],v=votes[id]
    const card=document.createElement('section')
    card.className='card';card.dataset.ref=id
    card.innerHTML='<div class="row"><b class="letter"></b><span class="status"></span><a class="push" target="_blank" rel="noopener">직접 체험 ↗</a></div><button class="preview"><img><span class="zoom"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6M7 10h6m-3 3V7"/></svg></span></button><fieldset></fieldset><textarea rows="2" placeholder="실제로 써 보고 싶은 이유나 아쉬운 점"></textarea><label class="known"><input type="checkbox">직접 만든 시안을 알아봤어요</label>'
    const get=s=>card.querySelector(s)
    get('.letter').textContent=letter
    if(preview)get('a').href='../screens/preview.html#'+shot.anchor
    else get('a').remove()
    get('img').alt='시안 '+letter+' 크게 보기';get('img').src=shot.img
    get('.preview').onclick=()=>{
      $('large').src=shot.img
      $('viewerTitle').textContent=app.title+' · '+letter
      $('view').showModal()
    }
    const options=['써 볼래요','수정 후 가능','쓰긴 어려워요']
    get('fieldset').setAttribute('aria-label',letter+' 사용 의향')
    options.forEach((name,j)=>{
      const label=document.createElement('label'),input=document.createElement('input')
      label.className='pick';label.textContent=name;input.type='radio';input.name='grade'+letter
      input.checked=v.grade===2-j
      input.onchange=()=>{v.grade=2-j;persist()}
      label.append(input);get('fieldset').append(label)
    })
    get('textarea').setAttribute('aria-label',letter+' 평가 이유')
    get('textarea').value=v.reason
    get('textarea').oninput=e=>{v.reason=e.target.value;persist()}
    get('.known input').checked=!!v.known
    get('.known input').onchange=e=>{v.known=e.target.checked;persist()}
    if(fixed){
      const note=document.createElement('div')
      note.className='rubric'
      note.innerHTML='<h2>이 홈 화면을 그대로 써 보고 싶나요?</h2><p>처음 누를 곳이 분명한지, 평범한 사진으로 바꿔도 글씨와 버튼이 잘 어울릴지 생각해 보세요.</p>'
      get('fieldset').before(note)
      const advance=document.createElement('button')
      advance.id='advance';advance.className='solid'
      advance.onclick=()=>{
        if(ids.every(complete))$('export').click()
        else if(pos===active.length-1)$('unfinished').click()
        else go(pos+1)
      }
      card.append(advance)
    }
    $('cards').append(card)
  })
  update()
}
function go(i){pos=i;render();window.scrollTo(0,0)}
active.forEach(a=>$('apps').add(new Option(a.title)))
$('apps').onchange=e=>go(e.target.selectedIndex)
$('prev').onclick=()=>go(pos-1)
$('next').onclick=()=>go(pos+1)
$('close').onclick=()=>$('view').close()
if(!fixed)$('who').onchange=e=>{person=e.target.value;$('notice').textContent='';load()}
$('unfinished').onclick=()=>{
  for(let j=1;j<=active.length;j++){
    const i=(pos+j)%active.length
    if(active[i].shots.some(x=>!complete(x))){go(i);return}
  }
}
$('export').onclick=()=>{
  const data={version:1,kind:'home',reviewer:person,votes:Object.fromEntries(ids.map(id=>[id,votes[id]]))}
  if(fixed)data.round=fixed.round
  const link=document.createElement('a')
  link.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}))
  link.download='home-'+(fixed?fixed.round.slice(0,8)+'-':'')+person+'.json'
  link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),1000)
}
$('restore').onclick=()=>$('file').click()
$('file').onchange=async e=>{
  try{
    const data=JSON.parse(await e.target.files[0].text())
    if(data.version!==1||data.kind!=='home'||data.reviewer!==person)throw Error('평가자 번호와 파일 종류를 확인해 주세요.')
    if(data.round!==fixed?.round)throw Error('이 평가와 다른 버전의 파일이에요.')
    if(fixed&&(Object.keys(data.votes).length!==ids.length||!ids.every((id,i)=>valid(data.votes[id])&&data.votes[id].order===i)))
      throw Error('받은 파일의 홈 10장과 순서가 일치하지 않아요.')
    const matches=ids.filter(id=>Object.hasOwn(data.votes,id))
    if(!matches.length||!matches.every(id=>{
      const v=data.votes[id]
      return valid(v)
    }))throw Error('이 시안과 일치하는 평가 기록을 찾지 못했어요.')
    if(!confirm('같은 시안 '+matches.length+'개의 내 응답을 저장 파일 내용으로 바꿀까요?'))return
    matches.forEach(id=>votes[id]=data.votes[id])
    persist();render()
    $('notice').textContent='응답을 불러왔어요.'
  }catch(err){$('notice').textContent=err.message}
  finally{e.target.value=''}
}
if(!bridges.length)$('extra').textContent=parts?'공개할 사용 조건이 아직 없어요.':'기본 요소로 시험 중이에요. 팀 부품이 도착하면 사용 조건을 확인할 수 있어요.'
for(const b of bridges){
  const section=document.createElement('section')
  const title=document.createElement('b');title.textContent=b.query;section.append(title)
  for(const item of b.options){
    const p=document.createElement('p');p.textContent=item.easyName+' · '+item.use+' / '+item.pro+' / 주의할 점은 '+item.caution
    section.append(p)
  }
  $('extra').append(section)
}
load()
</script></html>
