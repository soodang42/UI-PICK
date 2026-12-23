import {cameraRequested,featureCues,localComposition} from './local'
import {lookupCatalog} from '../learned/catalog'
import type {Design,Kind} from './schema'
import {readClauses,type Reading} from './exclusions'

// Decides whether the device composition is good enough to show or the paid
// AI path should take over, by comparing a clause-by-clause reading of the
// brief with every home the device would offer.
export type {Reading} from './exclusions'
export function readBrief(input:string):Reading{
 const text=input.normalize('NFKC')
 const {requested,excluded}=readClauses(text,featureCues)
 // A camera named as an object ("필름 카메라를 빌리고") is not a live view;
 // the engine already makes that call, so follow it for requests.
 return {requested:cameraRequested(text)?requested:requested.filter(k=>k!=='camera'),excluded}
}

export type Coverage={ok:boolean;unrecognized:boolean;missing:Kind[];leaked:Kind[]}
// Check every home the device would offer, up to the full deck of nine, since
// the person can expand the comparison to all of them.
export function localCoverage(input:string,design:Design=localComposition(input,'app',9)):Coverage{
 const {requested,excluded}=readBrief(input)
 const missing=new Set<Kind>(),leaked=new Set<Kind>()
 for(const v of design.variants){
  const kinds=new Set(v.pages.flatMap(p=>p.blocks.map(b=>b.kind)))
  for(const k of requested)if(!kinds.has(k))missing.add(k)
  for(const k of excluded)if(kinds.has(k))leaked.add(k)
 }
 const unrecognized=!requested.length&&!lookupCatalog(input.normalize('NFKC'))
 return {ok:!unrecognized&&!missing.size&&!leaked.size,unrecognized,missing:[...missing],leaked:[...leaked]}
}
