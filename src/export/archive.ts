type FileData = string | Uint8Array
const table = Uint32Array.from({length:256},(_,v)=>{
  for(let i=0;i<8;i++) v = (v >>> 1) ^ ((v & 1) ? 0xedb88320 : 0)
  return v
})
function crc32(data:Uint8Array){
  let c=0xffffffff
  for (const value of data) c=table[(c^value)&255]^(c>>>8)
  return (c^0xffffffff)>>>0
}

// Small offline ZIP writer. UTF-8 names and STORE avoid network/CDN dependencies.
export function zip(files:Record<string,FileData>){
  const encoder=new TextEncoder(), data:BlobPart[]=[], directory:BlobPart[]=[]
  let offset=0, size=0
  for(const [path,body] of Object.entries(files)){
    const name=encoder.encode(path)
    const bytes=typeof body==='string'?encoder.encode(body):body
    const head=new DataView(new ArrayBuffer(30))
    head.setUint32(0,0x04034b50,true)
    head.setUint16(4,20,true)
    head.setUint16(6,0x800,true)
    head.setUint16(12,33,true)
    head.setUint32(14,crc32(bytes),true)
    head.setUint32(18,bytes.length,true)
    head.setUint32(22,bytes.length,true)
    head.setUint16(26,name.length,true)
    data.push(head,name,bytes as BlobPart)
    const entry=new DataView(new ArrayBuffer(46))
    entry.setUint32(0,0x02014b50,true)
    entry.setUint16(4,20,true)
    new Uint8Array(entry.buffer,6,26).set(new Uint8Array(head.buffer,4))
    entry.setUint32(42,offset,true)
    directory.push(entry,name)
    size+=46+name.length
    offset+=30+name.length+bytes.length
  }
  const end=new DataView(new ArrayBuffer(22)), count=directory.length/2
  if(!count||count>65535||size+offset>0xffffffff)throw new Error('한 번에 저장하기 어려운 크기예요. 화면을 하나씩 저장해 주세요.')
  end.setUint32(0,0x06054b50,true)
  end.setUint16(8,count,true)
  end.setUint16(10,count,true)
  end.setUint32(12,size,true)
  end.setUint32(16,offset,true)
  return new Blob([...data,...directory,end],{type:'application/zip'})
}

export const safeName=(name:string)=>name.replace(/[\\/:*?"<>|\u0000-\u001f]/g,'-').trim().slice(0,58).replace(/[. ]+$/,'') || 'UI PICK'
export function saveFile(filename:string,blob:Blob){
  const link=document.createElement('a')
  const url=URL.createObjectURL(blob)
  link.download=filename
  link.href=url
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(()=>URL.revokeObjectURL(url),60000)
}
