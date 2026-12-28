import {build} from 'esbuild'
import assert from 'node:assert/strict'
const result=await build({entryPoints:['src/studio/quickEdits.ts'],bundle:true,write:false,outfile:'matrix.cjs',format:'cjs',platform:'node',loader:{'.woff2':'dataurl','.webp':'dataurl'}})
const mod={}
new Function('module',result.outputFiles.find(f=>f.path.endsWith('.cjs')).text)(mod)
const {planTurn,modelScope}=mod.exports
const scene=['등록','취소','다음','노래 검색','모든 노래'].map((label,i)=>({id:String(i),label,kind:i===3?'find':i===4?'titles':'button',selected:false,state:'radius=12 pad=10 size=16',options:['label','bg','color','size','radius','pad','item1','item2'],items:i===4?['달|가수','빛|재즈']:[]}))
const failures=[]
let n=0
function check(text,expected,previous){
 const p=planTurn(scene,text,previous)
 const ops=p.fixed.map(t=>[t.index,t.field,t.value])
 n++
 try{assert.deepEqual(ops,expected);assert.equal(p.remaining,'');assert.ok(!p.question)}
 catch{failures.push({text,ops,pending:p.remaining,question:p.question})}
}
for(const [i,name] of ['등록','취소','다음'].entries()){
 for(const color of ['남색','흰색','검정','보라색']){
  const hex={'남색':'#172554',흰색:'#FFFFFF',검정:'#000000',보라색:'#7C3AED'}[color]
  for(const q of [name+' 버튼은 빼고 모든 버튼 배경을 '+color+'으로 해줘','모든 버튼 배경을 '+color+'으로 해줘, '+name+' 버튼은 그대로 둬']){
   check(q,[0,1,2].filter(j=>j!==i).map(j=>[j,'bg',hex]))
  }
  check(name+' 버튼 배경을 '+color+'으로 해줘',[[i,'bg',hex]])
 }
 for(const a of [0,6,14,20]){
  check(name+' 버튼 모서리를 '+a+'px로 해줘',[[i,'radius',String(a)]])
  check(name+' 모서리 8, 아니 '+a+'로 해줘',[[i,'radius',String(a)]])
 }
}
for(const title of ['봄, 여름','나 그리고 너','좋아하고 싶어','흰색','오늘은 맑음','크게 웃어','빛으로']){
 check('모든 노래에서 첫 번째 곡 제목을 “'+title+'”으로 바꿔줘',[[4,'item1',title+'|가수']])
}
check('아까 그거 글씨 색은 그대로 두고 배경만 검정으로 바꿔줘',[[3,'bg','#000000']],'3')
check('검색창이 배경에 묻혀서 안 보여. 글자는 흰색으로, 배경은 진한 파랑으로 해줄래?',[[3,'color','#FFFFFF'],[3,'bg','#1E40AF']])
for(const name of ['등록','취소','다음'])for(const num of [1,2,3,4])for(const [op,sign] of [['줄여',-1],['늘려',1]]){
 check(name+' 버튼 여백을 '+num+'px '+op+'줘',[[scene.findIndex(l=>l.label===name),'pad',String(10+sign*num)]])
}
console.log(n,'cases',failures.length,'failed',failures.slice(0,3),failures.slice(-2))
assert.equal(failures.length,0)

assert.deepEqual(modelScope(scene,'검색창이 너무 희미해서 잘 안 보이는데 살려줘').map(l=>l.id),['3'])
assert.deepEqual(modelScope(scene,'모든 노래 영역을 작게 해줘').map(l=>l.id),['4'])
assert.equal(modelScope(scene,'전체적으로 깔끔하게 정리해 줘').length,5)
assert.equal(modelScope(scene,'여기만 더 눈에 띄게 해줘').length,5)
assert.deepEqual(modelScope(scene,'등록 버튼을 깔끔하게 정리해줘').map(l=>l.id),['0'])
