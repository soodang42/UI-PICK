import {planKit,blockFor} from '../../recommendKit'
import {blocks} from '../../assembly'
import {entries} from '../model'
import {checkInput,match,normalized,summary} from './score.mjs'

const id=key=>document.getElementById(key)
const version=document.documentElement.dataset.version
const storageKey='ui-pick.field.v1'
const catalog=[
 ...entries.map(x=>({key:'ui:'+x.id,kind:'ui',name:x.name,description:x.description,action:x.actions.join(' · ')})),
 ...blocks.map(([key,name,description])=>({key,kind:'native',name,description,action:'기본 기능'}))
].sort((a,b)=>a.name.localeCompare(b.name,'ko'))
const features=new Map(catalog.map(x=>[x.key,x]))
const selected=new Set()
let type='all',active=null,pending=null,records=[],storageBlocked=false
const el=(tag,content,style)=>{
 const node=document.createElement(tag)
 if(content!=null)node.textContent=content
 if(style)node.className=style
 return node
}
function icon(symbol){
 const ns='http://www.w3.org/2000/svg'
 const node=document.createElementNS(ns,'svg'),use=document.createElementNS(ns,'use')
 node.setAttribute('class','icon')
 node.setAttribute('aria-hidden','true')
 use.setAttribute('href','#'+symbol)
 node.append(use)
 return node
}
function button(label,style,action){
 const node=el('button',null,style)
 node.setAttribute('aria-label',label)
 node.addEventListener('click',action)
 return node
}
function issue(message){
 id('warning').hidden=false
 id('warning').textContent=message
}
function warnStorage(){
 id('storage').textContent='임시 보관 중'
 id('storage').classList.add('alert')
 issue('브라우저에 기록을 저장할 수 없습니다. 창을 닫기 전에 JSON으로 내보내세요.')
}
function loadRecords(){
 try{
  const list=JSON.parse(localStorage.getItem(storageKey)??'[]')
  if(!Array.isArray(list)||list.some(r=>!r||typeof r.query!=='string'||!r.id||!Array.isArray(r.expected)||
   !Array.isArray(r.groups)||r.groups.some(g=>!Array.isArray(g.items))||!Array.isArray(r.matches)||!Array.isArray(r.extra)||
   !Number.isFinite(Date.parse(r.at))))throw Error('invalid')
  records=list
 }catch{
  storageBlocked=true
  warnStorage()
 }
}
function saveRecords(){
 if(storageBlocked)return
 try{
  localStorage.setItem(storageKey,JSON.stringify(records))
  if(id('storage').classList.contains('alert')){
   id('storage').classList.remove('alert')
   id('storage').textContent='이 브라우저에 저장'
   id('warning').hidden=true
  }
 }catch{warnStorage()}
}
const dateText=value=>new Date(value).toLocaleString('ko-KR',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false})
const status=row=>el('span',row.pass?'통과':'실패','badge '+(row.pass?'ok':'fail'))
function update(){
 const msg=checkInput(id('query').value,selected,records)
 id('guidance').textContent=msg||'평가하면 문장과 정답이 기록에 저장됩니다.'
 id('evaluate').disabled=!!msg
 id('pickedCount').textContent=selected.size+'개 선택'
 id('clear').hidden=selected.size===0
}
function renderPicked(){
 id('picked').replaceChildren(...Array.from(selected,key=>{
  const feature=features.get(key)
  const chip=button(feature.name+' 선택 해제','chip',()=>{
   selected.delete(key)
   renderPicked()
   showSelected()
   id('searchBox').focus({preventScroll:true})
  })
  chip.append(feature.name,icon('remove'))
  return chip
 }))
 update()
}
function showSelected(){
 for(const btn of id('catalog').querySelectorAll('button')){
  const on=selected.has(btn.dataset.key)
  if(btn.getAttribute('aria-pressed')===String(on))continue
  btn.setAttribute('aria-pressed',String(on))
  btn.querySelector('svg').replaceWith(icon(on?'check':'plus'))
 }
}
function renderCatalog(){
 const term=normalized(id('searchBox').value)
 const visible=catalog.filter(f=>(type==='all'||type===f.kind)&&normalized(f.name+f.action+f.description).includes(term))
 if(term)visible.sort((a,b)=>Number(normalized(b.name).includes(term))-Number(normalized(a.name).includes(term)))
 id('found').textContent=visible.length+'개'
 const options=visible.map(feature=>{
  const {key,name,description,action}=feature
  const choice=button(name,'feature',()=>{
   if(!selected.delete(key))selected.add(key)
   renderPicked()
   showSelected()
  })
  choice.dataset.key=key
  choice.title=action+' · '+description
  const desc=el('span')
  desc.append(el('strong',name),el('small',description))
  choice.append(desc,icon('plus'))
  return choice
 })
 id('catalog').replaceChildren(...(options.length?options:[el('p','일치하는 기능이 없습니다. 다른 이름이나 동작을 검색해 보세요.','empty')]))
 id('catalog').scrollTop=0
 showSelected()
}
for(const tab of document.querySelectorAll('[data-kind]')){
 const kind=tab.dataset.kind
 tab.append(' '+catalog.filter(f=>kind==='all'||f.kind===kind).length)
 tab.onclick=()=>{
  type=kind
  for(const t of document.querySelectorAll('[data-kind]'))t.setAttribute('aria-pressed',String(t===tab))
  renderCatalog()
 }
}
id('query').addEventListener('input',update)
id('searchBox').addEventListener('input',renderCatalog)
id('clear').onclick=()=>{
 selected.clear()
 renderPicked()
 showSelected()
}
function metric(caption,n,total,style=''){
 const box=el('div',null,'rate '+style)
 const pct=total?Math.round(n/total*100)+'%':'—'
 box.append(el('span',caption+'  '+n+' / '+total),el('strong',pct))
 const bar=el('progress')
 bar.max=total||1
 bar.value=n
 bar.setAttribute('aria-label',caption)
 return [box,bar]
}
function refresh(){
 const s=summary(records)
 id('stats').replaceChildren(
  ...metric('문장 통과',s.passed,s.sentences),
  ...metric('기능 일치',s.matched,s.expected,'match')
 )
 const counts=Object.values(s.features).sort((a,b)=>b.expected-a.expected||a.name.localeCompare(b.name,'ko'))
 id('featureRows').replaceChildren(...counts.map(c=>{
  const row=el('div',null,'summaryRow')
  row.append(el('span',c.name),el('span',c.matched+' / '+c.expected))
  return row
 }))
 id('features').hidden=!records.length
 id('recordCount').textContent=records.length+'건'
 id('export').disabled=!records.length
 if(!records.length){
  const placeholder=el('div',null,'empty')
  placeholder.append(icon('file'),'평가한 문장이 여기에 쌓입니다.')
  id('records').replaceChildren(placeholder)
 }else id('records').replaceChildren(...records.map(r=>{
  const row=el('div',null,'row')
  const open=button('평가 결과 보기 · '+r.query,'open',()=>showResult(r))
  open.dataset.record=r.id
  open.setAttribute('aria-current',String(active===r.id))
  const label=el('div',null,'label')
  label.append(status(r),r.hits+'/'+r.expected.length+'개 일치',el('time',dateText(r.at)))
  open.append(label,el('strong',r.query))
  const del=button('기록 삭제 · '+r.query,'trash',()=>{
   pending=r.id
   id('deleteName').textContent=r.query
   id('deleteBox').showModal()
  })
  del.append(icon('trash'))
  row.append(open,del)
  return row
 }))
 update()
}
function showEditor(){
 active=null
 id('editor').hidden=false
 id('result').hidden=true
 for(const b of document.querySelectorAll('[data-record]'))b.setAttribute('aria-current','false')
 id('query').focus({preventScroll:true})
 id('editor').scrollIntoView({block:'start'})
}
function showResult(r){
 active=r.id
 for(const b of document.querySelectorAll('[data-record]'))b.setAttribute('aria-current',String(active===b.dataset.record))
 const panel=id('result')
 const backText=id('query').value||selected.size?'입력으로':'새 평가'
 const head=el('div',null,'head'),back=button(backText,'primary',showEditor)
 const heading=el('h2',null,'label')
 heading.append(status(r),'평가 결과')
 back.append(icon('plus'),backText)
 head.append(heading,back)
 const missing=r.expected.length-r.hits
 panel.replaceChildren(head,el('p',r.query,'query'),el('strong','기능 '+r.hits+' / '+r.expected.length+'개 일치 · 누락 '+missing+'개 · 추가 그룹 '+r.extra.length+'개'),el('h3','기대 기능별 결과'))
 for(const [i,expected] of r.expected.entries()){
  const m=r.matches[i]
  const pair=el('div',null,'pair')
  pair.append(el('span',expected.name),m.group===null?el('span','누락','badge fail'):el('span','그룹 '+m.group+' · '+m.rank+'위','badge ok'))
  panel.append(pair)
 }
 panel.append(el('h3','실제 추천 '+r.groups.length+'그룹'))
 if(!r.groups.length)panel.append(el('p','추천할 기능을 찾지 못했습니다.'))
 for(const [i,group] of r.groups.entries()){
  const article=el('article')
  const heading=el('div',null,'head'),hit=r.matches.find(m=>m.group===i+1)
  heading.append(el('strong','그룹 '+(i+1)+' · '+group.action))
  if(!hit)heading.append(el('span','추가 추천','badge fail'))
  const tags=el('div',null,'tags')
  for(const [index,item] of group.items.entries()){
   const match=hit?.key===item.key
   const tag=el('span',(index+1)+'위 '+item.name,'badge'+(match?' ok':''))
   if(match)tag.prepend(icon('check'))
   tag.title=item.reason
   tags.append(tag)
  }
  article.append(heading,el('p',group.text),tags)
  panel.append(article)
 }
 panel.append(el('small',dateText(r.at)+' 평가 · 버전 '+r.version))
 id('editor').hidden=true
 panel.hidden=false
 panel.focus({preventScroll:true})
 panel.scrollIntoView({block:'start'})
}
id('evaluate').onclick=()=>{
 const query=id('query').value.trim()
 if(checkInput(query,selected,records))return
 // Capture labels before running the actual editor recommendation pipeline.
 const expected=Array.from(selected,key=>{
  const {name,kind}=features.get(key)
  return {key,name,kind}
 })
 const groups=planKit(query).map(group=>({
  text:group.text,action:group.action,items:group.items.slice(0,3).map(item=>({
   key:blockFor(group,item.id),name:item.name,reason:item.reason
  }))
 }))
 const score=match(expected.map(e=>e.key),groups)
 const key=globalThis.crypto?.randomUUID?.()??Date.now()+'-'+records.length
 const row={id:key,version,at:new Date().toISOString(),query,expected,groups,...score}
 records.unshift(row)
 saveRecords()
 id('query').value=''
 id('searchBox').value=''
 selected.clear()
 renderPicked()
 document.querySelector('[data-kind=all]').click()
 refresh()
 showResult(row)
}
id('cancel').onclick=()=>id('deleteBox').close()
id('confirm').onclick=()=>{
 const target=pending
 id('deleteBox').close()
 records=records.filter(row=>row.id!==target)
 saveRecords()
 refresh()
 if(active===target)showEditor()
}
id('export').onclick=()=>{
 const data={format:'ui-pick-field-1',at:new Date().toISOString(),topK:3,counts:summary(records),records}
 const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json;charset=utf-8'}))
 const a=document.createElement('a')
 a.href=url
 a.download='추천평가-'+new Date().toISOString().slice(0,10)+'.json'
 document.body.append(a)
 a.click()
 a.remove()
 setTimeout(()=>URL.revokeObjectURL(url),30000)
}
id('version').textContent='버전 '+version
window.addEventListener('storage',event=>{
 if(event.key!==storageKey)return
 loadRecords()
 refresh()
 if(active&&!records.some(row=>row.id===active))showEditor()
})
loadRecords()
renderCatalog()
refresh()
