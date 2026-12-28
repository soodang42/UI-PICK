import type {Kind} from './schema'

// Reads a brief one clause at a time and separates the features it asks for
// from the ones it rules out. A feature word that comes before a negation in
// the same clause is excluded ("초대하는 기능은 뺄래", "통계까지 낼 필요는
// 없어"); one that comes after it is still requested ("카메라 없이 사진을
// 첨부하고"). The engine uses the exclusions as a final filter and the
// coverage check uses both lists to judge the device drafts.
// Verbs whose negation states a purpose rather than an exclusion: "잊지 않게"
// (so I don't forget), "놓치지 않도록", "하루도 안 빠지고".
const purpose='잊|놓치|까먹|빠뜨리|빼먹|빠지|늦|헷갈리|거르|지나치|미루|밀리|끊기'
const negation=new RegExp([
 // Words that exclude on their own.
 '빼(?!어나|앗)', '뺄', '제외', '(?<!빠짐|끊임|틀림|어김|변함|문제)없이', '없어도', '필요\\s*(?:는|가|도)?\\s*없', '생략', '없애',
 '말고', '말아', '금지', '싫', '(?:은|는|도)\\s*없(?!이)',
 // Any verb + 지 않/말/마: "틀지 않을", "보여 주진 말고", "만들지 마".
 '(?<=[가-힣])(?<!'+purpose+')(?:지|진|지는|지도)\\s*(?:않|말|마(?=$|[\\s.,!?~]|세요|요|라))',
 // 안 + any verb as a separate word: "안 봐도", "안 틀어", "안 올려".
 '(?<![가-힣])안\\s+(?!'+purpose+')[가-힣]',
 // Common attached forms: "안돼", "안넣어", "안봐도".
 '(?<![가-힣])안(?:되|돼|넣|해|하|쓰|써|켜|키|보|봐|붙|만들|둬|띄|올리|올려|틀)'
].join('|'))
// Clause boundaries: sentence punctuation and the connective endings that
// close a request ("~하고", "~하며", "~인데", "~지만", "~니까", "~서").
const boundary=/(?<=[.!?\n,;])|(?<=(?:고|며|면서|는데|은데|지만|니까|으니|(?<![독문순도])서|되)\s)/

// Homographs: "시간을 재고" measures time, not stock, and "위치를 기록하지
// 않기" declines a location, not the journal.
function incidental(kind:Kind,match:string,before:string,after:string){
 if(kind==='counter'&&match==='재고'&&/(?:시간|길이|무게|거리|온도|속도)(?:을|를)?\s*$/.test(before))return true
 return match==='기록'&&/^(?:하|되)지\s*(?:않|마|말)/.test(after)&&/(?:을|를|은|는|도)\s*$/.test(before)
}

// "사진은 빼지 말고" requests that the feature be kept. Resolve this
// before either the word-level or clause-level exclusion pass sees "빼".
export function normalizeRequest(input:string){
 return input.normalize('NFKC').replace(/(?:빼|제외하|생략하|없애)지\s*(?:말고|말아(?:\s*줘)?|마(?:세요|요|라)?(?=$|[\s.,!?~]))/g,'유지하고')
}

export type Reading={requested:Kind[];excluded:Kind[]}
export function readClauses(input:string,cues:Partial<Record<Kind,RegExp>>):Reading&{conflicts:Kind[]}{
 const text=normalizeRequest(input)
 const requested=new Set<Kind>(),excluded=new Set<Kind>()
 const clauses=text.split(boundary)
 for(const [i,clause] of clauses.entries()){
  let stop=clause.search(negation)
  // A clause cut at a reason ending ("채팅은 따로 하니까 빼고요") may leave
  // its verb in the next one. When that next clause opens with a negation and
  // this one has none, the negation covers this clause too.
  // A short verb stem may come first ("넣지 마세요") as long as it names no feature.
  const next=clauses[i+1]?.trimStart()??''
  const lead=next.search(negation)
  // A new sentence may exclude an unknown feature ("결제는 빼 줘").
  // Only inherit a trailing negation across a connective, not a full stop.
  if(stop<0&&!/[.!?。！？\n]\s*$/.test(clause)&&lead>=0&&lead<=6&&!Object.values(cues).some(cue=>cue!.test(next.slice(0,lead))))stop=clause.length
  for(const [kind,cue] of Object.entries(cues) as [Kind,RegExp][]){
   for(const m of clause.matchAll(new RegExp(cue.source,'gi'))){
    const at=m.index!,end=at+m[0].length
    if(incidental(kind,m[0],clause.slice(0,at),clause.slice(end)))continue
    if(stop>=0&&at<stop)excluded.add(kind)
    else requested.add(kind)
   }
  }
 }
 // An explicit exclusion wins over a passing mention of the same feature.
 return {requested:[...requested].filter(k=>!excluded.has(k)),excluded:[...excluded],conflicts:[...requested].filter(k=>excluded.has(k))}
}

// The brief without the parts it rules out, for reading its subject and
// examples: "줄넘기 횟수를 세고 싶어. 음악은 틀지 않을 거야" is not about music.
export function wanted(input:string){
 // "동굴이 아니라 배관": the first noun is a correction, not the idea.
 const text=normalizeRequest(input).replace(/[가-힣A-Za-z]+(?:이|가)\s*아니라\s*/g,'')
 const kept=text.split(boundary).map(clause=>{
  const hit=negation.exec(clause)
  return hit?clause.slice(hit.index+hit[0].length).replace(/^[가-힣]*/,' '):clause
 }).join('').trim()
 return /[가-힣A-Za-z]{2}/.test(kept)?kept:text
}
