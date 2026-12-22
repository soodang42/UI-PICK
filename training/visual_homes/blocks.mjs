// node training/visual_homes/blocks.mjs
// Input: local test-only demos, authored combinations and a frozen studio build.
// Output: .local/visual-home-corpus/blocks.json. No server, model calls or profiles.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {mkdir,readFile,writeFile,copyFile,constants} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {build} from 'esbuild'
import {chromium} from 'playwright'

const root=new URL('../../',import.meta.url)
const out=new URL('.local/visual-home-corpus/',root)
await mkdir(out,{recursive:true})
const original=new URL('blocks-source.html',out)
await copyFile(new URL('dist/index.html',root),original,constants.COPYFILE_EXCL)
  .catch(e=>{if(e.code!=='EEXIST')throw e})
// The workspace renderer can move ahead of dist. Match the studio UI and
// component fixture to the same source revision, writing only under .local.
const template=await readFile(original,'utf8')
const snapshot=new URL('blocks-studio.html',out)
const ui=await build({absWorkingDir:fileURLToPath(root),entryPoints:['src/main.tsx'],
  bundle:true,jsx:'automatic',minify:true,write:false,outfile:'blocks-ui.js',format:'iife',
  target:'chrome114',define:{'process.env.NODE_ENV':'"production"'},
  loader:{'.webp':'dataurl','.woff2':'dataurl'}})
const css=ui.outputFiles.find(f=>f.path.endsWith('.css')).text
const main=ui.outputFiles.find(f=>f.path.endsWith('.js')).text
const studio=template.slice(0,template.indexOf('<style>'))+'<style>'+css+
  '</style></head><body><div id="root"></div><script id="app-renderer" type="application/json">{}</script><script>'+
  main.replace(/<\/script/gi,'<\\/script')+'</script></body></html>'
await writeFile(snapshot,studio)
const hash=s=>createHash('sha256').update(s).digest('hex')
const digest=hash(studio)
const {apps,screens}=JSON.parse(await readFile(new URL('experiments/ui-d/screens/manifest.json',root),'utf8'))
assert.equal(apps.length,63)
assert.ok(screens.every(s=>s.status==='test-only'))
const prompts=apps.map(a=>a.prompt).concat([
  '친구 두 명과 캠 스터디를 하는 앱. 카메라와 45분 타이머, 초대, 과목 선택, 할 일 목록을 넣고 싶어.',
  '여섯 명이 공부하는 화상 스터디. 출석과 대화, 초대, 참여자, 타이머와 학습 통계.',
  '혼자 공부하는 책상에 웹캠을 켜고 타이머로 90분씩 집중하고 일주일 공부 시간과 달성률을 보고 싶어.',
  '다섯 명 합주 팀이 영상 통화 중 다음 연주곡을 투표하고 참여자들에게 일정을 공유하는 앱.',
  '독서 모임에서 함께 읽을 책을 투표하고 진도를 표시해요. 모임원끼리 댓글을 남기고 싶어.',
  '포토카드 교환 모임에서 멤버 인기 투표와 사진 등록, 채팅, 수량 카운터를 사용하고 싶어.',
  '도예 공방에서 시편별 유약 사진을 찍고 횟수와 온도 변화를 기록해요. 그래프 중심의 데이터 대시보드.',
  '배달 메뉴를 검색해 수량을 정하고 장바구니를 비교해요. 배달 위치 지도와 주문 내역도 확인하고 싶어.',
  '바다 유리 발견 장소의 위치를 지도에서 확인하고 사진과 개수, 색상 선택, 투표로 분류해요.',
  '식물 사진을 모아보는 갤러리, 성장 추이, 물 주기 체크리스트, 날짜, 메모와 달성률이 필요해.',
  '매일 미션을 수행해 레벨을 올리는 앱. 진행률과 순위, 세부 그래프와 미션별 달성 횟수를 보고 싶어.',
  '피아노 연습용 15분 타이머와 음원 재생, 횟수 표시, 통계와 일지를 한눈에 보여줘.',
  '운동 루틴별 횟수, 체크리스트, 반복 주기와 달성률, 주간 그래프로 이루어진 미니멀한 앱.',
  '원격 회의에 참여하는 네 명의 카메라, 초대 링크, 채팅, 설문, 안건 요약을 보여줘.',
  '지역 공예 수업 예약 앱. 지도와 일정, 공방 이름 검색, 인기순 카드와 즐겨찾기 목록을 부탁해.'
])
const widths=[306,340,375,390,415]
const options={offline:true,serviceWorkers:'block',viewport:{width:1450,height:1020},
  reducedMotion:'reduce',locale:'ko-KR',timezoneId:'Asia/Seoul',deviceScaleFactor:1}
