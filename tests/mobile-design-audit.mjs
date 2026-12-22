// node tests/mobile-design-audit.mjs baseline  (pins the original dist locally)
// node tests/mobile-design-audit.mjs after     (uses the current dist)
// The frozen prompts and lexical checks below are test inputs, never training data.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {mkdir,readFile,writeFile,copyFile,constants} from 'node:fs/promises'
import {chromium} from 'playwright'

// Each row has an independent topic check and at least two action cues.
// Word matches are evidence of wording only, never proof of working flows.
const briefs=[
  ['swim','동네 수영장에서 자유수영할 시간대를 찾아서 레인별 혼잡도를 비교하고 입장권을 사고 싶어. 시원하고 선명한 파란색으로.',
    '수영|레인',{시간:'시간대|자유수영 시간|이용 시간|타임',혼잡:'혼잡|붐비|한산|여유 레인',입장권:'입장권|이용권|결제|구매'}],
  ['museum','미술관에서 전시실을 지도에서 찾고 작품 번호를 입력하면 해설을 들을 수 있게 해줘. 마음에 든 작품에 별표도 남길래. 차분한 흑백 전시 도록처럼.',
    '미술관|전시실|작품',{길찾기:'지도|위치|찾아가는|층별',해설:'해설|오디오|듣기|재생',즐겨찾기:'별표|관심 작품|즐겨찾기|찜|북마크'}],
  ['sourdough','사워도우 반죽을 몇 번 접었는지 세고 발효 타이머를 맞춘 뒤 부피 변화를 그래프로 보고 싶어. 따뜻한 크림색과 큰 숫자 위주로.',
    '사워도우|반죽|발효',{접기:'접기|접은|접었|횟수|카운터',타이머:'타이머|남은 시간|카운트다운',변화:'부피|그래프|차트|변화량'}],
  ['bees','양봉하는 아버지가 벌통별로 꿀의 무게를 입력하고 지난달 수확량이랑 비교하는 앱. 글자는 큼직하게, 사진은 필요 없어.',
    '양봉|벌통|수확량',{무게:'무게|중량|킬로|kg|수확량 입력',비교:'비교|지난달|전월|증감|추이|차트'}],
  ['rehearse','외국어 면접 연습할래. 질문을 무작위로 뽑고 내 답변을 녹음해서 다시 듣게 해줘. 카메라 없이 어두운 분위기.',
    '면접|외국어|답변',{추첨:'무작위|질문 뽑|질문 선택|다음 질문|랜덤',녹음:'녹음|녹취',재생:'재생|다시 듣|들어보기'}],
  ['lockerroom','이사 전에 방마다 짐이 어디 있는지 정리 좀 하고 싶어. 상자에 번호를 붙이고 물건 이름으로 찾으면 될 것 같아. 포장 끝난 것도 표시하고.',
    '이사|포장|상자',{번호:'번호|라벨|박스 등록|상자 등록',찾기:'검색|찾기|찾아보기',포장:'포장 완료|포장 끝|포장 상태|체크|완료 표시'}],
  ['boardgame','보드게임 모임에서 이번 판 선을 뽑고 플레이어 점수를 더해 최종 순위를 보여줘. 네온색의 오락실 느낌이면 좋겠어.',
    '보드게임|보드 게임|플레이어',{순서:'선 뽑|선 정|선택 순서|순서|무작위|랜덤',점수:'점수|득점|스코어',순위:'순위|랭킹|승자|우승'}],
  ['foodbank','유통기한이 얼마 안 남은 냉장고 재료부터 알려주고, 있는 재료를 골라 요리법을 찾고 나면 쓴 만큼 재고에서 빼고 싶어.',
    '냉장고|재료|유통기한',{기한:'기한|만료|임박|남은 일',요리:'레시피|요리법|조리법',차감:'차감|재고|소진|사용량|수량 변경'}],
  ['poetry','시를 쓰다 떠오른 구절이나 단어만 잠깐 적어둘 수 있을까? 나중에 줄 순서를 바꿔서 시 한 편으로 엮고 싶어. 종이 여백이 많은 느낌.',
    '구절|시집|시 쓰|시를|시 한|단어',{메모:'메모|적기|적어|쓰기|작성|입력|구절 추가',재배치:'순서|옮기|이동|재배열|배치|엮기'}],
  ['subtitles','영상 번역용 자막 편집 앱을 원해. 대사별로 시작과 끝을 맞추고 원문과 번역을 나란히 보면서 SRT로 내보낼 수 있게. 검은 바탕으로.',
    '자막|번역|대사',{시간:'구간|시작 시간|타임코드|타임라인',병렬:'원문|대조|나란히|비교',내보내기:'srt|내보내|다운로드|파일 저장'}],
  ['litter','동네 골목에 고장난 가로등을 발견하면 사진을 올리고 지도에 위치를 찍어서 구청에 신고하고 싶어. 나중에 처리 상태도 볼래.',
    '가로등|구청|민원',{사진:'사진|촬영|이미지',위치:'지도|위치|핀 찍기',신고:'신고|접수|제출',상태:'처리|진행 상태|진행 상황|답변'}],
  ['kites','연 날리기 좋은 때가 언제일까? 공원 두 곳의 바람 세기를 비교하고 알맞은 시간이 되면 알려주면 돼.',
    '연 날리|바람|풍속|공원',{풍속:'풍속|바람|초속',비교:'비교|두 곳|공원별',알림:'알림|알려주|리마인더|통지'}],
  ['yoga','요가 동작들을 골라 내 순서를 짜고 한 자세마다 타이머를 다르게 설정하고 싶어. 마치면 수련 시간을 달력에 남겨줘. 차분한 연보라.',
    '요가|수련|자세',{루틴:'순서|루틴|동작 선택|동작 추가',타이머:'타이머|유지 시간|시간 설정',달력:'달력|캘린더|월별'}],
  ['debate','온라인 토론회에서 손을 들어 발언을 신청하고 찬반 투표를 한 뒤 결과를 확인하는 앱. 화상 통화는 빼줘.',
    '토론|발언|찬반',{발언:'발언|손들기|손 들기',투표:'투표|찬성|반대',결과:'결과|집계|득표|개표'}],
  ['repot','향수 샘플을 시향한 첫 느낌과 세 시간 뒤의 잔향으로 나눠 적고, 비슷한 향끼리 모아서 비교해 보고 싶어. 고급 향수 광고처럼 절제된 느낌으로.',
    '향수|시향|잔향',{첫향:'첫 느낌|첫향|첫 향|탑 노트|첫인상',잔향:'잔향|세 시간|3시간|베이스 노트',비교:'비교|대조|나란히|비슷한|유사한'}]
].map(([id,brief,topic,actions])=>({id,brief,topic,actions}))
const sha=b=>createHash('sha256').update(b).digest('hex')
const fixture=sha(JSON.stringify(briefs))
const tag=process.argv[2]||'current'
assert.match(tag,/^[\w-]{1,48}$/)
const home=new URL('../.local/mobile-design-audit/',import.meta.url)
const out=new URL(tag+'/',home)
await mkdir(out,{recursive:true})
let bundle=new URL('../dist/index.html',import.meta.url)
if(tag==='baseline'){
  const original=new URL('baseline.html',home)
  await copyFile(bundle,original,constants.COPYFILE_EXCL).catch(e=>{if(e.code!=='EEXIST')throw e})
  bundle=original
}
const bundleHash=sha(await readFile(bundle))
// Only the comparison mat and outer phone boundaries are resized. Keep the
// generated markup, flow, inner zoom, padding, colors, type and scrolling.
const mat=`
.cg-grid{display:flex!important;gap:14px!important;align-items:flex-start!important;position:fixed!important;left:0!important;top:0!important;right:auto!important;bottom:auto!important;z-index:5000!important;width:max-content!important;height:max-content!important;background:#e4e7ee!important;padding:12px!important;}
.cg-grid .cg-option,.cg-grid .cg-scene,.cg-grid .cg-preview,.cg-grid .cg-window,.cg-grid .cg-phone{display:block!important;position:relative!important;box-sizing:border-box!important;zoom:1!important;width:360px!important;min-width:360px!important;max-width:360px!important;height:760px!important;min-height:760px!important;max-height:760px!important;transform:none!important;filter:none!important;padding:0!important;margin:0!important;border:0!important;border-radius:0!important;box-shadow:none!important;}
.cg-grid .ph-frame{width:360px!important;height:760px!important;border:0!important;border-radius:0!important;box-shadow:none!important}
.cg-grid .cg-scene>:not(.cg-preview),.cg-grid .cg-description{display:none!important}`

