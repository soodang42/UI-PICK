// Offline rendering of numeric channels, light, paths and accessible controls.
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {readFileSync,mkdirSync} from 'node:fs'
const html=readFileSync('dist/index.html','utf8')
const items=[
 '0|stage|편광|h=248 fields=phase,tone bg=#333361 end=#0D0C1C radial=1 fx=phase:30:70:40 fy=36 finish=flat',
 '1|mark||shape=circle x=160 y=124 r=130 fill=#654BC1 end=none radial=1 blend=screen opacity=.65',
 '1|mark||shape=ellipse x=160 y=124 w=204 h=phase:26:100:80 cx=160 cy=124 repeat=19 turn=9.474 fill=none stroke=#988DEB width=.56 opacity=.49 spin=-90',
 '1|mark||shape=ellipse x=160 y=124 w=172 h=90 cx=160 cy=124 rotate=phase:-40:40:40 repeat=12 turn=15 fill=none stroke=#FFDDB5 width=.86 opacity=.54 spin=60',
 '1|mark||shape=circle x=130 y=124 r=69 fill=#CE70B0 end=none radial=1 fx=45 fy=50 opacity=.96 blend=screen tx=phase:-36:36:80',
 '1|mark||shape=path d=M32 158 C83 261 202 -8 284 90 stroke=#EAFBFF fill=none width=1.2 opacity=.7 glow=4',
 '1|mark|빛줄기|shape=path d=M32 158 C83 261 202 -8 284 90 stroke=#FFEEDC fill=none width=2.5 glow=5 reveal=tone:0:100:1 trace=8',
 '1|mark||shape=circle track=M32 158 C83 261 202 -8 284 90 r=3 fill=#E6F3FE glow=4 travel=9 at=80',
 '1|mark|좌표|shape=circle track=M50 124 L270 124 at=tone:0:100:1 r=14 fill=#FFFDD6 end=#D0804B fx=35 fy=28 radial=1 glow=7',
 '1|mark|위상|shape=circle x=160 y=124 r=2 tx=phase:-40:40:80 fill=#FEE6C6',
 '1|mark|극점|shape=circle x=160 y=124 r=1.5 tx=phase:-40:40:40 fill=#FFFADB',
 '1|mark|등불|shape=circle x=42 y=45 r=14 key=light value=1 fill=#F9CC9D active=#9BECD6 glow=98',
 '1|mark||shape=circle x=42 y=45 r=24 fill=#DDEEFF opacity=.2 blend=overlay',
 '1|mark|눈금|shape=line x=118 y=236 w=84 stroke=#89BEED end=#E099D8 width=1.5 blend=multiply',
 '1|mark|점등|shape=text x=42 y=78 fill=#FFFEFF size=10 when=light:1',
 '0|range|위상 이동|key=phase min=-40 max=40 value=0 step=5'
]
const design={name:'잔광',variants:['rail','tabs','bar'].map((nav,i)=>({
 title:'곡선 '+i,reason:'곡선 위에서 빛을 움직여요.',bg:'#151225',ink:'#FEF8EC',accent:'#F3CCB4',round:16,font:'sans',nav,
 pages:[{name:'빛',blocks:[{kind:'layout',label:'조명',items,span:'full'}]}]
}))}
const data=JSON.stringify({idea:'공간에 빛을 그리며 색감을 탐색하는 앱',surface:'app',composition:{origin:'local',design,index:0}})
const browser=await chromium.launch({channel:'chrome'})
mkdirSync('.local/qa',{recursive:true})
try{
 for(const width of [1360,390]){
  const p=await browser.newPage({viewport:{width,height:960},reducedMotion:'reduce'})
  p.setDefaultTimeout(4500)
  const errors=[]
  p.on('pageerror',err=>errors.push(err.message))
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await p.route('**/*',r=>r.request().isNavigationRequest()?r.fulfill({contentType:'text/html',body:html.replace('<body>',()=>'<body><script type="application/json" id="uipick-draft">'+data+'</script>')}):r.abort())
  await p.goto('http://localhost/')
  await p.locator('.cg-hit').first().click()
  const section=p.locator('.cg-try .free-space').first()
  const scene=section.locator('svg.artboard')
  const bead=scene.locator('[aria-label=좌표] circle')
  const x=()=>bead.evaluate(el=>el.getCTM().e/el.ownerSVGElement.getCTM().a)
  const offset=scene.locator('[aria-label=빛줄기] path')
  const animations=()=>scene.evaluate(svg=>svg.getAnimations({subtree:true}).map(a=>a.animationName))
  assert.equal(await scene.locator('radialGradient').count(),4)
  assert.equal(await scene.locator('linearGradient').getAttribute('gradientUnits'),'userSpaceOnUse')
  assert.equal(await scene.locator('[aria-label=눈금]').evaluate(el=>getComputedStyle(el).mixBlendMode),'multiply')
  assert.equal(await scene.locator('[aria-label=등불] feGaussianBlur').getAttribute('stdDeviation'),'14')
  assert.equal(await scene.locator('[aria-label=위상]>g').getAttribute('transform'),await scene.locator('[aria-label=극점]>g').getAttribute('transform'))
  assert.match(await scene.locator('[aria-label=극점]>g').getAttribute('transform'),/^translate\(0 0\)/)
  assert.equal(await offset.getAttribute('stroke-dashoffset'),'50')
  assert.ok(Math.abs(await x()-160)<1)
  assert.deepEqual(await animations(),[])
  await scene.screenshot({path:'.local/qa/stage-art-'+width+'.png'})
  await scene.getByRole('button',{name:'등불'}).click()
  assert.equal(await scene.locator('text').textContent(),'점등')
  await scene.press('ArrowRight')
  assert.equal(await section.getByLabel('위상 이동').inputValue(),'5')
  await scene.press('ArrowDown')
  assert.equal(await offset.getAttribute('stroke-dashoffset'),'49')
  assert.ok(Math.abs(await x()-162.2)<1)
  await p.emulateMedia({reducedMotion:'no-preference'})
  const names=await animations()
  for(const name of ['art-rotate','art-follow','art-draw'])assert.ok(names.includes(name),name)
  await p.emulateMedia({reducedMotion:'reduce'})
  assert.deepEqual(await animations(),[])
  assert.ok(await section.evaluate(x=>x.scrollWidth<=x.clientWidth+1))
  assert.deepEqual(errors,[])
  await p.close()
  console.log(width,'px gradient, track, glow, motion preference, signed and inferred coordinates OK')
 }
}finally{await browser.close()}