const errors=[]
async function fresh(browser,url){
  const page=await browser.newPage(options)
  page.setDefaultTimeout(9000)
  page.on('pageerror',e=>errors.push(e.message.slice(0,100)))
  await page.route('**/*',r=>{
    if(r.request().isNavigationRequest()&&r.request().url()===url.href)return r.continue()
    errors.push('blocked '+r.request().resourceType()+' request')
    return r.abort()
  })
  await page.clock.setFixedTime(new Date('2026-06-17T09:41:00+09:00'))
  await page.goto(url.href)
  return page
}

// Save just the local draft and reference dimensions from a disposable, clean
// browser. The same group is reused across variants, subpages and widths.
async function generate(browser){
  const cache=new URL('blocks-drafts.json',out)
  const key=hash(digest+JSON.stringify(prompts))
  const old=await readFile(cache,'utf8').catch(e=>{if(e.code!=='ENOENT')throw e})
  if(old&&JSON.parse(old).key===key)return JSON.parse(old).drafts
  const drafts=[]
  const page=await fresh(browser,snapshot)
  await page.addStyleTag({content:'.cg-grid .cg-phone{zoom:1!important}'})
  for(const [i,prompt] of prompts.entries()){
    await page.getByLabel('서비스 아이디어',{exact:true}).fill(prompt)
    await page.getByText('기기에서 시안 비교',{exact:true}).click()
    const gallery=page.locator('.cg-grid .ph-frame')
    await gallery.nth(2).waitFor()
    const reference=await gallery.evaluateAll(async frames=>{
      await document.fonts.ready
      await Promise.all(frames.flatMap(f=>Array.from(f.querySelectorAll('img'),im=>im.decode())))
      return frames.map(frame=>Array.from(frame.querySelectorAll('.ph-scroll > .ph-el'),el=>({
        kind:el.querySelector('.co-block')?.dataset.kind,height:el.getBoundingClientRect().height,
        blockWidth:el.getBoundingClientRect().width
      })))
    })
    await page.locator('.cg-grid .cg-buttons .btn.primary').first().click()
    await page.locator('.editor .ph-frame').first().waitFor()
    const design=await page.evaluate(idea=>{
      const project=JSON.parse(localStorage.getItem('uipick.v1.projects')||'[]').find(p=>p.idea===idea)
      if(project?.composed?.origin!=='local')throw Error('Expected a local draft')
      return project.composed.design
    },prompt)
    assert.equal(design.variants.length,3)
    drafts.push({group:String(i),design,reference})
    await page.getByRole('button',{name:'UI PICK 홈',exact:true}).click()
    if(i%10===9)console.log('drafts',i+1)
  }
  await page.close()
  assert.deepEqual(errors,[])
  await writeFile(cache,JSON.stringify({key,drafts}))
  return drafts
}

// Extra combinations cover short and long rows and the editable hero. These
// authored pages are rendered separately and never alter the local drafts.
const samples=[
 ['공부방','스터디 날짜 정하기','수학 오답 정리','영어 단어 시험','국어 비문학 지문 복습','한국사 발표 자료 확인'],
 ['합주','다음 연습곡','느린 왈츠','저녁의 소나타','눈이 내리는 밤을 위한 소곡','해 질 녘의 작은 행진곡'],
 ['독서','함께 읽을 책','시집','단편 소설집','과학 분야 신간','여행 작가의 짧은 산문집'],
 ['공방','공방 수업','도예','목공','유리 공예','내 손으로 빚는 도자기 그릇'],
 ['배달','주문할 메뉴','유부초밥','두부 샐러드','치킨 덮밥','들기름을 곁들인 메밀국수'],
 ['바다 유리','조각의 색','비취','코발트 블루','햇살을 담은 호박색','반투명한 푸른빛 조각'],
 ['식물','이번 주 물 주기','화분 점검','몬스테라','페페로미아 물 주기','새 화분에 옮겨 심은 아레카야자']
]
function extras(group){
  const i=Number(group)-apps.length
  if(i<0)return []
  const [topic,title,...rows]=samples[[0,0,0,1,2,2,3,4,5,6,0,1,0,1,3][i]]
  return [0,1,2].map(v=>{
    const count=1+(i*3+v)%4
    const pick=k=>rows.slice(0,k)
    const block=(kind,label,items=[],look)=>({kind,label,items,span:'full',look})
    return [
      [block('hero',title,[rows.at(-1)],['print','bloom','contour'][(i+v)%3]),
       block('choice',topic+' 선택',pick(count)),block('button','선택한 항목 저장',[],['plain','orbit','bloom'][v])],
      [block('text',title),block('cards',topic+' 둘러보기',pick(count)),block('list','모아보기',pick(5-count))],
      [block('text',topic+' 모임'),block('vote',title,pick(5-count)),block('checklist','확인할 항목',pick(count))]
    ]
  })
}

