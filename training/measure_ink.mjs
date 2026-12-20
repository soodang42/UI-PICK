/**
 * Offline research only. Pipe synthetic UTF-8 JSONL {label,size,weight,width,
 * height,align} to node training/measure_ink.mjs. Close stdin to flush.
 * Dimensions describe the available text area after any padding and icons.
 * The mask is row-major base64 alpha at one pixel per CSS pixel. No shadows,
 * backgrounds, transforms or editor effects. All raster data stays in memory.
 */
import { once } from 'node:events'
import { readFileSync } from 'node:fs'
import { createInterface } from 'node:readline'
import { chromium } from 'playwright'
import sharp from 'sharp'

const SIDE = 1536
const read = name => readFileSync(new URL(name, import.meta.url))
const dimension = v => Number.isInteger(v) && v > 0 && v <= SIDE

function valid(row) {
  return row && typeof row === 'object' && Object.keys(row).length === 6 &&
    typeof row.label === 'string' && row.label.trim() && row.label.isWellFormed() &&
    !/[\u0000-\u0009\u000b-\u001f\u007f-\u009f\u2028\u2029\ufffd]/u.test(row.label) &&
    Number.isFinite(row.size) && row.size > 0 && row.size <= SIDE &&
    Number.isInteger(row.weight) && row.weight >= 100 && row.weight <= 900 &&
    dimension(row.width) && dimension(row.height) && ['left', 'center', 'right'].includes(row.align)
}

