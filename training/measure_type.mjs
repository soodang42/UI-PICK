/**
 * Research only. Pipe UTF-8 JSONL {label,size,weight,width} into
 * node training/measure_type.mjs and close stdin to flush the last batch.
 * Supply only synthetic or public study text. No project or user data needed.
 *
 * Input width is available text space after padding and icons. Measurements
 * are CSS pixels at 1:1 design scale, before Canvas.Copy's height-dependent
 * resizing. width and lineHeight measure an unwrapped DOM line. compactWidth
 * measures its .87em trial for up to 28 UTF-16 units, otherwise equals width.
 * height and lines use Canvas.css natural wrapping at the requested width.
 * tracking is the signed letter spacing in pixels from CanvasLayer.
 * These are layout boxes, not optical ink extents. Missing glyphs may use
 * src/base.css's local fallback families. No screenshots or text are saved.
 */
import { once } from 'node:events'
import { readFileSync } from 'node:fs'
import { createInterface } from 'node:readline'
import { chromium } from 'playwright'

const BATCH = 384
const read = name => readFileSync(new URL(name, import.meta.url))
const between = (v, lo, hi) => Number.isFinite(v) && v >= lo && v <= hi

function valid(x) {
  return x !== null && typeof x === 'object' && !Array.isArray(x) && Object.keys(x).length === 4 &&
    typeof x.label === 'string' && x.label.trim() && x.label.isWellFormed() &&
    !/[\p{Cc}\p{Zl}\p{Zp}\uFFFD]/u.test(x.label) && between(x.size, 8, 80) &&
    between(x.weight, 400, 900) && between(x.width, 12, 640)
}

async function prepare(browser) {
  const css = read('../src/composed/Canvas.css').toString('utf8')
  if (/@import|url\s*\(/i.test(css)) throw Error('Unexpected dependency in Canvas.css')
  const font = read('../node_modules/pretendard/dist/web/variable/woff2/PretendardVariable.woff2')
  const context = await browser.newContext({
    offline: true, acceptDownloads: false, serviceWorkers: 'block',
    locale: 'ko-KR', deviceScaleFactor: 1, javaScriptEnabled: false,
  })
  await context.route('**/*', route => route.abort())
  await context.routeWebSocket('**/*', socket => socket.close())
  const page = await context.newPage()
  await page.setContent(`<!doctype html><html lang="ko"><head>
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">
    <style>
      * { box-sizing:border-box }
      body { margin:0; visibility:hidden; font-family:Pretendard,"Malgun Gothic",system-ui,sans-serif;
             font-synthesis:none; -webkit-font-smoothing:antialiased }
    </style></head><body></body></html>`)
  // Install the same variable font as src/base.css from memory, with no URL.
  await page.evaluate(async ({ css, encoded }) => {
    const sheet = document.createElement('style')
    sheet.textContent = css
    document.head.append(sheet)
    const bytes = Uint8Array.from(atob(encoded), c => c.charCodeAt(0))
    const face = new FontFace('Pretendard', bytes.buffer, { weight: '100 900' })
    await face.load()
    document.fonts.add(face)
    await document.fonts.ready
    if (face.status !== 'loaded' || !document.fonts.check('900 32px Pretendard', '한글')) {
      throw Error('Pretendard failed to load')
    }
  }, { css, encoded: font.toString('base64') })
  return page
}

function measure(rows) {
  const fragment = document.createDocumentFragment()
  const targets = rows.map(({ label, size, weight, width }) => {
    const tracking = size * (size >= 32 ? -.045 : -.023)
    function copy(wrap, compact = false) {
      const box = document.createElement('div')
      box.className = 'canvas-layer'
      Object.assign(box.style, {
        position: 'absolute', top: '0', left: '0', width: wrap ? width + 'px' : 'max-content',
        height: 'auto', fontSize: size + 'px', fontWeight: String(weight), letterSpacing: tracking + 'px',
      })
      const span = document.createElement('span')
      span.className = 'canvas-copy'
      span.style.height = 'auto'
      if (!wrap) span.style.whiteSpace = 'nowrap'
      if (compact) span.style.fontSize = '.87em'
      span.textContent = label
      box.append(span)
      fragment.append(box)
      return span
    }
    const natural = copy(false)
    return { natural, wrapped: copy(true), compact: label.length <= 28 ? copy(false, true) : natural, tracking }
  })
  // Complete every write before requesting the first layout of the batch.
  document.body.replaceChildren(fragment)
  const range = document.createRange()
  const result = targets.map(({ natural, wrapped, compact, tracking }) => {
    const { width, height: lineHeight } = natural.getBoundingClientRect()
    const { height } = wrapped.getBoundingClientRect()
    range.selectNodeContents(wrapped)
    // A mixed-direction or fallback-font line can have multiple text runs.
    const centers = Array.from(range.getClientRects(), r => r.top + r.height / 2).sort((a, b) => a - b)
    let lines = 0, last = -Infinity
    for (const center of centers) {
      if (center - last > lineHeight / 2) {
        lines++
        last = center
      }
    }
    return { width, height, lines, lineHeight, tracking, compactWidth: compact.getBoundingClientRect().width }
  })
  document.body.replaceChildren()
  return result
}

async function flush(page, rows) {
  const result = await page.evaluate(measure, rows)
  if (result.length !== rows.length || result.some(r =>
    !Object.values(r).every(Number.isFinite) || r.height <= 0 || r.lines < 1)) throw Error('Bad metrics')
  const text = result.map(r => JSON.stringify(r)).join('\n') + '\n'
  if (!process.stdout.write(text)) await once(process.stdout, 'drain')
  rows.length = 0
}

process.stdin.setEncoding('utf8')
let line = 0, browser, page
let phase = 'input'
try {
  const input = createInterface({ input: process.stdin, crlfDelay: Infinity, terminal: false })
  const rows = []
  for await (const raw of input) {
    phase = 'input'
    ++line
    const x = JSON.parse(line === 1 ? raw.replace(/^\uFEFF/, '') : raw)
    if (!valid(x)) throw Error('Bad input')
    if (!page) {
      phase = 'installed Chrome'
      browser = await chromium.launch({
        channel: 'chrome', headless: true,
        args: ['--disable-background-networking', '--disable-component-update', '--disable-gpu',
          '--host-resolver-rules=MAP * ~NOTFOUND'],
      })
      phase = 'offline context and local font'
      page = await prepare(browser)
    }
    phase = 'batch measurement'
    rows.push(x)
    if (rows.length >= BATCH) await flush(page, rows)
  }
  if (rows.length) await flush(page, rows)
} catch {
  // Neither syntax errors nor browser exceptions may echo text from the input.
  process.stderr.write(`Type measurement failed at ${phase} (through line ${line})\n`)
  process.exitCode = 1
} finally {
  if (browser) await browser.close()
}