const renderer=`
import {createRoot} from 'react-dom/client'
import {flushSync} from 'react-dom'
import {makeProject} from './src/data'
import {Phone} from './src/Phone'
import {buildComposition} from './src/composed/generate'
import {pattern} from './src/composed/schema'
const app=createRoot(document.getElementById('root'))
window.collect=async({group,design,prompt,widths,extra})=>{
  const base={...makeProject(prompt),surface:'app'}
  const specs=[]
  const phones=[]
  design.variants.forEach((variant,index)=>{
    const project=buildComposition(base,{design,index,origin:'local'})
    const pages=[...project.screens]
    for(const [k,blocks] of (extra[index]||[]).entries()){
      pages.push({id:'exercise-'+k,name:'연습',roles:['a'],elements:blocks.map((block,j)=>({
        id:'exercise-'+k+'-'+j,block,label:block.label,type:pattern[block.kind],action:'demo'
      }))})
    }
    pages.forEach((screen,page)=>{
      const blocks=screen.elements.map(e=>e.block)
      specs.push({variant,index,page,blocks,exercise:page>=project.screens.length})
      phones.push(<Phone p={project} screen={screen} mode="sample" key={group+'-'+index+'-'+page}/>)
    })
  })
  flushSync(()=>app.render(<>{phones}</>))
  await document.fonts.ready
  await Promise.all(Array.from(document.images,im=>im.decode()))
  const frames=[...document.querySelectorAll('#root > .ph-frame')]
  if(frames.length!==specs.length)throw Error('Missing screens for '+group)
  const rows=[]
  const px=s=>parseFloat(s)||0
  const round=n=>Math.round(n*100)/100
  for(const width of widths){
    document.documentElement.style.setProperty('--measure',width+'px')
    for(const [k,frame] of frames.entries()){
      const {variant:v,index:variant,page,blocks,exercise}=specs[k]
      const p=v.proportions
      const body=frame.querySelector(':scope > .ph-scroll')
      const s=getComputedStyle(body)
      const els=Array.from(body.querySelectorAll(':scope > .ph-el'))
      if(frame.clientWidth!==width||body.clientWidth!==width||els.length!==blocks.length)throw Error('Layout mismatch '+group)
      const gap=px(s.rowGap),inset=px(s.paddingLeft)
      const first=page===0?blocks.findIndex(b=>!['text','button'].includes(b.kind)):-1
      for(const [position,el] of els.entries()){
        const b=blocks[position],rect=el.getBoundingClientRect()
        const rendered=el.querySelector(':scope > .pn-content > .co-block')
        if(!rendered||rendered.dataset.kind!==b.kind||rect.height<=0||rect.width<=0)throw Error('Missing '+b.kind+' in '+group)
        const photo=Array.from(el.querySelectorAll('img')).some(im=>im.complete&&im.naturalWidth>0&&im.offsetWidth>0&&im.offsetHeight>0)
          ||Array.from(el.querySelectorAll('[data-plate]')).some(node=>getComputedStyle(node).backgroundImage.startsWith('url("data:image/'))
        rows.push({
          group,width,kind:b.kind,items:b.items.length,longest:Math.max(0,...b.items.map(s=>s.length)),
          label:b.label.length,nav:v.nav,height:round(rect.height),photo,first:position===first,
          peak:p.balance?.[0]??3,spread:p.balance?.[1]??5,power:p.balance?.[3]??116,
          title:position===0&&b.kind==='text',look:b.look||'',heading:p.head,media:p.media,
          button:p.button,weight:p.weight,body:p.body,font:v.font,round:v.round,center:!!p.center,
          position,variant,page,exercise,blockWidth:round(rect.width),gap,inset,span:b.span,
          total:b.items.reduce((n,t)=>n+t.length,0),parts:b.items.filter(t=>t.includes('|')).length
        })
      }
    }
  }
  return rows
}
`

