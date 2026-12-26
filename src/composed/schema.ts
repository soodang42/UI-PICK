import {validPlane,type Plane} from './CanvasModel'
import {validRibbon,type Ribbon} from './RibbonModel'
import {validShop,type Shop} from './goods'
import {validPart,type Part} from './blend'
export {validPlane,type Plane}
export const pattern={
 seats:'pro-chips',
 illustration:'card',
 layout:'card',
 scene:'card',
 camera:'card',people:'list',timer:'time-picker',invite:'share-sheet',hero:'pro-cover',text:'card',
 list:'list',cards:'grid',stats:'card',chart:'progress-bar',checklist:'checkbox',field:'text-field',
 choice:'pro-chips',button:'primary-button',chat:'chat-bubbles',map:'pro-map-list',calendar:'pro-month',
 search:'search-bar',counter:'pro-quantity',photo:'file-upload',audio:'progress-bar',vote:'radio-button',progress:'progress-bar'
} as const
export type Kind=keyof typeof pattern
export const looks={plain:'타이포그래피',horizon:'노을 호수',orbit:'오비트',bloom:'블룸',contour:'등고선',print:'포스터'}
export type Look=keyof typeof looks
export const buttonLooks:Record<Look,string>={plain:'fill',print:'link',orbit:'arrow',bloom:'pill',contour:'outline',horizon:'split'}
export const buttons:Record<string,string>={fill:'채우기',link:'글자 링크',arrow:'둥근 화살표',pill:'작은 캡슐',outline:'윤곽선',split:'분할 버튼',dial:'원형 셔터'}
export type Frame={focusX:number;focusY:number;area:number;toolsY:number;density:number}
function validFrame(f:any):f is Frame{
 return !!f&&['focusX','focusY','area','toolsY','density'].every(k=>Number.isFinite(f[k])&&f[k]>=0&&f[k]<=1)
}
export type MenuTab={label:string;target:string;icon:string}
export type HomePanel={ordinal?:number;zone?:'lead'|'title'|'control'|'item'|'secondary';customIcon?:string;role:string;eyebrow:string;detail:string;icon:string;action:string;tone:string;art:string[]}
export type Block={part?:Part;shop?:Shop;month?:boolean;plane?:Plane;panel?:HomePanel;frame?:Frame;look?:Look;kind:Kind;label:string;items:string[];span:'full'|'half'}
export type Journey={action:string;why:string;recovery:string;external:string}
export type Page={name:string;blocks:Block[];journey?:Journey}
function validJourney(j:Journey){
 return j&&description(j.action)&&description(j.why)&&[j.recovery,j.external].every(v=>typeof v==='string')
}
export const dockStyles=['classic','focus','split','island','underline','ribbon','stack','segment','orbit'] as const
export type Dock=typeof dockStyles[number]
export const crafts=['line','solid','duo','cut'] as const
export type Craft=typeof crafts[number]
export type Proportions={balance?:number[];head:number;body:number;weight:number;button:number;curve:number;center:boolean;media:number;menu:string}
export type Variant={tones?:{surface:string;muted:string;line:string;onAccent:string};proportions?:Proportions;canvas?:{height:number;nav:Ribbon};compositionId?:number;artEdition?:number;tabIcons?:Record<string,string>;craft?:Craft;suggestedCraft?:Craft;dock?:Dock;suggestedDock?:Dock;title:string;reason:string;bg:string;ink:string;accent:string;round:number;font:'sans'|'serif'|'mono';nav:'rail'|'tabs'|'bar';pages:Page[]}
export type Design={name:string;variants:Variant[]}
export type Plan={sketches?:{art?:string;asset?:string;entry?:string;beat?:string;studyIndex?:number}[];studies?:string[];tabs?:MenuTab[];subjects?:{name:string;detail:string}[];name:string;directions:string[];bindings:string;screens:{name:string;goal:string}[]}
export type Composition={design:Design;outline?:Plan;index:number;origin:'ai'|'local';model?:string;prompt?:string}
const description=(v:unknown)=>typeof v==='string'&&!!v.trim()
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
 return !!b&&(b.part===undefined||b.shop===undefined&&b.panel===undefined&&validPart(b.part,b.kind))&&(b.plane===undefined||['button','text'].includes(b.kind)&&b.panel===undefined&&validPlane(b.plane))&&(b.panel===undefined||b.panel&&(b.panel.ordinal===undefined||Number.isInteger(b.panel.ordinal)&&b.panel.ordinal>=1&&b.panel.ordinal<=8)&&(b.panel.zone===undefined||['title','lead','control','item','secondary'].includes(b.panel.zone))&&(b.panel.customIcon===undefined||text(b.panel.customIcon,24))&&['role','eyebrow','detail','icon','action','tone'].every(k=>typeof b.panel[k]==='string'&&b.panel[k].length<=200)&&Array.isArray(b.panel.art)&&(!b.panel.art.length||validArt(b.panel.art)))&&(b.frame===undefined||validFrame(b.frame))&&(b.look===undefined||Object.hasOwn(looks,b.look))&&(b.shop===undefined||['cards','list'].includes(b.kind)&&validShop(b.shop))&&(b.month===undefined||b.kind==='calendar'&&typeof b.month==='boolean')&&typeof b.kind==='string'&&Object.hasOwn(pattern,b.kind)&&text(b.label,64)&&['full','half'].includes(b.span)
  &&Array.isArray(b.items)&&(b.kind==='illustration'?validArt(b.items):b.kind==='layout'?b.items.length>=2&&b.items.length<=44&&b.items.every((s:string)=>text(s,typeof s==='string'&&/^[0-6]\|(?:mark|save|log|derive)\|/.test(s)?600:220)&&/^[0-6]\|(col|row|grid|text|badge|swatch|bar|range|input|check|pick|step|save|log|read|sum|date|time|switch|set|reset|calc|meter|plot|icon|pad|stage|mark|derive|button|photo)\|[^|\n]*\|[^|\n]*$/.test(s)):b.items.length<=6&&b.items.every((s:unknown)=>text(s,90)))
  &&(b.kind!=='scene'||b.items.length>0&&b.items.every(validShape))
}
export function validDesign(d:any,routes?:string[],count:number=3):d is Design{
 return count>=1&&!!d&&text(d.name,24)&&Array.isArray(d.variants)&&d.variants.length===count&&d.variants.every((v:Variant)=>{
  if(!v||!text(v.title,28)||!description(v.reason)||![v.bg,v.ink,v.accent].every(color)||!Number.isInteger(v.round)||v.round<0||v.round>36||
   !['sans','serif','mono'].includes(v.font)||!['rail','tabs','bar'].includes(v.nav)||!Array.isArray(v.pages)||!v.pages.length)return false
  if(v.canvas!==undefined&&(!v.canvas||!Number.isInteger(v.canvas.height)||v.canvas.height<360||v.canvas.height>1800||!validRibbon(v.canvas.nav)))return false
  if([v.compositionId,v.artEdition].some(k=>k!==undefined&&(!Number.isInteger(k)||k<0||k>8)))return false
  const t=v.tones
  if(t!==undefined&&(!t||![t.surface,t.muted,t.line,t.onAccent].every(color)))return false
  const p=v.proportions
  if(p!==undefined&&(!p||![p.head,p.body,p.weight,p.button,p.curve,p.media].every(Number.isFinite)||typeof p.center!=='boolean'))return false
  if(p?.balance!==undefined&&(!Array.isArray(p.balance)||p.balance.length!==4||!p.balance.every(Number.isFinite)))return false
  if(v.tabIcons!==undefined&&(!v.tabIcons||typeof v.tabIcons!=='object'||Array.isArray(v.tabIcons)||Object.keys(v.tabIcons).length>5||Object.entries(v.tabIcons).some(([label,name])=>!text(label,28)||!text(name,24))))return false
  if([v.craft,v.suggestedCraft].some(c=>c!==undefined&&!crafts.includes(c)))return false
  if([v.dock,v.suggestedDock].some(d=>d!==undefined&&!dockStyles.includes(d)))return false
  const names=new Set(v.pages.map(s=>s?.name))
  const linked=(name:string)=>routes?routes.includes(name):names.has(name)
  return names.size===v.pages.length&&v.pages.every(s=>s&&text(s.name,28)&&(s.journey===undefined||validJourney(s.journey))&&Array.isArray(s.blocks)&&s.blocks.length>=1&&s.blocks.length<=(v.canvas&&s.blocks.every(b=>b?.plane)?64:8)&&
    s.blocks.every(b=>validBlock(b)&&(!b.plane||!!v.canvas&&b.plane.y+b.plane.h<=v.canvas.height)&&(b.kind!=='button'||!b.items.length||linked(b.items[0]))&&
     (b.kind!=='layout'||b.items.every(line=>line.split('|')[1]!=='button'||linked(layoutTarget(line))))))
 })
}
export function layoutTarget(line:string){
 const matches=[...line.split('|')[3].matchAll(/(?:^|\s)target=(.*?)(?=\s+[a-z]+=|$)/g)]
 return matches.length===1?matches[0][1].trim():''
}
function validPlan(p:Plan,name:string){
 return p&&(p.studies===undefined||Array.isArray(p.studies)&&p.studies.length===9&&p.studies.every(s=>text(s,420)))&&(p.tabs===undefined||Array.isArray(p.tabs)&&p.tabs.length<=5&&p.tabs.every(t=>t&&text(t.label,28)&&text(t.icon,24)&&text(t.target,28)))&&p.name===name&&typeof p.bindings==='string'&&Array.isArray(p.directions)&&p.directions.length===3&&
  p.directions.every(description)&&Array.isArray(p.screens)&&p.screens.length>0&&p.screens.every(s=>s&&text(s.name,28)&&description(s.goal))
}
export function validComposition(v:any):v is Composition{
 const count=v?.design?.variants?.length
 return !!v&&Number.isInteger(v.index)&&v.index>=0&&v.index<count&&['local','ai'].includes(v.origin)&&(v.model===undefined||text(v.model,100))&&
  (v.prompt===undefined||description(v.prompt))&&validDesign(v.design,undefined,count)&&
  (v.outline===undefined||validPlan(v.outline,v.design.name))&&
  // A stopped independent run may have fewer designs, but never fewer screens.
  (count>=3||v.origin==='ai'&&!!v.prompt&&!!v.outline&&v.design.variants.every((variant:Variant)=>
   variant.pages.length===v.outline.screens.length&&variant.pages.every((page,i)=>page.name===v.outline.screens[i].name)))
}
export function generated(el?:{block?:Block;type:string}){
 return el?.block&&el.type===pattern[el.block.kind]?el.block:undefined
}
