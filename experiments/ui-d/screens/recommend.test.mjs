import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {build} from 'esbuild'
import {chromium} from 'playwright'
import {searchApps,matchHomes,needsTopic} from './recommend.ts'

const manifest=JSON.parse(readFileSync(new URL('./manifest.json',import.meta.url),'utf8'))
const apps=manifest.apps.map(a=>({...a,specs:manifest.screens.filter(s=>s.appId===a.key)}))
const best=q=>searchApps(apps,q)[0]
const ranked=q=>matchHomes(best(q).app,q)
test('every gallery entry is reachable by its title and original brief',()=>{
 for(const a of apps){
  for(const q of [a.title,a.prompt])assert.equal(best(q)?.app.key,a.key,q)
  assert.deepEqual(matchHomes(a,a.title).ranked.map(x=>x.v).sort(),[0,1,2])
  for(let i=0;i<3;i++){
   const choice=matchHomes(a,a.title,i)
   assert.equal(choice.ranked[0].v,i)
   assert.equal(choice.preferred,i)
   assert.equal(choice.ask,false)
  }
 }
})
test('unknown requests are not forced into an app and related terms require confirmation',()=>{
 for(const q of ['','  ', '반도체 회로 설계 앱','음악이 아닌 회계 장부','챗봇으로 세금 신고','카메라','항공권 예매','핀테크 송금 수수료'])assert.notEqual(best(q)?.kind,'close',q)
})
test('the action preference belongs to the active request and letter labels remain stable',()=>{
 for(const [q,key,v] of [
  ['여행 전에 필름 카메라 빌리기','film',null],
  ['필름 카메라를 빌릴 때 사진을 먼저 보고 싶어','film',0],
  ['날짜별 재고부터 볼 수 있는 카메라 대여 앱','film',1],
  ['카메라 대여 전에 사양을 먼저 비교할래','film',2],
  ['열품타처럼 캠 켜고 친구와 공부','campus',null],
  ['캠 스터디를 시작할 때 먼저 집중 시간을 정할래','campus',1],
  ['친구 초대부터 할 수 있는 캠 스터디','campus',2],
  ['리허설 겹치는 시간을 먼저 조정하고 싶어','stage',0],
  ['바다 유리는 색상별로 먼저 찾고 싶어','tide',1]
 ]){
  assert.equal(best(q).app.key,key)
  assert.equal(ranked(q).preferred,v,q)
  assert.equal(ranked(q).ask,v===null)
 }
 assert.equal(best('설명입니다. '.repeat(2000)+'캠 스터디').app.key,'campus')
})

test('context, intent and references take precedence over isolated terms',()=>{
 for(const text of [
  '출장 간 친구와 여행 영상을 실시간 공유해',
  '반려동물 말고 우리 할아버지 약 먹는 시간을 알려 주는 앱',
  '근무를 마치고 직원들 회식 메뉴 추천',
  '통장 거래를 영수증으로 분류하는 자산 관리 앱',
  '운전석에서 동료와 영상 회의', '발레 수강생들의 등하원 알림'
 ])assert.ok(needsTopic(searchApps(apps,text)),text)
 for(const [text,key] of [
  ['카톡처럼 간단하게 식권 쓰는 앱','perks'],
  ['학교 친구와 여행 비용을 나누고 싶어요','split'],
  ['커피 원두의 무게를 조절하는 홈카페 앱','pour'],
  ['지금 걸어가는 우리집 고양이를 홈캠으로 보고 싶어','petcam']
 ]){
  const matches=searchApps(apps,text)
  assert.equal(needsTopic(matches),false,text)
  assert.equal(matches[0].app.key,key,text)
 }
})
test('priority can be inferred, overridden or cleared without changing the catalog',()=>{
 const q='주행거리부터 입력하는 자동차 정비수첩'
 const app=best(q).app
 const original=structuredClone(app.specs)
 assert.equal(matchHomes(app,q).preferred,1)
 assert.equal(matchHomes(app,q,2).preferred,2)
 assert.equal(matchHomes(app,q,-1).preferred,null)
 assert.deepEqual(matchHomes(app,q,-1).ranked.map(s=>s.v),[0,1,2])
 assert.equal(matchHomes(app,'주행거리부터 입력하지 마').preferred,null)
 assert.deepEqual(app.specs,original)
})

