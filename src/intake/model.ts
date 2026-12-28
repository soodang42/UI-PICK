import type {Project} from '../types'
import type {PlanItem} from '../planning/types'

export type OS='iOS'|'Android'
export type BriefFile={name:string;text:string;source?:'link'|'image'}
export const both:OS[]=['iOS','Android']
export const platforms=(p:Project):OS[]=>p.targets?.length?p.targets:[p.device==='Android'?'Android':'iOS']
export const withTargets=(p:Project,targets:OS[],device=p.device):Project=>{
 const previous=p.launch?.platforms
 const follow=!previous||previous===platforms(p).join(',')
 const active=targets.find(t=>t===device)||targets[0]
 const saved=p.appViews?.[active]?.screenId
 return {...p,targets,device:active,
  selectedScreen:active!==p.device&&saved&&p.screens.some(s=>s.id===saved)?saved:p.selectedScreen,
  launch:follow?{...p.launch,platforms:targets.join(',')}:p.launch}
}
export const combine=(text:string,files:BriefFile[])=>[text,...files.map(x=>x.text)].filter(t=>t.trim()).join('\n\n')
export const sourceFields=(text:string,files:BriefFile[])=>({
 idea:combine(text,files), typedIdea:files.length?text:undefined,attachments:files.length?files:undefined
})
export const originalText=(p:Project)=>p.typedIdea??p.idea
export const importedBrief=(file:BriefFile)=>file.source==='link'||file.source==='image'
export function designRequest(p:Project){
 const typed=originalText(p)
 const imported=p.attachments?.filter(importedBrief)??[]
 return !typed.trim()&&p.attachments?.length?p.idea:combine(typed,imported)
}
export const requestSizeMessage='한 번에 처리할 수 있는 데이터 용량을 넘었어요. 원문은 유지돼요. 보낼 내용만 줄여 다시 시도해 주세요.'
// File text stays local until selected in the send dialog. Avoid appending a
// second copy of the user's entire description after splitting it into items.
export function designBrief(p:Project,items:PlanItem[],style=''){
 const source=originalText(p)
 const extras=items.filter(it=>it.status==='confirmed'&&it.source!=='file'&&it.source!=='typed'
  &&(!p.attachments?.length||it.source==='answer'&&!it.history.length)).map(it=>it.text)
 return [...new Set([source,...extras,style].filter(Boolean))].join('\n')
}
export function briefName(idea:string){
 const explicit=idea.match(/^[ \t#>*-]*(?:앱|웹사이트|사이트|웹|서비스|프로젝트)[ \t]*(?:이름|명)[ \t*]*[:：=][ \t*]*([^\n\r]{1,45})[ \t]*$/m)
 const heading=idea.match(/^#[ \t]+([^\n\r]{1,42}?)[ \t]+(?:앱[ \t]+|서비스[ \t]+|프로젝트[ \t]+)?(?:기획서|요구사항[ \t]*정의서|PRD)(?:[ \t]+v?[\d.]+)?[ \t]*$/mi)
 const given=idea.match(/(?:앱|웹사이트|사이트|웹|서비스|프로젝트|어플)\s*(?:이름|명)(?:은|는|을|를|이|으로)?\s*[:：=]?\s*['"“‘「〈《]([^'"”’」〉》\n]{1,32})['"”’」〉》]/)
 const named=idea.match(/['"“‘「〈《]([^'"”’」〉》\n]{1,32})['"”’」〉》]\s*(?:이?라는|이?라고\s*하는)\s*(?:이름의?\s*)?(?:앱|어플|사이트|웹|서비스|프로젝트)/)
 const natural=idea.match(/(?:앱|사이트|웹|서비스|프로젝트|어플)\s*(?:이름|명)(?:은|는|을|를|이)\s+([\p{L}\p{N}._-]{1,24}?)(?:으?로\s*(?:해|하|정|지|만들|할)|(?:이야|야|입니다|이고|이구|인데|로)?\s*(?:[.,!?\n]|$))/u)
 const name=(given?.[1]||explicit?.[1]||heading?.[1]||named?.[1]||natural?.[1]||'').replace(/[*_\x60]/g,'').trim()
 if(/^(추천|알아서|자동|추천해|정해|미정|없음|아직|나중에|정하지|정해줘|추천해줘|몰라|정해진)/.test(name))return ''
 return name&&!/^(서비스|앱|모바일|프로젝트|화면|디자인|통합|기능|최종|상세|전체|신규|간단한|나의)$/.test(name)?name:''
}
export const introduction=(idea:string)=>idea.trimStart().slice(0,260).split(/[\r\n]/)[0].replace(/^[#>*\s-]+|\*\*/g,'').trim()

