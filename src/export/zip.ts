// Stored ZIP entries. Avoids a network/CDN dependency in both the browser and the single file build.
const table=Uint32Array.from({length:256},(_,value)=>{
 let c=value
 for(let i=0;i<8;i++)c=(c&1)?(c>>>1)^0xedb88320:c>>>1
 return c>>>0
})
function crc(data:Uint8Array){
 let c=0xffffffff
 for(const b of data)c=(c>>>8)^table[(c^b)&255]
 return (c^0xffffffff)>>>0
}
function header(size:number){
 const bytes=new Uint8Array(size),view=new DataView(bytes.buffer)
 return {bytes,w:(offset:number,x:number)=>view.setUint16(offset,x,true),d:(offset:number,x:number)=>view.setUint32(offset,x,true)}
}
export function zip(files:Record<string,string|Uint8Array>){
 const enc=new TextEncoder(),body:BlobPart[]=[],directory:BlobPart[]=[]
 let length=0,dirSize=0,count=0
 const now=new Date()
 const time=(now.getHours()<<11)|(now.getMinutes()<<5)|(now.getSeconds()>>1)
 const date=((now.getFullYear()-1980)<<9)|((now.getMonth()+1)<<5)|now.getDate()
 for(const [path,value] of Object.entries(files)){
  if(!path||path.includes('\\')||path.includes(':')||path.split('/').some(s=>!s||s==='..'||s==='.'))throw Error('저장할 파일 이름을 확인해 주세요.')
  const name=enc.encode(path),data=typeof value==='string'?enc.encode(value):new Uint8Array(value)
  const file=header(30),dir=header(46)
  const checksum=crc(data)
  file.d(0,0x04034b50);file.w(4,20);file.w(6,0x800)
  file.w(10,time);file.w(12,date);file.d(14,checksum);file.d(18,data.length);file.d(22,data.length);file.w(26,name.length)
  dir.d(0,0x02014b50);dir.w(4,20);dir.bytes.set(file.bytes.subarray(4),6);dir.d(42,length)
  directory.push(dir.bytes,name);body.push(file.bytes,name,data)
  length+=30+name.length+data.length;dirSize+=46+name.length
  if(++count>65534||length+dirSize>=0xffffffff||name.length>65535)throw Error('내보내는 파일이 너무 큽니다.')
 }
 const end=header(22)
 end.d(0,0x06054b50);end.w(8,count);end.w(10,count);end.d(12,dirSize);end.d(16,length)
 return new Blob([...body,...directory,end.bytes],{type:'application/zip'})
}
