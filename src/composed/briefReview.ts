import type {BriefFile} from '../intake/model'
import {readProductBrief,splitProductBriefs} from './productBrief'
import {readClauses} from './exclusions'
import {featureCues} from './local'
import {tools,type Tool} from './guide'

// A word such as "등록" or "완료" can describe many actions. Only treat an
// explicit exclusion of the tool itself as a reason to ask for a decision.
const exclusionCues:typeof featureCues={
 ...featureCues,
 stats:/통계|출석률|참석률|순위|랭킹|리더보드|순공|ranking|leaderboard/i,
 checklist:/체크(?:\s*리스트)?|할\s*일|투두|준비물|체크\s*항목|checklist|to-?do|tasks?/i,
 field:/메모|글쓰기|일지|일기|텍스트\s*입력|기록\s*기능|notes?|journal/i,
 map:/지도(?!록)|길찾기|좌표|\b(?:map|gps)\b/i,
}

export function reviewBrief(input:string,attached=false){
 const brief=readProductBrief(input)
 const exclusions=brief.text.split(/(?<=[.!?。])\s+|\n/).filter(sentence=>
  /제외|금지|빼|생략|(?:넣|지원하|제공하)지\s*않/.test(sentence)&&
  !/(?:필수|선택)\s*(?:단계|조건|항목)(?:에서|에는|에만)/.test(sentence)&&
  !/(?:에서는|에선|에서만|에만)/.test(sentence.replace(/(?:시안|앱|서비스|MVP)\s*(?:에서는|에선)/gi,''))
 ).join('\n')
 const excluded=readClauses(exclusions,exclusionCues).excluded
 const conflicts=brief.structured||attached
  ?readClauses(brief.text,featureCues).conflicts.filter((kind):kind is Tool=>excluded.includes(kind)&&Object.hasOwn(tools,kind))
  :[]
 return {label:brief.name,conflicts,missingPurpose:brief.missingPurpose}
}

export function briefReview(text:string,files:BriefFile[]){
 const combined=[text,...files.map(file=>file.text)].filter(value=>value.trim()).join('\n\n')
 const documents=splitProductBriefs(combined)
 const separate=files.filter(file=>readProductBrief(file.text).purpose)
 const distinctNames=new Set(separate.map(file=>readProductBrief(file.text).name).filter(Boolean))
 // Attachments without an independent title may be supporting material.
 const sources=documents.length>1?documents.map(input=>({input,label:readProductBrief(input).name})):
  distinctNames.size>1?separate.map(file=>({input:file.text,label:readProductBrief(file.text).name||file.name})):
  [{input:combined,label:readProductBrief(combined).name}]
 return sources.map(source=>({...reviewBrief(source.input,!!files.length),...source}))
}
