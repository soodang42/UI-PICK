// Run independently of the app bundle with node tests/read.mjs.
import {readFile} from 'node:fs/promises'
import {crc32,deflateRawSync} from 'node:zlib'
import {chromium} from 'playwright'
import ts from 'typescript'
import assert from 'node:assert/strict'

// Create only in-memory fixtures. A mix of stored and DEFLATE entries checks
// the two common encodings for Office and Hancom archives.
function zip(entries){
  const files=[],directory=[]
  let offset=0
  for(const [name,xml,options={}] of entries){
    const path=Buffer.from(name),body=Buffer.from(xml)
    const data=options.store?body:deflateRawSync(body)
    const header=Buffer.alloc(30)
    header.writeUInt32LE(0x04034b50)
    header.writeUInt16LE(20,4)
    header.writeUInt16LE(options.flags||0,6)
    header.writeUInt16LE(options.store?0:8,8)
    header.writeUInt32LE(options.crc??crc32(body),14)
    header.writeUInt32LE(data.length,18)
    header.writeUInt32LE(options.size??body.length,22)
    header.writeUInt16LE(path.length,26)
    const central=Buffer.alloc(46)
    central.writeUInt32LE(0x02014b50)
    central.writeUInt16LE(20,4)
    header.copy(central,6,4,30)
    central.writeUInt32LE(offset,42)
    files.push(header,path,data)
    directory.push(central,path)
    offset+=header.length+path.length+data.length
  }
  const footer=Buffer.alloc(22),index=Buffer.concat(directory)
  footer.writeUInt32LE(0x06054b50)
  footer.writeUInt16LE(entries.length,8)
  footer.writeUInt16LE(entries.length,10)
  footer.writeUInt32LE(index.length,12)
  footer.writeUInt32LE(offset,16)
  return Buffer.concat([...files,index,footer])
}

