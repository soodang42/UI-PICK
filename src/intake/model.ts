import type {Project} from '../types'

export type OS='iOS'|'Android'
export type BriefFile={name:string;text:string}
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
export function briefName(idea:string){
 const explicit=idea.match(/^[ \t#>*-]*(?:앱|웹사이트|사이트|웹|서비스|프로젝트)[ \t]*(?:이름|명)[ \t*]*[:：=][ \t*]*([^\n\r]{1,45})[ \t]*$/m)
 const heading=idea.match(/^#[ \t]+([^\n\r]{1,42}?)[ \t]+(?:앱[ \t]+|서비스[ \t]+|프로젝트[ \t]+)?(?:기획서|요구사항[ \t]*정의서|PRD)(?:[ \t]+v?[\d.]+)?[ \t]*$/mi)
 const name=(explicit?.[1]||heading?.[1]||'').replace(/[*_\x60]/g,'').trim()
 return name&&!/^(서비스|앱|모바일|프로젝트|화면|디자인|통합|기능|최종|상세|전체|신규|간단한|나의)$/.test(name)?name:''
}
export const introduction=(idea:string)=>idea.trimStart().slice(0,260).split(/[\r\n]/)[0].replace(/^[#>*\s-]+|\*\*/g,'').trim()

