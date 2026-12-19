import type {Variant} from './schema'
// Ignore copy, palette and cosmetic changes. Only compare the opening screen,
// since secondary pages often need identical forms and navigation.
export function opening(v:Variant){
 return JSON.stringify(v.pages[0].blocks.map(b=>[b.kind,b.span,b.kind==='layout'?b.items.flatMap(line=>{
  const [depth,type,,attrs]=line.split('|')
  if(['badge','icon','derive','swatch','text'].includes(type))return []
  const feature=type==='grid'?'cols':type==='mark'?'shape':type==='stage'?'finish':''
  return [[depth,type,feature?attrs.split(/\s+/).find(s=>s.startsWith(feature+'=')):'']]
 }):null]))
}

// Describe geometry and tools, never field contents, runtime values or device data.
export function outlineStyle(v?:Variant){
 if(!v)return ''
 const outline=v.pages[0].blocks.map(b=>{
  if(b.kind!=='layout')return b.kind
  return b.items.flatMap(line=>{
   const [depth,kind]=line.split('|')
   return ['badge','mark','derive','icon','swatch'].includes(kind)?[]:[depth+kind]
  }).join(' ')
 }).join(' / ')
 return [v.title,v.bg,v.ink,v.accent,v.nav,'radius='+v.round,outline.slice(0,155),v.reason.slice(0,64)].join(' ').slice(0,375)
}
export function avoid(variants:Variant[],except=-1){
 return variants.filter((v,i)=>v&&i!==except).slice(-12).map(v=>outlineStyle(v).slice(0,275))
}