async function inspect({topic,actions}){
  const frames=Array.from(document.querySelectorAll('.cg-grid .ph-frame'))
  await Promise.all(frames.flatMap(f=>Array.from(f.querySelectorAll('img'),i=>i.decode().catch(()=>{}))))
  await document.fonts.ready
  await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
  const style=e=>getComputedStyle(e)
  const rect=e=>e.getBoundingClientRect()
  const normalized=t=>(t||'').replace(/\s+/g,' ').trim()
  const round=Math.round
  function luminance(s){
    const v=s.match(/^rgb\((\d+), (\d+), (\d+)\)$/)
    if(!v)return null
    const [r,g,b]=v.slice(1).map(x=>x/255).map(c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4)
    return .2126*r+.7152*g+.0722*b
  }
  return frames.map((frame,i)=>{
    const box=rect(frame),scroll=frame.querySelector('.ph-scroll')
    const inside=r=>[r.left-box.left,r.top-box.top,r.width,r.height].map(round)
    const visibility=(r,el)=>{
      let left=r.left,top=r.top,right=r.right,bottom=r.bottom
      if(!r.width||!r.height)return 0
      for(let p=el;p&&p!==frame.parentElement;p=p.parentElement){
        const s=style(p)
        if(s.display==='none'||s.visibility!=='visible'||Number(s.opacity)<.05)return 0
        if(s.overflowX!=='visible'){left=Math.max(left,rect(p).left);right=Math.min(right,rect(p).right)}
        if(s.overflowY!=='visible'){top=Math.max(top,rect(p).top);bottom=Math.min(bottom,rect(p).bottom)}
      }
      return Math.max(0,right-left)*Math.max(0,bottom-top)/(r.width*r.height)
    }
    const blocks=Array.from(scroll.querySelectorAll('.co-block[data-kind]'),el=>({
      kind:el.dataset.kind,box:inside(rect(el)),visible:visibility(rect(el),el)>.05
    })).filter(b=>b.box[2]&&b.box[3])
    const nav=frame.querySelector('.uip-dock,.co-nav,nav')
    const navLabels=nav?Array.from(nav.querySelectorAll('button'),b=>normalized(b.innerText||b.ariaLabel||b.title)):[]
    const navType=nav?(nav.dataset.dock||nav.className||'nav'):'none'
    const primary=frame.querySelector('.co-cta')
    const cta=primary?{label:normalized(primary.innerText),form:primary.dataset.form||'default',
      visible:visibility(rect(primary),primary)>.95,box:inside(rect(primary))}:null
    const controls='button,a,[role=button],input,textarea,select'
    const words=[],interactive=[],small=[],lowContrast=[],clipped=[]
    const seen=new Set()
    const walker=document.createTreeWalker(frame,NodeFilter.SHOW_TEXT)
    while(walker.nextNode()){
      const n=walker.currentNode,el=n.parentElement,t=normalized(n.data)
      if(!t||el.closest('.ph-stats,svg,style,script'))continue
      const range=document.createRange()
      range.selectNodeContents(n)
      const lines=Array.from(range.getClientRects()).filter(r=>r.width>1&&r.height>1)
      if(!lines.length)continue
      const s=style(el),control=el.closest(controls)
      // Do not count a whole, partly clipped label as visible wording.
      const fractions=lines.map(r=>visibility(r,el))
      if(fractions.every(f=>f>.85)){
        words.push(t)
        if(control)interactive.push(t)
      }
      if(!fractions.some(f=>f>.5))continue
      let background=null,complex=false,zoom=1
      for(let p=el;p&&p!==frame.parentElement;p=p.parentElement){
        const a=style(p)
        zoom*=parseFloat(a.zoom)||1
        if(+a.opacity!==1||a.filter!=='none'||a.transform!=='none')complex=true
        if(background===null){
          if(a.backgroundImage!=='none')complex=true
          if(a.backgroundColor!=='rgba(0, 0, 0, 0)'){
            background=luminance(a.backgroundColor)
            if(background===null)complex=true
          }
        }
      }
      const size=parseFloat(s.fontSize)*zoom
      const sample={text:t.slice(0,65),box:inside(lines[0]),size:round(size*10)/10}
      if(/[가-힣a-z0-9]{2}/i.test(t)&&size<10.95)small.push(sample)
      const front=luminance(s.color)
      if(!complex&&background!==null&&front!==null&&!el.closest('[aria-disabled=true]')&&s.textShadow==='none'){
        const ratio=(Math.max(front,background)+.05)/(Math.min(front,background)+.05)
        if(ratio<3&&/[가-힣a-z0-9]{2}/i.test(t))lowContrast.push({...sample,ratio:round(ratio*100)/100})
      }
      // Vertical pan and intended carousels/ellipsis are not clipping defects.
      for(let p=el;p&&p!==frame;p=p.parentElement){
        const a=style(p)
        if(a.textOverflow==='ellipsis'||a.webkitLineClamp!=='none'||a.transform!=='none')break
        if(['auto','scroll'].includes(a.overflowX))break
        if(!['clip','hidden'].includes(a.overflowX)||p.scrollWidth<=p.clientWidth+3)continue
        const pr=rect(p)
        if(lines.some(r=>r.left<pr.left-3||r.right>pr.right+3)&&!seen.has(n)){
          clipped.push({...sample,container:inside(pr)})
          seen.add(n)
        }
      }
    }
    for(const el of frame.querySelectorAll('input,textarea')){
      if(el.placeholder&&visibility(rect(el),el)>.95){words.push(el.placeholder);interactive.push(el.placeholder)}
    }
    const hit=(pattern,labels)=>labels.find(t=>new RegExp(pattern,'i').test(t))||null
    // A heading like "유통기한이 얼마 홈" can repeat on every card, even
    // when none of the controls concerns expiration. Expose both counts.
    const header=normalized(frame.querySelector('.co-story strong')?.innerText)
    const stem=header.match(/^(.{2,}) (홈|노트)$/)?.[1]
    const prefix=stem&&words.filter(t=>t.startsWith(stem+' ')).length>=2?stem+' ':''
    const strip=t=>prefix&&t.startsWith(prefix)?t.slice(prefix.length):t
    const neutral=words.filter(t=>t!==header).map(strip)
    if(cta)cta.withoutTitle=strip(cta.label)
    const cues=Object.entries(actions).map(([action,re])=>({action,visible:hit(re,words),control:hit(re,interactive),
      withoutTitle:hit(re,neutral),controlWithoutTitle:hit(re,interactive.map(strip))}))
    return {variant:'ABC'[i],width:box.width,height:box.height,navType,navLabels,cta,
      night:frame.dataset.night==='true',accent:style(frame).getPropertyValue('--p-accent').trim(),
      blocks,order:blocks.map(b=>b.kind).join('/'),
      // Geometry excludes text labels, colors, component names and navigation.
      // Quantize x/y/w/h at roughly 10% of the viewport to absorb small shifts.
      geometry:blocks.filter(b=>b.visible).map(b=>b.box.map((x,j)=>round(x/(j%2?76:36))).join(',')).join('/'),
      topic:hit(topic,words),titlePrefix:prefix,cues,visibleWords:words,controlWords:interactive,
      xOverflow:Math.max(0,scroll.scrollWidth-scroll.clientWidth,frame.scrollWidth-frame.clientWidth),
      clipped,small,lowContrast,brokenImages:Array.from(frame.querySelectorAll('img')).filter(im=>!im.naturalWidth).length}
  })
}

