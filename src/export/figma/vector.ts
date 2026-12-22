import {clean,excluded,escapeXml as esc,round,type Box} from './model'
import {color,rgb} from './style'

const tags=new Set('svg g defs clipPath mask linearGradient radialGradient stop path rect circle ellipse line polyline polygon text tspan use'.split(' '))
const dimensions=new Set('x y width height x1 y1 x2 y2 cx cy fx fy r rx ry offset'.split(' '))
const transform=/^(?:(?:translate|scale|rotate|matrix|skewX|skewY)\s*\([-\deE,.\s+]+\)[,\s]*)+$/
// Geometry can contain 15-digit fractional parts. Validate its grammar
// independently of the contact-information rules for user-facing strings.
function validGeometry(k:string,v:string){
  if(dimensions.has(k))return /^[-\deE,.\s+]+(?:px|%)?$/.test(v)
  switch(k){
    case 'd':return /^[MmZzLlHhVvCcSsQqTtAaEe0-9,.+\s-]+$/.test(v)
    case 'points':case 'viewBox':return /^[-\deE,.\s+]+$/.test(v)
    case 'preserveAspectRatio':return /^(?:none|x(?:Min|Mid|Max)Y(?:Min|Mid|Max)(?:\s+(?:slice|meet))?)$/.test(v)
    case 'transform':case 'gradientTransform':return transform.test(v)
    case 'clipPathUnits':case 'gradientUnits':return /^(?:objectBoundingBox|userSpaceOnUse)$/.test(v)
    case 'clip-rule':case 'fill-rule':return /^(?:evenodd|nonzero)$/.test(v)
    case 'text-anchor':return /^(?:start|middle|end)$/.test(v)
    default:return false
  }
}

// Reconstruct from known SVG primitives. Event handlers, foreignObject,
// custom CSS, image URLs and references outside this icon are not exported.
export function vector(svg:SVGSVGElement,b:Box,prefix:string){
  const ids=new Map<string,string>()
  for(const e of svg.querySelectorAll('[id]')){
    if(tags.has(e.localName)&&!e.closest(excluded))ids.set(e.id,prefix+'i'+ids.size)
  }
  const ref=(s:string)=>{
    const key=s.match(/^url\(["']?#([^"')]+)["']?\)$/)?.[1]
    return key&&ids.get(key)
  }
  function copy(e:Element):string{
    const tag=e.localName
    if(!tags.has(tag)||e.matches(excluded))return ''
    // A noise-only overlay becomes a solid black rectangle without its filter.
    if(tag==='rect'&&e.hasAttribute('filter')&&!e.hasAttribute('fill'))return ''
    const s=getComputedStyle(e)
    if(s.display==='none'||s.visibility==='hidden'||s.opacity==='0')return ''
    const attrs:string[]=[]
    const attr=(k:string,v:string|number)=>attrs.push(k+'="'+esc(String(v))+'"')
    if(e===svg){
      attr('xmlns','http://www.w3.org/2000/svg')
      attr('xmlns:xlink','http://www.w3.org/1999/xlink')
      attr('width',b.w);attr('height',b.h)
      if(!e.hasAttribute('viewBox'))attr('viewBox','0 0 '+b.w+' '+b.h)
    }
    if(ids.has(e.id))attr('id',ids.get(e.id)!)
    for(const a of e.attributes){
      if(e===svg&&['x','y','width','height'].includes(a.name))continue
      if(validGeometry(a.name,a.value.trim()))attr(a.name,a.value)
    }
    if(e!==svg&&!e.hasAttribute('transform')&&transform.test(s.transform)){
      const [x,y]=s.transformOrigin.split(' ').map(v=>parseFloat(v)||0)
      attr('transform',x||y?'translate('+x+' '+y+') '+s.transform+' translate('+(-x)+' '+(-y)+')':s.transform)
    }
    if(tag==='use'){
      const id=ids.get((e.getAttribute('href')||e.getAttribute('xlink:href')||'').replace(/^#/,''))
      if(!id)return ''
      attr('xlink:href','#'+id)
    }
    if(e!==svg&&s.opacity!=='1')attr('opacity',s.opacity)
    const clip=ref(s.clipPath)
    if(clip)attr('clip-path','url(#'+clip+')')
    if(tag==='stop'){
      const c=color(s.stopColor)
      if(c){attr('stop-color',rgb(c));attr('stop-opacity',round(c.a*Number(s.stopOpacity)))}
    }else if(tag!=='defs'&&tag!=='linearGradient'&&tag!=='radialGradient'){
      for(const key of ['fill','stroke'] as const){
        // <use> inherits paint from its instance, not the path in <defs>.
        if(e.closest('defs')&&!e.hasAttribute(key))continue
        const v=s[key],linked=ref(v),c=color(v)
        if(linked)attr(key,'url(#'+linked+')')
        else if(c){
          attr(key,rgb(c))
          const alpha=c.a*Number(key==='fill'?s.fillOpacity:s.strokeOpacity)
          if(alpha!==1)attr(key+'-opacity',round(alpha))
        }else attr(key,'none')
      }
      if(s.stroke!=='none'){
        attr('stroke-width',s.strokeWidth);attr('stroke-linecap',s.strokeLinecap);attr('stroke-linejoin',s.strokeLinejoin)
        if(s.strokeDasharray!=='none'){attr('stroke-dasharray',s.strokeDasharray);attr('stroke-dashoffset',s.strokeDashoffset)}
      }
    }
    if(tag==='text'||tag==='tspan'){
      attr('font-size',s.fontSize);attr('font-weight',s.fontWeight)
    }
    const child=Array.from(e.childNodes,n=>n instanceof Element?copy(n):
      n.nodeType===Node.TEXT_NODE&&(tag==='text'||tag==='tspan')?esc(clean(n.textContent||'')):'').join('')
    return '<'+tag+' '+attrs.join(' ')+'>'+child+'</'+tag+'>'
  }
  return copy(svg)
}
