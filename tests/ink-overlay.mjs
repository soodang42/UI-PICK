// node tests/ink-overlay.mjs
// Exercise the real React layout effect, inherited guides and applied PNG in
// installed Chrome. Only a numerical grayscale test chart is decoded.
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'
import { chromium } from 'playwright'

const root = fileURLToPath(new URL('../', import.meta.url))
const bundle = await build({
  absWorkingDir: root,
  stdin: { resolveDir: root, loader: 'jsx', contents: `
    import {createRoot} from 'react-dom/client'
    import {flushSync} from 'react-dom'
    import {CanvasLayer,layerStyle} from './src/composed/Canvas'
    import {legibility} from './src/composed/CanvasFit'
    import {validPlane} from './src/composed/CanvasModel'

    const app = createRoot(document.querySelector('main'))
    const chart = document.createElement('canvas')
    chart.width = chart.height = 256
    const ctx = chart.getContext('2d')
    for (const [x,tone] of [[0,40],[32,190],[224,238]]) {
      ctx.fillStyle = 'rgb('+tone+','+tone+','+tone+')'
      ctx.fillRect(x,0,256,256)
    }
    const artwork = chart.toDataURL('image/jpeg',1)
    const plain = {fill:'none',end:'none',stroke:'none',radius:0,edge:0,icon:'',paths:[],
      color:'#ffffff',weight:700,align:'c'}
    const plate = {...plain,x:20,y:10,w:320,h:200,size:0,photo:'art1',shade:[87,75],artwork}
    const copy = {...plain,x:100,y:89,w:160,h:42,size:24}
    const element = (id,label,plane,changes) => {
      if (!validPlane(plane)) throw Error('Invalid synthetic plane')
      return {id,label,block:{items:[],plane},...changes}
    }
    window.render = ({count=8,image,caption,photoProps,textProps,second=false}={}) => {
      const els = [
        element('image','',{...plate,...image},photoProps),
        element('caption','가'.repeat(count),{...copy,...caption},textProps),
      ]
      if(second) els.push(element('second','나'.repeat(11),{...copy,y:127}))
      const hints = legibility(els,'#101010')
      flushSync(()=>app.render(els.map(el=>{
        const layer=el.block.plane
        return <div key={el.id} style={{...hints.get(el.id),...layerStyle(layer,el.style)}}>
          <CanvasLayer el={el} layer={layer} live={false}/>
        </div>
      })))
    }
  ` },
  bundle: true, write: false, format: 'iife', outfile: 'overlay-test.js', jsx: 'automatic',
  define: { 'process.env.NODE_ENV': '"production"' },
  // Canvas also imports the project model. Keep all bundled demo assets out
  // of this test, including those referenced from unused CSS selectors.
  plugins: [{ name: 'skip-media', setup(b) {
    b.onResolve({filter: /\.webp$/}, args => args.kind === 'url-token'
      ? { path: args.path, external: true }
      : { path: args.path, namespace: 'unused-media' })
    b.onLoad({filter: /.*/, namespace: 'unused-media'}, () => ({ contents: '', loader: 'text' }))
  }}],
})

