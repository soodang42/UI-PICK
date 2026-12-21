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
