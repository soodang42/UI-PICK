import type {El,Screen} from '../../types'

export const summaryType='app-inbox-summary'
export const filterType='app-inbox-filterbar'
export const summaryLabel='안 읽은 대화'

// The first tab keeps the original label so saved projects and label edits still work.
export function filterLabels(el:El){
 return [el.label,el.inboxLabels?.unread??'안 읽음',el.inboxLabels?.pinned??'고정']
}
export function renameFilter(el:El,index:number,value:string):El{
 if(index===0)return {...el,label:value}
 const key=index===1?'unread':'pinned'
 return {...el,inboxLabels:{...el.inboxLabels,[key]:value}}
}

function splitStyle(style:NonNullable<El['style']>){
 const tabs={...style}
 const summary:NonNullable<El['style']>={}
 for(const key of ['x','y','width','scale','align','tracking'] as const){
  if(style[key]!==undefined)Object.assign(summary,{[key]:style[key]})
 }
 // Offset the pair once. Previously only the counter inherited text alignment.
 delete tabs.y
 delete tabs.align
 if(style.boxH&&style.boxH>1){
  // Preserve the original total height using the 78px card and 45px tab row.
  summary.boxH=Math.round(style.boxH*78/123)
  tabs.boxH=style.boxH-summary.boxH
 }
 return {summary,tabs}
}

// Older card layouts stored the counter and the three tabs in one element.
// Keep the original ID on the interactive tabs. The distinct type means a
// deliberately deleted counter stays deleted on the next save or undo.
export function splitInboxFilters(screens:Screen[],uid:()=>string):Screen[]{
 if(!screens.some(s=>s.elements.some(e=>e.type==='app-inbox-filters')))return screens
 return screens.map(screen=>{
  if(!screen.elements.some(e=>e.type==='app-inbox-filters'))return screen
  const elements=screen.elements.flatMap((el):El[]=>{
   if(el.type!=='app-inbox-filters')return [el]
   const tabs={...el,type:filterType}
   if(el.variant!=='2')return [tabs]
   const {style,platformStyle,locked,locks,frozen,group,zone,variant}=el
   const summary:El={id:uid(),type:summaryType,variant,label:summaryLabel,action:'demo',locked,locks,frozen,group,zone}
   if(style){
    const split=splitStyle(style)
    if(Object.keys(split.summary).length)summary.style=split.summary
    tabs.style=split.tabs
   }
   if(platformStyle){
    summary.platformStyle={}
    tabs.platformStyle={}
    for(const os of ['iOS','Android'] as const){
     const layout=platformStyle[os]
     if(!layout)continue
     const split=splitStyle(layout)
     summary.platformStyle[os]=split.summary
     tabs.platformStyle[os]=split.tabs
    }
   }
   return [summary,tabs]
  })
  return {...screen,elements}
 })
}
