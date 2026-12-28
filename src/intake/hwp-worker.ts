import {read} from 'cfb'

const maxBody=24*1024*1024
const maxText=450_000
const extended=new Set([1,2,3,4,5,6,7,8,9,11,12,14,15,16,17,18,19,20,21,22,23])
const decoder=new TextDecoder('utf-16le',{fatal:true})

async function decompress(blob:Blob,format:'deflate-raw'|'gzip',limit:number){
 const stream=blob.stream().pipeThrough(new DecompressionStream(format)).getReader()
 const chunks:Uint8Array<ArrayBuffer>[]=[]
 let length=0
 try{
  while(true){
   const {value,done}=await stream.read()
   if(done)break
   length+=value.length
   if(length>limit)throw Error('HWP 본문이 너무 커요. 필요한 부분만 넣어 주세요.')
   chunks.push(value)
  }
 }finally{
  await stream.cancel().catch(()=>{})
 }
 return new Uint8Array(await new Blob(chunks).arrayBuffer())
}

async function inflate(section:Uint8Array<ArrayBuffer>,limit:number){
 try{return await decompress(new Blob([section]),'deflate-raw',limit)}
 catch(error){
  if(!(error instanceof TypeError)||section.length<=8)throw error
  // Hancom-authored streams can append a CRC32 and size to the raw DEFLATE.
  // A gzip header enables the browser to verify both trailer fields.
  const declared=new DataView(section.buffer).getUint32(section.length-4,true)
  if(declared>limit)throw Error('HWP 본문이 너무 커요.')
  const header=new Uint8Array([0x1f,0x8b,8,0,0,0,0,0,0,255])
  return decompress(new Blob([header,section]),'gzip',limit)
 }
}

function paragraph(bytes:Uint8Array){
 const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength)
 const runs:string[]=[]
 let start=0
 for(let offset=0;offset+1<bytes.length;offset+=2){
  const code=view.getUint16(offset,true)
  if(code>=32)continue
  if(offset>start)runs.push(decoder.decode(bytes.subarray(start,offset)))
  if(code===9)runs.push('\t')
  else if(code===10||code===13)runs.push('\n')
  else if(code===24)runs.push('-')
  else if(code===30||code===31)runs.push(' ')
  if(extended.has(code))offset+=14
  start=offset+2
 }
 if(start<bytes.length)runs.push(decoder.decode(bytes.subarray(start)))
 return runs.join('').trim()
}

async function readHwp(data:ArrayBuffer){
 const container=read(new Uint8Array(data),{type:'array'})
 const root=container.FullPaths[0]
 const header=container.FileIndex[container.FullPaths.indexOf(root+'FileHeader')]?.content
 if(!header||header.length<40||!new TextDecoder().decode(Uint8Array.from(header.slice(0,17))).startsWith('HWP Document File'))
  throw Error('한글 5.0 HWP 문서만 읽을 수 있어요. 한글에서 HWPX로 저장할 수도 있어요.')
 const flags=new DataView(Uint8Array.from(header).buffer).getUint32(36,true)
 if(flags&22)throw Error('암호 또는 배포 보호가 설정된 HWP는 읽을 수 없어요.')
 const sections=container.FullPaths.map((path,index)=>{
  const match=/^BodyText\/Section(\d+)$/.exec(path.slice(root.length))
  return match&&{index,sequence:Number(match[1])}
 }).filter(part=>part!==null)
 if(!sections.length||sections.length>120)throw Error('읽을 수 있는 HWP 본문이 없거나 문서가 너무 커요.')
 const lines:string[]=[]
 let bytesLeft=maxBody,chars=0
 for(const {index} of sections.sort((a,b)=>a.sequence-b.sequence)){
  const entry=container.FileIndex[index]
  if(entry.type!==2||!entry.content||entry.content.length>bytesLeft)throw Error('HWP 본문이 너무 커요.')
  const packed=Uint8Array.from(entry.content)
  const section=(flags&1)?await inflate(packed,bytesLeft):packed
  bytesLeft-=section.length
  const view=new DataView(section.buffer,section.byteOffset,section.byteLength)
  for(let at=0;at<section.length;){
   const record=view.getUint32(at,true);at+=4
   let length=record>>>20
   if(length===0xfff){length=view.getUint32(at,true);at+=4}
   if(at+length>section.length)throw Error('HWP 본문 구조를 읽지 못했어요.')
   if((record&1023)===67){
    const line=paragraph(section.subarray(at,at+length))
    chars+=line.length+1
    if(chars>maxText)throw Error('HWP 본문이 너무 길어요. 필요한 부분만 넣어 주세요.')
    if(line)lines.push(line)
   }
   at+=length
  }
 }
 if(!lines.length)throw Error('읽을 수 있는 HWP 본문이 없어요. 선택할 수 있는 글자가 있는 파일을 넣어 주세요.')
 return lines.join('\n')
}

self.onmessage=async({data}:MessageEvent<ArrayBuffer>)=>{
 try{self.postMessage({text:await readHwp(data)})}
 catch(error){self.postMessage({error:error instanceof Error&&/^HWP|^한글|^암호|^읽을/.test(error.message)?
  error.message:'HWP 본문을 읽지 못했어요. 한글에서 HWPX로 다시 저장해 주세요.'})}
}
