/**
 * Offline CPU replay of RibbonNav. Feed a JSON array on stdin. For example
 * node training/measure_menu.mjs < jobs.json
 * [{"width":320,"labels":["홈","촬영","기록"],"bar":[0,60,8,4,18,1,12],"display":2,"paint":1}]
 * width in CSS pixels, bar = [top, height, inset, bottom, radius, liftIndex, lift]
 * in the server's 360-unit space, index zero-based. Request 0 text, 2 stacked
 * or 3 inline. Paint 0 uses paper + underline, 1 a dark track + light marker.
 * Start with equal widths inside the requested inset. RibbonNav resolves inset, label
 * pressure and icon fallbacks. No overrides. The first destination is current.
 *
 * Output order matches input. top and format are resolved by RibbonNav.
 * All rectangles are [left, top, width, height] relative to nav, in 360 units.
 * Track and marker add effective corner radius. words are visible span boxes,
 * icons are transformed SVG boxes, hits are buttons. extent includes vertical
 * margins. size alone is CSS px. clipped counts missing or truncated labels.
 * Nothing from stdin is interpolated into JS, HTML, file paths or CSS rules.
 */
import {readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {build} from 'esbuild'
import {chromium} from 'playwright'

let input
try {
  input = JSON.parse(readFileSync(0, 'utf8').replace(/^\uFEFF/, ''))
} catch {
  throw Error('Invalid menu probe JSON')
}
const integer = (n, lo, hi) => Number.isInteger(n) && n >= lo && n <= hi
function valid(job) {
  if (!job || Object.keys(job).length !== 5) return false
  const {width, labels, bar, display, paint} = job
  if (!integer(width, 220, 2048) || ![0, 2, 3].includes(display) || ![0, 1].includes(paint)) return false
  if (!Array.isArray(labels) || !integer(labels.length, 2, 5) ||
      labels.some(s => typeof s !== 'string' || s.length > 256 || !s.isWellFormed() || /[<>\p{Cc}\uFFFD]/u.test(s))) return false
  const bounds = [[0,1], [44,84], [0,40], [0,24], [0,50], [0,labels.length-1], [0,26]]
  return Array.isArray(bar) && bar.length === bounds.length && bar.every((v,i) => integer(v, ...bounds[i]))
}
if (!Array.isArray(input) || !input.every(valid)) throw Error('Invalid menu probe input')
if (!input.length) {
  process.stdout.write('[]')
  process.exit(0)
}
const dir = fileURLToPath(new URL('../', import.meta.url))
const bundle = await build({
  stdin: {loader:'tsx', resolveDir:dir, contents:`
    import {createRoot} from 'react-dom/client'
    import {flushSync} from 'react-dom'
    import {RibbonNav} from './src/composed/Ribbon'
    const root = createRoot(document.body.appendChild(document.createElement('div')))
    const colors = [
      {fill:'none', active:'none', ink:'#444444', selected:'#111111'},
      {fill:'#242424', active:'#eeeeee', ink:'#f5f5f5', selected:'#111111'}
    ]
    function probe({width, labels, bar, display, paint}, k) {
      const [top, height, inset, bottom, radius, index, lift] = bar
      const step = (360 - 2 * inset) / labels.length
      const tabs = labels.map((label, i) => ({label, target:String(i), icon:'grid'}))
      const recipe = {
        top:Boolean(top), height, inset, bottom, radius, size:13, icon:22, gap:3, weight:600,
        ...colors[paint], stroke:'none',
        positions:tabs.map((_,i) => inset + step * i), widths:tabs.map(() => step),
        lifts:tabs.map((_,i) => i === index ? lift : 0), corners:tabs.map(() => 0),
        labels:tabs.map(() => true), icons:tabs.map(() => display !== 0), inline:tabs.map(() => display === 3)
      }
      return <section key={k} className="ph-frame" style={{width}}>
        <RibbonNav recipe={recipe} tabs={tabs} current="0" mode="sample" nav="tabs" open={()=>{}}/>
      </section>
    }
    window.showMenus = jobs => flushSync(() => root.render(jobs.map(probe)))
    window.clearMenus = () => flushSync(() => root.render(null))
  `},
  define:{'process.env.NODE_ENV':'"production"'}, jsx:'automatic', bundle:true, write:false, format:'iife',
  loader:{'.css':'empty','.webp':'empty','.png':'empty','.jpg':'empty','.svg':'empty'}
})

const read = p => readFileSync(new URL('../' + p, import.meta.url))
const data = read('node_modules/pretendard/dist/web/variable/woff2/PretendardVariable.woff2').toString('base64')
const css = ['craft','app-navigation','ribbon'].map(n => read('src/composed/' + n + '.css').toString()).join('\n')
if (/@import|url\s*\(/i.test(css)) throw Error('Unexpected stylesheet dependency')

async function measure(jobs) {
  window.showMenus(jobs)
  // A fresh mount per batch lets all layout effects and ResizeObservers
  // settle together even if neighbouring batches have the same tab counts.
  await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)))
  const menus = document.querySelectorAll('section.ph-frame > nav.uip-ribbon')
  if (menus.length !== jobs.length) throw Error('Missing menu')
  const rows = Array.from(menus, (nav, i) => {
    const origin = nav.getBoundingClientRect()
    const buttons = Array.from(nav.querySelectorAll(':scope > button'))
    if (origin.width !== jobs[i].width || buttons.length !== jobs[i].labels.length) throw Error('Invalid dimensions')
    const units = value => +(360 * value / origin.width).toFixed(3)
    function box(el, rounded = false) {
      if (!el) return null
      const r = el.getBoundingClientRect()
      const values = [r.left-origin.left, r.top-origin.top, r.width, r.height]
      if (rounded) values.push(Math.min(r.width/2, r.height/2, parseFloat(getComputedStyle(el).borderTopLeftRadius)))
      return values.map(units)
    }
    const words = [], icons = [], hits = []
    let clipped = 0
    for (const button of buttons) {
      const word = button.querySelector(':scope > span')
      const visible = word && word.textContent.trim() && word.clientWidth && word.clientHeight
      if (!visible || word.scrollWidth > word.clientWidth || word.scrollHeight > word.clientHeight) clipped++
      words.push(visible ? box(word) : null)
      icons.push(box(button.querySelector(':scope > svg')))
      hits.push(box(button))
    }
    const style = getComputedStyle(nav)
    return {
      top:Number(nav.dataset.ribbon === 'top'), format:nav.dataset.format,
      extent:units(origin.height + parseFloat(style.marginTop) + parseFloat(style.marginBottom)),
      track:box(nav.querySelector('.uip-track'), true), marker:box(nav.querySelector('.uip-indicator'), true),
      words, icons, hits, size:parseFloat(getComputedStyle(buttons[0]).fontSize), clipped
    }
  })
  window.clearMenus()
  return rows
}

