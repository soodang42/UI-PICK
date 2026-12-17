import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {readFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const b=await chromium.launch({channel:'chrome'})
const problems=[]
const file=(name,body)=>({name,mimeType:'text/plain',buffer:Buffer.from(body)})
const title='# 포링 기획서\n\n## 프로젝트 목표\n누구나 좋아하는 카드를 모으고 간편하게 교환할 수 있게 합니다.\n'
const md=title+'기획서의 상세 설명과 화면 구성 예시입니다.\n'.repeat(350)+'\n포토카드 교환과 채팅방, 지도도 필요해. 하트는 왼쪽 아래로.\n<em>원문 확인</em>\n'
const txt='거래 전후로 후기를 남길 수 있도록 해 줘.\n'
const typed='손으로 그린 분위기와 넓은 여백을 원해요. '.repeat(35)+'직접 적은 마지막 요청'
const mdFile=file('포링 기획서.md',md),txtFile=file('추가 기능.txt',txt)
const url=pathToFileURL('dist/index.html').href
async function run(m){
 const p=await b.newPage({viewport:m?{width:390,height:844}:{width:1440,height:940},offline:true,isMobile:m,hasTouch:m,acceptDownloads:true})
 p.setDefaultTimeout(6500)
 p.on('pageerror',e=>problems.push(e.message))
 p.on('console',e=>{if(e.type()==='error')problems.push(e.text().slice(0,200))})
 p.on('request',r=>{if(/^https?:/.test(r.url()))problems.push(r.url())})
 const q=s=>p.locator(s).first(),hit=l=>m?l.tap():l.click(),btn=t=>hit(p.getByRole('button',{name:t,exact:true}).first()),label=t=>p.getByLabel(t,{exact:true}).first()
 const state=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('uipick.v1.projects'))[0])
 const snap=async n=>{
  await p.waitForTimeout(350)
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'overflow '+n)
  await p.screenshot({path:'evidence/'+n+(m?'-mobile':'')+'.png'})
 }
 const save=async name=>{
  const [d]=await Promise.all([p.waitForEvent('download'),btn(name)])
  return readFile(await d.path(),'utf8')
 }
 const files=async(...items)=>{await label('기획 파일 선택').setInputFiles(items);await q('.ip-file').waitFor()}
 try{
  await p.goto(url)
  const idea=label('서비스 아이디어')
  assert.equal(await idea.getAttribute('maxlength'),null)
  await btn('디자인 시작');await q('.ip-issue').waitFor()
  for(const os of ['Android','iOS','both'])await label('사용할 휴대폰').selectOption(os)
  await idea.fill(typed);await idea.press('End');await idea.press('Enter');assert.equal(await idea.inputValue(),typed+'\n')
  await btn('아이디어 크게 입력');await label('아이디어 전체 내용').fill(typed);await btn('작성 완료')
  assert.equal(await idea.inputValue(),typed)
  await files(mdFile,txtFile,file('오류.pdf','pdf'))
  assert.match(await q('.ip-issue').innerText(),/PDF/)
  assert.equal(await p.locator('.ip-file').count(),2)
  await btn('알림 닫기')
  await hit(q('.ip-file button'))
  assert.equal(await q('.ip-source pre').textContent(),md)
  assert.equal(await p.locator('.ip-source em').count(),0)
  if(!m)await snap('intake-source')
  await btn('확인')
  await btn('추가 기능.txt 첨부 취소');await btn('포링 기획서.md 첨부 취소')
  assert.equal(await p.locator('.ip-file').count(),0)
  await idea.fill('')
  if(m)await files(mdFile,txtFile)
  else{
   const transfer=await p.evaluateHandle(({md,txt})=>{
    const dt=new DataTransfer()
    dt.items.add(new File([md],'포링 기획서.md',{type:'text/markdown'}))
    dt.items.add(new File([txt],'추가 기능.txt',{type:'text/plain'}))
    return dt
   },{md,txt})
   const box=q('.home-compose')
   for(const type of ['dragenter','dragover','drop'])await box.dispatchEvent(type,{dataTransfer:transfer})
   await q('.ip-file').waitFor()
   await transfer.dispose()
  }
  await snap('intake-files')
  if(!m)await idea.fill(typed)
  await btn('디자인 시작');await q('.fl-board').waitFor()
  let s=await state()
  assert.deepEqual(s.targets,['iOS','Android']);assert.equal(s.launch.platforms,'iOS,Android')
  assert.equal(s.idea,(m?'':typed+'\n\n')+md+'\n\n'+txt)
  assert.equal(s.attachments[0].text,md);assert.equal(s.typedIdea,m?'':typed)
  assert(s.journey.includes('app-map')&&s.journey.includes('app-chat')&&s.journey.includes('app-cards')&&s.journey.includes('app-review'))
  assert.equal(s.name,'포링')
  await hit(q('.fl-more-tools'));await hit(q('.ip-board'));await snap('intake-targets')
  await hit(q('.ip-preview button:last-child'));await btn('적용')
  assert.equal((await state()).device,'Android')
  await btn('말로 디자인 만들기')
  assert.equal(await label('디자인 요청').getAttribute('maxlength'),null)
  assert.equal(await p.locator('.bf .ip-file').count(),2)
  await btn('추가 기능.txt 첨부 취소');await btn('포링 기획서.md 첨부 취소')
  await label('디자인 요청').fill('')
  await files(file('스타일.md','참고 사항. '.repeat(1300)+'\n하트는 왼쪽 아래로. 배경은 검정으로.'))
  await btn('시안 3개 만들기')
  assert.match(await q('.bf-summary').innerText(),/하트/)
  await snap('intake-style')
  await hit(q('.u-dialog[open] header button'))
  await btn('디자인 편집');await hit(q('.ip-os'))
  await hit(q('.ip-settings .ip-systems button:nth-child(2)'))
  await btn('적용')
  s=await state()
  assert.deepEqual(s.targets,['Android']);assert.equal(s.launch.platforms,'Android')
  if(m){await p.reload();await q('.ip-os').waitFor();assert.deepEqual((await state()).targets,['Android']);return}
  await hit(q('.ip-os'));await btn('둘 다');await btn('적용')
  await hit(q('.u-current'));await btn('기획 및 운영 규칙');await btn('내 아이디어 수정')
  assert.equal(await label('내 아이디어').inputValue(),typed)
  await btn('추가 기능.txt 첨부 취소')
  await label('내 아이디어').fill(typed+' 수정함')
  await btn('저장');s=await state()
  assert.equal(s.typedIdea,typed+' 수정함');assert.equal(s.attachments.length,1);assert(s.idea.endsWith(md))
  await btn('내보내기');await label('포링 기획서.md 원문 포함').check();await q('.pick-source-shortcut').waitFor()
  assert.equal(await label('개발 환경').inputValue(),'Flutter')
  await hit(q('.pick-source-shortcut'));await snap('intake-export')
  assert.equal(await p.locator('.pick-material-text').last().textContent(),md)
  for(const format of ['TXT','Markdown']){
   const prompt=await save(format)
   assert(prompt.includes('iOS와 Android 앱을 모두 구현하세요.')&&prompt.includes(md)&&prompt.includes(typed+' 수정함'))
   assert(prompt.includes('포링 기획서.md')&&!prompt.includes('추가 기능.txt'))
  }
  const json=await save('JSON')
  assert.deepEqual(JSON.parse(json).project,s)
  await p.reload();await q('.ip-os').waitFor()
  assert.deepEqual(await state(),s)
  await hit(q('.u-current'));await btn('내 프로젝트')
  await q('input[type=file]').setInputFiles(file('프로젝트.json',json));await q('.ip-os').waitFor()
  const copy=await state()
  assert.notEqual(copy.id,s.id);assert.equal(copy.idea,s.idea);assert.deepEqual(copy.targets,s.targets);assert.equal(copy.attachments[0].text,md)
  await hit(q('.u-current'));await btn('새 프로젝트')
  assert.equal(await p.locator('.ip-file').count(),0);assert.equal(await idea.inputValue(),'')
  await label('사용할 휴대폰').selectOption('iOS');await files(txtFile);await btn('디자인 시작');await q('.fl-board').waitFor()
  s=await state();assert.deepEqual(s.targets,['iOS']);assert.equal(s.idea,txt);assert.equal(s.launch.platforms,'iOS')
  await btn('내보내기')
  const ios=await save('TXT')
  assert(ios.includes('개발 대상 · iOS')&&!ios.includes('iOS와 Android 앱을 모두 구현하세요.'))
 }catch(e){
  console.log('errors',problems)
  await p.screenshot({path:'.local/intake-failure.png'})
  throw e
 }finally{await p.close()}
}
try{for(const m of [false,true]){await run(m);console.log(m?'mobile':'desktop','intake passed')};assert.deepEqual(problems,[])}finally{await b.close()}
