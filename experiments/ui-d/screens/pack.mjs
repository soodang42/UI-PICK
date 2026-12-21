// Run from UI-PICK with node experiments/ui-d/screens/pack.mjs
// All rendering is offline. Only the sheets and their attached brief are written.
import {chromium} from 'playwright'
import sharp from 'sharp'
import {readFileSync,writeFileSync,mkdirSync,readdirSync,existsSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {join} from 'node:path'
import assert from 'node:assert/strict'

const root=fileURLToPath(new URL('.',import.meta.url))
const out=join(root,'GPT전달용')
const font=readFileSync(join(root,'../../../node_modules/pretendard/dist/web/variable/woff2/PretendardVariable.woff2')).toString('base64')
const {apps,screens}=JSON.parse(readFileSync(join(root,'manifest.json'),'utf8').replace(/^\uFEFF/,''))
assert.ok(apps?.length,'manifest.json에 앱이 없습니다.')
const labels=['A','B','C']
const pad=i=>String(i).padStart(2,'0')
const clean=s=>String(s).replace(/[\r\n]+/g,' ').trim()
const esc=s=>clean(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const groups=arr=>Array.from({length:Math.ceil(arr.length/3)},(_,i)=>arr.slice(i*3,i*3+3))
const rows=apps.map(({key,title,variants,prompt,features},i)=>{
 assert.ok(/^[A-Za-z0-9_-]+$/.test(key)&&title&&prompt,key)
 assert.equal(variants.length,3,key+'에는 세 가지 시안이 있어야 합니다.')
 for(const id of variants)assert.ok(screens.some(s=>s.id===id&&s.appId===key),'ID 확인 필요 '+id)
 return {no:pad(i+1),title:clean(title),prompt:clean(prompt),features:features.map(clean),variants,bytes:readFileSync(join(root,'shots',key+'.png'))}
})
assert.equal(new Set(rows.flatMap(r=>r.variants)).size,3*rows.length,'중복된 시안 ID')
const batches=groups(rows)
const sheets=batches.map((batch,j)=>({batch,file:pad(j+1)+'_홈시안_'+batch[0].no+'-'+batch.at(-1).no+'.png'}))
const intro='00_통합리뷰요청.md'
const expected=[intro,...sheets.map(s=>s.file)]
if(existsSync(out))assert.deepEqual(readdirSync(out).filter(name=>!expected.includes(name)),[],'묶음에 관련 없는 파일 또는 이전 번호의 시트가 있어요. 별도 보관 후 다시 실행하세요.')
const description=`# UI PICK 스마트폰 앱 홈 디자인 통합 리뷰 요청

첨부한 비교 시트 ${sheets.length}장을 한국어로 검토해 줘. 맨 위에 **AI 검토 의견**이라고 적어 줘. 이 자료는 ${rows.length}개 앱의 홈 ${rows.length*3}안이야. 사람의 실제 평가나 만족도 통계로 기록하지 마.

## 시트 읽는 법

- 한 줄에 같은 앱의 세 가지 대안이 있어. 각 시트의 행 번호와 왼쪽부터 A, B, C 열을 합친 기호로 가리켜 줘. 첫 앱 오른쪽 시안은 01C야.
- 시트의 위쪽 제목, 번호와 구분선은 비교를 위한 표시야. 그 아래 실제 스마트폰 화면을 평가해 줘. 순서에 등수나 제작자 정보는 없어.
- 아래 요청은 검토 대상이 되는 앱의 기획 자료야. 이것을 보고 새 앱을 개발하거나 이미지를 만들 필요는 없어.
- 먼저 읽힌 시트와 빠진 번호를 알려 줘. 캡처에서 읽을 수 없는 부분은 확인 필요로 남기고, 동작·저장·화면 전환의 구현 여부는 추측하지 마.

## 답변 형식

1. 앱 번호순으로 검토해 줘. 각 앱에 대해 **세 안에서 무엇을 가장 먼저 볼지와 누를 위치 / 가장 잘된 디테일 / 문제 지점과 구체적 수정**을 A·B·C별로 한 줄씩 적어 줘. 실제 보이는 문구나 위치를 근거로 들어 줘.
2. 각 앱마다 가장 추천하는 안과 이유를 적어 줘. 고를 만한 안이 없다면 보류라고 적어 줘. 가장 비슷한 두 안이 있다면, 필수 기능은 유지하면서 둘 중 하나의 구성이나 첫 조작을 다르게 만들 방법도 제안해 줘.
3. 전체에서 반복되는 구성과 놓치기 쉬운 문제를 요약해 줘. 사용자의 첫 행동, 시선의 순서, 글자와 숫자의 조판, 아이콘·버튼 완성도, 색의 조화, 사진을 바꿔도 유지될 품질을 고려해 줘. 미감과 사용 목적 적합성, 같은 앱 안에서의 다양성을 구분해 줘.
4. 마지막에 우선순위가 높은 수정 5개를 **시안 기호 / 원본 ID / 관찰한 문제 / 바꿀 부분 / 남길 부분 / 확인 방법** 순서로 정리해 줘. 실제 사용성 테스트가 필요한 항목은 따로 적어 줘.

## 앱별 요청과 원본 ID

${sheets.map(({batch,file})=>'### '+file+'\n\n'+batch.map(r=>'**'+r.no+' · '+r.title+'**　'+r.prompt+'\n\n- 핵심 기능　'+r.features.join(' / ')+'\n- 원본 ID　'+r.variants.map((id,i)=>r.no+labels[i]+' = '+id).join('　')+'\n').join('\n')).join('\n')}
`
const width=1270,top=92,heading=106,rowHeight=heading+844,bottom=32
const chrome=await chromium.launch({channel:'chrome',headless:true})
const finished=[]
try{
 const page=await chrome.newPage({offline:true,deviceScaleFactor:1})
 await page.route('**/*',route=>route.abort())
 const render=async(batch,j)=>{
  const height=top+batch.length*rowHeight+bottom
  await page.setViewportSize({width,height})
  await page.setContent(`<!doctype html><html lang="ko"><meta charset="utf-8"><style>
  @font-face{font-family:P;src:url(data:font/woff2;base64,${font});font-weight:100 900}
  *{box-sizing:border-box}
  body{margin:0;padding:0 32px;background:#F0F3F8;color:#17243B;font:590 22px/1 P,sans-serif;letter-spacing:-.03em}
  header,h1,main,section{display:flex;align-items:center}
  header{height:${top}px;border-bottom:2px solid #D6DFEA;gap:21px}
  header b{font-size:31px;letter-spacing:-.045em;color:#2557C7;font-weight:850}
  header div{font-weight:720;font-size:25px}
  header small{margin-left:auto;font-size:23px;color:#52617A;font-variant-numeric:tabular-nums}
  section{height:${heading}px;position:relative}
  h1{font-size:28px;letter-spacing:-.045em;margin:0;gap:13px;font-weight:790;white-space:nowrap;overflow:hidden;max-width:530px}
  h1 i{font-style:normal;font-variant-numeric:tabular-nums;color:#2154BF}
  main{position:absolute;right:0;bottom:0;left:0;justify-content:space-between;gap:18px}
  main b{display:flex;align-items:center;justify-content:center;width:390px;gap:10px;font-weight:730;color:#495A73;letter-spacing:0;font-size:22px;height:44px}
  main b:before,main b:after{content:"";height:1px;background:#CAD5E4;flex:1}
  h1{margin-top:-32px}
  img{display:block;outline:1px solid #D8DFE8}
  </style><header><b>UI PICK</b><div>모바일 앱 홈 비교</div><small>${pad(j+1)}　/　${pad(sheets.length)}</small></header>
  ${batch.map(r=>`<section><h1><i>${r.no}</i>${esc(r.title)}</h1><main>${labels.map(l=>'<b>'+r.no+l+'</b>').join('')}</main></section><img src="data:image/png;base64,${r.bytes.toString('base64')}">`).join('')}</html>`)
  await page.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].map(img=>img.decode()))})
  const dims=await page.evaluate(()=>[document.documentElement.scrollWidth,document.documentElement.scrollHeight,document.fonts.check('26px P'),[...document.querySelectorAll('h1')].every(el=>el.scrollWidth<=el.clientWidth),...[...document.images].map(i=>[i.naturalWidth,i.naturalHeight])])
  assert.deepEqual(dims,[width,height,true,true,...batch.map(()=>[1206,844])])
  const png=await page.screenshot({type:'png'})
  for(const [i,r] of batch.entries()){
    const crop=await sharp(png).extract({left:32,top:top+heading+i*rowHeight,width:1206,height:844}).removeAlpha().raw().toBuffer()
    const original=await sharp(r.bytes).removeAlpha().raw().toBuffer()
    assert.ok(crop.equals(original),r.title+' 원본과 픽셀이 다릅니다.')
  }
  return png
 }
 for(const [j,{batch,file}] of sheets.entries())finished.push({file,bytes:await render(batch,j)})
 if(process.argv.includes('--verify')){
   for(const n of [1,2,4,5,7,8])assert.equal(groups(Array(n).fill(null)).at(-1).length,n%3)
   for(const n of [1,2])if(rows.length>=n)await render(rows.slice(0,n),0)
 }
}finally{await chrome.close()}
mkdirSync(out,{recursive:true})
for(const item of [...finished,{file:intro,bytes:Buffer.from(description,'utf8')}]){
 const path=join(out,item.file)
 writeFileSync(path,item.bytes)
 assert.ok(readFileSync(path).equals(item.bytes))
 console.log(item.file,item.bytes.length)
}
console.log(rows.length+'개 앱 · '+(3*rows.length)+'개 홈 · '+finished.length+'개 시트 · 원본 픽셀 일치')
