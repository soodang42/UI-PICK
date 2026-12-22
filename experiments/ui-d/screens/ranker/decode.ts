import type {Lexicon} from './terms'

// Each term stores its pair count, a positive IDF and (class, signed weight)
// pairs. The trainer already emits four decimal places. Preserve them exactly.
export function decodeWeights(keys:string[],encoded:string):Lexicon {
 const bytes=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0))
 const view=new DataView(bytes.buffer)
 let offset=0
 const result:Lexicon=Object.create(null)
 for(const key of keys){
  const count=view.getUint8(offset)
  const row=[view.getUint16(offset+1,true)/10000]
  offset+=3
  for(let i=0;i<count;i++){
   row.push(view.getUint8(offset),view.getInt16(offset+1,true)/10000)
   offset+=3
  }
  result[key]=row
 }
 if(offset!==bytes.length)throw new Error('Unexpected intent model size')
 return result
}
