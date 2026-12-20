/**
 * Offline geometry probe. Run node --import tsx training/measure_ribbon.mjs
 * with one UTF-8 JSON object per line. Only measurements leave this process.
 * No browser, drawing, font engine, server or user-provided code is involved.
 *
 * width is RibbonNav's measured clientWidth (CSS pixels). The other numbers
 * describe a 360-unit design. All output lengths, including losses, are CSS
 * pixels rounded to six decimals. Format codes match server/canvas.py display
 * modes, 0 text, 1 symbols, 2 stacked. No inline mode exists in VALUES.
 * An icons-only request assumes distinct symbols. Its fallback measures the
 * same request with ambiguous symbols and captions restored by RibbonModel.
 *
 * inset accepts the rounded interpolation made in atelier.enrich.
 * bar and active are paint categories. Neither changes ribbonLayout geometry.
 * The primary size, icon and gap are the model's resolved values, even for
 * hidden content. fontLoss and insetLoss are positive shortfalls relative to
 * the scaled proposal. labelSlack is the smallest remaining width after the
 * model's six-pixel allowance and estimated caption advance. Negative slack
 * signals pressure, not proof of actual clipping. Hidden captions have zero
 * slack, deficit and font loss. overflow and overlap refer to slot bounds
 * only. touchDeficit measures the largest shortfall against 44 by 44 pixels.
 */
import { once } from 'node:events'
import { readFileSync } from 'node:fs'
import { createInterface } from 'node:readline'
import { ribbonLayout } from '../src/composed/RibbonModel.ts'

const { values } = JSON.parse(readFileSync(new URL('../server/atelier.json', import.meta.url), 'utf8'))
const fields = ['nav', 'display', 'bar', 'active', 'tabSize', 'inset']
const modes = { text: 0, symbol: 1, stack: 2 }

function valid(x) {
  // server/composition.py bounds a tab name at 28 code points. RibbonNav
  // does not display a ribbon for fewer than two destinations or beyond five.
  return x !== null && typeof x === 'object' && !Array.isArray(x) &&
    Object.keys(x).length === fields.length + 2 &&
    Number.isSafeInteger(x.width) && x.width > 0 &&
    Array.isArray(x.labels) && x.labels.length >= 2 && x.labels.length <= 5 &&
    x.labels.every(s => typeof s === 'string' && s.trim() && s.isWellFormed() &&
      !/[\p{Cc}\uFFFD]/u.test(s) && Array.from(s).length <= 28) &&
    fields.every(k => k === 'inset' ? Number.isInteger(x[k]) && x[k] >= 0 && x[k] <= 28 : values[k].includes(x[k]))
}

// Same advance estimate as the private helper in RibbonModel.ts. This is
// used for the diagnostic only, never as input to the actual layout solver.
const advance = s => Array.from(s, ch => /\s/.test(ch) ? .28 : ch.charCodeAt(0) < 128 ? .62 : .93)
  .reduce((a, b) => a + b, 0)

function measure(x, allowSymbols) {
  const { width, labels, inset, tabSize, display } = x
  const slot = (360 - 2 * inset) / labels.length
  // Only supply properties read by ribbonLayout. Use atelier_data.layout's
  // frame heights and the 22-unit icon / 3-unit gap of tests/canvas-model.ts.
  // Equal suggested widths retain fractional units to avoid a leftover strip.
  const recipe = {
    top: x.nav === 'top', size: tabSize, icon: 22, gap: 3, inset,
    height: display === 'both' ? Math.max(48, tabSize + 46) : 50,
    widths: labels.map(() => slot), positions: labels.map((_, i) => inset + i * slot),
    labels: labels.map(() => display !== 'icons'), icons: labels.map(() => display !== 'text'),
    inline: labels.map(() => false),
  }
  const r = ribbonLayout(recipe, labels, width, allowSymbols, false)
  if (!Object.hasOwn(modes, r.format)) throw Error('unexpected format')
  const visible = r.format !== 'symbol'
  const px = n => Math.round(n * width / 360 * 100) / 100
  const widths = r.slots.map(s => s.width)
  const lefts = r.slots.map(s => s.left)
  const minWidth = Math.min(...widths)
  const labelSlack = visible ? Math.min(...r.slots.map(s =>
    s.width - 6 - Math.max(1, advance(labels[s.index])) * r.size)) : 0
  return {
    width, count: labels.length, top: Number(recipe.top), format: modes[r.format],
    size: r.size, icon: r.icon, gap: r.gap, height: r.height, inset: r.inset,
    widths, lefts, minWidth,
    fontLoss: visible ? Math.max(0, px(tabSize) - r.size) : 0,
    insetLoss: Math.max(0, px(inset) - r.inset),
    labelSlack, labelDeficit: Math.max(0, -labelSlack),
    touchDeficit: Math.max(0, 44 - Math.min(minWidth, r.height)),
    overflow: Math.max(0, ...r.slots.map(s => Math.max(-s.left, s.left + s.width - width))),
    overlap: Math.max(0, ...r.slots.slice(1).map((s, i) => lefts[i] + widths[i] - s.left)),
  }
}

function round(_key, value) {
  if (typeof value !== 'number') return value
  if (!Number.isFinite(value)) throw Error('invalid measurement')
  return Math.round(value * 1e6) / 1e6
}

process.stdin.setEncoding('utf8')
const input = createInterface({ input: process.stdin, crlfDelay: Infinity, terminal: false })
let line = 0
for await (const raw of input) {
  ++line
  try {
    const x = JSON.parse(line === 1 ? raw.replace(/^\uFEFF/, '') : raw)
    if (!valid(x)) throw Error('invalid input')
    const result = measure(x, true)
    if (x.display === 'icons') result.fallback = measure(x, false)
    if (!process.stdout.write(JSON.stringify(result, round) + '\n')) await once(process.stdout, 'drain')
  } catch {
    // Never echo a label or a parser error containing input text.
    process.stderr.write(`Ribbon measurement failed on line ${line}\n`)
    process.exitCode = 1
    break
  }
}
