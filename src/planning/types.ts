export const categories = {
  purpose:'서비스 목적',audience:'주 이용자',role:'사용 권한',device:'기기',environment:'이용 환경',
  feature:'필요 기능',preference:'디자인 취향',exclude:'빼고 싶은 것',exception:'예외 상황',screen:'필요한 화면'
} as const
export type Category=keyof typeof categories
export type PlanItem={
  id:string;kind:Category;text:string;source:'typed'|'file'|'ai'|'answer'|'rule'
  status:'confirmed'|'pending'|'excluded';history:string[];screenIds:string[]
}
export type Topic='role'|'auth'|'audience'|'environment'|'feature'|'approval'
export type PlanQuestion={topic:Topic;prompt:string;options:string[];tip:string;fromAI?:boolean}
export type Blueprint={
  name:string
  accent?:string
  avatar?:import('../character/model').AvatarSpec|null
  screens:{title:string;description:string;action:string;pattern:string;role:'customer'|'admin'|'both';components?:{pattern:string;label:string}[]}[]
}
export type Planning={
  items:PlanItem[];role:'customer'|'admin'|'both';auth:'required'|'guest'|'later'
  questions?:PlanQuestion[];deferred?:Topic[];answers?:Partial<Record<Topic,string>>
  model?:string;summary?:string;inactive?:string[]
  blueprint?:Blueprint
  intent?:string
  manualIntent?:string
  composition?:import('../open/design').Composition
  customTopic?:string
  customActions?:import('../open/design').ActionId[]
  layoutChoice?:import('../open/design').Layout
}