async function fixture(){
  // Build only the measurement component, not the application. Use the frozen
  // distribution's complete stylesheet including the bundled Pretendard fonts.
  const built=await build({
    stdin:{contents:renderer,resolveDir:fileURLToPath(root),loader:'tsx'},
    bundle:true,jsx:'automatic',minify:true,write:false,outfile:'measure.js',format:'iife',
    target:'chrome114',define:{'process.env.NODE_ENV':'"production"'},
    loader:{'.webp':'dataurl','.woff2':'dataurl','.css':'empty'}
  })
  const js=built.outputFiles.find(f=>f.path.endsWith('.js')).text
  const url=new URL('blocks-fixture.html',out)
  const top=studio.slice(0,studio.indexOf('<script id="app-renderer"'))
  assert.ok(top.includes('<div id="root"></div>'))
  const css='#root{display:grid;grid-template-columns:repeat(3,max-content);align-items:start}'+
    '#root>.ph-frame{width:var(--measure,306px);height:760px;border:0;border-radius:0;box-shadow:none}'
  await writeFile(url,top+'<style>'+css+'</style><script>'+js.replace(/<\/script/gi,'<\\/script')+'</script></body></html>')
  return {url,fixtureHash:hash(js)}
}

function validate(rows,drafts){
  let compared=0,maxDelta=0
  const differences=[]
  const kinds={},byWidth={}
  for(const r of rows){
    const {group,width,variant,page,position,height,kind}=r
    assert.ok([r.heading,r.media,r.button,r.weight,height,r.label,r.items,r.longest,r.gap,r.inset].every(Number.isFinite))
    assert.ok(height>0&&r.blockWidth>0)
    kinds[kind]=(kinds[kind]||0)+1
    byWidth[width]=(byWidth[width]||0)+1
    if(width!==306||page!==0)continue
    const ref=drafts[Number(group)].reference[variant][position]
    assert.equal(kind,ref.kind)
    compared++
    const delta=Math.max(Math.abs(height-ref.height),Math.abs(r.blockWidth-ref.blockWidth))
    maxDelta=Math.max(maxDelta,delta)
    if(delta>.1)differences.push({group,variant,kind,position,ref,height,blockWidth:r.blockWidth})
  }
  assert.equal(compared,drafts.flatMap(d=>d.reference.flat()).length)
  assert.ok(new Set(Object.values(byWidth)).size===1)
  const expected='text hero button camera timer invite people photo field search list cards checklist stats chart counter progress calendar chat audio map choice vote'
  for(const kind of expected.split(' '))assert.ok(kinds[kind],kind)
  const span=k=>[Math.min(...rows.map(r=>r[k])),Math.max(...rows.map(r=>r[k]))]
  return {compared,maxDelta,differences,byWidth,kinds,heights:span('height'),gaps:span('gap'),insets:span('inset'),
    photos:rows.filter(r=>r.photo).length,home:rows.filter(r=>!r.page).length}
}


const browser=await chromium.launch({channel:'chrome',headless:true})
try{
  const drafts=await generate(browser)
  console.log('Generated groups',drafts.length)
  const {url,fixtureHash}=await fixture()
  const page=await fresh(browser,url)
  const rows=[]
  for(const {group,design} of drafts){
    rows.push(...await page.evaluate(data=>window.collect(data),{
      group,design,prompt:prompts[Number(group)],widths,extra:extras(group)
    }))
  }
  await page.close()
  assert.deepEqual(errors,[])
  const summary=validate(rows,drafts)
  await writeFile(new URL('blocks-check.json',out),JSON.stringify({studioHash:digest,fixtureHash,...summary},null,2)+'\n')
  console.log({...summary,differences:summary.differences.length})
  assert.equal(summary.differences.length,0,'Rendered home differs from the pinned studio. Check blocks-check.json.')
  await writeFile(new URL('blocks.json',out),JSON.stringify(rows)+'\n')
}finally{await browser.close()}