function summarize(all){
  const unique=arr=>new Set(arr).size
  const n=f=>all.filter(f).length
  const cues=all.flatMap(v=>v.cues)
  return {screens:all.length,orders:unique(all.map(v=>v.order)),geometries:unique(all.map(v=>v.geometry)),
    navTypes:unique(all.map(v=>v.navType)),navLabelSets:unique(all.map(v=>v.navLabels.join('/'))),
    noNav:n(v=>v.navType==='none'),ctaForms:unique(all.filter(v=>v.cta).map(v=>v.cta.form)),
    ctaLabels:unique(all.filter(v=>v.cta).map(v=>v.cta.label)),noPrimary:n(v=>!v.cta),primaryVisible:n(v=>v.cta?.visible),
    ctaLabelsWithoutTitle:unique(all.filter(v=>v.cta).map(v=>v.cta.withoutTitle)),
    topicVisible:n(v=>v.topic),requestedCues:cues.length,visibleCues:cues.filter(c=>c.visible).length,
    cuesWithoutTitle:cues.filter(c=>c.withoutTitle).length,controlCuesWithoutTitle:cues.filter(c=>c.controlWithoutTitle).length,
    controlCues:cues.filter(c=>c.control).length,allCuesVisible:n(v=>v.cues.every(c=>c.visible)),
    xOverflow:n(v=>v.xOverflow>3),clippedText:n(v=>v.clipped.length),smallType:n(v=>v.small.length),
    lowContrast:n(v=>v.lowContrast.length),brokenImages:n(v=>v.brokenImages)}
}
const notes=[
 '360×760 CSS px. Screenshots show first viewport. Ordered blocks include off-screen content; geometry uses visible blocks in 10% bins.',
 'Nav types are rendered dock styles. Primary means .co-cta only. An absent primary does not imply no other controls.',
 'Visible cues count first-viewport matching text per requested action per screen. Control cues restrict this to buttons, links or fields. No interaction or flow success is implied.',
 'WithoutTitle strips repeated app prefixes derived from headings ending in 홈 or 노트. Non-control matches also exclude the heading itself.',
 'Review flags count affected screens: horizontal overflow >3px, clipped unellipsized text, text below 11px, estimated solid-color contrast below 3:1. Complex backgrounds skipped. Inspect PNGs before calling defects.',
 'No aesthetic score. Matching words neither prove nor disprove semantic or functional correctness.'
]
const browser=await chromium.launch({channel:'chrome',headless:true})
const cases=[]
try{
  for(const brief of briefs){
    const page=await browser.newPage({offline:true,viewport:{width:1480,height:1020},serviceWorkers:'block',
      deviceScaleFactor:1,reducedMotion:'reduce',locale:'ko-KR',timezoneId:'Asia/Seoul'})
    const errors=[]
    try{
      page.setDefaultTimeout(10000)
      page.on('pageerror',e=>errors.push(e.message.slice(0,140)))
      await page.route('**/*',r=>{
        if(r.request().isNavigationRequest()&&r.request().url()===bundle.href)return r.continue()
        errors.push('Blocked '+r.request().resourceType()+' request')
        return r.abort()
      })
      await page.clock.setFixedTime(new Date('2026-06-17T09:41:00+09:00'))
      await page.goto(bundle.href)
      await page.getByLabel('서비스 아이디어',{exact:true}).fill(brief.brief)
      await page.getByText('기기에서 시안 비교',{exact:true}).click()
      const grid=page.locator('.cg-grid')
      await grid.locator('.ph-frame').nth(2).waitFor()
      await page.addStyleTag({content:mat})
      const variants=await page.evaluate(inspect,brief)
      assert.equal(variants.length,3)
      for(const v of variants){
        assert.deepEqual([v.width,v.height],[360,760])
        assert.ok(v.visibleWords.length&&v.blocks.length,'Empty or changed markup: '+brief.id)
      }
      const file=brief.id+'.png'
      await writeFile(new URL(file,out),await grid.screenshot({animations:'disabled'}))
      assert.deepEqual(errors,[],brief.id)
      const summary=summarize(variants)
      cases.push({...brief,file,summary,variants})
      console.log(brief.id,summary.orders,summary.geometries,summary.navTypes,summary.ctaForms,summary.visibleCues+'/'+summary.requestedCues)
    }finally{await page.close()}
  }
}finally{await browser.close()}
const all=cases.flatMap(c=>c.variants)
const summary=summarize(all)
for(const key of ['orders','geometries','navTypes','ctaForms','ctaLabels']){
  summary['triplesDistinct_'+key]=cases.filter(c=>c.summary[key]===3).length
}
const report={tag,bundleHash,fixture,chrome:browser.version(),notes,summary,cases}
const save=(name,data)=>writeFile(new URL(name,out),data)
await save('report.json',JSON.stringify(report,null,2)+'\n')
if(tag!=='baseline'){
  const previous=await readFile(new URL('baseline/report.json',home),'utf8').catch(e=>{
    if(e.code!=='ENOENT')throw e
  })
  if(previous){
    const before=JSON.parse(previous)
    assert.equal(before.fixture,fixture,'A different set of test inputs was used in the baseline')
    const delta=(a,b)=>Object.fromEntries(Object.keys(a).filter(k=>typeof b[k]==='number').map(k=>[k,b[k]-a[k]]))
    const changes={base:before.bundleHash,current:bundleHash,fixture,summary:delta(before.summary,summary),
      cases:cases.map((c,i)=>({id:c.id,delta:delta(before.cases[i].summary,c.summary)}))}
    await save('changes.json',JSON.stringify(changes,null,2)+'\n')
  }
}
const sections=cases.map(({brief,file,variants,summary:s})=>'<section><h2>'+brief+'</h2><p>블록 순서 '+s.orders+'개 · 위치 구성 '+s.geometries+
  '개 · 메뉴 형태 '+s.navTypes+'개 · 주 버튼 형태 '+s.ctaForms+'개 · 요청 행동 문구 '+s.visibleCues+'/'+s.requestedCues+
  '</p><img width="1132" height="784" src="'+file+'" loading="lazy" alt="세 가지 홈 화면"><div>'+
  variants.map(v=>'<span><b>'+v.variant+'</b> · '+v.navType+' · '+(v.cta?.form||'주 버튼 없음')+'<br>확인된 행동 문구 '+(v.cues.filter(c=>c.visible).map(c=>c.action).join(', ')||'없음')+
    '<br>검토 항목 '+([v.xOverflow>3&&'가로 넘침',v.clipped.length>0&&'글자 잘림',v.small.length>0&&'11px 미만',v.lowContrast.length>0&&'낮은 대비 추정'].filter(Boolean).join(', ')||'없음')+'</span>').join('')+'</div></section>').join('')
await save('index.html','<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>모바일 시안 비교</title>'+
  '<style>body{background:#eff2f6;color:#182134;margin:24px auto;width:min(1164px,96%);font:15px/1.6 system-ui}section{padding:16px;background:white;border-radius:12px;margin:24px 0}h2{font-size:18px;margin:0}div{display:grid;grid-template-columns:repeat(3,1fr);gap:14px;padding:12px}img{width:100%;height:auto}p{color:#45526a}</style>'+
  '<h1>모바일 홈 화면 비교 · '+tag+'</h1><p>요청 '+cases.length+'개 · 시안 '+summary.screens+'개 · 360 × 760 px. 첫 화면에서 요청한 행동과 관련된 문구를 찾았습니다. 실제 동작과 가독성은 별도 확인이 필요합니다.</p>'+sections+'</html>')
console.log(tag,fixture,summary)