const raw=await readFile(new URL('../src/intake/read.ts',import.meta.url),'utf8')
const code=ts.transpileModule(raw,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText
const browser=await chromium.launch({channel:'chrome',headless:true})
const page=await browser.newPage({offline:true})
const issues=[]
page.on('pageerror',err=>issues.push(err.message))
page.on('request',req=>{if(/^https?:/.test(req.url()))issues.push(req.url())})
let tests=0
try{
  await page.evaluate(async src=>{
    const url=URL.createObjectURL(new Blob([src],{type:'text/javascript'}))
    try{window.intake=await import(url)}finally{URL.revokeObjectURL(url)}
  },code)
  const types=await page.evaluate(()=>window.intake.fileTypes)
  for(const ext of ['.md','.markdown','.txt','.json','.csv','.tsv','.pdf','.docx','.hwp','.hwpx'])assert(types.split(',').includes(ext))
  async function check(name,data,expected){
    const result=await page.evaluate(async({name,payload})=>{
      const bytes=Uint8Array.from(atob(payload),ch=>ch.charCodeAt(0))
      try{return {text:await window.intake.readBrief(new File([bytes],name))}}
      catch(e){return {error:e.message}}
    },{name,payload:Buffer.from(data).toString('base64')})
    if(expected instanceof RegExp){
      assert.match(result.error||'',expected,name)
      assert.match(result.error,/[가-힣]/)
    }else assert.deepEqual(result,{text:expected},name)
    tests++
  }
  const korean='  # 반려동물 미용\r\n예약과 취소\n'
  await check('기획.MD',korean,korean)
  await check('여행.markdown','\ufeff'+korean,korean)
  await check('문서.txt',Buffer.from('\ufeff'+korean,'utf16le'),korean)
  await check('문서.txt',Buffer.from('\ufeff'+korean,'utf16le').swap16(),korean)
  await check('cp949.csv',[0xc7,0xd1,0xb1,0xdb,0x2c,0x81,0x41],'한글,갂')
  await check('표.tsv','이름\t날짜\n소이\t월요일','이름\t날짜\n소이\t월요일')
  await check('설정.json','{"교환":true}','{"교환":true}')
  const long=await page.evaluate(async()=>{
    const value='긴 한글과 앨범 사진을 찾는 방법😀\n'.repeat(120000)+'끝'
    return (await window.intake.readBrief(new File([value],'내용.txt')))===value
  })
  assert(long)
  const doc='word/document.xml'
  const para=(t,ns='w')=>'<'+ns+':p><'+ns+':r><'+ns+':t>'+t+'</'+ns+':t></'+ns+':r></'+ns+':p>'
  const table=ns=>'<'+ns+':tbl><'+ns+':tr><'+ns+':tc>'+para('예약',ns)+'</'+ns+':tc><'+ns+':tc>'+para('오전',ns)+'</'+ns+':tc></'+ns+':tr></'+ns+':tbl>'
  const word=body=>'<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>'+body+'</w:body></w:document>'
  const body=word(para('기획 &amp; 흐름')+table('w')+'<w:p><w:r><w:t>첫째</w:t><w:tab/><w:t>둘째</w:t><w:br/><w:t>끝</w:t></w:r></w:p>')
  const expected='기획 & 흐름\n예약\t오전\n첫째\t둘째\n끝'
  await check('서비스.docx',zip([[doc,body],['word/media/picture.png','binary']]),expected)
  await check('서비스.docx',zip([[doc,body,{store:true}]]),expected)
  const section=x=>'<hs:sec xmlns:hs="http://www.hancom.co.kr/hwpml/2011/section" xmlns:hp="http://www.hancom.co.kr/hwpml/2011/paragraph">'+x+'</hs:sec>'
  await check('한글.hwpx',zip([
    ['Contents/section10.xml',section(para('끝','hp'))],
    ['Contents/section2.xml',section('<hp:p><hp:run>'+table('hp')+'</hp:run></hp:p>'),{store:true}],
    ['Contents/section0.xml',section(para('시작<hp:lineBreak/>내용','hp'))]
  ]),'시작\n내용\n예약\t오전\n끝')
  await check('유효하지 않음.json','{잘못된 JSON}',/JSON/)
  await check('공백.txt',' \u200b\n\t',/본문/)
  await check('없음.md','',/빈 파일/)
  await check('이전.hwp','fake',/HWP/)
  await check('이전.doc','fake',/DOCX/)
  await check('자료.pdf','fake',/PDF/)
  await check('문서.exe','fake',/지원하지/)
  await check('가짜.txt','%PDF-1.7',/텍스트/)
  await check('기타.md',[0,1,2,3],/텍스트/)
  await check('손상.docx','abc',/본문/)
  await check('한글.hwpx',zip([[doc,body]]),/본문/)
  await check('빈본문.docx',zip([[doc,word('<w:p/>')]]),/본문/)
  await check('암호.docx',zip([[doc,body,{flags:1}]]),/암호/)
  await check('CRC.docx',zip([[doc,body,{crc:0}]]),/본문/)
  await check('중복.docx',zip([[doc,body],[doc,body]]),/본문/)
  await check('큰문서.docx',zip([[doc,body,{size:100*1024*1024}]]),/크거나/)
  await check('용량오류.docx',zip([[doc,body,{size:3}]]),/크거나/)
  await check('형식오류.docx',zip([[doc,'<broken>']]),/본문/)
  await check('외부참조.docx',zip([[doc,'<!DOCTYPE document SYSTEM "https://example.invalid/data">'+body]]),/본문/)
  await check('중첩.docx',zip([[doc,word('<a>'.repeat(140)+para('중첩')+'</a>'.repeat(140))]]),/복잡/)
  assert.deepEqual(issues,[])
  console.log('PASS offline Chrome file reader:',tests,'file cases, long text, picker extensions and no network.')
}finally{await browser.close()}
