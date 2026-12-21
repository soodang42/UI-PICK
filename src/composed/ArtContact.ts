// Prepare exactly one square preview locally. No storage, network access,
// project lookup or fallback to another image. A rectangular placement takes
// a further centre crop and may add a shadow when the screen is rendered.
import {artworkCell,validArtwork} from './ProjectArt'

const size=224
type Source=string|readonly {image:string}[]|null|undefined

// The visible square is 1/1.03 of a built-in cell, centred on the same
// point as the CSS transform. Keep the fractional edges of the 4x4 sheet.
export function builtinFrame(id:unknown){
 if(typeof id!=='string')return
 const match=/^(?:(sea|sport)([1-9])|(daily)([1-9]|1[0-6]))$/.exec(id)
 if(!match)return
 const group=(match[1]||match[3]) as 'sea'|'sport'|'daily'
 const i=Number(match[2]||match[4])-1,n=group==='daily'?4:3
 return {group,x:(i%n+.5)/n,y:(Math.floor(i/n)+.5)/n,percent:n*103}
}

async function preview(data:string,frame?:NonNullable<ReturnType<typeof builtinFrame>>){
 const img=new Image()
 img.src=data
 await img.decode()
 const n=img.naturalWidth
 if(!n||n!==img.naturalHeight||(!frame&&(n<64||n>352)))return
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=size
 const ctx=canvas.getContext('2d')
 if(!ctx)return
 const side=frame?n*100/frame.percent:n
 const x=frame?n*frame.x-side/2:0,y=frame?n*frame.y-side/2:0
 ctx.imageSmoothingQuality='high'
 ctx.drawImage(img,x,y,side,side,0,0,size,size)
 // Always re-encode, even for a 224px input. Retain no source metadata.
 for(const q of [.91,.84,.75,.62,.45,.28]){
  const url=canvas.toDataURL('image/jpeg',q)
  if(validArtwork(url))return url
 }
}

/** Only a tile explicitly selected by the caller, never an arbitrary URL. */
export async function artContactTile(image:unknown):Promise<string|undefined>{
 try{
  if(validArtwork(image))return await preview(image)
 }catch{return}
}

/** One-based, row-major index into the original JPEG sheet or commission(). */
export async function artContact(source:Source,index:number):Promise<string|undefined>{
 if(!Number.isInteger(index)||index<1||index>9)return
 try{
  if(typeof source==='string')return artContactTile(await artworkCell(source,index))
  if(Array.isArray(source)&&source.length===9)return artContactTile(source[index-1]?.image)
 }catch{return}
}

/** Only these three local assets are embedded by esbuild. No dynamic paths.
 * Defer media imports so the JPEG utilities also load in non-browser tests. */
export async function builtinArtContact(id:unknown):Promise<string|undefined>{
 const frame=builtinFrame(id)
 if(!frame||typeof document==='undefined')return
 try{
  const {default:data}=frame.group==='daily'?await import('../media/daily.webp'):
   frame.group==='sport'?await import('../media/sport.webp'):await import('../media/sea.webp')
  if(typeof data==='string'&&data.startsWith('data:image/webp;base64,'))return await preview(data,frame)
 }catch{return}
}
