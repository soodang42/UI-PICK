import {extras} from './visuals/catalog'
import type {El} from './types'
import {items} from './library/catalog'
export function isButton(el:El){
 return ['button','link','pro-go'].includes(el.type)||/^app-.*-(cta|start|guest)$/.test(el.type)||extras.some(it=>it.id===el.type&&it.category===1)||items.some(it=>it.id===el.type&&it.category===1)
}
