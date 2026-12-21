(() => {
 'use strict'
 const $=id=>document.getElementById(id)
 const make=(tag,text='',className='')=>{
  const el=document.createElement(tag)
  el.textContent=text
  if(className)el.className=className
  return el
 }
 const {set,shots}=JSON.parse($('dataset').textContent)
 const format='ui-pick.visual-review/1'
 const prefix=format+'/'+set+'/'
 const people=['A','B','C']
 const labels={usable:'그대로 사용',revise:'수정 필요',skip:'판단 보류'}
 const total=shots.length,goal=8
 const digits=n=>String(n).padStart(2,'0')
 const radios=[...document.querySelectorAll('input[name="vote"]')]
 const buttons=[...$('people').children]
 const blank=()=>({at:0,answers:shots.map(()=>({vote:'',note:''}))})
 const validAnswer=(answer,draft=false)=>answer&&typeof answer.vote==='string'
  &&((draft&&answer.vote==='')||Object.hasOwn(labels,answer.vote))
  &&typeof answer.note==='string'&&answer.note.length<=240
 const drafts=new Map(),imports=new Map()
 let reviewer='',current=blank(),storageOK=true
 const read=key=>{
  try{return localStorage.getItem(prefix+key)}
  catch{storageOK=false;return null}
 }
 function save(){
  if(!reviewer)return
  try{
   localStorage.setItem(prefix+reviewer,JSON.stringify(current))
   localStorage.setItem(prefix+'active',reviewer)
   storageOK=true
  }catch{storageOK=false}
  storageHint()
 }
 function storageHint(){
  $('autosave').dataset.error=String(!storageOK)
  $('autosave').textContent=!storageOK?'자동 저장 불가 · 창을 유지해 주세요':reviewer?'이 브라우저에 자동 저장됨':'평가자를 선택해 주세요'
 }
 function select(id){
  if(!people.includes(id))return
  if(!drafts.has(id)){
   let draft
   try{draft=JSON.parse(read(id))}catch{}
   const valid=draft&&Number.isInteger(draft.at)&&draft.at>=0&&draft.at<total
    &&Array.isArray(draft.answers)&&draft.answers.length===total&&draft.answers.every(a=>validAnswer(a,true))
   drafts.set(id,valid?draft:blank())
  }
  reviewer=id
  current=drafts.get(id)
  buttons.forEach(button=>button.setAttribute('aria-pressed',String(button.textContent===reviewer)))
  $('ballot').disabled=false
  save()
  show()
 }
 function progress(){
  const count=current.answers.filter(a=>a.vote).length
  $('completion').textContent='응답 '+count+' / '+total
  ;[...$('jump').children].forEach((button,i)=>{
   const vote=current.answers[i].vote
   button.dataset.done=String(Boolean(vote))
   button.setAttribute('aria-current',String(i===current.at))
   button.setAttribute('aria-label',(i+1)+'번 '+shots[i].title+' · '+(labels[vote]||'미응답'))
  })
  const complete=count===total
  $('export').disabled=!complete
  $('prev').disabled=current.at===0
  $('next').disabled=current.at===total-1&&(!reviewer||complete||!current.answers.slice(0,-1).some(a=>!a.vote))
  $('next').firstChild.textContent=current.at===total-1&&!complete?'미응답 찾기':'다음 화면'
  $('hint').textContent=complete?reviewer+'의 평가가 끝났어요. JSON 파일을 내려받아 집계 담당자에게 전해 주세요.':
   !reviewer?'평가자 선택 후 10개 화면에 모두 답하면 JSON 파일을 받을 수 있어요.':
   '남은 화면 '+(total-count)+'개 · 판단이 어려우면 ‘판단 보류’를 선택하세요.'
 }
 function show(){
  const shot=shots[current.at],answer=current.answers[current.at]
  $('capture').src=shot.image
  $('capture').alt=shot.title+' · '+shot.variant+' · '+shot.name+' 화면 캡처'
  $('counter').textContent=digits(current.at+1)+' / '+total
  $('kind').textContent=shot.name
  $('appName').textContent=shot.title
  $('context').textContent=shot.context
  for(const input of radios)input.checked=answer.vote===input.value
  $('note').value=answer.note
  progress()
  storageHint()
 }
 function go(i){
  if(i<0||i>=total||i===current.at)return
  current.at=i
  save()
  show()
  if(matchMedia('(max-width:760px)').matches)window.scrollTo(0,0)
 }
 buttons.forEach(button=>button.onclick=()=>select(button.textContent))
 shots.forEach((shot,i)=>{
  const button=make('button',String(i+1))
  button.onclick=()=>go(i)
  $('jump').append(button)
 })
 radios.forEach(input=>input.onchange=()=>{
  if(input.checked&&reviewer){
   current.answers[current.at].vote=input.value
   save()
   progress()
  }
 })
 $('note').oninput=()=>{current.answers[current.at].note=$('note').value;save()}
 $('prev').onclick=()=>go(current.at-1)
 $('next').onclick=()=>go(current.at===total-1?current.answers.findIndex(a=>!a.vote):current.at+1)
 function zoom(i){
  const shot=shots[i]
  $('large').src=shot.image
  $('large').alt=shot.title+' · '+shot.name
  $('viewer').showModal()
  $('viewer').scrollTop=0
 }
 $('zoom').onclick=()=>zoom(current.at)
 $('close').onclick=()=>$('viewer').close()
 $('viewer').onclick=e=>{if(e.target===$('viewer'))$('viewer').close()}
 function tab(team){
  $('solo').hidden=team
  $('team').hidden=!team
  $('soloTab').setAttribute('aria-pressed',String(!team))
  $('teamTab').setAttribute('aria-pressed',String(team))
 }
 $('soloTab').onclick=()=>tab(false)
 $('teamTab').onclick=()=>tab(true)

 function download(name,data){
  const blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'})
  const url=URL.createObjectURL(blob)
  const a=make('a')
  a.href=url
  a.download=name
  a.click()
  setTimeout(()=>URL.revokeObjectURL(url),30000)
 }
 $('export').onclick=()=>{
  if(!reviewer||current.answers.some(a=>!validAnswer(a)))return
  const answers=shots.map(({screen,control},i)=>({screen,control,...current.answers[i]}))
  download('UI-PICK-미감-'+reviewer+'-'+set.slice(0,8)+'.json',{format,set,reviewer,answers})
  $('hint').textContent='다운로드한 '+reviewer+'의 JSON 파일을 전달하세요. 수정하면 다시 내보내야 해요.'
 }
 async function decode(file){
  if(file.size>65536)throw Error('일반 답변 파일보다 너무 큽니다. 개별 평가 JSON을 골라 주세요.')
  let data
  try{data=JSON.parse(await file.text())}
  catch{throw Error('파일을 읽지 못했어요. 내보낸 JSON을 그대로 선택해 주세요.')}
  if(data?.format!==format)throw Error('이 평가 도구에서 내보낸 개별 답변 파일만 사용할 수 있어요.')
  if(data.set!==set)throw Error('다른 화면 세트의 답변입니다. 같은 HTML 파일로 평가한 답변을 골라 주세요.')
  const {reviewer:id,answers}=data
  if(!people.includes(id))throw Error('평가자 정보가 잘못됐어요. A, B, C의 답변이 필요해요.')
  if(!Array.isArray(answers)||answers.length!==total||!answers.every((a,i)=>
   validAnswer(a)&&a.screen===shots[i].screen&&a.control===shots[i].control
  ))throw Error(id+'의 답변이 누락됐거나 화면 순서가 달라요. 다시 내보낸 파일을 선택하세요.')
  return {id,answers:answers.map(({vote,note})=>({vote,note}))}
 }
 function fileStatus(text,error=false){
  $('fileStatus').dataset.error=String(error)
  $('fileStatus').textContent=text
 }
 $('load').onclick=()=>$('picker').click()
 $('picker').onchange=async()=>{
  const files=[...$('picker').files]
  $('picker').value=''
  if(!files.length)return
  if(files.length>3)return fileStatus('A, B, C의 답변 파일을 한 개씩, 최대 세 개까지만 선택해 주세요.',true)
  $('load').disabled=true
  try{
   // Reject the whole batch if a file is invalid. Never silently count a duplicate twice.
   const batch=await Promise.all(files.map(decode))
   const seen=new Set(imports.keys())
   for(const {id} of batch){
    if(seen.has(id))throw Error(id+'의 답변이 중복됐어요. 교체하려면 불러온 답변을 먼저 빼 주세요.')
    seen.add(id)
   }
   for(const {id,answers} of batch)imports.set(id,answers)
   fileStatus(imports.size===3?'세 사람의 답변을 모두 확인했어요.':'답변 '+imports.size+' / 3개 · 세 파일이 모두 있어야 집계합니다.')
  }catch(e){fileStatus(e.message,true)}
  finally{teamView()}
 }
 function tally(){
  if(imports.size!==people.length)return null
  const screens=shots.map(({screen,control,title,variant,name},i)=>{
   const answers=people.map(id=>({reviewer:id,...imports.get(id)[i]}))
   const count=vote=>answers.filter(a=>a.vote===vote).length
   const usable=count('usable'),revise=count('revise'),skip=count('skip')
   const grade=usable>=2?'pass':revise>=2?'revise':'undecided'
   return {screen,control,title,variant,name,answers,usable,revise,skip,grade}
  })
  const passed=screens.filter(s=>s.grade==='pass').length
  return {format:'ui-pick.visual-summary/1',set,total,goal,passed,met:passed>=goal,screens}
 }
 function teamView(){
  $('files').replaceChildren()
  for(const id of people){
   const ready=imports.has(id)
   const row=make('div','','file')
   row.dataset.ready=String(ready)
   row.append(make('b',id),make('span',ready?'답변 10개':'파일 대기 중'))
   if(ready){
    const remove=make('button','빼기')
    remove.setAttribute('aria-label',id+' 답변 빼기')
    remove.onclick=()=>{
     imports.delete(id)
     fileStatus(id+' 파일을 집계에서 뺐어요. 원본 파일은 그대로 남아 있어요.')
     teamView()
    }
    row.append(remove)
   }
   $('files').append(row)
  }
  $('load').disabled=imports.size===people.length
  const result=tally()
  $('results').hidden=!result
  $('records').replaceChildren()
  $('score').textContent=''
  $('status').textContent=''
  if(!result)return
  $('score').textContent=result.passed+' / '+total+' 통과'
  $('status').textContent=result.met?'목표 달성':'목표 미달'
  $('status').parentElement.dataset.grade=result.met?'pass':'revise'
  result.screens.forEach((record,i)=>{
   const row=make('details'),summary=make('summary')
   row.dataset.grade=record.grade
   const title=make('b',record.title)
   title.append(make('small',record.name+' · 그대로 사용 '+record.usable+'표'))
   const verdict=make('span',({pass:'통과',revise:'수정 필요',undecided:'판단 보류'})[record.grade],'verdict')
   summary.append(make('span',digits(i+1)),title,verdict)
   const detail=make('div','','detail'),image=make('img'),notes=make('div')
   image.src=shots[i].image
   image.alt=record.title+' · '+record.name
   for(const {reviewer:id,vote,note} of record.answers){
    const p=make('p')
    p.append(make('b',id+' · '+labels[vote]),document.createTextNode(note.trim()||'의견 없음'))
    notes.append(p)
   }
   detail.append(image,notes)
   row.append(summary,detail)
   $('records').append(row)
  })
 }
 $('report').onclick=()=>{
  const result=tally()
  if(result)download('UI-PICK-미감-집계-'+set.slice(0,8)+'.json',result)
 }
 $('set').textContent='화면 세트 '+set.slice(0,8).toUpperCase()
 const last=read('active')
 if(people.includes(last))select(last)
 else show()
 teamView()
})()
