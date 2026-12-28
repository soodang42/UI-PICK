// node tests/mobile-design-audit.mjs baseline  (pins the original dist locally)
// node tests/mobile-design-audit.mjs after     (uses the current dist)
// The frozen prompts and lexical checks below are test inputs, never training data.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {mkdir,readFile,writeFile,copyFile,constants} from 'node:fs/promises'
import {chromium} from 'playwright'

import {briefs} from './fixtures/mobile-fold.mjs'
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
      await page.getByText('시안 만들기',{exact:true}).click();await page.locator('.qb,.cg-option').first().waitFor({state:'attached'});if(await page.locator('.qb').count())await page.getByText('없어요, AI에 맡길게요').click()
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
