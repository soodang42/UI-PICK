export type Kind = 'pet'|'book'|'study'|'cafe'|'other'
export type Actor = 'a'|'b'|'admin'
export type Role = {id:Actor; name:string}
export type Action = 'request'|'approve'|'reject'|'cancel'|'navigate'|'none'|'demo'|'notify'
export type CardPartStyle = {x?:number; y?:number; scale?:number; color?:string; text?:string}
export type LockProperty = 'position'|'size'|'color'|'font'|'spacing'|'action'|'motion'
export type El = { inboxLabels?:{unread?:string;pinned?:string}; platformStyle?:Partial<Record<'iOS'|'Android',El['style']>>; locks?:Partial<Record<LockProperty,boolean>>; frozen?:{design:Project['design'];taste?:Taste}; block?:import('./composed/schema').Block; id:string; type:string; label:string; action:Action; parts?:Record<string,CardPartStyle>; target?:string; navigationOnly?:boolean; tag?:string; variant?:string;placement?:string;locked?:boolean;group?:string;zone?:string;overlay?:{exitDirection?:string;exitDuration?:number;exitEasing?:string;type:string;picker?:boolean;variant?:string;layout?:string;shade?:number;outside?:boolean;reverse?:boolean;radius?:number;direction?:string;duration?:number;easing?:string;motion?:string;placement?:string}; style?:{x?:number;y?:number;speed?:number;entrySpeed?:number;pressEffect?:string;pressSpeed?:number;exitEffect?:string;exitSpeed?:number;scale?:number;boxH?:number;tracking?:number;color?:string;bg?:string;width?:number;height?:number;font?:string;size?:number;weight?:number;pad?:number;radius?:number;shadow?:boolean;icon?:string;align?:'left'|'center'|'right';motion?:string} }
export type Screen = {id:string; name:string; roles:Actor[]; elements:El[]; contentGap?:number; deviceGap?:Partial<Record<'iOS'|'Android',number>>}
export type Plan = {name:string; kind:Kind; purpose:string; roles:string[]; features:string[]; screens:string[]; optional:string[]; flow:string[]; ui:string[]; exceptions:string[]; cautions:string[]; approval:boolean; capacity:number; question:string}
export type Step = {actor:Actor; elementId:string; subject?:Actor; condition?:'normal'|'offline'|'missing'|'slow'|'retry'; expected:string}
export type Scenario = {id:string; title:string; initial:string; steps:Step[]; checks:string[]}
export type Surface = 'app'|'web'|'both'
export type WebWidth = 'desktop'|'tablet'|'mobile'
export type WebLayout = {width:number; columns:number; gap:number; gutter:number}
export type WebSection = {
 frozen?:El['frozen']
 id:string; kind:'hero'|'features'|'text'|'cta'|'footer'|'pattern'; title:string; body:string
 pattern?:El
 button?:string; target?:string; locked?:boolean; align?:'left'|'center'; accent?:string
}
export type WebPage = {id:string; name:string; sections:WebSection[];roles?:Actor[]}
export type WebDesign = {
 pages:WebPage[]; selectedPage:string; viewport:WebWidth; layouts:Record<WebWidth,WebLayout>
}
export type Requirement = {id:string; text:string;source?:'typed'|'file'|'ai'|'answer'|'rule';status?:'confirmed'|'pending'|'excluded';history?:string[];screenIds?:string[]}
export type Taste = {color:string;font:string;radius:number;spacing:number;structure:'cards'|'list';motion:string;large:boolean}
export type DesignEvent = {
 id:string; owner:string; element:string; action:Action; target?:string; conditionId:string
 roles:Actor[]; stateId:string; testId:string; changeId:string
}
export type Project = {
 layoutScope?:'common'|'device'
 styleExceptions?:Record<string,string>
 comparisons?:Record<string,import('./recommendation/model').Evidence>
 composed?:import('./composed/schema').Composition
 concept?:import('./learned/concepts').Concept
 originalLook?:Project['design']
 avatar?:import('./character/model').AvatarSpec
 routeSettings?:{ends:string[];external:string[];auth:string[]}
 taste?:Taste
 planning?:import('./planning/types').Planning
 id:string; name:string; idea:string; kind:Kind; sample:boolean; source:string
 schemaVersion?:number; revision?:number; surface?:Surface; activeSurface?:'app'|'web'
 web?:WebDesign; requirements?:Requirement[]; graph?:DesignEvent[]
 appViews?:Partial<Record<'iOS'|'Android',{screenId:string}>>
 plan:Plan; roles:Role[]; screens:Screen[]
 rules:{approval:boolean;capacity:number;safe:boolean;reversible:boolean;shipping:boolean}
 design:{shape:string;palette:string;accent:string;canvas?:string;dark:boolean;font?:string;radius?:number}
 ux:'modal'|'sheet'|'toast'|'page'; history:string[]; updated:number
 report?:{summary:string;lines:string[]}; selectedScreen?:string; stage?:string
 device?:string; targets?:('iOS'|'Android')[]; attachments?:{name:string;text:string;source?:'link'|'image'}[]
 typedIdea?:string; look?:string; notes?:string; launch?:Record<string,string>; booking?:{date:string;time:string}
 mode?:string; journey?:string[]; journeyName?:string
}
export type Commit = (next:Project,reason:string)=>void




