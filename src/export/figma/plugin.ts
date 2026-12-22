import type {Scene} from './model'

// Standalone desktop plugin, independent of this application's runtime.
// https://developers.figma.com/docs/plugins/manifest/
// https://developers.figma.com/docs/plugins/working-with-text/
// https://developers.figma.com/docs/plugins/api/figma/
// https://developers.figma.com/docs/plugins/api/properties/figma-createimage/
export function pluginCode(scene:Scene){
  const json=JSON.stringify(scene).replaceAll('<','\\u003c').replace(/\u2028/g,'\\u2028').replace(/\u2029/g,'\\u2029')
  return '"use strict";\nconst scene = '+json+';\n'+runtime
}

// Keep the plugin JS in a string so bundling/minification cannot capture helpers
// from the host application. User-supplied display text stays in JSON above.
const runtime=String.raw`
const roots = [];
const assets = [];
const loaded = Object.create(null);
let fonts = [];
let skipped = 0;

function weightOf(style) {
  const s = style.toLowerCase().replace(/[\s-]/g, "");
  if (/black|heavy/.test(s)) return 900;
  if (/extra|ultrabold/.test(s) && /bold/.test(s)) return 800;
  if (/semi|demi/.test(s)) return 600;
  if (/bold/.test(s)) return 700;
  if (/medium/.test(s)) return 500;
  if (/thin/.test(s)) return 100;
  if (/extralight|ultralight/.test(s)) return 200;
  if (/light/.test(s)) return 300;
  return 400;
}
async function fontFor(t) {
  const key = JSON.stringify([t.family,t.weight,!!t.italic]);
  if (loaded[key]) return loaded[key];
  const families = [t.family, "Pretendard", "Noto Sans KR", "Noto Sans CJK KR", "Apple SD Gothic Neo", "Malgun Gothic", "Inter"];
  for (const family of families) {
    const matches = fonts.filter(f => f.family.toLowerCase() === family.toLowerCase());
    const score = f => Math.abs(weightOf(f.style)-t.weight) + (/italic|oblique/i.test(f.style) !== !!t.italic ? 600 : 0);
    matches.sort((a,b) => score(a)-score(b));
    if (!matches.length) continue;
    try {
      await figma.loadFontAsync(matches[0]);
      return loaded[key] = matches[0];
    } catch (_) {}
  }
  const fallback = {family:"Inter", style:"Regular"};
  await figma.loadFontAsync(fallback);
  return loaded[key] = fallback;
}
function solid(c) {
  return {type:"SOLID",color:{r:c.r,g:c.g,b:c.b},opacity:c.a};
}
function paints(l) {
  const fills = l.fill ? [solid(l.fill)] : [];
  if (l.gradient) {
    const angle = l.gradient.angle * Math.PI / 180;
    const dx = Math.sin(angle), dy = -Math.cos(angle);
    const length = Math.abs(dx*l.w) + Math.abs(dy*l.h);
    const a = dx*l.w/length, b = dy*l.h/length;
    fills.push({type:"GRADIENT_LINEAR",gradientStops:l.gradient.stops,
      gradientTransform:[[a,b,(1-a-b)/2],[-b,a,(1+b-a)/2]]});
  }
  if (l.photo !== undefined) {
    try {
      if (!assets[l.photo]) {
        const src = scene.images[l.photo];
        assets[l.photo] = figma.createImage(figma.base64Decode(src.slice(src.indexOf(",")+1))).hash;
      }
      fills.push({type:"IMAGE",imageHash:assets[l.photo],scaleMode:"FILL"});
    } catch (_) { skipped++; }
  }
  return fills;
}
function decorate(node,l) {
  node.fills = paints(l);
  if (l.stroke) {
    node.strokes = [solid(l.stroke.color)];
    node.strokeWeight = l.stroke.width;
    node.strokeAlign = "INSIDE";
  }
  if (l.radii) {
    node.topLeftRadius = l.radii[0];
    node.topRightRadius = l.radii[1];
    node.bottomRightRadius = l.radii[2];
    node.bottomLeftRadius = l.radii[3];
  }
  if (l.shadow) {
    const s = l.shadow;
    node.effects = [{type:"DROP_SHADOW",color:s.color,offset:{x:s.x,y:s.y},
      radius:s.blur,blendMode:"NORMAL",visible:true}];
  }
}
async function render(l,parent,x,y) {
  let node;
  if (l.vector) {
    try { node = figma.createNodeFromSvg(l.vector); }
    catch (_) { skipped++; return; }
  } else if (l.text) node = figma.createText();
  else node = l.children ? figma.createFrame() : figma.createRectangle();

  if (parent) parent.appendChild(node);
  else roots.push(node);
  if (l.text) {
    const t = l.text;
    node.fontName = await fontFor(t);
    node.fontSize = t.size;
    node.letterSpacing = {unit:"PIXELS",value:t.spacing};
    node.lineHeight = {unit:"PIXELS",value:l.h};
    node.textAutoResize = "WIDTH_AND_HEIGHT";
    node.characters = t.value;
    node.fills = paints(l);
    if (t.underline || t.strike) node.textDecoration = t.strike ? "STRIKETHROUGH" : "UNDERLINE";
    // A replacement font may be wider than the corresponding DOM line.
    if (node.width > l.w*1.035) node.fontSize = Math.max(1,t.size*l.w/node.width);
  } else {
    node.resize(l.w,l.h);
    if (!l.vector) {
      if (l.children) node.clipsContent = !!l.clip;
      decorate(node,l);
    }
  }
  node.name = l.name;
  node.x = x;
  node.y = y;
  if (l.opacity !== undefined) node.opacity = l.opacity;
  if (l.children) {
    for (const child of l.children) await render(child,node,child.x,child.y);
  }
}
async function importScreens() {
  fonts = (await figma.listAvailableFontsAsync()).map(f => f.fontName);
  const gap = 72, cols = Math.min(5,Math.ceil(Math.sqrt(scene.screens.length)));
  const cellW = Math.max.apply(null,scene.screens.map(l=>l.w)) + gap;
  const cellH = Math.max.apply(null,scene.screens.map(l=>l.h)) + gap;
  const bounds = figma.viewport.center;
  let start = bounds.x - (cols*cellW-gap)/2;
  for (const item of figma.currentPage.children) {
    const rect = item.absoluteBoundingBox;
    if (rect) start = Math.max(start,rect.x+rect.width+gap);
  }
  for (let i=0;i<scene.screens.length;i++) {
    await render(scene.screens[i],null,Math.round(start + i%cols*cellW),
      Math.round(bounds.y-cellH/2 + Math.floor(i/cols)*cellH));
  }
  figma.currentPage.selection = roots;
  figma.viewport.scrollAndZoomIntoView(roots);
  figma.closePlugin("앱 화면 "+roots.length+"개를 가져왔어요."+(skipped ? " 이미지 또는 아이콘 "+skipped+"개를 확인해 주세요." : ""));
}
importScreens().catch(error => {
  for (const node of roots) if (!node.removed) node.remove();
  console.error(error);
  figma.closePlugin("화면을 가져오지 못했어요. 글꼴과 파일을 확인하거나 SVG로 불러오세요.");
});
`
