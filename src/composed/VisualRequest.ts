import {artContact,builtinArtContact} from './ArtContact'
import {needsPicture,type Painting} from './Commission'
import type {Plan} from './schema'

// Only new proposals reach this function. The artwork comes from the current
// commissioning response or an internal ID. No user media or project snapshots.
export async function visualRequest(body:Record<string,unknown>, enabled:boolean|undefined,
 plan:Plan,index:number,art?:Painting[]){
 const base=JSON.stringify(body),s=plan.sketches?.[index]
 if(!enabled||!s?.beat||index<0||index>=9)return base
 const image=art&&needsPicture(s.art)?await artContact(art,index+1):await builtinArtContact(s.asset)
 if(!image)return base
 const json=JSON.stringify({...body,vision:true,artContact:image})
 // The full brief always has priority. Server caps JSON requests at 64 KiB.
 return new TextEncoder().encode(json).length<=65536?json:base
}

// Only a returned design-specific error can consume an individual slot. A
// service, privacy, credit or network failure always stops the entire job.
export function skipInvalid(code:string){
 return ['output_limit','missing_layout','repeat','missing_flow','target','invalid_json','schema'].includes(code)
}
export function originalSlot(index:number,omitted?:ReadonlySet<number>){
 let slot=index
 for(const n of Array.from(omitted??[]).sort((a,b)=>a-b))if(n<=slot)slot++
 return slot
}
export function skippedNote(omitted:ReadonlySet<number>){
 return [...omitted].map(i=>i+1).join('·')+'번은 완성하지 못해 건너뛰었어요. 자동으로 다시 요청하지 않았어요.'
}
