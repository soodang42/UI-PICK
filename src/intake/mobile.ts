import rules from '../../server/app_intent.json'
import type {Project} from '../types'

const references=new RegExp(rules.ignore,'gi')
const websites=new RegExp(rules.web,'i')

export const appOnlyMessage='모바일 앱만 만들 수 있어요. 만들고 싶은 앱과 필요한 기능을 적어 주세요.'
export const requestsWebsite=(text:string)=>websites.test(text.normalize('NFKC').replace(references,' '))
export const isMobileProject=(project:Project)=>!project.surface||project.surface==='app'
export function requireMobileProject(project:Project){
 if(!isMobileProject(project))throw Error('앱 전용 편집기에서는 모바일 앱 프로젝트만 열 수 있어요. 원본은 그대로 유지돼요.')
 return project
}
