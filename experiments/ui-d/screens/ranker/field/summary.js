import {aggregateRanks} from './aggregate-core.mjs'
const el=id=>document.getElementById(id)
const inputs=['A','B','C'].map((member,i)=>{
 const label=document.createElement('label')
 label.innerHTML='<b>'+member+'</b><span></span><strong></strong><input type="file" accept=".json,application/json" aria-label="'+member+' 평가 파일">'
 el('inputs').append(label)
 const input=label.querySelector('input')
 input.addEventListener('change',refresh)
 return {input,label,n:i+1}
})
let current=null
function refresh(){
 let count=0
 for(const {label,input,n} of inputs){
  const file=input.files[0]
  if(file)count++
  label.classList.toggle('ready',!!file)
  label.querySelector('span').textContent=file?.name||n+'번 파일'
  label.querySelector('strong').textContent=file?'다시 선택':'파일 선택'
 }
 el('count').textContent=count+' / 3개'
 el('run').disabled=count!==3
 el('alert').hidden=true
 el('result').hidden=true
 current=null
}
el('clear').onclick=()=>{
 for(const {input} of inputs)input.value=''
 refresh()
 inputs[0].input.focus()
}
function metric(id,n,total,unit){
 el(id).textContent=(n/total*100).toFixed(1)+'%'
 el(id+'Count').textContent=n+' / '+total+unit
}
el('run').onclick=async()=>{
 for(const {input} of inputs)input.disabled=true
 el('run').disabled=el('clear').disabled=true
 el('alert').hidden=el('result').hidden=true
 current=null
 try{
  const records=await Promise.all(inputs.map(async({input,n})=>{
   try{return JSON.parse(await input.files[0].text())}
   catch{throw new Error(n+'번 파일을 읽지 못했습니다.')}
  }))
  const {counts:r,firstPassed}=aggregateRanks(records)
  current=r
  metric('first',firstPassed,r.sentences,'문장')
  metric('sentence',r.passed,r.sentences,'문장')
  metric('features',r.matched,r.expected,'개')
  el('info').textContent='누락 기능 '+(r.expected-r.matched)+'개 · 추가 그룹 '+r.extraGroups+'개 · 중복 제외 '+r.duplicates+'건'
  el('version').textContent='추천평가 버전 '+r.version
  el('result').hidden=false
  el('result').focus()
 }catch(e){
  const message=/^[123]번 파일/.test(e.message)?e.message:'파일 형식을 확인해 주세요.'
  const help=message.includes('버전')?'세 명 모두 같은 추천평가 HTML에서 새로 평가한 파일을 골라 주세요.':
   message.includes('같은 기록')?'한 사람의 파일을 두 번 고르지 않았는지 확인해 주세요.':
   message.includes('같은 요청')?'표시된 두 기록을 확인하고, 다른 문장으로 평가한 파일을 사용해 주세요.':
   '추천평가에서 한 문장 이상 평가한 뒤 JSON을 다시 내보내 주세요.'
  el('alert').textContent=message+'\n'+help
  el('alert').hidden=false
 }finally{
  for(const {input} of inputs)input.disabled=false
  el('run').disabled=el('clear').disabled=false
 }
}
el('save').onclick=()=>{
 if(!current)return
 const url=URL.createObjectURL(new Blob([JSON.stringify({format:'ui-pick-field-team-1',topK:3,...current},null,2)],{type:'application/json'}))
 const link=document.createElement('a')
 link.href=url
 link.download='추천팀집계-'+current.version+'.json'
 document.body.append(link)
 link.click()
 link.remove()
 setTimeout(()=>URL.revokeObjectURL(url),30000)
}
refresh()
