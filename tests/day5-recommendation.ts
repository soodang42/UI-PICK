import test from 'node:test'
import assert from 'node:assert/strict'
import {registerHooks} from 'node:module'
registerHooks({load(url,context,next){return /\.(webp|css)$/.test(url)?{shortCircuit:true,format:'module',source:'export default ""'}:next(url,context)}})
const {makeProject,validProject}=await import('../src/data')
const {startDesign,readBackup}=await import('../src/project/model')
const {makeOptions}=await import('../src/brief/compose')
const {interpret,requestedKeep,preserve,refine,issues,mix,rankDrafts,rankPatterns,recipe,reuse,occlusion,structuralKey,validRecipe,evidenceFor}=await import('../src/recommendation/model')
const {makePrompt,serializePrompt}=await import('../src/export/prompt')
const {forSharing}=await import('../src/export/privacy')
const {catalog}=await import('../src/Picker')
import type {Draft,Evidence,Feedback} from '../src/recommendation/model'
import type {Project,El} from '../src/types'
const base=()=>{
 const p=startDesign(makeProject('빙하 관측 기록에 사진과 두께를 모아 비교하는 앱'),'both')
 p.screens=[{id:'home',name:'관측',roles:['a'],elements:[
  {id:'title',type:'title',label:'우리 관측소',action:'none',locked:true},
  {id:'input',type:'field',label:'두께 입력',action:'none'},
  {id:'list',type:'list',label:'관측 기록',action:'demo'},
  {id:'go',type:'button',label:'결과 보기',action:'navigate',target:'result'},
 ]},{id:'result',name:'결과',roles:['a'],elements:[]}]
 p.selectedScreen='home';p.journey=['home','result'];return p
}
const feedback=(category:Feedback['category'],text:string,candidate?:string):Feedback=>({id:category,category,text,...(candidate?{candidate}:{})})
test('낯선 과제에서도 색상만 다른 중복 대신 서로 다른 순서와 같은 입력·동작을 가진 세 안을 만든다',()=>{
 const p=base(),before=structuredClone(p),screen=p.screens[0]
 const {options}=makeOptions(p,screen,'빙하 두께를 비교하고 관측 사진을 기록. 브랜드 색 유지',0)
 const signatures=options.map(o=>o.draft.elements.map(e=>e.id).join(','))
 assert.equal(new Set(signatures).size,3)
 for(const option of options){
  const next=preserve(p,option.project,screen.id,['color'])
  assert.deepEqual(next.rules,p.rules);assert.deepEqual(next.screens[1],p.screens[1])
  assert.deepEqual(next.screens[0].elements.find(e=>e.id==='title'),screen.elements[0])
  assert.equal(next.screens[0].elements.find(e=>e.id==='go')?.target,'result')
  assert.equal(next.screens[0].elements.find(e=>e.id==='input')?.label,'두께 입력')
  assert.equal(next.design.accent,p.design.accent)
 }
 assert.deepEqual(p,before)
})
test('다섯 가지 피드백을 해석하고 유지 요청을 우선하며 피드백 해제 시 원래 후보로 돌아간다',()=>{
 const p=base(),before=structuredClone(p),sid='home'
 assert.deepEqual(interpret('배치를 아래로, 정보량과 강조를 조정. 색 취향과 복구 제약'),['layout','density','emphasis','taste','constraints'])
 assert.deepEqual(interpret('그냥 이상해'),[])
 assert.deepEqual(requestedKeep('색은 유지하고 글꼴은 그대로'),['color','font'])
 const changed=refine(p,p,sid,[feedback('density','정보가 빽빽해서 여백 넉넉하게'),feedback('taste','분홍색으로 둥글게')],['color','font'])
 assert.equal(changed.design.accent,p.design.accent)
 assert.equal(changed.screens[0].elements.find(e=>e.id==='input')?.style?.pad,18)
 assert.deepEqual(changed.screens[0].elements[0],p.screens[0].elements[0])
 assert.deepEqual(refine(p,p,sid,[],['color','font']),p)
 assert.deepEqual(p,before)
})
test('실행·거절·이전 선택은 해당 화면에서만 순위에 반영되고 관측하지 않은 점수를 만들지 않는다',()=>{
 const p=base(),drafts:Draft[]=['a','b','c'].map(id=>({id,name:id,reason:'규칙 추천',project:p}))
 const trials=[{id:'b',name:'b',events:['클릭 · 다음'],occlusion:0}]
 assert.equal(rankDrafts(drafts,[],trials)[0].id,'b')
 assert.equal(rankDrafts(drafts,[feedback('density','복잡해서 간결하게','b')],trials).at(-1)?.id,'b')
 assert.deepEqual(rankDrafts(drafts,[],[]).map(d=>d.id),['a','b','c'])
 const evidence:Evidence={screen:'home',selected:'b',feedback:[feedback('layout','아래로','modal')],keep:[],trials:[],sources:[],order:['b'],types:['list']}
 p.comparisons={home:evidence}
 const rows=catalog.filter(it=>['modal','list'].includes(it.id))
 assert.equal(rankPatterns(p,p.screens[0],rows)[0].id,'list')
 assert.deepEqual(rankPatterns(p,p.screens[1],rows).map(x=>x.id),rows.map(x=>x.id))
})
test('확정한 취향이 있어도 배치 유지 요청은 재추천의 전체 간격과 개별 여백보다 우선한다',()=>{
 const p=base()
 p.taste={color:p.design.accent,font:'Arial',radius:12,spacing:13,structure:'cards',motion:'없음',large:false}
 p.screens[0].elements[1].style={pad:9}
 const next=refine(p,p,'home',[feedback('density','정보가 복잡해서 간격 넉넉하게')],['layout'])
 assert.equal(next.taste?.spacing,13)
 assert.equal(next.screens[0].elements[1].style?.pad,9)
 assert.deepEqual(next.screens[0].elements.map(e=>e.id),p.screens[0].elements.map(e=>e.id))
})
test('조합은 출처별 스타일을 가져오고 잠금·문구·이동과 입력 옵션을 유지한다',()=>{
 const p=base(),a=structuredClone(p),b=structuredClone(p)
 a.screens[0].elements[1].style={radius:2}
 b.screens[0].elements[3].style={radius:25}
 b.screens[0].elements[3].label='다른 프로젝트의 문구'
 b.screens[0].elements[3].target='wrong'
 const drafts:Draft[]=[{id:'a',name:'a',reason:'',project:a},{id:'b',name:'b',reason:'',project:b}]
 const next=mix(p,'home',drafts,{input:'a',go:'b'},'a')
 assert.equal(next.screens[0].elements[1].style?.radius,2)
 assert.equal(next.screens[0].elements[3].style?.radius,25)
 assert.equal(next.screens[0].elements[3].target,'result')
 assert.equal(next.screens[0].elements[3].label,'결과 보기')
 assert.deepEqual(issues(p,next,'home'),[])
 assert.deepEqual(next.screens[0].elements[0],p.screens[0].elements[0])
 const saved=recipe(next,'home'),other=base();other.name='새 프로젝트';other.screens[0].elements[3].label='새 관측 결과'
 const reused=reuse(other,'home',saved)
 assert.equal(reused.screens[0].elements[3].label,'새 관측 결과')
 assert.equal(reused.screens[0].elements[3].style?.radius,25)
 assert.ok(!JSON.stringify(saved).includes('결과 보기'))
})
test('복구 불가·사라진 이동 대상·종류가 다른 공유 입력의 충돌은 적용을 막는다',()=>{
 const p=base();p.rules.reversible=false
 const next=structuredClone(p)
 next.screens[0].elements[3].target='missing'
 next.screens[0].elements[3].overlay={type:'snackbar'}
 assert.equal(issues(p,next,'home').length,2)
 const original=p.screens[0].elements[1]
 original.block={kind:'field',label:original.label,items:['필수값'],span:'full'}
 next.screens[0].elements[1].block={kind:'choice',label:original.label,items:['다른 값'],span:'half'}
 assert.ok(issues(p,next,'home').some(s=>s.includes('종류')))
 assert.ok(!rankPatterns(p,p.screens[0],catalog).some(it=>it.id==='snackbar'))
})
test('가림은 실제 사각형 교집합의 합집합으로 계산하며 겹친 창을 중복 집계하지 않는다',()=>{
 const frame={x:0,y:0,width:100,height:100}
 assert.equal(occlusion(frame,[{x:50,y:50,width:100,height:100}]),25)
 assert.equal(occlusion(frame,[{x:0,y:0,width:60,height:100},{x:40,y:0,width:60,height:100}]),100)
 assert.equal(occlusion(frame,[{x:110,y:0,width:50,height:50}]),0)
})
test('색만 다른 안은 같은 구조이며 잘못된 저장 조합과 상속된 화면 피드백은 적용하지 않는다',()=>{
 const p=base(),color=structuredClone(p)
 color.design.accent='#ee3344';color.screens[0].elements[1].style={color:'#112233'}
 assert.equal(structuralKey(color,'home'),structuralKey(p,'home'))
 color.screens[0].elements.reverse()
 assert.notEqual(structuralKey(color,'home'),structuralKey(p,'home'))
 const invalid={name:'잘못된 조합',elements:[{type:'button',action:'navigate',style:{size:Infinity}}]}
 assert.equal(validRecipe(invalid),false)
 assert.equal(reuse(p,'home',invalid as any),p)
 p.comparisons={}
 assert.equal(evidenceFor(p,'constructor'),undefined)
})
test('최종 선택만 지시서에 포함하며 백업과 원문 제외 공유를 검증한다',()=>{
 const p=base(),evidence:Evidence={screen:'home',selected:'chosen-2',feedback:[feedback('density','비공개 관측 메모')],keep:['color'],trials:[{id:'unselected-1',name:'미채택',events:['클릭'],occlusion:0}],sources:[{element:'go',candidate:'chosen-2'}],order:['unselected-1','chosen-2']}
 p.comparisons={home:evidence}
 const text=serializePrompt(makePrompt(p,'React','','Codex'),true)
 assert.ok(text.includes('chosen-2'));assert.ok(!text.includes('unselected-1'));assert.ok(!text.includes('비공개 관측 메모'))
 assert.ok(validProject(p));assert.deepEqual(readBackup(JSON.stringify({version:2,project:p})).comparisons,p.comparisons)
 assert.deepEqual(forSharing(p,false,new Set()).comparisons?.home.feedback,[])
 const broken=structuredClone(p) as Project;broken.comparisons!.home.trials=null as any
 assert.equal(validProject(broken),false)
})
