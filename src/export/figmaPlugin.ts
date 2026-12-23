export type Paint = {r:number; g:number; b:number; a:number}
export type Layer = {
  kind:'box'|'text'|'image'|'svg'; name:string; x:number; y:number; w:number; h:number
  fill?:Paint; stroke?:Paint; strokeWidth?:number; radii?:number[]; opacity?:number
  clip?:boolean; children?:Layer[]
  text?:string; family?:string; weight?:number; size?:number; lineHeight?:number; spacing?:number
  svg?:string; image?:string; fit?:'FILL'|'FIT'
  shadow?:{x:number; y:number; blur:number; color:Paint}
}

// The exported plugin runs in Figma's sandbox. Keep it independent of the
// editor bundle, DOM globals, external libraries and minifier-generated names.
const importer = String.raw`
const page = figma.currentPage;
const roots = [];
const fonts = new Map();
const images = new Map();
let skipped = 0;

function number(value, fallback) {
  return Number.isFinite(value) ? value : fallback;
}

function solid(c) {
  return [{ type:'SOLID', color:{ r:c.r, g:c.g, b:c.b }, opacity:c.a }];
}

async function font(layer) {
  const preferred = (layer.family || '').split(',')[0].replace(/['"]/g, '').trim();
  const weight = Math.max(1, Math.min(9, Math.round(number(layer.weight, 400) / 100)));
  const style = ['','Thin','ExtraLight','Light','Regular','Medium','SemiBold','Bold','ExtraBold','Black'][weight];
  const key = preferred + '/' + style;
  if (fonts.has(key)) return fonts.get(key);
  const families = new Set([preferred, 'Pretendard', 'Noto Sans KR', 'Inter']);
  const styles = new Set([style, weight >= 6 ? 'Bold' : 'Regular', 'Regular']);
  for (const family of families) {
    if (!family) continue;
    for (const candidate of styles) {
      const choice = { family, style:candidate };
      try {
        await figma.loadFontAsync(choice);
        fonts.set(key, choice);
        return choice;
      } catch (_) { /* Try the nearest installed face. */ }
    }
  }
  throw new Error('글꼴을 불러오지 못했어요. Figma에서 Inter를 사용할 수 있는지 확인해 주세요.');
}

function imageFill(layer) {
  const id = layer.image;
  if (!images.has(id)) {
    const data = scene.images[id];
    const bytes = figma.base64Decode(data.slice(data.indexOf(',') + 1));
    images.set(id, figma.createImage(bytes).hash);
  }
  return { type:'IMAGE', imageHash:images.get(id), scaleMode:layer.fit || 'FILL' };
}

function paintBox(node, layer) {
  node.fills = layer.fill ? solid(layer.fill) : [];
  if (layer.image !== undefined) {
    try { node.fills = [imageFill(layer)]; }
    catch (_) { skipped++; }
  }
  if (layer.stroke && layer.strokeWidth > 0) {
    node.strokes = solid(layer.stroke);
    node.strokeWeight = layer.strokeWidth;
    node.strokeAlign = 'INSIDE';
  }
  if (layer.radii) {
    const cap = Math.min(node.width, node.height) / 2;
    ['topLeftRadius','topRightRadius','bottomRightRadius','bottomLeftRadius'].forEach((key, i) => {
      node[key] = Math.max(0, Math.min(cap, number(layer.radii[i], layer.radii[0] || 0)));
    });
  }
}

async function add(layer, parent, x, y) {
  const w = Math.max(0.01, layer.w), h = Math.max(0.01, layer.h);
  let node, face;
  if (layer.kind === 'text') {
    face = await font(layer);
    node = figma.createText();
  } else if (layer.kind === 'svg') {
    try { node = figma.createNodeFromSvg(layer.svg); }
    catch (_) { skipped++; return; }
  } else if (parent === page || layer.clip || (layer.children && layer.children.length)) {
    node = figma.createFrame();
  } else {
    node = figma.createRectangle();
  }
  if (parent === page) roots.push(node);
  else parent.appendChild(node);
  node.name = layer.name || 'Layer';
  if (layer.kind === 'text') {
    node.fontName = face;
    node.fontSize = Math.max(1, number(layer.size, 14));
    node.lineHeight = { unit:'PIXELS', value:Math.max(1, number(layer.lineHeight, h)) };
    node.letterSpacing = { unit:'PIXELS', value:number(layer.spacing, 0) };
    node.textAutoResize = 'WIDTH_AND_HEIGHT';
    node.characters = layer.text || '';
    // Keep wider fallback fonts clear of the next icon or text run.
    if (node.width > w + 1) node.fontSize = Math.max(1, node.fontSize * w / node.width);
    if (layer.fill) node.fills = solid(layer.fill);
  } else if (layer.kind === 'svg') {
    if (node.width > 0 && Math.abs(node.width - w) > 0.01) node.rescale(w / node.width);
    if (Math.abs(node.height - h) > 0.01) node.resize(w, h);
  } else {
    node.resize(w, h);
    if (node.type === 'FRAME') node.clipsContent = !!layer.clip;
    paintBox(node, layer);
  }
  node.x = x;
  node.y = y;
  node.opacity = Math.min(1, Math.max(0, number(layer.opacity, 1)));
  const shadow = layer.shadow;
  if (shadow) {
    node.effects = [{
      type:'DROP_SHADOW', color:shadow.color, offset:{ x:shadow.x, y:shadow.y },
      radius:Math.max(0, shadow.blur), visible:true, blendMode:'NORMAL'
    }];
  }
  for (const child of layer.children || []) await add(child, node, child.x, child.y);
}

async function importDesign() {
  const screens = scene.screens;
  const cols = Math.min(4, Math.ceil(Math.sqrt(screens.length)));
  const gap = 80;
  const step = Math.max.apply(null, screens.map(s => s.w)) + gap;
  const center = figma.viewport.center;
  let left = Math.round(center.x - (cols * step - gap) / 2);
  for (const item of page.children) {
    const bounds = item.absoluteBoundingBox;
    if (bounds) left = Math.max(left, bounds.x + bounds.width + gap);
  }
  let y = Math.round(center.y - screens[0].h / 2), rowHeight = 0;
  for (let i = 0; i < screens.length; ++i) {
    if (i > 0 && i % cols === 0) {
      y += rowHeight + gap;
      rowHeight = 0;
    }
    const screen = screens[i];
    await add(screen, page, left + (i % cols) * step, y);
    rowHeight = Math.max(rowHeight, screen.h);
  }
  page.selection = roots;
  figma.viewport.scrollAndZoomIntoView(roots);
  figma.closePlugin(roots.length + '개 화면을 가져왔어요.' + (skipped ? ' 이미지나 아이콘 ' + skipped + '개를 읽지 못했어요.' : ''));
}

importDesign().catch(error => {
  // On failure remove only what was created in this run.
  for (const frame of roots) if (!frame.removed) frame.remove();
  figma.closePlugin('UI PICK 가져오기 실패 · ' + error.message);
});
`

