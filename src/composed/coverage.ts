import {cameraRequested,featureCues,localComposition} from './local'
import {lookupCatalog} from '../learned/catalog'
import type {Design,Kind} from './schema'

// A second, independent reading of a brief, used only to decide whether the
// device composition is good enough to show or the paid AI path should take
// over. It shares the feature words with the engine but reads exclusions per
// clause, so a negation the engine missed shows up as a disagreement.
const negation=new RegExp([
 '빼(?!어나|앗)', '뺄', '제외', '(?<!빠짐|끊임|틀림|어김|변함|문제)없이', '없어도', '필요\\s*(?:는|가|도)?\\s*없', '생략', '없애',
 '말고', '말아', '금지', '싫', '원하지', '(?:은|는|도)\\s*없(?!이)',
 '안\\s*(?:되|돼|넣|해|하|쓰|쓸|써|켜|켤|키|보|붙|만들|둘|둬|띄)',
 '(?:넣|두|만들|켜|키|쓰|붙이|달|보여\\s*주|띄우|하)(?:지|진|지는)\\s*(?:않|말|마)'
].join('|'))
// Clause boundaries: sentence punctuation and the connective endings that
// close a request ("~하고", "~하며", "~인데", "~지만", "~니까", "~서").
const boundary=/(?<=[.!?\n,;])|(?<=(?:고|며|면서|는데|은데|지만|니까|으니|서|되)\s)/

// Homographs the engine also sets aside: "시간을 재고" measures time, not
// stock, and "위치를 기록하지 않기" declines a location, not the journal.
function incidental(kind:Kind,match:string,before:string,after:string){
 if(kind==='counter'&&match==='재고'&&/(?:시간|길이|무게|거리|온도|속도)(?:을|를)?\s*$/.test(before))return true
 return match==='기록'&&/^(?:하|되)지\s*(?:않|마|말)/.test(after)&&/(?:을|를|은|는|도)\s*$/.test(before)
}

export type Reading={requested:Kind[];excluded:Kind[]}
export function readBrief(input:string):Reading{
 const text=input.normalize('NFKC')
 const requested=new Set<Kind>(),excluded=new Set<Kind>()
 for(const clause of text.split(boundary)){
  const stop=clause.search(negation)
  for(const [kind,cue] of Object.entries(featureCues) as [Kind,RegExp][]){
   for(const m of clause.matchAll(new RegExp(cue.source,'gi'))){
    const at=m.index!,end=at+m[0].length
    if(incidental(kind,m[0],clause.slice(0,at),clause.slice(end)))continue
    if(stop>=0&&at<stop)excluded.add(kind)
    else requested.add(kind)
   }
  }
 }
 // A camera named as an object ("필름 카메라를 빌리고") is not a live view;
 // the engine already makes that call, so follow it for requests.
 if(!cameraRequested(text))requested.delete('camera')
 // An explicit exclusion wins over a passing mention of the same feature.
 return {requested:[...requested].filter(k=>!excluded.has(k)),excluded:[...excluded]}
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
