import test from 'node:test'
import assert from 'node:assert/strict'
import {registerHooks} from 'node:module'
registerHooks({load(url,context,next){return /\.(css|webp)$/.test(url)?{shortCircuit:true,format:'module',source:'export default ""'}:next(url,context)}})
const {makeProject}=await import('../src/data')
const {startDesign,readProject}=await import('../src/project/model')
const {localComposition}=await import('../src/composed/local')
const {buildComposition}=await import('../src/composed/generate')
const {targets,stamp,validEdits,applyEdits,copyEdited}=await import('../src/edits/model')
const {scopedTargets,relatedOwners}=await import('../src/edits/model')
const {guardProject,elementProject}=await import('../src/edits/locks')
const {deviceElement,writeElement}=await import('../src/edits/platform')
const {consistency,fixConsistency}=await import('../src/edits/consistency')
const {duplicateSelection}=await import('../src/edits/groups')
const make=()=>{
 const p=startDesign(makeProject('도자기 소성 일정을 기록하고 사진과 비교하는 앱'),'both')
 p.screens[0].elements[0].locked=true
 return p
}
test('AI 수정은 명시한 임시 번호와 속성·값만 허용하고 대상·동작·코드·중복을 거부한다',()=>{
 const p=make(),scope=targets(p,'app',p.screens[0].id).filter(t=>!t.locked).slice(0,1)
 const id=scope[0].alias,text='글자 크기를 18px로, 글자색을 #123a7c로 바꿔 줘.'
 assert.ok(validEdits([{target_id:id,property:'size',value:'18'}],scope,['size'],text))
 assert.ok(validEdits([{target_id:id,property:'color',value:'#123A7C'}],scope,['color'],text))
 for(const edit of [
  {target_id:'other',property:'size',value:'18'},
  {target_id:id,property:'action',value:'cancel'},
  {target_id:id,property:'size',value:'30'},
  {target_id:id,property:'size',value:'18px'},
  {target_id:id,property:'size',value:'NaN'},
  {target_id:id,property:'color',value:'#000000'},
  {target_id:id,property:'bg',value:'url(script)'},
 ])assert.equal(validEdits([edit],scope,['size','color'],text),false)
 const edit={target_id:id,property:'size' as const,value:'18'}
 assert.equal(validEdits([edit,edit],scope,['size'],text),false)
 assert.equal(validEdits([{...edit,code:'unexpected'}],scope,['size'],text),false)
 assert.equal(validEdits([edit],[{...scope[0],locked:true}],['size'],text),false)
})
test('사용자가 고른 변경만 적용하고 원문·입력·잠금·연결·다른 화면을 보존한다',()=>{
 const p=make(),before=structuredClone(p),owner=p.screens[0].id,scope=targets(p,'app',owner).filter(t=>!t.locked).slice(0,1)
 const text='글자 크기를 18px로 바꿔 줘.',edit={target_id:scope[0].alias,property:'size' as const,value:'18'}
 const next=applyEdits(p,stamp(p),scope,['size'],text,[edit])!
 assert.ok(next)
 assert.equal(next.screens[0].elements.find(e=>e.id===scope[0].id)?.style?.size,18)
 assert.deepEqual(next.web,p.web)
 assert.deepEqual(next.screens[0].elements[0],p.screens[0].elements[0])
 for(const old of p.screens[0].elements){
  const value=next.screens[0].elements.find(e=>e.id===old.id)!
  assert.equal(value.label,old.label);assert.equal(value.action,old.action);assert.equal(value.target,old.target)
 }
 assert.deepEqual(next.screens.slice(1),p.screens.slice(1))
 assert.deepEqual(p,before)
})
test('대기 중 원본 값·잠금·역할이 바뀌면 늦은 응답과 미리보기 적용을 모두 막는다',()=>{
 const p=make(),snapshot=stamp(p),owner=p.screens[0].id,scope=targets(p,'app',owner).filter(t=>!t.locked).slice(0,1)
 const edit={target_id:scope[0].alias,property:'size' as const,value:'18'},text='글자 18px'
 for(const change of ['style','lock','role','delete']){
  const next=structuredClone(p),el=next.screens[0].elements.find(e=>e.id===scope[0].id)!
  if(change==='style')el.style={size:22}
  if(change==='lock')el.locked=true
  if(change==='role')next.screens[0].roles=['admin']
  if(change==='delete')next.screens[0].elements=next.screens[0].elements.filter(e=>e.id!==el.id)
  assert.equal(applyEdits(next,snapshot,scope,['size'],text,[edit]),undefined)
 }
})
test('웹은 렌더러가 지원하는 속성만 수정하고 새 값으로 백업·복원을 할 수 있다',()=>{
 const p=buildComposition(startDesign(makeProject('도자기 사진과 소성 기록을 비교'),'both'),{design:localComposition('도자기 사진과 소성 기록을 비교','both'),index:0,origin:'local'})
 const owner=p.web!.pages[0].id,scope=targets(p,'web',owner).slice(0,1)
 assert.deepEqual(scope[0].allowed,['size','color','bg','font','pad','radius','motion'])
 const text='글자 크기를 18px, 배경색 #f1f2f3으로 바꿔 줘.'
 const edits=[{target_id:scope[0].alias,property:'size' as const,value:'18'},{target_id:scope[0].alias,property:'bg' as const,value:'#f1f2f3'}]
 const next=applyEdits(p,stamp(p),scope,['size','bg'],text,edits)!
 assert.equal(next.web!.pages[0].sections[0].pattern?.style?.size,18)
 assert.deepEqual(next.screens,p.screens)
 assert.doesNotThrow(()=>readProject(JSON.parse(JSON.stringify(next))))
 assert.equal(validEdits([{target_id:scope[0].alias,property:'x',value:'12'}],scope,['x'],'가로 12px'),false)
})
test('복사본 수정은 프로젝트 번호와 이력을 분리하고 원본 데이터와 기록을 유지한다',()=>{
 const p=make(),before=structuredClone(p),copy=copyEdited(p)
 assert.notEqual(copy.id,p.id);assert.deepEqual(copy.history,[])
 copy.screens[0].elements[0].label='복사본에서만 수정'
 copy.plan.features.push('새 기능')
 assert.deepEqual(p,before)
})
test('속성 잠금은 직접 편집·그룹 이동·교체·스타일·삭제에서 유지되고 사용자만 해제한다',()=>{
 let p=make(),owner=p.screens[0].id,el=p.screens[0].elements.find(e=>!e.locked)!
 el.style={x:11,y:7,size:18,color:'#123456',pad:12,font:'Arial'}
 const lock=structuredClone(p),wanted=lock.screens[0].elements.find(e=>e.id===el.id)!
 wanted.locks={position:true,size:true,color:true,font:true,spacing:true,action:true,motion:true}
 p=guardProject(p,lock,true).project;el=p.screens[0].elements.find(e=>e.id===el.id)!
 const changed=structuredClone(p),edit=changed.screens[0].elements.find(e=>e.id===el.id)!
 edit.style={x:50,size:40,color:'#ffffff',pad:50,font:'Georgia'};edit.type='modal';edit.action='cancel';edit.target='wrong';edit.locks={}
 const result=guardProject(p,changed)
 const kept=result.project.screens[0].elements.find(e=>e.id===el.id)!
 assert.equal(kept.style?.x,11);assert.equal(kept.style?.size,18);assert.equal(kept.style?.color,'#123456');assert.equal(kept.style?.font,'Arial');assert.equal(kept.style?.pad,12)
 assert.equal(kept.type,el.type);assert.equal(kept.action,el.action);assert.equal(kept.target,el.target);assert.deepEqual(kept.locks,el.locks)
 assert.ok(result.blocked.length>0)
 changed.screens[0].elements=changed.screens[0].elements.filter(e=>e.id!==el.id)
 assert.ok(guardProject(p,changed).project.screens[0].elements.some(e=>e.id===el.id))
 const unlock=structuredClone(p);unlock.screens[0].elements.find(e=>e.id===el.id)!.locks={}
 const unlocked=guardProject(p,unlock,true).project
 const manual=structuredClone(unlocked);manual.screens[0].elements.find(e=>e.id===el.id)!.style={x:44}
 assert.equal(guardProject(unlocked,manual).project.screens[0].elements.find(e=>e.id===el.id)?.style?.x,44)
 assert.ok(targets(p,'app',owner).find(t=>t.id===el.id)?.allowed.length===0)
 assert.doesNotThrow(()=>readProject(JSON.parse(JSON.stringify(p))))
})
test('잠금은 상속된 전체 스타일과 웹 연결·삭제에도 적용하고 백업에서 유지한다',()=>{
 let p=buildComposition(startDesign(makeProject('도자기 작업 기록'),'both'),{design:localComposition('도자기 작업 기록','both'),index:0,origin:'local'})
 const next=structuredClone(p),section=next.web!.pages[0].sections[0]
 section.pattern!.locks={color:true,font:true,spacing:true,action:true}
 p=guardProject(p,next,true).project
 const changed=structuredClone(p);changed.design.accent='#abcdef';changed.design.font='Georgia'
 changed.web!.pages[0].sections[0].target=changed.web!.pages[1].id
 const guarded=guardProject(p,changed).project,el=guarded.web!.pages[0].sections[0].pattern!
 assert.equal(elementProject(guarded,el).design.accent,p.design.accent)
 assert.equal(elementProject(guarded,el).design.font,p.design.font)
 assert.equal(guarded.web!.pages[0].sections[0].target,p.web!.pages[0].sections[0].target)
 assert.doesNotThrow(()=>readProject(JSON.parse(JSON.stringify(guarded))))
 changed.web!.pages.shift()
 assert.ok(guardProject(p,changed).project.web!.pages.some(x=>x.id===p.web!.pages[0].id))
 const whole=structuredClone(p);whole.web!.pages[0].sections[0].locked=true
 const wholeLocked=guardProject(p,whole,true).project
 assert.equal(wholeLocked.web!.pages[0].sections[0].frozen?.design.accent,p.design.accent)
 const theme=structuredClone(wholeLocked);theme.design.accent='#fedcba'
 assert.equal(guardProject(wholeLocked,theme).project.web!.pages[0].sections[0].frozen?.design.accent,p.design.accent)
 assert.doesNotThrow(()=>readProject(JSON.parse(JSON.stringify(wholeLocked))))
})
test('여러 화면의 변경을 임시 번호로 분리하고 보류 화면·권한과 늦은 응답을 검사한다',()=>{
 const p=make(),home=p.screens[0]
 p.screens.push({id:'extra',name:'보류',roles:['a'],elements:[{id:'extra-field',type:'field',label:'보류 입력',action:'none'}]})
 p.screens.push({id:'admin-only',name:'관리자',roles:['admin'],elements:[]})
 const relation=relatedOwners(p,'app',home.id)
 assert.equal(relation.find(r=>r.id==='admin-only')?.permitted,false)
 const scope=scopedTargets(p,'app',p.screens.slice(0,2).map(s=>s.id)).filter(t=>!t.locked).slice(0,4)
 assert.equal(new Set(scope.map(t=>t.alias)).size,scope.length)
 const text='글자 18px',edits=scope.map(t=>({target_id:t.alias,property:'size' as const,value:'18'}))
 const next=applyEdits(p,stamp(p),scope,['size'],text,edits)!
 assert.ok(next);assert.deepEqual(next.screens.at(-2),p.screens.at(-2))
 const switched={...p,device:p.device==='iOS'?'Android':'iOS'}
 assert.equal(applyEdits(switched,stamp(p),scope,['size'],text,edits),undefined)
})
test('새 AI 속성은 요청한 정확한 값만 허용하며 잠금과 유효하지 않은 동작 연결은 거절한다',()=>{
 const p=make(),owner=p.screens[0].id,scope=targets(p,'app',owner).filter(t=>!t.locked).slice(0,1)
 const text='글꼴 Arial, 여백 16px, 모서리 12px, 애니메이션 없음'
 const edits=[{target_id:scope[0].alias,property:'font' as const,value:'Arial'},{target_id:scope[0].alias,property:'pad' as const,value:'16'},{target_id:scope[0].alias,property:'radius' as const,value:'12'},{target_id:scope[0].alias,property:'motion' as const,value:'없음'}]
 const next=applyEdits(p,stamp(p),scope,['font','pad','radius','motion'],text,edits)!
 assert.ok(next);assert.equal(next.screens[0].elements.find(e=>e.id===scope[0].id)?.style?.font,'Arial')
 assert.equal(validEdits([{...edits[0],value:'Georgia'}],scope,['font'],text),false)
 assert.equal(validEdits([{...edits[1],value:'120'}],scope,['pad'],'여백 120px'),false)
 const target=p.screens[0].elements.find(e=>e.id===scope[0].id)!;target.locks={font:true}
 assert.equal(applyEdits(p,stamp(p),scope,['font'],text,[edits[0]]),undefined)
 const button=p.screens[0].elements.find(e=>e.type==='button')!
 if(button){const scope=targets(p,'app',owner).filter(t=>t.id===button.id);button.target='missing';assert.equal(applyEdits(p,stamp(p),scope,['action'],'동작 navigate',[{target_id:scope[0].alias,property:'action',value:'navigate'}]),undefined)}
})
test('iOS·Android 배치 예외는 독립적이고 공통 문구·동작과 백업·잠금을 유지한다',()=>{
 const p=make(),el=p.screens[0].elements.find(e=>!e.locked)!
 el.style={x:2,y:3,width:90,pad:10};p.device='iOS';p.layoutScope='device'
 const edited=writeElement(el,{...el,style:{...el.style,x:25,pad:20}},'iOS',true)
 assert.equal(edited.style?.x,2)
 assert.equal(deviceElement(edited,'iOS').style?.x,25)
 assert.equal(deviceElement(edited,'Android').style?.x,2)
 assert.equal(deviceElement(edited,'Android').style?.pad,10)
 assert.equal(edited.action,el.action)
 p.screens[0].elements=p.screens[0].elements.map(e=>e.id===el.id?edited:e)
 const scope=targets(p,'app',p.screens[0].id).filter(t=>t.id===el.id)
 const next=applyEdits(p,stamp(p),scope,['x'],'가로 35px',[{target_id:scope[0].alias,property:'x',value:'35'}])!
 const changed=next.screens[0].elements.find(e=>e.id===el.id)!
 assert.equal(deviceElement(changed,'iOS').style?.x,35);assert.equal(deviceElement(changed,'Android').style?.x,2)
 assert.doesNotThrow(()=>readProject(JSON.parse(JSON.stringify(next))))
 const locked=structuredClone(p);locked.screens[0].elements.find(e=>e.id===el.id)!.locks={position:true}
 const protectedProject=guardProject(p,locked,true).project
 const attempted=structuredClone(protectedProject);attempted.screens[0].elements.find(e=>e.id===el.id)!.platformStyle={iOS:{x:90}}
 assert.equal(deviceElement(guardProject(protectedProject,attempted).project.screens[0].elements.find(e=>e.id===el.id)!,'iOS').style?.x,25)
})
test('일관성 수정은 동등한 역할·동작의 다수 값만 제안하고 잠금과 의도한 차이는 보존한다',()=>{
 const p=make(),screen=p.screens[0]
 screen.elements=Array.from({length:5},(_,i)=>({id:'same-'+i,type:'button',label:'신청 '+i,action:'request' as const,style:{font:i<3?'Arial':'Georgia'}}))
 screen.elements[3].locks={font:true}
 const rows=consistency(p)
 assert.equal(rows.length,2);assert.equal(rows[0].expected,'Arial');assert.equal(rows[0].blocked,true)
 p.styleExceptions={[rows[1].id]:'경고 단계에서 의도한 글꼴'}
 assert.equal(fixConsistency(p,rows.map(r=>r.id)).screens[0].elements[4].style?.font,'Georgia')
 delete p.styleExceptions
 const changed=fixConsistency(p,rows.map(r=>r.id))
 assert.equal(changed.screens[0].elements[4].style?.font,'Arial')
 assert.equal(changed.screens[0].elements[3].style?.font,'Georgia')
 assert.deepEqual(p.screens[0].elements.map(e=>e.style?.font),['Arial','Arial','Arial','Georgia','Georgia'])
})
test('그룹 복제는 상대 좌표·잠금·연결을 보존하고 번호와 그룹을 분리한다',()=>{
 const p=make(),source=p.screens[0].elements.filter(e=>!e.locked).slice(0,2)
 source.forEach((e,i)=>{e.group='original-group';e.style={x:i*12,y:i*20}})
 let n=0
 const copied=duplicateSelection(source,source.map(e=>e.id),()=>String(++n)),next=copied.slice(source.length)
 assert.equal(next.length,2);assert.notEqual(next[0].group,'original-group');assert.equal(next[0].group,next[1].group)
 assert.equal(next[1].style!.x!-next[0].style!.x!,12)
 assert.equal(next[1].style!.y!-next[0].style!.y!,20)
 assert.equal(next[0].action,source[0].action);assert.equal(next[0].target,source[0].target)
 assert.equal(new Set(copied.map(e=>e.id)).size,4)
 next[0].style!.x=100;assert.equal(source[0].style!.x,0)
})
