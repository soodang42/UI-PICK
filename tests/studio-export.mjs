import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {crc32} from 'node:zlib'
import {Script} from 'node:vm'

// Build the standalone Studio first: node studio-build.mjs
// All project data in this test belongs to a disposable, offline browser context.
function unzip(bytes){
  const files=new Map()
  let offset=0
  while(bytes.readUInt32LE(offset)===0x04034b50){
    assert.equal(bytes.readUInt16LE(offset+8),0)
    const start=offset+30
    const body=start+bytes.readUInt16LE(offset+26)
    const name=bytes.subarray(start,body).toString()
    const data=bytes.subarray(body,body+bytes.readUInt32LE(offset+18))
    assert.equal(bytes.readUInt32LE(offset+14),crc32(data))
    files.set(name,data)
    offset=body+data.length
  }
  assert.equal(bytes.readUInt32LE(offset),0x02014b50)
  assert.equal(bytes.readUInt32LE(bytes.length-22),0x06054b50)
  assert.equal(bytes.readUInt16LE(bytes.length-12),files.size)
  return files
}

async function pluginSmoke(files,count){
  const manifest=JSON.parse(files.get('manifest.json'))
  assert.deepEqual(manifest.networkAccess.allowedDomains,['none'])
  const roots=[],text=[]
  const node=()=>({width:1,height:1,resize(w,h){this.width=w;this.height=h},rescale(w){this.width*=w},appendChild(){},remove(){}})
  const result=await new Promise((resolve,reject)=>{
    const figma={
      currentPage:{children:[]},viewport:{center:{x:0,y:0},scrollAndZoomIntoView(items){roots.push(...items)}},
      createFrame:node,createRectangle:node,createText(){const n=node();text.push(n);return n},
      createImage(bytes){assert.ok(bytes.length);return {hash:'image'}},base64Decode:s=>Buffer.from(s,'base64'),
      loadFontAsync:async()=>{},createNodeFromSvg:node,closePlugin:resolve
    }
    try{new Script(files.get(manifest.main).toString()).runInNewContext({figma},{timeout:5000})}catch(error){reject(error)}
  })
  assert.match(result,/가져왔어요/)
  assert.equal(roots.length,count)
  assert.ok(text.some(t=>t.characters))
  return text
}

const b=await chromium.launch({channel:'chrome'})
try{
  const p=await b.newPage({offline:true,viewport:{width:1440,height:900}})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
  p.setDefaultTimeout(9000)
  const btn=name=>p.getByRole('button',{name,exact:true}).first().click()
  const save=async()=>{
    const download=p.waitForEvent('download')
    await p.locator('.deliver-save button').click()
    const data=await (await download).createReadStream()
    const chunks=[]
    for await(const chunk of data)chunks.push(chunk)
    return Buffer.concat(chunks)
  }
  const state=()=>p.evaluate(()=>localStorage['uipick.v1.projects'])
  await p.goto(new URL('../demo/ui-pick-studio/UI-PICK-Studio.html',import.meta.url).href)
  await p.getByText('중고 전공책 거래',{exact:true}).first().click()
  await p.locator('.ph-edit [data-element="request"]').first().click()
  const custom='정민 </script> & "보관"'
  await p.getByLabel('요소 문구',{exact:true}).fill(custom)
  await p.getByLabel('요소 배경색',{exact:true}).fill('#de3999')
  await p.waitForFunction(v=>localStorage['uipick.v1.projects']?.includes(v),'#de3999')
  const before=await state()
  await btn('내보내기')
  const n=await p.locator('.deliver-toolbar option').count()
  assert.ok(n>1)
  const html=(await save()).toString()
  assert.ok(!html.includes('uipick.v1.projects')&&!html.includes('대학생을 위한 중고 전공책 거래 앱.'))
  await p.locator('.deliver-choice').last().click()
  const source=unzip(await save())
  assert.ok(source.has('index.html')&&source.has('screens.js')&&source.has('styles.css'))
  assert.ok([...source.keys()].some(x=>x.endsWith('.woff2')))
  await btn('Figma')
  const texts=await pluginSmoke(unzip(await save()),n)
  assert.ok(texts.find(t=>t.characters===custom))
  await p.locator('.deliver-choice').last().click()
  assert.equal(unzip(await save()).size,n)
  await btn('현재 화면만')
  const svg=(await save()).toString()
  assert.ok(await p.evaluate(([data,value])=>{
    const root=new DOMParser().parseFromString(data,'image/svg+xml')
    return !root.querySelector('parsererror,script')&&root.documentElement.textContent.includes(value)
  },[svg,custom]))
  await btn('개발 지시서 · 백업')
  assert.ok(await p.locator('.pick-backup').isVisible())
  await btn('편집기로')
  assert.equal(await state(),before)
  const code=await b.newPage({offline:true})
  await code.setContent(html)
  assert.equal(await code.locator('[data-page]').count(),n)
  await code.locator('[data-page="1"] [data-goto]').first().click()
  await code.locator('[data-page="2"]').waitFor()
  const edited=code.locator('[data-element="request"] button').filter({hasText:custom}).first()
  assert.equal(await edited.evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(222, 57, 153)')
  await btn('새 프로젝트')
  await btn('웹사이트')
  await btn('빈 화면에서 시작')
  await btn('첫 섹션 추가')
  await p.getByText('첫 화면 소개',{exact:true}).first().click()
  await btn('내보내기')
  assert.ok((await save()).toString().includes('data-web-section='))
  await btn('Figma')
  await pluginSmoke(unzip(await save()),1)
  assert.deepEqual(errors,[])
  console.log('Studio export OK · '+n+' app screens, web, editable text, ZIP, SVG, offline navigation, unchanged project')
}finally{
  await b.close()
}
