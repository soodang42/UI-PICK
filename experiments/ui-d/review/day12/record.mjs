// Captures only our offline preview. No camera, microphone, real user storage or remote pages.
import {chromium} from 'playwright'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {resolve,dirname,join} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'

const root=resolve(dirname(fileURLToPath(import.meta.url)),'../../../..')
const input=resolve(root,'experiments/ui-d/screens/preview.html')
const quick=process.argv.includes('--check')
const fullHD=process.argv.includes('--full-hd')
const out=resolve(root,'.local/day12'+(fullHD?'-fhd':'')+(quick?'-check':''))
mkdirSync(out,{recursive:true})
const source=readFileSync(input)
const name='UI-PICK-mobile'
const log={file:name+'.mp4',source:createHash('sha256').update(source).digest('hex'),captions:[],actions:[],errors:[]}
const b=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-timer-throttling','--disable-backgrounding-occluded-windows','--disable-renderer-backgrounding']})
try{
 const encoder=await b.newPage({offline:true,viewport:{width:1600,height:900}})
 const font=readFileSync(resolve(root,'node_modules/pretendard/dist/web/variable/woff2/PretendardVariable.woff2')).toString('base64')
 const page=await b.newPage({offline:true,viewport:{width:1600,height:810},deviceScaleFactor:fullHD?1.2:1,reducedMotion:'reduce',acceptDownloads:true})
 page.setDefaultTimeout(5500)
 page.on('pageerror',e=>log.errors.push(e.message))
 page.on('request',q=>{if(/^https?:/.test(q.url()))log.errors.push('Unexpected network request')})
 await page.goto(pathToFileURL(input).href+'#campus')
 await page.locator('.phone').first().waitFor()
 await page.evaluate(()=>document.fonts.ready)
 if(!quick)await encoder.evaluate(async ({font,scale})=>{
  const face=new FontFace('P','url(data:font/woff2;base64,'+font+')',{weight:'100 900'})
  await face.load();document.fonts.add(face)
  const canvas=document.createElement('canvas')
  canvas.width=1600*scale;canvas.height=900*scale;document.body.append(canvas)
  const ctx=canvas.getContext('2d',{alpha:false})
  ctx.scale(scale,scale)
  const mimeType='video/mp4;codecs=avc1.640029'
  if(!MediaRecorder.isTypeSupported(mimeType))throw Error('Chrome H.264 활성화 필요')
  const stream=canvas.captureStream(24)
  const rec=new MediaRecorder(stream,{mimeType,videoBitsPerSecond:4000000})
  const clips=[]
  rec.ondataavailable=e=>{if(e.data.size)clips.push(e.data)}
  let photo
  window.frame=async({pic,chapter,line,point,down})=>{
   if(pic){
    const img=new Image()
    img.src='data:image/jpeg;base64,'+pic
    await img.decode()
    photo=img
   }
   ctx.drawImage(photo,0,0,1600,810)
   ctx.fillStyle='#111c34'
   ctx.fillRect(0,810,1600,90)
   ctx.textBaseline='middle'
   ctx.font='850 25px P'
   ctx.fillStyle='#fff';ctx.fillText('UI PICK',42,855)
   ctx.fillStyle='#a6bdff'
   ctx.font='650 22px P';ctx.fillText(chapter,169,855)
   ctx.fillStyle='#f6f8fe'
   ctx.font='650 26px P';ctx.fillText(line,390,856,1175)
   if(point){
    ctx.save()
    ctx.translate(...point)
    ctx.beginPath();ctx.arc(0,0,down?26:16,0,Math.PI*2)
    ctx.fillStyle=down?'#2350f445':'#2855ff21';ctx.fill()
    ctx.strokeStyle='#305afa';ctx.lineWidth=down?3:1.8;ctx.stroke()
    ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(7,23);ctx.lineTo(12,13);ctx.lineTo(22,10);ctx.closePath()
    ctx.fillStyle='#19243d';ctx.fill();ctx.strokeStyle='white';ctx.lineWidth=2;ctx.stroke()
    ctx.restore()
   }
   if(rec.state==='inactive')rec.start(1000)
  }
  window.finish=()=>new Promise((done,fail)=>{
    rec.onstop=async()=>{
     const blob=new Blob(clips,{type:'video/mp4'})
     const a=new FileReader()
     a.onload=()=>{window.payload=a.result.split(',')[1];done(window.payload.length)}
     a.onerror=fail
     a.readAsDataURL(blob)
    }
    rec.stop()
  })
 },{font,scale:fullHD?1.2:1})
 let chapter='',line='',point,down=false,start=0
 const pause=ms=>new Promise(r=>setTimeout(r,quick?Math.min(85,ms):ms))
 const frame=async(fresh=true)=>{
  if(quick)return
  const pic=fresh?(await page.screenshot({type:'jpeg',quality:94})).toString('base64'):null
  await encoder.evaluate(data=>window.frame(data),{pic,chapter,line,point,down})
 }
 const step=async(section,caption,ms=780)=>{
  if(!start)start=Date.now()
  chapter=section;line=caption;point=null
  log.captions.push({atMs:Date.now()-start,section,caption})
  console.log(chapter,caption)
  await frame()
  await pause(ms)
 }
 const still=async(label)=>{
  await page.evaluate(()=>document.fonts.ready)
  await page.screenshot({type:'png',path:join(out,label+'.png')})
 }
 const target=async el=>{
  await el.scrollIntoViewIfNeeded()
  const box=await el.boundingBox();assert.ok(box,'not visible '+el)
  point=[box.x+box.width/2,box.y+box.height/2]
  await page.mouse.move(...point)
  await frame();await pause(280)
  down=true;await frame(false);await pause(120);down=false
 }
 const tap=async(el,delay=780)=>{
  await target(el)
  log.actions.push(el.toString())
  await el.click();await pause(170);point=null;await frame();await pause(delay)
 }
 const type=async(el,text)=>{
  await tap(el,100)
  for(let i=0;i<text.length;i+=4){
   await el.fill(text.slice(0,i+4));await frame();await pause(100)
  }
  await pause(900)
 }
 const swap=async(label,i)=>{
  const el=page.locator('.ui-edit select[aria-label="'+label+'"]')
  await target(el);await el.selectOption({index:i});point=null
  log.actions.push(label+' · '+(i+1))
  await pause(120);await frame();await pause(1650)
 }
 const btn=name=>page.getByRole('button',{name,exact:true})
 const active=page.locator('.phone:visible').first()
 const request='필름 카메라 대여 앱을 만들고 싶어요.'
 await step('01   앱 찾기','먼저 만들고 싶은 앱을 한 문장으로 설명합니다.',1500)
 await tap(btn('말로 앱 찾기'))
 const query=page.getByLabel('만들고 싶은 앱')
 await type(query,request)
 await step('01   앱 찾기','기기에 있는 60개 앱에서 요청과 가까운 예시를 찾습니다. 외부 AI는 호출하지 않습니다.')
 await tap(btn('예시 찾기'),1600)
 const options=page.locator('.iv-options button')
 assert.equal(await options.count(),3)
 await still('01-question')
 await step('02   우선순위','대여 날짜가 중요하다면 재고를 먼저 보여 주는 B안을 추천합니다.')
 await tap(options.nth(1),1600)
 assert.match(await page.locator('.iv-card[data-priority=true]').getAttribute('aria-label'),/^B안/)
 await tap(btn('이전 단계'))
 await step('02   우선순위','두 기종의 비교가 더 중요하다면 추천 순서와 이유도 달라집니다.')
 await tap(options.nth(2),1850)
 assert.match(await page.locator('.iv-card[data-priority=true]').getAttribute('aria-label'),/^C안/)
 await still('02-recommend')
 await tap(btn('세 안 비교하기'),850)
 await step('03   홈 비교','같은 대여 앱에서 사진 탐색, 날짜 선택, 기종 비교로 시작하는 세 안을 직접 써 봅니다.',2700)
 await still('03-homes')
 await tap(page.locator('.ui-mode button').last())
 await tap(active.locator('[data-fi=compare]').first())
 await step('04   기종 비교','두 번째 기종을 고르면 이틀 대여 금액이 28,000원으로 바뀝니다.')
 await tap(active.locator('[data-row="1"]'),1300)
 await tap(btn('요소 바꾸기'))
 await step('05   표 교체','표를 가로형으로 바꿔도 선택한 기종과 금액은 유지됩니다.')
 await swap('비교표',1)
 assert.equal(await active.locator('[data-fi=choice]').innerText(),'Mio 28')
 assert.match(await active.innerText(),/28,000원/)
 await still('04-compare')
 await step('05   표 교체','카드형도 확인한 뒤 방금 고른 표로 되돌립니다.')
 await swap('비교표',2)
 await tap(btn('교체 되돌리기'))
 await tap(page.locator('[title="비교표 잠금"]'))
 await step('06   잠금','비교표를 잠그고 주요 버튼만 금액이 표시되는 방식으로 바꿉니다.')
 await swap('주요 버튼',1)
 await active.locator('[data-slot=button] .up-action').first().evaluate(n=>n.scrollIntoView({block:'center',behavior:'instant'}))
 await frame();await pause(1600)
 assert.ok(await page.locator('select[aria-label="비교표"]').isDisabled())
 await still('05-locked')
 await step('07   대화 수정','버튼 크기를 줄여 달라고 입력하고 변경안을 확인합니다. 적용 전까지 원본은 유지됩니다.')
 await type(page.locator('#style-ask'),'버튼 크기를 조금 줄여줘')
 await tap(btn('변경안 확인'),1400)
 await tap(page.locator('.edit-reply').getByRole('button',{name:'적용',exact:true}))
 assert.equal(await active.getAttribute('data-button-size'),'compact')
 await still('06-edit')
 await step('08   예약 흐름','교체한 버튼으로 픽업 시간을 고릅니다. 결제와 예약은 시연용입니다.')
 await tap(active.locator('[data-slot=button] .up-action').first(),1000)
 await tap(active.locator('.fi-times button').last())
 await tap(active.locator('[data-slot=button] .up-action').first(),1250)
 await tap(active.locator('[data-do=pay]'),1600)
 await tap(active.locator('[data-do=finish]'),1300)
 assert.match(await active.innerText(),/18:00 픽업/)
 await still('07-booked')
 await step('09   전달','선택한 시안의 흐름과 디자인, 잠근 요소를 개발 지시서로 정리합니다.')
 await tap(btn('개발 지시서'),1450)
 const doc=page.getByLabel('지시서 내용')
 assert.match(await doc.inputValue(),/sh-table-02\) · 변경 금지/)
 assert.ok((await doc.inputValue()).includes(request))
 await doc.evaluate(n=>n.scrollTop=n.scrollHeight*.52)
 await frame();await pause(2100);await still('08-brief')
 const download=page.waitForEvent('download')
 await tap(btn('파일 저장'),500)
 await (await download).saveAs(join(out,'sample-brief.md'))
 await tap(btn('지시서 닫기'))
 await tap(btn('패널 닫기'))
 await step('10   다시 열기','저장한 디자인을 확인하기 위해 시안을 다시 엽니다.')
 await page.reload()
 await active.waitFor()
 await tap(btn('요소 바꾸기'))
 assert.equal(await page.locator('select[aria-label="비교표"]').inputValue(),'sh-table-02')
 assert.ok(await page.locator('select[aria-label="비교표"]').isDisabled())
 await step('10   다시 열기','새로고침 후에도 표와 버튼 설정, 잠금이 남아 있습니다.',1800)
 if(fullHD){
  await step('11   일정 편집','선택한 홈과 연결된 화면도 같은 앱 안에서 편집합니다.')
  await tap(btn('주간 일정 위치 보기'),1200)
  await active.locator('[data-story="agenda"]').waitFor()
  await step('11   일정 편집','월간 달력에서 주간 일정으로 바꾼 뒤 날짜를 고릅니다.')
  await swap('주간 일정',1)
  const calendar=active.locator('[data-slot=week]')
  await tap(calendar.locator('button').nth(2),1400)
  await still('09-week')
  await step('11   일정 편집','하루씩 넘기는 디자인으로 교체해도 선택한 날짜는 유지됩니다.')
  await swap('주간 일정',3)
  await active.locator('[data-part="sh-week-03"]').waitFor()
  await still('10-day')
  await tap(active.locator('.j-view [data-qa=back]').first())
  await step('12   검색 편집','이번에는 검색창 아래에서 결과를 정렬하는 방법을 바꿔 봅니다.')
  await tap(btn('검색 결과 정렬 위치 보기'),1150)
  await swap('검색 결과 정렬',3)
  await tap(active.getByRole('button',{name:'이름순',exact:true}),1200)
  await still('11-sort')
  await tap(btn('패널 닫기'))
 }
 await step(fullHD?'12   검색 편집':'10   다시 열기','Chrome 앱 미리보기 시연입니다. 실제 계정 인증, 유료 결제, 모델 훈련은 진행하지 않았습니다.',3200)
 assert.deepEqual(log.errors,[])
 if(!quick){
  await frame(false);await pause(180)
  const n=await encoder.evaluate(()=>window.finish())
  const pieces=[]
  for(let i=0;i<n;i+=1000000)pieces.push(await encoder.evaluate(x=>window.payload.slice(x,x+1000000),i))
  const bytes=Buffer.from(pieces.join(''),'base64')
  assert.ok(bytes.length>100000&&bytes.subarray(4,8).toString()==='ftyp')
  writeFileSync(join(out,name+'.mp4'),bytes)
  log.size=bytes.length;log.durationMs=Date.now()-start
  assert.ok(log.durationMs<300000)
 }
 writeFileSync(join(out,'run.json'),JSON.stringify(log,null,2))
 console.log('PASS',log.actions.length,'actions',log.durationMs||'dry run')
}finally{await b.close()}
