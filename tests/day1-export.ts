import {strict as assert} from 'node:assert'
import {registerHooks} from 'node:module'
import test from 'node:test'
import {sourceFields} from '../src/intake/model'

registerHooks({load(url,context,next){
  return /\.(webp|css)$/.test(url)?{shortCircuit:true,format:'module',source:'export default ""'}:next(url,context)
}})
const {makeProject}=await import('../src/data')
const {startDesign,readBackup}=await import('../src/project/model')
const {makePrompt,serializePrompt}=await import('../src/export/prompt')
const {forSharing,projectJSON,typedBrief}=await import('../src/export/privacy')
const files=[
  {name:'internal-555.txt',text:'프로젝트 이름: 비공개초안\n- confidential-A22\n- confidential-B33'},
  {name:'release.md',text:'- 검토한 공개자료'},
]
const input=sourceFields('팀이 직접 작성한 내용',files)
const base={...makeProject(input.idea),...input}

test('앱·웹·동시 제작에서 선택한 환경에 필요한 내용만 전달',()=>{
  for(const surface of ['app','web','both'] as const){
    const p=startDesign({...base,targets:['iOS','Android']},surface)
    const prompt=makePrompt(p,surface==='web'?'React':'Flutter','','Codex')
    for(const markdown of [false,true]){
      const text=serializePrompt(prompt,markdown)
      assert.equal(text.includes('iOS와 Android 앱을 모두 구현하세요.'),surface!=='web')
      assert.equal(text.includes('반응형 웹 레이아웃'),surface!=='app')
      assert.equal(text.includes('웹 페이지와 섹션'),surface!=='app')
      if(surface==='web')assert.doesNotMatch(text,/App Store|iOS|Android|Google Play|앱 화면|출시 전 예비 점검/)
      if(surface!=='app'){
        for(const layout of Object.values(p.web!.layouts))assert(text.includes(layout.width+'px'))
        for(const page of p.web!.pages)assert(text.includes(page.id))
      }
    }
  }
})

test('첨부 원문과 파생 내용은 문서·마크다운·JSON에서 함께 제외되고 선택한 자료만 복원',()=>{
  for(const surface of ['app','web','both'] as const){
    const p=startDesign({...base,history:['추가한 원문 파일 internal-555.txt']},surface)
    const before=JSON.stringify(p)
    const share=forSharing(p,true,new Set([1]))
    const prompt=makePrompt(share,'React','','Codex')
    const backup=projectJSON(share)
    for(const doc of [backup,serializePrompt(prompt,true),serializePrompt(prompt,false)]){
      assert.doesNotMatch(doc,/internal-555|비공개초안|confidential-/)
      assert.match(doc,/검토한 공개자료/)
      assert.match(doc,/팀이 직접 작성한 내용/)
    }
    const saved=readBackup(backup)
    assert.deepEqual(saved.attachments,[files[1]])
    assert.equal(saved.surface,surface)
    assert.equal(saved.web?.selectedPage,p.web?.selectedPage)
    assert.equal(JSON.stringify(p),before)
  }
})

test('원문 없는 공유본과 원문을 모두 선택한 전체 백업은 분리된다',()=>{
  const p=startDesign(base,'both')
  const backup=projectJSON(forSharing(p,true,new Set([0,1])))
  assert.equal(JSON.parse(backup).version,2)
  assert.deepEqual(JSON.parse(backup).project,JSON.parse(JSON.stringify(p)))
  const restored=readBackup(backup)
  assert.deepEqual(restored.graph,p.graph)
  assert.deepEqual(restored.web,p.web)
  const redacted=projectJSON(forSharing(p,false,new Set()))
  assert.doesNotMatch(redacted,/작성한 내용|비공개초안|internal-555|confidential-A22|release.md|공개자료/)
  assert.equal(readBackup(redacted).idea,'')
})

test('파일만으로 시작한 프로젝트와 이전 저장본은 직접 입력란에 첨부 본문을 복제하지 않는다',()=>{
  const input=sourceFields('',files)
  const p=startDesign({...makeProject(input.idea),...input},'web')
  const old={...p,typedIdea:undefined}
  assert.equal(typedBrief(old),'')
  const saved=forSharing(old,true,new Set())
  assert.doesNotMatch(projectJSON(saved),/비공개초안|internal-555|confidential-|release.md|공개자료/)
  assert.equal(typedBrief({...base,typedIdea:undefined}),'팀이 직접 작성한 내용')
})
