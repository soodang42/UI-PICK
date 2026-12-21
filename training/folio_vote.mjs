/**
 * node training/folio_vote.mjs 1 2 [3]
 * Produces one private, self-contained file. No model, server, storage or
 * background submission. Keep the HTML local: it contains full prompts and
 * screenshots. Downloaded JSON has neither. Index 1 means home-1.png.
 * Split future studies by requestKey, also grouping matching image hashes
 * across different prompts. A pair choice never creates a usability label.
 */
import {createHash} from 'node:crypto'
import {lstatSync,readFileSync,realpathSync,writeFileSync} from 'node:fs'
import {join,relative,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import sharp from 'sharp'

const hash=bytes=>createHash('sha256').update(bytes).digest('hex')
const check=(ok,why)=>{if(!ok)throw Error(why)}

// Accept bytes only from the two fixed names in each selected round. The
// callback lets tests use in-memory PNGs without opening any project files.
export async function makeVote(rounds,read){
  check(Array.isArray(rounds)&&rounds.length>=2&&rounds.length<=3&&
    new Set(rounds).size===rounds.length&&rounds.every(n=>['1','2','3'].includes(n)),
    'Specify at least two different round numbers 1, 2, 3')
  const groups=new Map()
  for(const number of [...rounds].sort()){
    const round=Number(number)
    const raw=read(round,'request.txt')
    check(Buffer.isBuffer(raw)&&raw.length<=1024*1024,'Missing or oversized request')
    const request=new TextDecoder('utf-8',{fatal:true}).decode(raw).replace(/\r\n?/g,'\n').trim().normalize('NFC')
    check(request&&!request.includes('\0'),'Invalid request')
    const requestKey=hash(request)
    if(!groups.has(requestKey))groups.set(requestKey,{requestKey,request,items:[]})
    const {items}=groups.get(requestKey)
    let count=0
    for(let index=1;index<=9;index++){
      const png=read(round,'home-'+index+'.png')
      if(png===undefined)continue
      check(Buffer.isBuffer(png)&&png.length<=8*1024*1024&&
        png.subarray(0,8).toString('hex')==='89504e470d0a1a0a','Invalid PNG')
      const image=sharp(png,{failOn:'warning',limitInputPixels:2000000})
      const meta=await image.metadata()
      check(meta.format==='png'&&!meta.pages&&!meta.orientation&&meta.width>0&&meta.height>0,'Expected static PNG')
      await image.raw().toBuffer() // detect truncated pixel data before distributing a broken ballot
      count++
      const sha256=hash(png)
      const same=items.find(v=>v.sha256===sha256)
      if(same){same.duplicates.push({round,index});continue}
      items.push({key:hash(requestKey+'|'+sha256),round,index,sha256,duplicates:[],url:'data:image/png;base64,'+png.toString('base64')})
    }
    check(count>0,'No home screenshots in round '+round)
  }
  const list=Array.from(groups.values())
  const key=hash(JSON.stringify(list.flatMap(g=>g.items.map(({key,round,index,duplicates})=>[key,round,index,duplicates]))))
  const json=JSON.stringify({key,groups:list}).replace(/[<>&\u2028\u2029]/g,ch=>'\\u'+ch.charCodeAt(0).toString(16).padStart(4,'0'))
  const script='('+ballot.toString()+')()'
  const digest=createHash('sha256').update(script).digest('base64')
  return '<!doctype html><html lang="ko"><head><meta charset="utf-8">'+
    '<meta name="viewport" content="width=device-width,initial-scale=1">'+
    '<meta http-equiv="Content-Security-Policy" content="default-src \'none\';img-src data:;style-src \'unsafe-inline\';base-uri \'none\';form-action \'none\';script-src \'sha256-'+digest+'\'">'+
    '<title>화면 비교 · UI PICK</title><style>'+styles+'</style></head><body>'+markup+
    '<script id="source" type="application/json">'+json+'</script><script>'+script+'</script></body></html>'
}

function ballot(){
  const $=selector=>document.querySelector(selector)
  const sheet=JSON.parse($('#source').textContent)
  $('#source').remove()
  const pick=n=>crypto.getRandomValues(new Uint32Array(1))[0]%n
  const id=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('')
  const responseId=id()
  function shuffled(items){
    const result=items.slice()
    for(let i=result.length-1;i>0;i--){
      const j=pick(i+1)
      ;[result[i],result[j]]=[result[j],result[i]]
    }
    return result
  }
  const ratings=new Map(),votes=new Map()
  const queue=shuffled(sheet.groups.flatMap(group=>{
    const items=shuffled(group.items),rows=[]
    for(let i=0;i<items.length;i+=2){
      let a=items[i],b=items[i+1]
      // An odd last item can meet an earlier one. Repeated items share a
      // single editable rating. A singleton is rated alone, not cross-paired.
      if(!b&&i)b=items[pick(i)]
      if(b&&pick(2))[a,b]=[b,a]
      rows.push({group,key:id(),a,b})
    }
    return rows
  }))
  const dimensions=[
    ['firstAction','첫 동작','clear','분명해요','unclear','막막해요'],
    ['layout','화면 구성','coherent','정돈됐어요','confusing','복잡해요'],
    ['finish','시각적 완성도','polished','세련됐어요','rough','어색해요'],
    ['art','사진·그림을 바꿔도','resilient','괜찮아요','dependent','매력이 줄어요']
  ]
  const leftRight=[['left','왼쪽'],['right','오른쪽'],['both','둘 다 좋아요'],['neither','둘 다 별로예요']]
  let at=0,revision=0
  function el(tag,text,cls){
    const node=document.createElement(tag)
    if(text!==undefined)node.textContent=text
    if(cls)node.className=cls
    return node
  }
  function option(text,value,active,handler){
    const b=el('button',text)
    b.type='button'
    b.dataset.value=String(value)
    b.setAttribute('aria-pressed',String(active))
    b.onclick=()=>{
      handler()
      const index=Array.from(document.querySelectorAll('button')).indexOf(b)
      show()
      document.querySelectorAll('button')[index]?.focus({preventScroll:true})
    }
    return b
  }
  function title(text){return el('span',text,'caption')}
  function card(item,label){
    const card=el('article')
    card.setAttribute('aria-label',label)
    const zoom=el('button',undefined,'zoom')
    zoom.setAttribute('aria-label',label+' 크게 보기')
    const pic=el('img')
    pic.src=item.url
    pic.alt=label
    zoom.append(pic,el('span','확대'))
    zoom.onclick=()=>{
      $('#big').src=item.url
      $('#big').alt=label
      $('dialog').showModal()
    }
    const panel=el('div',undefined,'panel')
    const rating=ratings.get(item.key)
    panel.append(el('b',label,'which'),el('h2','실제로 쓸 만한가요?'))
    const main=el('div',undefined,'options verdict')
    for(const [usable,word] of [[true,'쓸 만해요'],[false,'아쉬워요']]){
      main.append(option(word,usable,rating?.usable===usable,()=>{
        if(rating?.usable===usable)ratings.delete(item.key)
        else ratings.set(item.key,{usable,reasons:rating?.reasons||{}})
      }))
    }
    panel.append(main,el('p','선택한 이유 · 선택 사항','optional'))
    for(const [field,name,yes,a,no,b] of dimensions){
      const row=el('div',undefined,'options')
      row.setAttribute('role','group')
      row.setAttribute('aria-label',name)
      for(const [v,text] of [[yes,a],[no,b]]){
        const selected=rating?.reasons[field]===v
        const button=option(text,v,selected,()=>{
          if(selected)delete rating.reasons[field]
          else rating.reasons[field]=v
        })
        button.disabled=!rating
        row.append(button)
      }
      panel.append(title(name),row)
    }
    card.append(zoom,panel)
    return card
  }
  const done=r=>ratings.has(r.a.key)&&(!r.b||ratings.has(r.b.key)&&votes.has(r.key))
  function show(){
    const row=queue[at]
    $('#position').textContent='비교 '+(at+1)+' / '+queue.length
    $('#request').textContent=row.group.request
    $('#cards').replaceChildren(card(row.a,row.b?'왼쪽 화면':'화면'))
    $('#cards').classList.toggle('single',!row.b)
    if(row.b)$('#cards').append(card(row.b,'오른쪽 화면'))
    $('#compare').hidden=!row.b
    $('#choices').replaceChildren(...leftRight.map(([v,text])=>{
      const selected=votes.get(row.key)===v
      return option(text,v,selected,()=>{
        if(selected)votes.delete(row.key)
        else votes.set(row.key,v)
      })
    }))
    $('#back').disabled=!at
    $('#next').textContent=at===queue.length-1?'처음으로':'다음'
    const missed=queue.findIndex((r,i)=>!done(r)&&i!==at)
    $('#pending').disabled=missed===-1
    $('#state').textContent=queue.every(done)?'모든 응답을 기록했어요.':done(row)?'이 비교를 마쳤어요.':'답하지 않은 항목은 평가에서 빠져요.'
  }
  function go(i){
    at=i
    show()
    window.scrollTo(0,0)
  }
  $('#back').onclick=()=>go(at-1)
  $('#next').onclick=()=>go((at+1)%queue.length)
  $('#pending').onclick=()=>{
    for(let i=1;i<queue.length;i++){
      const next=(at+i)%queue.length
      if(!done(queue[next]))return go(next)
    }
  }
  $('#dismiss').onclick=()=>$('dialog').close()
  $('dialog').onclick=e=>{if(e.target===$('dialog'))$('dialog').close()}
  function results(){
    const groups=sheet.groups.map(group=>{
      const inventory=group.items.map(({url,...fields})=>fields)
      const individual=[],pairs=[],unanswered={individual:[],pairs:[]}
      for(const {key} of inventory){
        if(ratings.has(key))individual.push({key,...ratings.get(key)})
        else unanswered.individual.push(key)
      }
      for(const {key,a,b} of queue){
        if(!b||!group.items.includes(a))continue
        const pair={key,left:a.key,right:b.key}
        if(votes.has(key))pairs.push({...pair,choice:votes.get(key)})
        else unanswered.pairs.push(pair)
      }
      const usable=individual.filter(r=>r.usable).length
      const summary={
        originals:inventory.reduce((n,v)=>n+1+v.duplicates.length,0),unique:inventory.length,
        rated:individual.length,usable,needsWork:individual.length-usable,unrated:unanswered.individual.length,
        compared:pairs.length,uncompared:unanswered.pairs.length,
        ...Object.fromEntries(leftRight.map(([v])=>[v,pairs.filter(p=>p.choice===v).length]))
      }
      return {requestKey:group.requestKey,inventory,individual,pairs,unanswered,summary}
    })
    const summary={}
    for(const g of groups)for(const [k,v] of Object.entries(g.summary))summary[k]=(summary[k]||0)+v
    const status=!(summary.rated||summary.compared)?'empty':summary.unrated||summary.uncompared?'partial':'complete'
    // Keep the highest export revision per responseId, never count edits as
    // additional votes from a different person.
    return {schema:'ui-pick.folio-vote.v1',key:sheet.key,responseId,revision:++revision,indexBase:1,status,summary,groups}
  }
  $('#save').onclick=()=>{
    const report=results()
    const url=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:'application/json'}))
    const link=el('a')
    link.href=url
    link.download='ui-pick-vote-'+responseId.slice(0,12)+'-'+report.revision+'.json'
    document.body.append(link)
    link.click()
    link.remove()
    setTimeout(()=>URL.revokeObjectURL(url),15000)
  }
  show()
}