const browser = await chromium.launch({
  channel: 'chrome', headless: true,
  args: ['--disable-background-networking', '--disable-component-update', '--disable-gpu',
    '--host-resolver-rules=MAP * ~NOTFOUND'],
})
try {
  const context = await browser.newContext({
    offline: true, serviceWorkers: 'block', acceptDownloads: false,
    viewport: { width: 360, height: 240 }, deviceScaleFactor: 1, locale: 'ko-KR',
  })
  const requests = [], errors = []
  await context.route('**/*', route => { requests.push(route.request().resourceType()); return route.abort() })
  await context.routeWebSocket('**/*', socket => socket.close())
  const page = await context.newPage()
  page.on('pageerror', error => errors.push(error.message))
  await page.setContent('<!doctype html><html lang="ko"><head>' +
    '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; img-src data:; style-src \'unsafe-inline\'">' +
    '<style>*{box-sizing:border-box}body{margin:0}main{position:relative;container-type:inline-size}</style>' +
    '</head><body><main></main></body></html>')
  await page.addStyleTag({ content: bundle.outputFiles.find(f => f.path.endsWith('.css')).text })
  await page.evaluate(bundle.outputFiles.find(f => f.path.endsWith('.js')).text)
  const stats = await page.evaluate(async () => {
    function check(ok, message) {
      if (!ok) throw Error(message)
    }
    window.render()
    const img = document.querySelector('.uip-photo img')
    const shadow = document.querySelector('.photo-shadow')
    const source = img.src
    await img.decode()
    await new Promise(resolve => requestAnimationFrame(resolve))
    const bounds = shadow.getBoundingClientRect()
    check(bounds.x === 20 && bounds.y === 10 && bounds.width === 320 && bounds.height === 200,
      'Expected the authored plate bounds at 1:1')
    function read() {
      check(img === document.querySelector('.uip-photo img') && img.src === source &&
        shadow === document.querySelector('.photo-shadow'), 'React replaced the original plate')
      const css = getComputedStyle(shadow)
      return { guides: css.getPropertyValue('--photo-guides').trim(), background: css.backgroundImage }
    }

    // Byte/radius fixtures for the frozen regression and a 190-gray crop.
    // Use no production inference function to calculate the expected mask.
    let cases = 0, maxError = 0
    async function verify(name, props, guides, shapes) {
      if (props) window.render(props)
      const { guides: actual, background } = read()
      check(actual === guides, name + ' guide mismatch: ' + actual)
      const url = /^url\(["']?(data:image\/png;base64,[a-z0-9+/=]+)["']?\)$/i.exec(background)
      check(url, name + ' missing applied PNG')
      const mask = new Image()
      mask.src = url[1]
      await mask.decode()
      check(mask.naturalWidth === 100 && mask.naturalHeight === 100, 'Unexpected mask dimensions')
      const canvas = document.createElement('canvas')
      canvas.width = canvas.height = 100
      const ctx = canvas.getContext('2d')
      ctx.drawImage(mask, 0, 0)
      const pixels = ctx.getImageData(0, 0, 100, 100).data
      for (let y = 0; y < 100; y++) for (let x = 0; x < 100; x++) {
        let expected = 0
        for (const [l,t,r,b,peak,radius] of shapes) {
          const dx = Math.max(l-x,0,x-r) / (31 * radius)
          const dy = Math.max(t-y,0,y-b) / (25 * radius)
          const k = Math.min(1,Math.hypot(dx,dy))
          expected = Math.max(expected, peak * (1-k)**2 * (1+2*k))
        }
        const alpha = pixels[4*(100*y+x)+3]
        const error = Math.abs(alpha - Math.round(expected))
        // A half-byte at the gradient edge may round either way after float32.
        check(error <= 1 && (expected !== 0 || alpha === 0), name + ' alpha mismatch at ' + [x,y])
        maxError = Math.max(maxError,error)
      }
      for (const [l,t,r,b,peak] of shapes) {
        const at = 4*(100*Math.floor((t+b)/2) + Math.floor((l+r)/2))
        check(pixels[at+3] === Math.round(peak), name + ' unexpected center alpha ' + pixels[at+3])
        // PNG channel readback can round after alpha premultiplication.
        check([4,9,17].every((v,i)=>Math.abs(pixels[at+i]-v)<=2), name + ' incorrect shade color')
      }
      cases++
    }
    const guide = '25 44 75 56 24 100'
    const area = [25,44,75,56]
    const prior = 71.21743751418204
    await verify('initial', null, guide+' 1.13 4', [[...area,93,.74]])
    // Same rectangle, type and artwork. Only the caption's length changes.
    await verify('longer', {count:11}, guide+' 1.55 4', [[...area,105,.86]])
    await verify('longest', {count:15}, guide+' 2.11 4', [[...area,120,1]])
    await verify('ratio beyond training bounds', {count:16}, guide+' 2.26 4', [[...area,prior,1]])
    await verify('explicit weight', {textProps:{style:{weight:800}}}, guide, [[...area,prior,1]])
    await verify('two overlapping shadows', {second:true}, guide+' 1.13 4,25 63 75 75 24 100 1.55 4',
      [[...area,93,.74],[25,63,75,75,105,.86]])
    await verify('clipped at left', {caption:{x:0}}, '0 44 44 56 24 100', [[0,44,44,56,prior,1]])

    let fallback
    for (const props of [
      {image:{manualShade:true}}, {photoProps:{locked:true}},
      {photoProps:{locks:{color:true}}}, {textProps:{locked:true}},
    ]) {
      window.render(props)
      const { guides, background } = read()
      check(!guides && background.startsWith('linear-gradient(') &&
        background.includes('0.87') && background.includes('0.75'), 'Authored gradient changed')
      if (fallback) check(background === fallback, 'Inconsistent manual/locked fallback')
      fallback = background
    }
    await verify('restored after unlock', {}, guide+' 1.13 4', [[...area,93,.74]])
    return { cases, pixels: cases*10000, maxError, gradientChecks: 4 }
  })
  assert.deepEqual(errors, [])
  assert.deepEqual(requests, [])
  console.log('Offline Chrome ink overlay passed', stats)
} finally {
  await browser.close()
}
