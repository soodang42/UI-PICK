// The first id of each group is the representative. Rules are independent of labels and skins.
const layoutGroups=[
 'modal alert-dialog',
 'primary-button secondary-button pro-go pro-candy pro-aurora',
 'toggle-button pro-love',
 'split-button pro-split',
 'speed-dial pro-fab',
 'bottom-navigation pro-line',
 'segmented-control pro-segment',
 'sidebar pro-rail',
 'pro-postcard pro-studio pro-cover',
 'toggle-switch pro-daynight',
 'address-suggestions pro-suggest',
 'multi-select-sheet pro-filter-sheet',
 'flip-card pro-flip',
 'fade slide scale'
]
const patternGroups=[
 'modal typed-confirmation checklist-dialog',
 'bottom-sheet action-sheet multi-select-sheet expanding-sheet share-sheet searchable-sheet',
 'toast snackbar progress-toast',
 'top-banner inline-notice',
 'primary-button loading-button pro-invoice',
 'floating-action-button speed-dial',
 'bottom-navigation pro-dock pro-bridge',
 'tab-bar pro-scroll-tabs',
 'sidebar drawer',
 'dropdown pro-sort',
 'grid pro-gallery pro-products',
 'list batch-inbox pro-thumbnails pro-magazine',
 'card pro-postcard pro-profile pro-ticket pro-checkout pro-map flip-card',
 'carousel stacked-cards',
 'chat-bubbles quoted-reply retry-message message-reaction comment-thread',
 'price-table pro-compare-table plan-cards',
 'onboarding-tour feature-tour',
 'text-field floating-label live-validation',
 'search-bar address-suggestions pro-recent',
 'checkbox consent-group pro-chips',
 'radio-button audience-picker coupon-selector',
 'toggle-switch pro-bell',
 'date-picker pro-month pro-dates pro-direct pro-week',
 'time-picker pro-slots pro-wheel',
 'compact-form step-form',
 'pro-rating sentiment-survey',
 'skeleton spinner progress-bar pro-steps',
 'error-state offline-state partial-success',
]
function normalizeKeys(groups:string[]){
  return new Map(groups.flatMap(line=>{
    const group=line.split(' ')
    return group.map(id=>[id,group[0]] as const)
  }))
}
const layouts=normalizeKeys(layoutGroups)
const patterns=normalizeKeys(patternGroups)
export const structureKey=(id:string)=>layouts.get(id)??id
export const behaviorKey=(id:string)=>patterns.get(structureKey(id))??structureKey(id)
export function countCatalog(registry:{id:string}[]){
  const ids=new Set(registry.map(item=>item.id))
  const distinct=new Set([...ids].map(structureKey))
  const families=new Set([...distinct].map(behaviorKey))
  return {registered:ids.size,structures:distinct.size,patterns:families.size}
}
