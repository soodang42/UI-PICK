export const pattern={
 illustration:'card',
 layout:'card',
 scene:'card',
 camera:'card',people:'list',timer:'time-picker',invite:'share-sheet',hero:'pro-cover',text:'card',
 list:'list',cards:'grid',stats:'card',chart:'progress-bar',checklist:'checkbox',field:'text-field',
 choice:'pro-chips',button:'primary-button',chat:'chat-bubbles',map:'pro-map-list',calendar:'pro-month',
 search:'search-bar',counter:'pro-quantity',photo:'file-upload',audio:'progress-bar',vote:'radio-button',progress:'progress-bar'
} as const
export type Kind=keyof typeof pattern
export type Block={kind:Kind;label:string;items:string[];span:'full'|'half'}
export type Journey={action:string;why:string;recovery:string;external:string}
export type Page={name:string;blocks:Block[];journey?:Journey}
function validJourney(j:Journey){
 return j&&text(j.action,72)&&text(j.why,100)&&[j.recovery,j.external].every(v=>typeof v==='string'&&[...v].length<=96)
}
export type Variant={title:string;reason:string;bg:string;ink:string;accent:string;round:number;font:'sans'|'serif'|'mono';nav:'rail'|'tabs'|'bar';pages:Page[]}
export type Design={name:string;variants:Variant[]}
export type Composition={design:Design;index:number;origin:'ai'|'local';model?:string;prompt?:string}
const text=(v:unknown,n:number)=>typeof v==='string'&&!!v.trim()&&[...v].length<=n
const color=(v:unknown)=>typeof v==='string'&&/^#[a-f\d]{6}$/i.test(v)
export function validShape(line:string){
 const fields=line.split('|'),[x,y,w,h]=fields.slice(0,4).map(Number)
 return fields.length===7&&fields.slice(0,4).every(s=>/^\d{1,3}$/.test(s))&&w>=5&&h>=5&&x+w<=100&&y+h<=100&&color(fields[4])&&['rect','oval','pill'].includes(fields[5])
}
export function validArt(items:string[]){
 const layers=items[0]&&typeof items[0]==='string'&&/^motion\|[a-zA-Z][a-zA-Z0-9_]*\|[1-9][0-9]{0,5}\|(travel|rise|grow)$/.test(items[0])?items.slice(1):items
 return layers.length>0&&items.length<=44&&layers.every(s=>text(s,220)&&/^(?:(?:none|#[0-9a-fA-F]{6})\|){2}[0-8]\|M[0-9 .MLCQZ,-]+$/.test(s))
}
export function validBlock(b:any):b is Block{
 return !!b&&typeof b.kind==='string'&&Object.hasOwn(pattern,b.kind)&&text(b.label,64)&&['full','half'].includes(b.span)
  &&Array.isArray(b.items)&&(b.kind==='illustration'?validArt(b.items):b.kind==='layout'?b.items.length>=2&&b.items.length<=44&&b.items.every((s:string)=>text(s,220)&&/^[0-6]\|(col|row|grid|text|badge|swatch|bar|range|input|check|pick|step|save|log|read|sum|date|time|switch|set|reset|calc|meter|plot|icon|pad)\|[^|\n]*\|[^|\n]*$/.test(s)):b.items.length<=6&&b.items.every((s:unknown)=>text(s,90)))
  &&(b.kind!=='scene'||b.items.length>0&&b.items.every(validShape))
}
export function validDesign(d:any,routes?:string[]):d is Design{
 return !!d&&text(d.name,24)&&Array.isArray(d.variants)&&d.variants.length===3&&d.variants.every((v:Variant)=>{
  if(!v||!text(v.title,28)||!text(v.reason,120)||![v.bg,v.ink,v.accent].every(color)||!Number.isInteger(v.round)||v.round<0||v.round>36||
   !['sans','serif','mono'].includes(v.font)||!['rail','tabs','bar'].includes(v.nav)||!Array.isArray(v.pages)||!v.pages.length)return false
  const names=new Set(v.pages.map(s=>s?.name))
  return names.size===v.pages.length&&v.pages.every(s=>s&&text(s.name,28)&&(s.journey===undefined||validJourney(s.journey))&&Array.isArray(s.blocks)&&s.blocks.length>=1&&s.blocks.length<=8&&
    s.blocks.every(b=>validBlock(b)&&(b.kind!=='button'||!b.items.length||(routes?routes.includes(b.items[0]):names.has(b.items[0])))))
 })
}
export function validComposition(v:any):v is Composition{
 return !!v&&[0,1,2].includes(v.index)&&['local','ai'].includes(v.origin)&&(v.model===undefined||text(v.model,100))&&
  (v.prompt===undefined||text(v.prompt,6000))&&validDesign(v.design)
}
export function generated(el?:{block?:Block;type:string}){
 return el?.block&&el.type===pattern[el.block.kind]?el.block:undefined
}
