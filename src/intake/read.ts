// Local text import only. No URLs, embedded media or scripts are resolved.
const plain=['md','markdown','mdown','mkd','txt','text','json','jsonl','csv','tsv','yaml','yml','log','rst']
export const fileTypes=[...plain,'pdf','docx','hwp','hwpx'].map(ext=>'.'+ext).join(',')
export const readableTypes='PDF·DOCX·HWP·HWPX·TXT·Markdown 등'

class BriefError extends Error {}
function fail(message:string):never{throw new BriefError(message)}
const damaged=()=>fail('문서의 본문을 읽을 수 없어요. 올바른 DOCX 또는 HWPX 파일로 다시 저장해 주세요.')
const oversized=()=>fail('압축 문서의 본문이 너무 크거나 복잡해요. 텍스트만 TXT 또는 Markdown으로 저장해서 넣어 주세요.')
const encrypted=()=>fail('암호가 걸린 문서는 읽을 수 없어요. 암호를 해제한 사본을 넣어 주세요.')
const binary=()=>fail('일반 텍스트 파일이 아니거나 인코딩을 확인하기 어려워요. UTF-8 또는 한글(CP949) 텍스트로 저장해 주세요.')
const badControl=/[\u0000-\u0008\u000b\u000e-\u001f\u007f]/
const empty=/^[\s\u200b\u200c\u200d\u2060\ufeff]*$/

function encoding(prefix:Uint8Array){
  if(prefix[0]===0xff&&prefix[1]===0xfe)return 'utf-16le'
  if(prefix[0]===0xfe&&prefix[1]===0xff)return 'utf-16be'
  if(prefix[0]===0xef&&prefix[1]===0xbb&&prefix[2]===0xbf)return 'utf-8'
}

// Read the full text in chunks, preserving newlines, indentation and trailing
// text. A failed UTF-8 pass can be retried from the original File, without
// retaining a second full binary copy in memory.
async function plainText(file:File,prefix:Uint8Array){
  const bom=encoding(prefix)
  const read=async(charset:string)=>{
    const decoder=new TextDecoder(charset,{fatal:true})
    const stream=file.stream().getReader(),chunks:string[]=[]
    let done=false
    try{
      while(!done){
        const step=await stream.read()
        done=step.done
        const chunk=decoder.decode(step.value,{stream:!done})
        if(badControl.test(chunk))binary()
        chunks.push(chunk)
      }
      return chunks.join('')
    }finally{
      if(!done)await stream.cancel().catch(()=>{})
      stream.releaseLock()
    }
  }
  try{return await read(bom||'utf-8')}
  catch(e){
    if(!(e instanceof TypeError))throw e
    if(bom)binary()
    // The Encoding Standard's EUC-KR decoder covers the CP949 extension.
    try{return await read('euc-kr')}catch(error){if(error instanceof TypeError)binary();throw error}
  }
}

