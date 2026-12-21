// A single sheet is cut locally. Only the selected tile follows an editable
// layer into the saved project, not a remote URL or the whole contact sheet.
const jpeg='data:image/jpeg;base64,'
const tileLimit=45000
const sheetSize=1024

type ArtId=`art${1|2|3|4|5|6|7|8|9}`
export function artId(id:unknown):id is ArtId{
 return typeof id==='string'&&/^art[1-9]$/.test(id)
}

// Do not assign an unverified source to an image, even on project import.
// Inspect frame dimensions before decoding so an oversized JPEG cannot hide
// inside a small data URL. The browser decodes and re-encodes each saved tile.
function jpegSize(data:string,limit:number){
 if(data.length>limit||!data.startsWith(jpeg+'/9j/'))return
 const encoded=data.slice(jpeg.length)
 if(encoded.length%4||!/^[a-zA-Z0-9+/]+={0,2}$/.test(encoded))return
 let raw:string
 try{raw=atob(encoded)}catch{return}
 const byte=(at:number)=>raw.charCodeAt(at)
 const word=(at:number)=>byte(at)*256+byte(at+1)
 if(word(raw.length-2)!==0xffd9)return
 let size=0
 for(let i=2;i<raw.length-4;){
  if(byte(i++)!==255)return
  while(byte(i)===255)i++
  const tag=byte(i++),length=word(i)
  if(!(length>=2&&i+length<raw.length-2))return
  if(tag===0xc0||tag===0xc1||tag===0xc2){
   // Keep 8-bit sequential and progressive frames accepted by the server.
   if(size||length<11||byte(i+2)!==8||word(i+3)!==word(i+5))return
   size=word(i+3)
  }
  if(tag===0xda)return size
  i+=length
 }
}

// Project validation also runs during drag. Bound the number of retained
// strings and avoid repeatedly decoding the same immutable image headers.
const known=new Set<string>()
export function validArtwork(data:unknown):data is string{
 if(typeof data!=='string'||data.length>tileLimit)return false
 if(known.has(data))return true
 const size=jpegSize(data,tileLimit)
 if(!size||size<64||size>352)return false
 if(known.size>=12)known.delete(known.values().next().value!)
 known.add(data)
 return true
}

// Grid lines from an image model need not land exactly at 1/3 and 2/3.
// Measure a sustained change across the central part of the row/column to
// reject local objects. Bound the search and trim both edges of a gutter.
function cut(pixels:Uint8ClampedArray,vertical:boolean,index:number,band:number){
 const stride=vertical?4:sheetSize*4,along=vertical?sheetSize*4:4
 const center=Math.round(index*sheetSize/3),start=Math.round(band*sheetSize/3)
 const edges=[]
 for(let pos=center-24;pos<=center+24;pos++){
  let score=0
  for(let k=start+32;k<start+308;k+=2){
   const i=pos*stride+k*along
   let diff=0
   for(let c=i;c<i+3;c++)diff+=Math.abs(pixels[c]-pixels[c-stride])
   score+=Math.min(diff/3,75)
  }
  edges.push({pos,score:score/138})
 }
 const best=edges.reduce((a,b)=>b.score>a.score?b:a)
 if(best.score<9)return [center-6,center+6]
 const seam=edges.filter(e=>Math.abs(e.pos-best.pos)<=11&&e.score>best.score*.35)
 return [seam[0].pos-5,seam[seam.length-1].pos+5]
}

// One seam detector and JPEG encoder for both the editor and a single-cell
// preview. In the latter case do not encode or retain the other eight cells.
async function openSheet(image:string){
 if(typeof image!=='string'||jpegSize(image,4*1024*1024+jpeg.length)!==sheetSize)throw Error('artwork_sheet')
 const img=new Image()
 img.src=image
 await img.decode()
 if(img.naturalWidth!==sheetSize||img.naturalHeight!==sheetSize)throw Error('artwork_size')
 const sheet=document.createElement('canvas')
 sheet.width=sheet.height=sheetSize
 const ctx=sheet.getContext('2d',{willReadFrequently:true})
 if(!ctx)throw Error('artwork_canvas')
 ctx.drawImage(img,0,0)
 const pixels=ctx.getImageData(0,0,sheetSize,sheetSize).data
 const bands=(vertical:boolean)=>[0,1,2].map(i=>{
  const [a,b]=cut(pixels,vertical,1,i),[c,d]=cut(pixels,vertical,2,i)
  return [[7,a],[b,c],[d,sheetSize-7]]
 })
 const columns=bands(true),rows=bands(false)
 const tile=document.createElement('canvas')
 const brush=tile.getContext('2d')
 if(!brush)throw Error('artwork_canvas')
 return (i:number)=>{
  const row=Math.floor(i/3),column=i%3
  const [x,x2]=columns[row][column],[y,y2]=rows[column][row]
  const side=Math.min(x2-x,y2-y,348)
  tile.width=tile.height=side
  brush.drawImage(sheet,Math.round((x+x2-side)/2),Math.round((y+y2-side)/2),side,side,0,0,side,side)
  for(const quality of [.92,.86,.78,.68,.52,.34,.18]){
   const data=tile.toDataURL('image/jpeg',quality)
   if(validArtwork(data))return data
  }
  throw Error('artwork_encode')
 }
}

export async function splitArtwork(image:string):Promise<string[]>{
 const read=await openSheet(image)
 return Array.from({length:9},(_,i)=>read(i))
}

export async function artworkCell(image:string,index:number):Promise<string>{
 if(!Number.isInteger(index)||index<1||index>9)throw Error('artwork_index')
 const read=await openSheet(image)
 return read(index-1)
}
