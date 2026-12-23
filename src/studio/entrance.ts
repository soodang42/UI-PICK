import type {El,Project} from '../types'

export const entranceEffects=['페이드','슬라이드','바운스','확대','없음'] as const
type Effect=typeof entranceEffects[number]
export const entranceSpeeds=[0.5,0.75,1,1.5,2]

// Use stable element types, never the editable label or the click destination.
const byType=new Map<string,Effect>()
function register(effect:Effect,...types:string[]){
 for(const type of types)byType.set(type,effect)
}
register('슬라이드','app-inbox-threads','app-chat-messages','app-onboard-story',
 'bottom-sheet','action-sheet','multi-select-sheet','expanding-sheet','summary-sheet',
 'share-sheet','searchable-sheet','pro-filter-sheet','bottom-navigation','pro-dock',
 'drawer','top-banner','slide','chat-bubbles')
register('확대','modal','alert-dialog','typed-confirmation','checklist-dialog',
 'popover','scale','app-splash-poster')
register('페이드','app-search-body','app-saved-body','app-alerts-body','toast',
 'progress-toast','snackbar','tooltip','inline-notice','fade')
register('바운스','pro-love','message-reaction','floating-action-button','pro-fab')

function effect(value?:string){
 return entranceEffects.find(option=>option===value)
}

export function entranceFor(p:Pick<Project,'taste'>,el:Pick<El,'type'|'style'|'locked'|'locks'|'frozen'>){
 const taste=el.frozen&&(el.locked||el.locks?.motion)?el.frozen.taste:p.taste
 const project=effect(taste?.motion)
 // A project set to 바로 표시 disables automatic entrances. An explicit
 // per-element choice (including 없음) always wins over inherited values.
 const defaultMotion=project==='없음'?'없음':byType.get(el.type)??project??'없음'
 const motion=effect(el.style?.motion)??defaultMotion
 const speed=entranceSpeeds.find(n=>n===el.style?.entrySpeed)??1
 const duration=motion==='없음'?undefined:(motion==='바운스'?460:550)/speed
 return {motion,defaultMotion,speed,duration}
}
