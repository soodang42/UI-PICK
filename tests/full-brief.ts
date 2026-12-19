import assert from 'node:assert/strict'
import test from 'node:test'
import {registerHooks} from 'node:module'

registerHooks({load(url,context,next){return /\.(webp|css)$/.test(url)?{shortCircuit:true,format:'module',source:'export default ""'}:next(url,context)}})
const {makeProject}=await import('../src/data')
const {designBrief,sourceFields,originalText}=await import('../src/intake/model')
const {nameIdeas}=await import('../src/intake/names')
const {parseAvatar}=await import('../src/character/model')
const {localPlan,item}=await import('../src/planning/model')
const {classify}=await import('../src/planning/profiles')
const {recommendationContext}=await import('../src/recommendation/model')
const {validComparisons}=await import('../src/recommendation/schema')
const text='연구 설명 🪶\n'+'자세한 사항입니다. '.repeat(1500)+'\n철새 울음소리를 관찰해. 캐릭터는 펭귄으로 그려줘'

test('planning forwards the complete brief once, then includes confirmed answers and style',()=>{
 const p=makeProject(text)
 const plan=localPlan(p)
 const answer='색상은 '+ '파랑 '.repeat(3000)+'대신 청록'
 const items=[...plan.items,item('preference',answer,'answer'),item('screen','제안 중','ai','pending')]
 assert.equal(designBrief(p,items,'곡선'),[text,answer,'곡선'].join('\n'))
 assert.equal(classify(plan).selected,'observation')
 assert.equal(parseAvatar(text).kind,'penguin')
 assert.equal(nameIdeas(text+'\n퀘스트로 성장')[0],'하루퀘스트')
})

test('file contents remain intact locally and stay out of the default AI draft',()=>{
 const file={name:'notes.md',text:'비공개 단서\n'+text}
 for(const input of ['',text]){
  const fields=sourceFields(input,[file])
  const p={...makeProject(fields.idea),...fields}
  assert.equal(originalText(p),input)
  assert.equal(p.attachments?.[0].text,file.text)
  const answer=item('feature','두 기록을 겹쳐 비교','answer')
  const items=[...localPlan(p).items,answer,item('feature','비공개 단서','ai')]
  assert.equal(designBrief(p,items),[input,answer.text].filter(Boolean).join('\n'))
 }
})

test('long revision feedback survives validation and reaches the next recommendation',()=>{
 const data={home:{screen:'home',selected:'a',keep:[],trials:[],order:[],sources:[],
  feedback:[{id:'reason',category:'layout',text}]}}
 const comparisons=JSON.parse(JSON.stringify(data))
 assert.ok(validComparisons(comparisons))
 assert.ok(recommendationContext({...makeProject('기록'),comparisons},'home').endsWith(text))
 comparisons.home.feedback[0].text=123 as unknown as string
 assert.equal(validComparisons(comparisons),false)
})
