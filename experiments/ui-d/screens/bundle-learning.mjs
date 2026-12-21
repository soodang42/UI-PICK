import {createHash} from 'node:crypto'
import {readFileSync,writeFileSync,existsSync,copyFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
import {join} from 'node:path'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const dir='learning-kit',parts='learning-work',read=s=>JSON.parse(readFileSync(s,'utf8')),hash=s=>createHash('sha256').update(s).digest('hex')
const {apps,screens}=read('manifest.json'),scenes=read(parts+'/scene-map.json'),story=read('story-report.json'),screenMap=new Map(),duplicates=new Map(),redirect=new Map(),rawEdges=[],labels={},visualKeys=new Map()
const write=(name,x)=>writeFileSync(join(dir,name),JSON.stringify(x,null,2)+'\n')
const lines=(name,ls)=>writeFileSync(join(dir,name),ls.map(x=>JSON.stringify(x)).join('\n')+'\n')
const split=a=>['circle','ward','boulder','dye','garage','stage','tide','stadium'].includes(a)?'test':['sign','film','campus','scanner','laundry','post','rally'].includes(a)?'validation':'train'
const collect=(row)=>{
 const img=readFileSync(join(dir,row.image))
 assert.equal(hash(img),row.sha256)
 const s=scenes[row.situation]
 const key=hash(JSON.stringify([row.design,row.items.map(it=>[it.role,it.rect,it.text,it.state,it.disabled,it.fg,it.bg,it.font,it.icon])]))
 let known=(row.source==='interaction'||row.source==='navigation')&&row.situation==='home'?labels[row.design+'/home']:duplicates.get(row.id)||visualKeys.get(key)
 if(known){
 if(row.source==='navigation'&&row.items.some(i=>i.actionable!==undefined))screenMap.get(known).items=row.items
 redirect.set(row.id,known);if(row.source==='catalog')labels[row.design+'/'+row.situation]=known;return}
 const shared=row.family==='navigation'||s&&s.section!=='base'
 const common=shared||['intro','splash','my','login','signup','privacy','settings','clear','edit','logout'].includes(row.situation)
 row.split=common?'shared':split(row.app)
 row.category=s?s.group:row.family==='navigation'?'검색과 하단 탭':'앱별 사용 흐름'
 row.title=s?s.label:({inAppSearch:'앱 안에서 검색 열기',inAppResults:'입력한 검색어로 찾기',inAppTarget:'선택한 검색 결과',weatherPicker:'건조 시간 찾기',forecastDay:'날짜별 예보'})[row.situation]||row.label||row.action?.replace(/\s+/g,' ').slice(0,54)||'앱 동작'

 if(row.source==='catalog')labels[row.design+'/'+row.situation]=row.id
 duplicates.set(row.id,row.id);visualKeys.set(key,row.id)
 screenMap.set(row.id,row)
}
let raw=0
for(const prefix of ['catalog','flow','nav']){
 for(const a of apps){
 const part=read(parts+'/'+prefix+'-'+a.key+'.json')
 if(prefix==='catalog')assert.ok(a.variants.every(v=>part.frames.filter(f=>f.design===v&&f.family==='base').length===Object.values(scenes).filter(s=>s.section==='base').length),'catalog incomplete '+a.key)
 for(const row of part.frames){collect(row);raw++}
 rawEdges.push(...part.edges)
 }
}
const rows=[...screenMap.values()],edges=[],unique=new Set()
for(const e of rawEdges){
 const from=redirect.get(e.from)||e.from,to=redirect.get(e.to)||e.to
 assert(screenMap.has(from)&&screenMap.has(to))
 const sig=[from,to,e.event,e.control].join('|')
 if(from!==to&&!unique.has(sig)){edges.push({...e,from,to});unique.add(sig)}
}
const libraryActions=read(parts+'/scene-actions.json')
assert.equal(libraryActions.issues.length,0)
assert.equal(libraryActions.pages.length,Object.values(scenes).filter(s=>s.section!=='base').length)
const common=libraryActions.links.map(e=>({...e,fromFrame:labels[e.design+'/'+e.from]||null,targetExample:labels[e.design+'/'+e.to]||null}))
for(const id of Object.keys(scenes)){
 const count=Object.keys(labels).filter(x=>x.endsWith('/'+id)).length
 assert.equal(count,scenes[id].section==='base'?screens.length:3,'missing '+id)
}
const tally=key=>Object.fromEntries([...new Set(rows.map(x=>x[key]))].map(k=>[k,rows.filter(r=>r[key]===k).length]))
assert(!story.issues.length&&story.tested.length===Object.keys(scenes).length*6)
const navigation=screens.map(spec=>{
 const entry=screenMap.get(labels[spec.id+'/home'])
 const route=read(parts+'/nav-'+entry.app+'.json'),v='ABC'.indexOf(entry.variant)
 const observations=route.frames.filter(x=>x.design===spec.id)
 const tags=observations[0].items.filter(i=>i.region==='tabs').map(i=>({key:i.action,label:i.text,bounds:i.visibleRect,state:i.state}))
 assert.ok(tags.length>=3&&tags.length<=5&&tags.every(t=>t.bounds),spec.id)
 const chain=route.edges.filter(e=>e.from.startsWith(spec.id+'-'))
 const steps=chain.map(e=>({from:redirect.get(e.from)||e.from,to:redirect.get(e.to)||e.to,event:e.event,control:e.control})).filter(s=>s.from!==s.to)
 assert.ok(steps.length,'empty journey '+spec.id)
 for(let i=0;i<steps.length;i++){
  const step=steps[i]
  assert.equal(step.from,i?steps[i-1].to:entry.id)
  assert.equal(screenMap.get(step.to)?.design,spec.id)
 }
 const find=observations.find(x=>x.situation==='inAppSearch')
 const field=find?.items.find(i=>i.role==='input'&&i.actionable)
 return {design:spec.id,app:entry.app,entry:entry.id,variant:entry.variant,split:entry.split,dock:route.layout[v].style,query:find?.layout?.query??null,mode:route.types[v],queryEntry:route.labels[v],input:route.words[v],searchBounds:field?.visibleRect??null,tabs:tags,steps}
})
lines('navigation.jsonl',navigation)
const summary={dockFamilies:new Set(navigation.map(n=>n.dock)).size,fieldFamilies:new Set(navigation.map(n=>n.query).filter(Boolean)).size,navigationRoutes:navigation.length,navigationSteps:navigation.reduce((n,x)=>n+x.steps.length,0),apps:apps.length,homes:screens.length,scenes:Object.keys(scenes).length,groups:new Set(Object.values(scenes).map(s=>s.section)).size,raw,merged:raw-rows.length,frames:rows.length,distinctFiles:new Set(rows.map(x=>x.sha256)).size,perSource:tally('source'),perSplit:tally('split'),flowEdges:edges.length,sharedActions:common.length,checkedFlows:story.routes.length,tests:story.tested.length,controls:rows.reduce((n,r)=>n+r.items.filter(i=>i.control).length,0),humanRatings:0}
write('summary.json',summary)
write('apps.json',apps.map(a=>({...a,split:split(a.key),designs:screens.filter(d=>d.appId===a.key)})))
write('scenes.json',scenes);lines('screens.jsonl',rows);lines('transitions.jsonl',edges);lines('scenario-actions.jsonl',common);lines('tested-routes.jsonl',story.routes)
const slim=rows.map(x=>[x.id,x.app,x.variant,x.title,x.category,x.situation,x.action?.slice(0,78),x.image,x.items.filter(i=>i.control&&i.actionable!==false).map(i=>[i.visibleRect||i.rect,i.text.slice(0,38)])])
const examples=common.filter(e=>e.fromFrame&&e.targetExample&&screenMap.has(e.targetExample)).map(e=>[e.fromFrame,e.targetExample,e.control+' · 기본 상태'])
const dataset={apps:apps.map(x=>[x.key,x.title,x.prompt]),states:scenes,rows:slim,edges:edges.map(e=>[e.from,e.to,e.control]).concat(examples),summary}
writeFileSync(dir+'/index-data.js','window.database='+JSON.stringify(dataset).replaceAll('<','\\u003c')+';\n')
copyFileSync('library-view.html',dir+'/index.html')
if(read('projection.json').summary.accepted!==screens.length)throw Error('홈 부분 변환본 갱신 필요')
copyFileSync('projection.json',dir+'/projection.json')
const notes=`# UI PICK · 앱 화면 자료

## 보는 법

압축을 전부 풀고 index.html을 Chrome에서 열면 앱, 상황, 시안을 골라 탐색할 수 있습니다. 인터넷과 API 키가 필요 없습니다. 휴대전화 390×844 화면을 Chrome에서 렌더링한 자료입니다. 실제 기기 촬영본이나 실제 서비스 이용자의 행동 로그가 아닙니다.

## 무엇이 들어 있나요

- 앱 ${summary.apps}개, 홈 ${summary.homes}안. 상황 ${summary.scenes}종에는 앱 시작·설정도 포함합니다. 화면 수를 앱이나 독립 디자인 수로 해석하지 마세요.
- 원본 관찰 ${raw}건에서 같은 시안의 재방문과 화면 요소가 같은 일부 중복을 합쳐 ${summary.frames}건을 수록했습니다. 비슷한 구도, 같은 화면의 다른 선택값, 같은 배경 이미지가 남아 있습니다. 육안으로 독립된 디자인의 개수를 보장하지 않습니다.
- apps.json은 앱별 요청과 기능 목록, 세 안의 주제와 스타일, 특징을 연결합니다. scenes.json은 바로 열 수 있는 화면 키와 상황 이름입니다. 앱마다 기본 상태와 검색·탭 첫 화면은 직접 수집하고, 공통 상황은 기능과 가까운 대표 앱 하나의 A/B/C로 수집했습니다.
- screens.jsonl의 각 줄에 한 화면, 상대 이미지 경로와 SHA-256, 앱 및 시안 ID, 관찰한 요소를 담았습니다. items.rect는 왼쪽과 위에서 잰 x, y, 너비, 높이 CSS 픽셀입니다. font는 글꼴, 크기, 굵기, 줄 높이, 자간, 정렬입니다. fg와 bg는 계산된 CSS 값입니다. 일부가 가려지거나 스크롤로 잘린 상자가 있을 수 있습니다. 폰트가 달라지거나 배경이 투명한 경우 실제 픽셀과 다를 수 있습니다. 전체 편집 트리 복원용 원본은 아닙니다.
- navigation.jsonl은 실제 홈의 하단 메뉴 이름과 좌표, 검색을 시작한 위치, 입력값, 탭 이동 전후 화면 ID를 기록합니다. mode가 linked면 검색 결과를 열었고 native면 앱 고유 검색창까지 따라가 입력했습니다. date는 날짜와 옷감으로 시간을 찾는 빨래 예보입니다. 같은 화면으로 돌아온 단계는 생략할 수 있습니다.
- transitions.jsonl은 브라우저에서 관찰한 조작과 전후 캡처 ID를 기록합니다. 검색은 실제 앱의 상태와 데이터에 연결됩니다. 전체 동작 중 확인한 경로만 포함합니다.
- scenario-actions.jsonl은 공통 상황 초기 화면의 버튼에서 관찰한 이동입니다. fromFrame은 시작 화면 ID이고 targetExample은 같은 시안의 목적지 기본 상태가 있을 때만 제공합니다. 이동 중 바뀐 값까지 같다는 뜻은 아닙니다. tested-routes.jsonl은 연속 조작으로 검증한 별도 경로입니다.
- source=catalog는 직접 연 화면, interaction은 조작으로 수집한 상태입니다. 일부 화면에서 같은 제목이 반복될 수 있습니다. status나 label만 보고 고유 화면이라고 판단하지 마세요.

## 학습 사용 시 주의

projection.json은 Android 360×800 기준으로 홈과 첫 조작의 텍스트·단색 면·좌표를 추출한 부분 변환본입니다. 사진과 세부 도형, 표, 실제 동작, 세 번째 이후 화면은 생략했습니다. 원본 렌더링은 WebP 캡처에서 확인하세요. 구조 중복 검사 결과는 선호도 점수가 아닙니다.

수진의 시연용 합성 자료입니다. 결제, 소셜 계정, 채팅, QR, 기기 권한은 시뮬레이션입니다. 사람의 선택과 점수는 수집하지 않았고 humanRating은 null입니다. 성공한 버튼 조작은 좋은 미감이라는 정답이 아닙니다. 프로그램으로 지정한 split은 앱 주제를 분리하기 위한 초안입니다. 서로 다른 앱이 컴포넌트, 폰트, 이미지, 시나리오를 공유하므로 유사 화면을 더 점검하세요. 공통 장면은 shared로 분리했고 모델 평가 데이터와 섞지 않습니다. 모델 학습 전 이미지·폰트·로고 등 개별 자료의 출처와 허용 범위를 확인하고 부적합한 항목을 제외하세요. 외부 학습 서비스 업로드나 모델 재학습은 진행하지 않았습니다.
`
writeFileSync(dir+'/README.md',notes)
console.log(summary)