const browser = await chromium.launch({channel:'chrome', headless:true, args:[
  '--disable-background-networking', '--disable-component-update', '--disable-gpu', '--no-first-run'
]})
try {
  const ctx = await browser.newContext({
    offline:true, serviceWorkers:'block', acceptDownloads:false, locale:'ko-KR', deviceScaleFactor:1, reducedMotion:'reduce'
  })
  await ctx.route('**/*', route => route.abort())
  await ctx.routeWebSocket('**/*', socket => socket.close())
  const page = await ctx.newPage()
  await page.setContent(`<!doctype html><html lang="ko"><head>
    <meta http-equiv="Content-Security-Policy" content="default-src 'none';style-src 'unsafe-inline'">
    <style>
      *{box-sizing:border-box}
      body{margin:0;visibility:hidden;font-family:Pretendard,'Malgun Gothic',system-ui,sans-serif;font-synthesis:none}
      button{font:inherit;letter-spacing:inherit;color:inherit;border:0;background:none;padding:0}
      /* A common origin avoids DOMRect rounding drift down a tall batch. */
      .ph-frame{display:flex;flex-direction:column;position:absolute;top:0;left:0}
    </style></head><body></body></html>`)
  await page.evaluate(async ({css,data}) => {
    const face = new FontFace('Pretendard', Uint8Array.from(atob(data), c => c.charCodeAt(0)).buffer, {weight:'100 900'})
    document.fonts.add(await face.load())
    const style = document.createElement('style')
    style.textContent = css
    document.head.appendChild(style)
    await document.fonts.ready
    if (!document.fonts.check('600 13px Pretendard','한글')) throw Error('Missing local font')
  }, {css,data})
  await page.evaluate(bundle.outputFiles[0].text)
  const output = []
  for (let i=0; i<input.length; i+=100) output.push(...await page.evaluate(measure, input.slice(i,i+100)))
  process.stdout.write(JSON.stringify(output))
} finally {
  await browser.close()
}
