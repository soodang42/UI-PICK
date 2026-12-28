import type {BriefFile} from '../intake/model'
import {readProductBrief,splitProductBriefs} from './productBrief'
import {readClauses} from './exclusions'
import {featureCues} from './local'
import {tools,type Tool} from './guide'

export function briefReview(text:string,files:BriefFile[]){
 const combined=[text,...files.map(file=>file.text)].filter(value=>value.trim()).join('\n\n')
 const documents=splitProductBriefs(combined)
 const separate=files.filter(file=>readProductBrief(file.text).purpose)
 const distinctNames=new Set(separate.map(file=>readProductBrief(file.text).name).filter(Boolean))
 // Attachments without an independent title may be supporting material.
 const sources=documents.length>1?documents.map(input=>({input,label:readProductBrief(input).name})):
  distinctNames.size>1?separate.map(file=>({input:file.text,label:readProductBrief(file.text).name||file.name})):
  [{input:combined,label:readProductBrief(combined).name}]
 return sources.map(source=>{
  const brief=readProductBrief(source.input)
  const explicitExclusion=brief.text.split('\n').filter(line=>/제외|금지|빼|생략|(?:넣|지원하|제공하)지\s*않/.test(line)).join('\n')
  const excluded=readClauses(explicitExclusion,featureCues).excluded
  const conflicts=brief.structured||files.length
   ?readClauses(brief.text,featureCues).conflicts.filter((kind):kind is Tool=>excluded.includes(kind)&&Object.hasOwn(tools,kind))
   :[]
  return {...source,conflicts,missingPurpose:brief.missingPurpose}
 })
}