// Render the real component in memory. No server, account, ratings or generated files.
test('Chrome offline · keyboard, mobile, skip, correction, selection, comparison and exit',async()=>{
 const path=fileURLToPath(new URL('.',import.meta.url))
 const bundle=await build({
  stdin:{loader:'tsx',resolveDir:path,contents:`
    import {createRoot} from 'react-dom/client'
    import {Interview} from './Interview'
    import './styles.css'
    createRoot(document.getElementById('root')).render(
      <Interview apps={window.apps} previews={window.previews}
       onSelect={(...args)=>window.chosen=args} onClose={()=>window.closedByUser=true}/>
    )`},
  // The functional previews now include controls that reference optional
  // team widgets and local images. This isolated fixture has no extensions.
  loader:{'.webp':'dataurl','.png':'dataurl','.svg':'dataurl','.woff2':'dataurl'},
  plugins:[{name:'isolated-catalogue',setup(b){
   b.onResolve({filter:/^studio:registry$/},()=>({path:'registry',namespace:'test'}))
   b.onLoad({filter:/.*/,namespace:'test'},()=>({contents:'export const extra={},extensions=[],widgets={},settings=[],parts=[],entries=[],Part=null,SettingsPart=null'}))
  }}],
  write:false,outdir:'out',bundle:true,jsx:'automatic',minify:true,define:{'process.env.NODE_ENV':'"production"'}
 })
 const source=ext=>bundle.outputFiles.find(x=>x.path.endsWith(ext)).text
 const gallery=readFileSync(new URL('./preview.html',import.meta.url),'utf8')
 const encoded=gallery.match(/<script id="home-shots">window.homeShots=([^<]+)<\/script>/)?.[1]
 const thumb=encoded&&JSON.parse(encoded).campus
 const browser=await chromium.launch({channel:'chrome',headless:true})
 const errors=[]
 try{
  for(const [width,height] of [[320,640],[390,844],[740,504],[1440,920]]){
   const p=await browser.newPage({offline:true,viewport:{width,height},reducedMotion:'reduce'})
   p.on('pageerror',e=>errors.push(e.message))
   p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
   p.setDefaultTimeout(3500)
   await p.setContent('<div id="root"></div>')
   await p.addStyleTag({content:source('.css')})
   await p.evaluate(data=>Object.assign(window,data),{apps,previews:width===320||!thumb?{}:{campus:thumb}})
   await p.addScriptTag({content:source('.js')})
   const button=name=>p.getByRole('button',{name,exact:true})
   const input=p.getByRole('textbox',{name:'만들고 싶은 앱'})
   const fits=async()=>{
    assert.deepEqual(await p.locator('.iv-body').evaluate(x=>[x.scrollWidth<=x.clientWidth+1,x.closest('dialog').getBoundingClientRect().bottom<=innerHeight]),[true,true])
   }
   await input.waitFor()
   assert.ok(await button('예시 찾기').isDisabled())
   await fits()
   await input.fill('반도체 회로 설계 앱')
   await input.press('Enter')
   await p.getByText('딱 맞는 예시를 찾지 못했어요').waitFor()
   await fits()
   await button('문장 수정').click()
   assert.equal(await input.inputValue(),'반도체 회로 설계 앱')
   await button('캠 스터디').click()
   await button('예시 찾기').click()
   await p.locator('.iv-options').waitFor()
   await fits()
   await button('건너뛰고 세 안 보기').click()
   await p.locator('.iv-cards').waitFor()
   assert.equal(await p.locator('.iv-card').count(),3)
   await fits()
   await button('세 안 비교하기').click()
   assert.deepEqual(await p.evaluate(()=>window.chosen.slice(0,2)),['campus',-1])
   await button('이전 단계').click()
   await p.locator('.iv-options button').nth(1).click()
   const picked=p.locator('.iv-card[data-priority=true]')
   await picked.waitFor()
   await fits()
   assert.match(await picked.innerText(),/포커스 다이얼/)
   if(width!==320&&thumb)assert.ok(await picked.locator('img').evaluate(x=>x.naturalWidth>0))
   await picked.click()
   assert.deepEqual(await p.evaluate(()=>window.chosen.slice(0,2)),['campus',1])
   await button('문장 수정').click()
   await input.fill('날짜별 재고부터 볼 수 있는 카메라 대여 앱')
   await input.press('Enter')
   await picked.waitFor()
   assert.match(await picked.innerText(),/빌리는 날/)
   await button('우선순위 바꾸기').click()
   assert.equal(await p.locator('.iv-options button').nth(1).getAttribute('aria-pressed'),'true')
   await button('건너뛰고 세 안 보기').click()
   await p.locator('.iv-cards').waitFor()
   assert.equal(await picked.count(),0)
   await button('우선순위 바꾸기').click()
   await p.locator('.iv-options button').last().click()
   await picked.waitFor()
   assert.match(await picked.innerText(),/페어 매치/)
   await p.locator('.iv-card').nth(1).click()
   const [key,v,request,reason]=await p.evaluate(()=>window.chosen)
   const saved=apps.find(x=>x.key===key).specs[v]
   assert.notEqual(v,2)
   assert.equal(request,'날짜별 재고부터 볼 수 있는 카메라 대여 앱')
   assert.equal(reason,saved.action+' · '+saved.layout)
   await button('문장 수정').click()
   await input.fill('주말에 친구들과 여행 추억을 공유하는 앱')
   await input.press('Enter')
   await p.getByLabel('예시 주제 찾기').fill('열품타')
   await p.locator('.iv-topics button').filter({hasText:'친구와 캠 스터디'}).click()
   await p.locator('.iv-options').waitFor()
   await p.keyboard.press('Escape')
   await p.waitForFunction(()=>window.closedByUser)
   await p.close()
  }
 }finally{await browser.close()}
 assert.deepEqual(errors,[])
})

test('spoken requests preserve an explicit choice for competing topics',()=>{
 for(const [query,key] of [
  ['출근길에 디카페인 아이스 아메리카노를 미리 주문할래','kiosk'],
  ['지하철에서 지갑을 놓고 내렸어요. 주인이 찾을 수 있게요','lost'],
  ['모자 뜨다가 몇 코까지 했는지 세어 줘','stitch'],
  ['반려견 약을 누가 먹였는지 식구끼리 확인해','ward'],
  ['퇴근길에 다 같이 5km 달릴 사람 찾기','rally'],
  ['영수증을 찍어서 PDF로 변환하는 앱','scanner']
 ]){
  assert.ok(searchApps(apps,query).slice(0,3).some(x=>x.app.key===key),query)
 }
 for(const text of [
  '반려견 산책과 홈캠을 동시에 쓰고 싶어',
  '여행 숙소 예약과 비용 나누기 둘 다',
  '카메라 대여 말고 휴대폰 수리 접수',
  '퇴근 후에 수학 과외 예약을 하고 싶어'
 ])assert.ok(needsTopic(searchApps(apps,text)),text)
})