const instructions = `UI PICK Import

1. ZIP 압축을 풀고 manifest.json과 code.js를 같은 폴더에 두세요.
2. Figma 데스크톱 앱에서 편집 가능한 디자인 파일을 여세요.
3. Plugins → Development → Import plugin from manifest… 에서 manifest.json을 선택하세요.
4. Plugins → Development → UI PICK Import를 실행하세요.

현재 페이지에 화면별 프레임이 추가돼요. 다시 실행하면 새 프레임이 더 생겨요.
글자와 도형을 선택해서 편집할 수 있어요. Figma에서 사용할 수 있는 글꼴에 따라 글자 폭과 줄맞춤이 달라질 수 있어요.
이 파일은 화면 디자인만 옮겨요. 앱 동작을 확인하려면 UI PICK에서 코드로 내보내세요.

개발용 플러그인 등록 과정에서 ID가 필요하면 Plugins → Development → New plugin에서
Figma Design용 Run once 플러그인을 만들고, 생성된 폴더의 code.js만 이 ZIP의 code.js로 교체하세요.
code.js에는 선택한 화면의 문구와 이미지가 포함돼요. 공유하기 전에 확인해 주세요.
`

export function figmaFiles(screens:Layer[]):Record<string,string> {
  if (!screens.length) throw new Error('가져올 화면을 선택해 주세요.')
  const manifest = {
    name:'UI PICK Import', api:'1.0.0', main:'code.js', editorType:['figma'],
    documentAccess:'dynamic-page', networkAccess:{allowedDomains:['none']},
  }
  // Repeated images (e.g. logos) are stored once. No live project, settings
  // or user text is interpolated as executable source.
  const images = new Map<string,number>()
  const encoded = JSON.stringify(screens, (key,value) => {
    if (key!=='image' || typeof value!=='string') return value
    if (!images.has(value)) images.set(value, images.size)
    return images.get(value)
  })
  const scene = '{"screens":'+encoded+',"images":'+JSON.stringify([...images.keys()])+'}'
  const literal = JSON.stringify(scene).replace(/</g,'\\u003c').replace(/\u2028/g,'\\u2028').replace(/\u2029/g,'\\u2029')
  return {
    'manifest.json':JSON.stringify(manifest, null, 2),
    'code.js':'const scene = JSON.parse('+literal+');\n'+importer,
    'README-Figma.txt':instructions,
  }
}