async function prepare(browser) {
  const css = read('../src/composed/Canvas.css').toString('utf8')
  if (/@import|url\s*\(/i.test(css)) throw Error('Unexpected CSS dependency')
  const font = read('../node_modules/pretendard/dist/web/variable/woff2/PretendardVariable.woff2')
  const context = await browser.newContext({
    viewport: { width: SIDE, height: SIDE }, deviceScaleFactor: 1, locale: 'ko-KR',
    offline: true, acceptDownloads: false, serviceWorkers: 'block', javaScriptEnabled: false,
  })
  await context.route('**/*', route => route.abort())
  await context.routeWebSocket('**/*', socket => socket.close())
  const page = await context.newPage()
  await page.setContent('<!doctype html><html lang="ko"><head>' +
    '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'">' +
    '<style>*{box-sizing:border-box}body{margin:0;font-family:Pretendard,"Malgun Gothic",system-ui,sans-serif;' +
    'font-synthesis:none;-webkit-font-smoothing:antialiased}</style></head><body></body></html>')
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

// Mirrors src/composed/Canvas.tsx CanvasLayer and Copy at unit scale. Run
// fit after font load, keeping tracking in the parent's original em units.
function layout(rows) {
  const fragment = document.createDocumentFragment()
  const spans = rows.map(({ label, size, weight, width, height, align, x, y }) => {
    const layer = document.createElement('div')
    layer.className = 'canvas-layer'
    Object.assign(layer.style, {
      position: 'absolute', left: x + 'px', top: y + 'px', width: width + 'px', height: height + 'px',
      fontSize: size + 'px', fontWeight: String(weight), letterSpacing: size >= 32 ? '-.045em' : '-.023em',
      textAlign: align, justifyContent: align === 'left' ? 'flex-start' : align === 'right' ? 'flex-end' : 'center',
    })
    const el = document.createElement('span')
    el.className = 'canvas-copy'
    el.textContent = label
    layer.append(el)
    fragment.append(layer)
    return el
  })
  document.body.replaceChildren(fragment)
  function fit(el, label) {
    if (!el.clientWidth || !el.clientHeight) return
    const fits = () => el.scrollWidth <= el.clientWidth + .5 && el.scrollHeight <= el.clientHeight + .5
    const compact = label.length <= 28 && !label.includes('\n')
    el.style.whiteSpace = compact ? 'nowrap' : ''
    if (fits()) return
    if (compact) {
      el.style.fontSize = '.87em'
      if (!fits()) {
        el.style.whiteSpace = ''
        el.style.fontSize = ''
        if (fits()) return
      }
    }
    let min = .08, max = 1
    for (let i = 0; i < 6; i++) {
      const mid = (min + max) / 2
      el.style.fontSize = mid + 'em'
      if (!fits()) max = mid
      else min = mid
    }
    el.style.fontSize = min + 'em'
  }
  const range = document.createRange()
  return spans.map((el, i) => {
    fit(el, rows[i].label)
    const style = getComputedStyle(el)
    const actualSize = parseFloat(style.fontSize)
    const lineHeight = parseFloat(style.lineHeight)
    range.selectNodeContents(el)
    const centers = Array.from(range.getClientRects(), r => r.top + r.height / 2).sort((a, b) => a - b)
    let lines = 0, last = -Infinity
    for (const center of centers) {
      if (center - last > lineHeight / 2) {
        lines++
        last = center
      }
    }
    return { actualSize, lines }
  })
}

// Preserve the unrounded, pre-fit estimate from CanvasFit.rowFor/textRect.
// This is the baseline rectangle, independent of the observed ink.
function textRect({ label, size, align, width, height }) {
  const units = Array.from(label).reduce((n, c) =>
    n + (/\s/.test(c) ? .25 : /[A-Za-z0-9]/.test(c) ? .59 : /[\x00-\x7f]/.test(c) ? .35 : .94), 0)
  const w = Math.min(width, units * size)
  const left = (width - w) * (align === 'left' ? 0 : align === 'right' ? 1 : .5)
  return [left, height / 2 - .54 * size, left + w, height / 2 + .54 * size]
}

async function flush(page, rows) {
  const metrics = await page.evaluate(layout, rows)
  const stride = Math.max(...rows.map(r => r.x + r.width))
  const sheetHeight = Math.max(...rows.map(r => r.y + r.height))
  const png = await page.screenshot({
    type: 'png', omitBackground: true, scale: 'css',
    clip: { x: 0, y: 0, width: stride, height: sheetHeight },
  })
  const alpha = await sharp(png).extractChannel('alpha').raw().toBuffer()
  if (alpha.length !== stride * sheetHeight) throw Error('Unexpected raster size')
  for (const [i, row] of rows.entries()) {
    const { width, height, x, y } = row
    const { actualSize, lines } = metrics[i]
    if (!(actualSize > 0) || !(lines > 0)) throw Error('Unexpected text metrics')
    const pixels = Buffer.alloc(width * height)
    for (let j = 0; j < height; j++) {
      const offset = (y + j) * stride + x
      alpha.copy(pixels, j * width, offset, offset + width)
    }
    const mask = pixels.toString('base64')
    const output = JSON.stringify({ width, height, mask, box: textRect(row), actualSize, lines })
    if (!process.stdout.write(output + '\n')) await once(process.stdout, 'drain')
  }
  rows.length = 0
}

process.stdin.setEncoding('utf8')
let line = 0, browser, page
let phase = 'input'
try {
  const input = createInterface({ input: process.stdin, crlfDelay: Infinity, terminal: false })
  const rows = []
  let x = 0, y = 0, shelf = 0
  for await (const raw of input) {
    phase = 'input'
    ++line
    const row = JSON.parse(line === 1 ? raw.replace(/^\uFEFF/, '') : raw)
    if (!valid(row)) throw Error('Bad input')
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
    // Integer origins preserve subpixel coverage when packing multiple labels.
    if (x + row.width > SIDE) {
      x = 0
      y += shelf
      shelf = 0
    }
    if (y + row.height > SIDE || rows.length >= 192) {
      await flush(page, rows)
      x = y = shelf = 0
    }
    rows.push({ ...row, x, y })
    x += row.width
    shelf = Math.max(shelf, row.height)
  }
  if (rows.length) await flush(page, rows)
} catch {
  // No caption text in errors.
  process.stderr.write('Ink measurement failed at ' + phase + ' (through line ' + line + ')\n')
  process.exitCode = 1
} finally {
  if (browser) await browser.close()
}