// Only document XML is inflated. Large photos, fonts and attachments stay
// inside the original Blob. The budgets below never apply to plain text.
const MiB=1024*1024
const limits={entries:8192,directory:4*MiB,sections:256,part:12*MiB,total:24*MiB,markup:480000,depth:128}
type Entry={name:string;index:number;offset:number;method:number;packed:number;size:number;crc:number}
async function bytes(file:Blob,offset:number,size:number){
  if(offset<0||size<0||offset+size>file.size)damaged()
  return new Uint8Array(await file.slice(offset,offset+size).arrayBuffer())
}
function fields(data:Uint8Array){
  const view=new DataView(data.buffer,data.byteOffset,data.byteLength)
  return {u16:(i:number)=>view.getUint16(i,true),u32:(i:number)=>view.getUint32(i,true)}
}
async function directory(file:File,word:boolean){
  // End of central directory plus the longest possible ZIP comment.
  const len=Math.min(file.size,65535+22)
  const tail=fields(await bytes(file,file.size-len,len))
  let end=len-22
  while(end>=0&&(tail.u32(end)!==0x06054b50||end+22+tail.u16(end+20)!==len))end--
  if(end<0||tail.u16(end+4)||tail.u16(end+6)||tail.u16(end+8)!==tail.u16(end+10))damaged()
  const n=tail.u16(end+10),size=tail.u32(end+12),start=tail.u32(end+16)
  if(n>limits.entries||size>limits.directory)oversized()
  if(start+size>file.size-len+end)damaged()
  const data=await bytes(file,start,size),dir=fields(data)
  const names=new TextDecoder(),parts:Entry[]=[],seen=new Set<number>()
  let at=0,total=0,packedTotal=0
  for(let j=0;j<n;j++){
    if(at+46>size||dir.u32(at)!==0x02014b50||dir.u16(at+34)!==0)damaged()
    const nameEnd=at+46+dir.u16(at+28)
    const next=nameEnd+dir.u16(at+30)+dir.u16(at+32)
    if(next>size)damaged()
    const name=names.decode(data.subarray(at+46,nameEnd))
    const section=/^Contents\/section([0-9]{1,8})\.xml$/i.exec(name)
    if(word?/^word\/document\.xml$/i.test(name):!!section){
      if(dir.u16(at+8)&0x41)encrypted()
      const part={name,index:word?0:Number(section![1]),method:dir.u16(at+10),crc:dir.u32(at+16),
        packed:dir.u32(at+20),size:dir.u32(at+24),offset:dir.u32(at+42)}
      if(seen.has(part.index)||!part.packed||!part.size||![0,8].includes(part.method))damaged()
      seen.add(part.index)
      total+=part.size
      packedTotal+=part.packed
      if(parts.length>=limits.sections||part.size>limits.part||total>limits.total||
        packedTotal>limits.total+MiB||(part.size>MiB&&part.size>part.packed*250))oversized()
      parts.push(part)
    }
    at=next
  }
  if(!parts.length)damaged()
  return {start,parts:parts.sort((a,b)=>a.index-b.index)}
}
const crcTable=Uint32Array.from({length:256},(_,v)=>{
  for(let i=0;i<8;i++)v=(v>>>1)^((v&1)?0xedb88320:0)
  return v>>>0
})
function checksum(data:Uint8Array){
  let crc=0xffffffff
  for(let i=0;i<data.length;i++)crc=(crc>>>8)^crcTable[(crc^data[i])&255]
  return (crc^0xffffffff)>>>0
}
async function inflate(blob:Blob,size:number){
  let decoder:DecompressionStream
  try{decoder=new DecompressionStream('deflate-raw')}
  catch{return fail('이 브라우저는 문서 압축을 풀 수 없어요. 최신 Chrome에서 열거나 TXT 파일을 넣어 주세요.')}
  // Bound the compressed input in each pull as well as the decoded output.
  let offset=0
  const source=new ReadableStream<Uint8Array<ArrayBuffer>>({
    async pull(controller){
      if(offset===blob.size){controller.close();return}
      const block=await bytes(blob,offset,Math.min(8192,blob.size-offset))
      offset+=block.length
      controller.enqueue(block)
    }
  })
  const stream=source.pipeThrough(decoder).getReader()
  const out=new Uint8Array(size)
  let used=0,done=false
  try{
    while(true){
      const step=await stream.read()
      if(step.done){done=true;break}
      if(used+step.value.length>size)oversized()
      out.set(step.value,used)
      used+=step.value.length
    }
  }finally{
    if(!done)await stream.cancel().catch(()=>{})
    stream.releaseLock()
  }
  if(used!==size)damaged()
  return out
}
async function xmlText(file:File,part:Entry,central:number){
  const local=fields(await bytes(file,part.offset,30))
  if(local.u32(0)!==0x04034b50||local.u16(8)!==part.method)damaged()
  if(local.u16(6)&0x41)encrypted()
  const nameAt=part.offset+30,nameSize=local.u16(26),at=nameAt+nameSize+local.u16(28)
  if(at+part.packed>central||nameSize!==part.name.length)damaged()
  if(new TextDecoder().decode(await bytes(file,nameAt,nameSize))!==part.name)damaged()
  if(!part.method&&part.packed!==part.size)damaged()
  const data=part.method?await inflate(file.slice(at,at+part.packed),part.size):await bytes(file,at,part.size)
  if(checksum(data)!==part.crc)damaged()
  return new TextDecoder(encoding(data)||'utf-8',{fatal:true}).decode(data)
}

