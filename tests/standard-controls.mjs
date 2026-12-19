import {build} from 'esbuild'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const content=`import React from 'react'
import {createRoot} from 'react-dom/client'
import './src/base.css'
import {BuiltBlock} from './src/composed/Block'
import {pattern} from './src/composed/schema'
import {compositionVars} from './src/composed/generate'
import './src/composed/actions.css'
import './src/composed/frame.css'
import './src/composed/craft.css'
const blocks=[
 ['hero','함께 만드는 경험',['같은 프로젝트에서 시작하세요.']],
 ['text','내 공간',['이번 주 작업을 이어서 볼 수 있어요.']],
 ['search','검색',['위치|서울', '일정|오후 2시', '환경 설정|세부 옵션']],
 ['choice','한 번에',['15분','30분','45분','60분']],
 ['checklist','준비할 항목',['계획 정하기','준비 완료|내가 확인한 사항']],
 ['stats','작업 현황',['진행 중|2개','완료|12개']],
 ['chart','기록',['이번 달|65%','지난 달|54%']],
 ['button','다음', ['다음'],'horizon'],
 ['list','저장한 자료',['내 공간','일정','검색','보안','보안']],
 ['button','저장하기', []],
 ['cards','메뉴',['홈|첫 번째 페이지','채팅|친구와 이야기','일정|계획 세우기','설정|정보 변경']],
 ['chat','대화',['친구|내일 2시가 괜찮을 것 같아.']],
 ['counter','인원', ['5']],
 ['vote','마음에 드는 장소',['첫 번째 장소|조용한 골목','두 번째 장소|넓은 마당']],
 ['progress','진도', ['완료|68%']],
 ['photo','사진 촬영', []], ['calendar','달력', []],['map','장소',[]],['audio','다시 듣기',[]],
 ['button','추가 저장',['다음'],'orbit'],['field','이름', ['입력하세요']],
 ['button','상세보기',['다음'],'print'],
 ['cards','모음',['첫째|원본','둘째|수정'],'horizon'],
 ['text','보존할 스타일',['내용을 확인해주세요.']],
 ['button','보존할 스타일',[],'plain']
]
function Example({craft,dark,index}){
 let accent=dark?'#9AD7CC':'#227A67'
 const p={screens:[],id:'a'+index,design:{accent,dark},composed:{index:0,design:{variants:[{nav:['tabs','rail','bar','tabs'][index],accent,round:16,bg:dark?'#10151A':'#FAFAFA',ink:dark?'#FFFFFF':'#121619',pages:[]}]}}}
 return <section data-craft={craft} data-composed={p.composed.design.variants[0].nav} className="ph-frame" style={{...compositionVars(p),width:'100%',padding:15,display:'grid',gap:16,gridTemplateColumns:'minmax(0,1fr)'}}>
 {blocks.map(([kind,label,items,look],i)=><BuiltBlock p={p} el={{id:'co-'+i,label, type:pattern[kind],block:{kind,items,label,look},style:label==='보존할 스타일'?{weight:555,size:23,radius:4}:undefined}} key={i} live move={items.length?()=>{}:undefined}/>)}
 </section>
}
createRoot(document.getElementById('root')).render(['line','solid','duo','cut'].map((c,i)=><Example key={i} index={i} craft={c} dark={i%2===1}/>))`
const data=await build({stdin:{contents:content,loader:'tsx',resolveDir:process.cwd()},bundle:true,write:false,outfile:'.local/blocks-test/index.js',target:'chrome114',minify:true,format:'iife',jsx:'automatic',define:{'process.env.NODE_ENV':'"production"'},loader:{'.woff2':'dataurl','.webp':'dataurl'}})
const b=await chromium.launch({channel:'chrome'})
try{
 const p=await b.newPage({viewport:{width:1420,height:1150},reducedMotion:'reduce'})
 p.setDefaultTimeout(7500)
 const errors=[]
 p.on("pageerror",e=>errors.push(e.message))
 await p.route('**/*',r=>r.abort())
 await p.setContent('<style>'+data.outputFiles.find(x=>x.path.endsWith('.css')).text+'#root{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;background:#bbb;align-items:start}body{overflow:auto}</style><div id="root"></div>')
 await p.addScriptTag({content:data.outputFiles.find(x=>x.path.endsWith('.js')).text})
 await p.locator('.co-counter').first().waitFor()
 await p.evaluate(()=>document.fonts.ready)
 let section=p.locator('section[data-craft=duo]')
 const area=k=>section.locator('.co-block[data-kind='+k+']')
 await area('search').locator('input').fill('일정')
 assert.equal(await area('search').locator('button').count(),1)
 await area('list').locator('button').last().click()
 assert.equal(await area('list').locator('button').last().getAttribute('aria-pressed'),'true')
 assert.equal(await area('list').locator('button').nth(3).getAttribute('aria-pressed'),'false')
 await area('counter').locator('button').nth(1).click()
 assert.equal(await area('counter').locator('b').textContent(),'6')
 await area('choice').locator('button').nth(1).click()
 await area('checklist').locator('button').first().click()
 await area('vote').locator('button').first().click()
 await area('chat').locator('input').fill('보내기 확인')
 await area('chat').locator('button').click()
 assert.equal(await area('chat').locator('.co-mine').textContent(),'보내기 확인')
 assert.equal(await area('button').last().locator('button').evaluate(b=>getComputedStyle(b).fontSize),'23px')
 assert.equal(await area('button').last().locator('button').evaluate(b=>getComputedStyle(b).borderRadius),'4px')
 assert.equal(await area('text').last().locator('strong').evaluate(b=>getComputedStyle(b).fontWeight),'555')
 for(const width of [950,1390,2960]){
   await p.evaluate(w=>document.querySelectorAll('section[data-craft]').forEach(el=>el.className=w>1400?'wb-site':'ph-frame'),width)
   await p.setViewportSize({width,height:880})
   assert.deepEqual(await p.locator('.co-block').evaluateAll(bs=>bs.filter(b=>b.scrollWidth>b.clientWidth+1).map(b=>[b.dataset.kind,b.scrollWidth-b.clientWidth,b.offsetWidth])),[],String(width))
 }
 assert.deepEqual(errors,[])
 console.log('PASS all standard controls and explicit user styles')
}finally{await b.close()}