const markup=`
<div class="wrap">
 <header><h1><i aria-hidden="true"></i>화면 비교</h1>
  <span id="position"></span><button id="save">응답 저장 ↓</button></header>
 <main>
  <div class="brief"><b>요청</b><p id="request" tabindex="0"></p></div>
  <p class="hint">사진이나 그림을 바꿔도 좋은 화면인지, 첫 동작이 분명한지, 구성과 마감은 어떤지 살펴보세요. 화면을 누르면 확대돼요.</p>
  <div id="cards"></div>
  <section id="compare"><h2>이 요청에는 어느 쪽이 더 좋나요?</h2>
   <div id="choices" role="group" aria-label="두 화면 비교"></div>
  </section>
  <nav><button id="back">이전</button><button id="pending">미완료 찾기</button>
    <span id="state" role="status"></span><button id="next">다음</button></nav>
 </main>
 <footer>참여는 선택 사항이에요. 한 번 더 누르면 선택이 취소돼요. 응답은 이 탭에만 있으며 닫으면 사라져요. 필요한 경우 응답 저장으로 JSON 파일을 내려받으세요. 자동 전송은 없어요.</footer>
</div>
<dialog aria-label="화면 확대"><button id="dismiss">닫기</button><img id="big" alt=""></dialog>
`
const styles=`
*{box-sizing:border-box}
:root{font:15px/1.5 Pretendard,"Apple SD Gothic Neo","Malgun Gothic",sans-serif;color:#19273d;background:#f4f6fa;letter-spacing:-.025em;word-break:keep-all}
body,h1,h2,p{margin:0}button{font:inherit;letter-spacing:inherit;font-weight:630;cursor:pointer;color:inherit;background:white;border:1px solid #dbe2ed;border-radius:11px;padding:9px 16px}
button:hover:not(:disabled,.zoom){border-color:#6883ce}
button:disabled{cursor:default;color:#8291a5;background:#f5f7fa}
button:focus-visible,[tabindex]:focus-visible{outline:3px solid #526bf6;outline-offset:2px}
.wrap{max-width:1170px;padding:0 26px;margin:auto}
header,nav,section,h1,.brief{display:flex;align-items:center;gap:12px}
header{padding:18px 0}
h1{font-size:23px;letter-spacing:-.055em;margin-right:auto}
i{display:inline-block;border-radius:8px;background:#305aee;width:28px;height:28px;position:relative}
i:before,i:after{content:'';position:absolute;inset:6px 15px 6px 6px;border-radius:2px;background:#fff}
i:after{inset:6px 6px 6px 15px;opacity:.67}
#position,.hint,footer,#state{color:#596980;font-size:14px}
#position{font-variant-numeric:tabular-nums;font-weight:670}
#save{color:#244cb4;background:#e5ecff;border-color:transparent}
.brief{align-items:flex-start;background:#e9eef7;border-radius:14px;padding:14px 18px}
.brief b{flex:none;color:#324b7b}
#request{white-space:pre-wrap;overflow-wrap:anywhere;max-height:6em;overflow:auto;font-weight:580}
.hint{padding:11px 4px 16px}
#cards{display:grid;grid-template-columns:1fr 1fr;gap:18px}
#cards.single{grid-template-columns:minmax(0,550px);justify-content:center}
article,section{background:#fff;box-shadow:0 3px 12px #23407106;border:1px solid #e0e5ef;border-radius:20px}
article{display:grid;grid-template-columns:minmax(0,1fr) 218px;gap:18px;padding:18px;min-width:0}
.zoom{background:#f2f5f9;padding:0;position:relative;display:grid;place-items:center;min-width:0;border:0;cursor:zoom-in;border-radius:13px}
.zoom span{position:absolute;bottom:10px;right:8px;font-size:12px;background:#1e2e4cdd;border-radius:9px;color:white;padding:4px 8px;opacity:0;pointer-events:none}
.zoom:is(:hover,:focus-visible) span{opacity:1}
.zoom img{display:block;width:100%;height:clamp(410px,51vh,580px);object-fit:contain;min-width:0}
.panel{align-self:center;display:grid;grid-template-columns:minmax(0,1fr)}
.which{font-size:14px;color:#3254be}
h2{font-size:18px;letter-spacing:-.048em}
.panel h2{margin:3px 0 9px}
.options,#choices{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px}
.options button{font-size:13px;padding:6px 3px;border-radius:9px}
.verdict button{font-size:15px;min-height:44px}
.optional{font-size:12px;color:#596980;padding-top:12px;border-top:1px solid #edf0f6;margin-top:17px}
.caption{margin:10px 0 4px;font-size:13px;font-weight:600}
button[aria-pressed=true],#next{background:#2852da;border-color:#2852da;color:white}
section:not([hidden]){display:flex;margin:16px 0;justify-content:space-between;padding:16px 20px}
section[hidden]{display:none}
#choices{grid-template-columns:repeat(4,1fr)}
#choices button{min-height:44px}
nav{margin:15px 0}
#state{margin-left:auto}
#next{min-width:112px}
footer{padding:8px 0 24px;font-size:13px}
dialog{border:0;background:#fff;padding:12px;border-radius:17px;max-height:96dvh}
dialog::backdrop{background:#111b30aa}
dialog button{display:block;margin:0 0 8px auto}
dialog img{display:block;max-width:85vw;max-height:calc(94dvh - 85px);height:auto}
@media(max-width:1000px){
 article{grid-template-columns:minmax(0,1fr);gap:12px;padding:14px}
 .zoom img{height:clamp(280px,52vw,500px)}
 #choices{width:100%}
 section:not([hidden]){flex-direction:column}
}
@media(max-width:640px){
 :root{font-size:14px}.wrap{padding:0 10px}header,nav{gap:6px;flex-wrap:wrap}h1{font-size:18px;gap:6px}
 header{padding:12px 0}.brief{padding:10px}.hint{font-size:12px}
 button{padding:7px 9px}#cards{gap:7px}article{padding:7px;border-radius:12px}h2{font-size:15px}
 .zoom img{height:82vw}.options{gap:3px}.options button{font-size:12px;min-height:43px;word-break:normal}
 .optional{font-size:11px}.caption{font-size:12px}
 #choices{grid-template-columns:1fr 1fr}section:not([hidden]){padding:11px 10px}
 #state{order:1;flex-basis:100%;font-size:13px}#next{margin-left:auto}
}
`

async function main(){
  const root=realpathSync(fileURLToPath(new URL('../',import.meta.url)))
  const folder=join(root,'.local','showcase-1221')
  const safeDir=dir=>check(lstatSync(dir).isDirectory()&&realpathSync(dir)===dir,'Unsafe evaluation folder')
  safeDir(join(root,'.local'))
  safeDir(folder)
  const html=await makeVote(process.argv.slice(2),(round,name)=>{
    const path=join(folder,'round-'+round)
    safeDir(path)
    const file=join(path,name)
    const stat=lstatSync(file,{throwIfNoEntry:false})
    if(!stat)return
    check(stat.isFile()&&stat.nlink===1&&realpathSync(file)===file&&stat.size<=8*1024*1024,'Unsafe evaluation input')
    return readFileSync(file)
  })
  safeDir(folder)
  for(let n=1;n<=100;n++){
    const file=join(folder,n===1?'folio-vote.html':'folio-vote-'+n+'.html')
    try{writeFileSync(file,html,{flag:'wx',mode:0o600})}
    catch(e){if(e.code==='EEXIST')continue;throw e}
    console.log(relative(root,file))
    return
  }
  throw Error('No unused output filename')
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))await main()
