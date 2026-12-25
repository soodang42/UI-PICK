import type {Layer, Paint} from './figmaPlugin'

const xml = (value: string) => value.replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, '')
  .replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
const n = (value: number) => Math.round(value * 1000) / 1000
const unit = (value: number) => Math.min(1, Math.max(0, value))
function paint(key: string, value?: Paint) {
  if (!value) return `${key}="none"`
  const rgb = [value.r,value.g,value.b].map(channel => Math.round(unit(channel) * 255))
  const opacity = key === 'flood-color' ? 'flood-opacity' : key + '-opacity'
  return `${key}="rgb(${rgb})" ${opacity}="${n(unit(value.a))}"`
}

// Keep the border inside the original bounds. CSS permits four different radii.
function shape(layer: Layer, inset = 0) {
  const w = n(Math.max(0,layer.w-2*inset)), h = n(Math.max(0,layer.h-2*inset))
  const radii = [0,1,2,3].map(i => Math.max(0,(layer.radii?.[i] ?? layer.radii?.[0] ?? 0)-inset))
  const [a,b,c,d] = radii
  const scale = Math.min(1, w/(a+b||1), w/(c+d||1), h/(a+d||1), h/(b+c||1))
  const [tl,tr,br,bl] = radii.map(r => n(r*scale))
  if (tl===tr && tr===br && br===bl)
    return `<rect x="${inset}" y="${inset}" width="${w}" height="${h}" rx="${tl}"/>`
  const arc = (r:number, x:number, y:number) => r ? `A${r} ${r} 0 0 1 ${x} ${y}` : `L${x} ${y}`
  const path = `M${tl} 0H${n(w-tr)}${arc(tr,w,tr)}V${n(h-br)}${arc(br,n(w-br),h)}H${bl}${arc(bl,0,n(h-bl))}V${tl}${arc(tl,tl,0)}Z`
  return `<path transform="translate(${inset} ${inset})" d="${path}"/>`
}

// Inline the actual paths. Prefix IDs so two copies of a gradient icon don't collide.
function icon(layer: Layer, prefix: string) {
  if (!layer.svg || /<!DOCTYPE/i.test(layer.svg)) return ''
  const el = new DOMParser().parseFromString(layer.svg,'image/svg+xml').documentElement
  if (el.localName !== 'svg') return ''
  const tags = new Set('svg g defs path circle rect line ellipse polyline polygon clipPath mask linearGradient radialGradient stop text tspan use symbol title desc'.split(' '))
  const ids = new Map<string,string>()
  for (const node of [el,...el.querySelectorAll('[id]')]) {
    if (node.id) ids.set(node.id, prefix+'-'+ids.size)
  }
  for (const node of [el,...el.querySelectorAll('*')]) {
    if (!tags.has(node.localName)) { node.remove(); continue }
    for (const attr of [...node.attributes]) {
      const {name,value} = attr
      if (name === 'id') attr.value = ids.get(value) || prefix
      else if (attr.localName === 'href') {
        const ref = value.startsWith('#') && ids.get(value.slice(1))
        if (ref) attr.value = '#'+ref
        else node.removeAttributeNode(attr)
      } else if (/^on|^style$|^xml:base$|^src$/i.test(name) || value.includes('\\')) node.removeAttributeNode(attr)
      else if (/url\s*\(/i.test(value)) {
        const ref = value.match(/^url\(\s*['"]?#([^'")\s]+)['"]?\s*\)$/i)?.[1]
        if (ref && ids.has(ref)) attr.value = 'url(#'+ids.get(ref)+')'
        else node.removeAttributeNode(attr)
      }
    }
  }
  el.setAttribute('x','0')
  el.setAttribute('y','0')
  el.setAttribute('width', String(n(layer.w)))
  el.setAttribute('height', String(n(layer.h)))
  return new XMLSerializer().serializeToString(el)
}

export function toSVG(screen: Layer): string {
  const defs: string[] = []
  let count = 0
  function render(layer: Layer): string {
    if (layer.w <= 0 || layer.h <= 0 || layer.opacity === 0) return ''
    const id = 'u'+(++count), w = n(layer.w), h = n(layer.h)
    let content = '', effect = ''
    if (layer.shadow) {
      const {x,y,blur,color} = layer.shadow
      const pad = Math.ceil(blur*2+Math.max(Math.abs(x),Math.abs(y)))+2
      defs.push(`<filter id="${id}-s" filterUnits="userSpaceOnUse" x="-${pad}" y="-${pad}" width="${w+pad*2}" height="${h+pad*2}" color-interpolation-filters="sRGB">
        <feDropShadow dx="${n(x)}" dy="${n(y)}" stdDeviation="${n(blur/2)}" ${paint('flood-color',color)}/>
      </filter>`)
      effect = ` filter="url(#${id}-s)"`
    }
    if (layer.kind === 'text') {
      const size = layer.size ?? 14
      const family = layer.family || 'Pretendard, Noto Sans KR, sans-serif'
      const baseline = n(h/2 + size*0.36)
      content = `<text xml:space="preserve" x="0" y="${baseline}" textLength="${w}" lengthAdjust="spacingAndGlyphs" font-family="${xml(family)}" font-size="${n(size)}"
        font-weight="${layer.weight ?? 400}" letter-spacing="${n(layer.spacing ?? 0)}" ${paint('fill',layer.fill)}>${xml(layer.text || '')}</text>`
    } else {
      if (layer.fill || layer.stroke) {
        const stroke = layer.stroke ? n(layer.strokeWidth ?? 1) : 0
        content = `<g ${paint('fill',layer.fill)} ${paint('stroke',layer.stroke)} stroke-width="${stroke}"${effect}>${shape(layer,stroke/2)}</g>`
        effect = ''
      }
      let inside = ''
      if (layer.kind === 'svg') inside = icon(layer,id)
      if (layer.kind === 'image' && layer.image && /^data:image\/png;base64,[a-z\d+/]+=*$/i.test(layer.image))
        inside = `<image width="${w}" height="${h}" preserveAspectRatio="xMidYMid ${layer.fit==='FIT'?'meet':'slice'}" xlink:href="${layer.image}"/>`
      inside += layer.children?.map(render).join('') || ''
      if (inside && (layer.clip || (layer.kind==='image' && layer.radii?.some(Boolean)))) {
        defs.push(`<clipPath id="${id}-clip">${shape(layer)}</clipPath>`)
        inside = `<g clip-path="url(#${id}-clip)">${inside}</g>`
      }
      content += inside
    }
    if (!content) return ''
    const move = layer === screen ? '' : ` transform="translate(${n(layer.x)} ${n(layer.y)})"`
    const opacity = layer.opacity == null ? '' : ` opacity="${n(unit(layer.opacity))}"`
    return `<g id="${id}" data-name="${xml(layer.name)}"${move}${opacity}${effect}>${content}</g>\n`
  }
  const body = render(screen)
  const w = n(screen.w), h = n(screen.h)
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
<title>${xml(screen.name)}</title>
<defs>${defs.join('\n')}</defs>
${body}</svg>`
}