function extract(xml:string,word:boolean){
  if(/<!\s*(?:DOCTYPE|ENTITY)|<\?xml-stylesheet/i.test(xml))damaged()
  const doc=new DOMParser().parseFromString(xml,'application/xml')
  const root=doc.documentElement
  if(doc.getElementsByTagNameNS('*','parsererror').length)damaged()
  if(word?root.localName!=='document':!['sec','section'].includes(root.localName))damaged()
  const body=word?doc.getElementsByTagNameNS('*','body')[0]:root
  if(!body)damaged()
  const out:string[]=[]
  function line(){
    if(out.length&&out.at(-1)!=='\n'&&out.at(-1)!=='\t')out.push('\n')
  }
  function visit(el:Element,depth:number,text=false){
    if(depth>limits.depth)oversized()
    const tag=el.localName
    if(tag.endsWith('Pr')||['del','moveFrom','instrText','delText','Fallback','script','style'].includes(tag))return
    if(tag==='tab'){out.push('\t');return}
    if(tag==='br'||tag==='cr'||tag==='lineBreak'){out.push('\n');return}
    if(tag==='nbSpace'||tag==='fwSpace'){out.push(' ');return}
    if(tag==='noBreakHyphen'){out.push('\u2011');return}
    if(tag==='tbl'||tag==='tr')line()
    let cells=0
    for(let n=el.firstChild;n;n=n.nextSibling){
      if(n.nodeType===1){
        const child=n as Element
        if(child.localName==='tc'){
          if(cells++)out.push('\t')
          const base=out.length
          visit(child,depth+1)
          if(out.length>base&&out.at(-1)==='\n')out.pop()
        }else visit(child,depth+1,text||tag==='t')
      }else if((text||tag==='t')&&(n.nodeType===3||n.nodeType===4)&&n.nodeValue){
        out.push(n.nodeValue)
      }
    }
    if(tag==='tr')out.push('\n')
    else if(tag==='p'||tag==='tbl')line()
  }
  visit(body,0)
  if(out.at(-1)==='\n')out.pop()
  return out.join('')
}
async function documentText(file:File,word:boolean){
  try{
    const {parts,start}=await directory(file,word)
    const sections:string[]=[]
    let budget=limits.markup
    for(const part of parts){
      const xml=await xmlText(file,part,start)
      // Reject pathological markup before the XML parser allocates a tree.
      for(let i=0;i<xml.length;i++)if(xml.charCodeAt(i)===60&&--budget<0)oversized()
      const text=extract(xml,word)
      if(text.trim())sections.push(text)
    }
    return sections.join('\n')
  }catch(error){
    if(error instanceof BriefError)throw error
    return damaged()
  }
}
async function hwpText(data:ArrayBuffer){
 const {documentWorker}=await import('./document-worker')
 const worker=documentWorker('hwp')
 let timer:number|undefined
 try{
  return await new Promise<string>((resolve,reject)=>{
   timer=window.setTimeout(()=>reject(Error('HWP를 읽는 데 시간이 너무 오래 걸려요.')),12_000)
   worker.onmessage=({data})=>data.error?reject(Error(data.error)):resolve(data.text)
   worker.onerror=()=>reject(Error('HWP 본문을 읽지 못했어요. 한글에서 HWPX로 다시 저장해 주세요.'))
   worker.postMessage(data,[data])
  })
 }finally{clearTimeout(timer);worker.terminate()}
}

export async function readBrief(file:File):Promise<string>{
  try{
    if(!file||!file.size)fail('빈 파일이에요. 내용이 있는 문서를 선택해 주세요.')
    const ext=/\.([^.]+)$/.exec(file.name)?.[1].toLowerCase()||''
    if(ext==='doc')fail('Word DOC는 Word에서 DOCX로 다시 저장해 주세요.')
    if(['gif','png','jpg','jpeg','webp','svg','bmp','heic'].includes(ext))fail('이미지는 홈의 이미지 첨부에서 선택해 주세요.')
    if(ext==='pdf'||ext==='hwp'){
      if(file.size>12*MiB)fail(ext.toUpperCase()+'는 12MB까지 읽을 수 있어요. 필요한 부분만 넣어 주세요.')
      const signature=String.fromCharCode(...await bytes(file,0,Math.min(file.size,8)))
      if(ext==='pdf'?!signature.startsWith('%PDF-'):!signature.startsWith('\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1'))
        fail(ext.toUpperCase()+' 파일 형식을 확인해 주세요.')
      const data=await file.arrayBuffer()
      try{return ext==='pdf'?await (await import('./pdf')).pdfText(data):await hwpText(data)}
      catch(error){return fail(error instanceof Error?error.message:'문서 본문을 읽지 못했어요.')}
    }
    const doc=ext==='docx'||ext==='hwpx'
    if(!doc&&!plain.includes(ext))fail('지원하지 않는 파일 형식이에요. '+readableTypes+' 형식을 선택해 주세요.')
    const prefix=await bytes(file,0,Math.min(file.size,8))
    const sig=String.fromCharCode(...prefix)
    if(doc&&sig.startsWith('\xd0\xcf\x11\xe0'))encrypted()
    if(!doc&&/^(?:%PDF-|PK\x03\x04|\xd0\xcf\x11\xe0|GIF8|\x89PNG|\xff\xd8\xff|Rar!)/.test(sig))binary()
    const text=doc?await documentText(file,ext==='docx'):await plainText(file,prefix)
    if(empty.test(text))fail('읽을 수 있는 본문이 없어요. 글자가 들어 있는 문서를 선택해 주세요.')
    if(ext==='json'){
      try{JSON.parse(text)}catch{fail('JSON 형식을 확인해 주세요. 일반 문장이라면 TXT 파일로 저장해 주세요.')}
    }
    return text
  }catch(error){
    if(error instanceof BriefError)throw error
    return fail('파일을 읽지 못했어요. 파일이 열리는지 확인하고 다시 선택해 주세요.')
  }
}
