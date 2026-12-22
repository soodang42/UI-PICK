/** Measure flat colors under visible content, using only the isolated team corpus. */
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import sharp from 'sharp'
import {contrast,luminance,lab} from '../runtime.ts'

const read=path=>JSON.parse(readFileSync(new URL('../../../'+path,import.meta.url),'utf8'))
const corpus='.local/visual-home-corpus/'
const screens='experiments/ui-d/screens/'
const validKinds=['button','container','card','header','input']
const contentKinds=['text','icon','graphic','image']
const tokens=['ink','bg','accent','surface','muted','line']
const toHex=n=>'#'+n.toString(16).padStart(6,'0')

export const difference=(a,b)=>{
  const [l,x,y]=lab(a),[m,p,q]=lab(b)
  return 100*Math.hypot(l-m,x-p,y-q)
}

export function flatColor(rgb,width,x,y,w,h) {
  const histogram=new Map()
  let pixels=0,rgb24=0
  for(let r=y+1;r<y+h-1;r++) for(let c=x+1;c<x+w-1;c++) {
    const idx=3*(r*width+c)
    const key=(rgb[idx]<<16)+(rgb[idx+1]<<8)+rgb[idx+2]
    const n=(histogram.get(key)??0)+1
    histogram.set(key,n)
    if(n>pixels||(n===pixels&&key>rgb24)) {
      pixels=n
      rgb24=key
    }
  }
  return pixels>=(w-2)*(h-2)*.3 ? {pixels,color:toHex(rgb24)} : null
}

export function extract(page,rgb,theme) {
  const {regions,width}=page
  const nav=regions.filter(r=>r.kind==='nav').map(r=>r.visible)
  const contents=regions.filter(r=>contentKinds.includes(r.kind)).map(({visible:v})=>[v.x+v.w/2,v.y+v.h/2])
  if(contrast(theme.bg,theme.ink)<4.5) return []
  const candidates=[]
  for(const r of regions) {
    if(r.backgroundColor==='rgba(0, 0, 0, 0)'||!validKinds.includes(r.kind)||r.image||r.gradient||
       r.visibleRatio<.55||r.opacity<.95) continue
    const [x,y,w,h]=[...'xywh'].map(k=>Math.round(r.visible[k]))
    if(w<40||h<18||h>450||w*h<900||nav.some(n=>n.y<=y+h/2&&y+h/2<=n.y+n.h)) continue
    if(!contents.some(([a,b])=>x<=a&&a<x+w&&y<=b&&b<y+h)) continue
    const patch=flatColor(rgb,width,x,y,w,h)
    if(!patch) continue
    const {pixels,color}=patch
    if(r.backgroundColor.startsWith('rgb(')) {
      const [red,green,blue]=r.backgroundColor.match(/[0-9]+/g).map(Number)
      if(difference(color,toHex((red<<16)+(green<<8)+blue))>1) continue
    }
    const gap=difference(color,theme.bg)
    if(gap<2||gap>24||difference(color,theme.accent)<6||difference(color,theme.surface)<2||
       tokens.some(k=>difference(color,theme[k])<1.3)||contrast(color,theme.ink)<4.5) continue
    const c=Math.hypot(...lab(color).slice(1))
    if(c<.012||c>.095) continue
    candidates.push({pixels,color,area:w*h,kind:r.kind})
  }
  return candidates.sort((a,b)=>b.pixels-a.pixels)
}

export async function readRows() {
  const pages=read(corpus+'regions.json')
  const entries=read(corpus+'index.json')
  const {apps,screens:themes}=read(screens+'manifest.json')
  const codes=read(screens+'visual/style-labels.json')
  const src=new Map(themes.map(s=>[s.id,s]))
  const labels=new Map(apps.flatMap(({key,variants},app)=>variants.map((id,j)=>[id,{app,style:codes[key][j]}])))
  assert.equal(new Set(entries.map(row=>row.sha256)).size,189)
  assert.equal(entries.length,189)
  assert.equal(pages.length,189)
  assert.equal(new Set(entries.map(row=>row.id)).size,189)
  assert.equal(labels.size,189)
  assert.equal(apps.length,63)
  const hash=createHash('sha256')
  const retained=[]
  let count=0
  for(const [i,{id,appId,file,sha256,theme}] of entries.entries()) {
    const page=pages[i]
    assert.deepEqual([page.id,page.appId,page.width,page.height],[id,appId,390,782])
    assert.match(id,/^[a-z0-9-]+$/)
    assert.equal(file,id+'.png')
    const {app,style}=labels.get(id)
    assert.equal(apps[app].key,appId)
    assert.match(style,/^[esbdc]$/)
    assert.equal(src.get(id).appId,appId)
    for(const key of tokens) assert.equal(theme[key],src.get(id).theme[key])
    const path=new URL('../../../'+corpus+file,import.meta.url)
    const rgb=await sharp(readFileSync(path)).removeAlpha().raw().toBuffer()
    assert.equal(rgb.length,390*782*3)
    assert.equal(createHash('sha256').update(rgb).digest('hex'),sha256)
    hash.update(sha256)
    const candidates=extract(page,rgb,theme)
    count+=candidates.length
    if(!candidates.length) continue
    const {area,color,kind}=candidates[0]
    const {bg,ink,accent}=theme
    retained.push({app,style,area,target:color,kind,bg,ink,accent,dark:luminance(bg)<.18})
  }
  hash.update(JSON.stringify(retained))
  return {rows:retained,candidates:count,stamp:hash.digest('hex')}
}
