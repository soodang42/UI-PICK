import {zip} from './archive'
import type {DesignPage} from './design'

const escape=(s:string)=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')

// Keep the selectors that style the actual exported nodes, including media,
// container and pseudo-element rules. The editor bundle is never copied.
function styles(container:HTMLElement){
  function rule(r:CSSRule):string{
    if(r instanceof CSSStyleRule){
      const selector=r.selectorText.replace(/::[\w-]+(\([^)]*\))?|:(hover|focus-visible|focus-within|focus|active)\b/g,'')
      if(!/^:root(?:\[[^\]]*\])?$|^(?:body|html)(?:,|$)/.test(selector)){
        try{if(!container.querySelector(selector))return ''}catch{return ''}
      }
      if(selector.includes('.deliver-')||selector.includes('.pick-export')||selector.includes('#root'))return ''
      return r.cssText
    }
    if(r instanceof CSSFontFaceRule||r instanceof CSSKeyframesRule)return r.cssText
    if(r instanceof CSSGroupingRule){
      const sub=Array.from(r.cssRules,rule).filter(Boolean).join('\n')
      return sub?r.cssText.split('{')[0]+'{\n'+sub+'\n}':''
    }
    return ''
  }
  return Array.from(document.styleSheets,sheet=>Array.from(sheet.cssRules,rule).filter(Boolean).join('\n')).join('\n')
}

const layout=String.raw`
/* 화면 배치 */
html, body { margin:0; min-height:100%; height:auto; min-width:0; overflow:auto; }
body { --bar-size:0px; background:#eef1f6; }
body.many { --bar-size:50px; }
#pages { position:sticky; top:0; z-index:100; display:flex; justify-content:center; align-items:center; height:var(--bar-size); background:white; border-bottom:1px solid #e1e6ef; color:#18243a; gap:8px; }
#pages button,#pages select { background:white; border:none; padding:4px 12px; border-radius:7px; font-size:14px; font-weight:600; max-width:65vw; }
#pages button { font:24px/28px system-ui; }
#pages button:hover,#pages select:hover { background:#eff3ff; }
#screens { display:block; width:100%; margin:0; padding:0; }
#screens > [data-page] { display:flex; min-height:calc(100dvh - var(--bar-size)); justify-content:center; align-items:flex-start; }
#screens > [data-page][hidden] { display:none!important; }
#screens [data-goto] { cursor:pointer; }
#screens .pn-content { pointer-events:auto; }
#screens .ph-frame { width:min(100vw,410px)!important; height:calc(100dvh - var(--bar-size))!important; min-height:360px; }
.web #screens > [data-page] > div { max-width:100%; min-height:inherit; }
@media (min-width:650px) {
  .app #screens > [data-page] { align-items:center; padding:20px; }
  #screens .ph-frame { border-radius:18px!important; box-shadow:0 10px 40px #15204018!important; width:306px!important; height:547px!important; }
}
@media (prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important;transition:none!important}}
`
const behavior=String.raw`
// 화면 번호는 index.html의 data-page와 연결됩니다.
const screens = Array.from(document.querySelectorAll('#screens > [data-page]'));
const picker = document.getElementById('page');
function display() {
  const selected = screens.find(s => s.dataset.page === location.hash.slice(1)) || screens[0];
  screens.forEach(s => { s.hidden = s !== selected; });
  if (picker) {
    picker.value = selected.dataset.page;
    document.getElementById('prev').disabled = selected === screens[0];
    document.getElementById('next').disabled = selected === screens[screens.length - 1];
  }
  window.scrollTo(0, 0);
}
function openPage(n) { if (screens[n-1]) location.hash = n; }
if (picker) {
  picker.onchange = () => openPage(picker.value);
  document.getElementById('prev').onclick = () => openPage(+picker.value - 1);
  document.getElementById('next').onclick = () => openPage(+picker.value + 1);
}
document.getElementById('screens').addEventListener('click', event => {
  const trigger = event.target.closest('[data-goto]');
  if (trigger) return openPage(trigger.dataset.goto);
  const toggle = event.target.closest('button[aria-pressed],button[role="switch"]');
  if (toggle) {
    const attr = toggle.hasAttribute('aria-pressed') ? 'aria-pressed' : 'aria-checked';
    toggle.setAttribute(attr, String(toggle.getAttribute(attr) !== 'true'));
  }
});
document.addEventListener('change', event => {
  const option = event.target.selectedOptions?.[0];
  if (option?.dataset.goto) openPage(option.dataset.goto);
});
document.addEventListener('keydown', event => {
  if (event.key === 'Enter' && event.target.matches('[role=link][data-goto]')) openPage(event.target.dataset.goto);
});
window.addEventListener('hashchange', display);
display();
`

function markup(root:HTMLElement){
  const copy=root.cloneNode(true) as HTMLElement
  copy.querySelectorAll('script,style,iframe,object,embed,link,meta,base,foreignObject').forEach(el=>el.remove())
  for(const el of [copy,...copy.querySelectorAll('*')]){
    for(const a of Array.from(el.attributes)){
      if(/^on|^srcdoc$|^srcset$|^formaction$|^action$/i.test(a.name))el.removeAttribute(a.name)
      if(/^(?:xlink:)?(?:href|src)$/i.test(a.name)&&!/^(?:#|data:image\/(?:webp|png|jpeg|gif|svg\+xml)[;,])/i.test(a.value))el.removeAttribute(a.name)
    }
    if(el instanceof HTMLElement){
      if(el.dataset.goto){
        el.removeAttribute('disabled')
        el.querySelectorAll('button[disabled]').forEach(n=>n.removeAttribute('disabled'))
      }
      el.removeAttribute('data-edit-label')
      el.removeAttribute('data-selected-element')
      if(el instanceof HTMLInputElement&&el.type==='password')el.removeAttribute('value')
    }
  }
  return copy.outerHTML.replace(/(<\/(?:article|nav|header|section|footer)>)(?=<)/g,'$1\n')
    .replace(/<div class="ph-el"/g,'\n  <div class="ph-el"')
}

export function codeFile(container:HTMLElement,items:DesignPage[],title:string,bundle:boolean){
  const screens=Array.from(container.children) as HTMLElement[]
  const pages=items.map((item,i)=>'<section data-page="'+(i+1)+'" aria-label="'+escape(item.title)+'"'+(i?' hidden':'')+'>\n'+markup(screens[i])+'\n</section>').join('\n\n')
  const picker=items.length>1?'<nav id="pages" aria-label="화면 둘러보기">\n  <button id="prev" aria-label="이전 화면">‹</button>\n  <select id="page" aria-label="화면 선택">'+
    items.map((item,i)=>'\n    <option value="'+(i+1)+'">'+escape(item.title)+'</option>').join('')+
    '\n  </select>\n  <button id="next" aria-label="다음 화면">›</button>\n</nav>\n':''
  const css=styles(container)+'\n'+layout
  const licenses=Array.from(document.body.childNodes).filter(n=>n.nodeType===Node.COMMENT_NODE).map(n=>n.textContent).join('\n')
  const common='<!doctype html>\n<html lang="ko">\n<head>\n<meta charset="UTF-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n'+
    '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\' '+(bundle?"'self'":"")+'; script-src '+(bundle?"'self'":"'unsafe-inline'")+'; img-src data: '+(bundle?"'self'":"")+'; font-src data: '+(bundle?"'self'":"")+'; base-uri \'none\'; form-action \'none\'">\n<title>'+escape(title)+'</title>\n'
  const middle='\n</head>\n<body class="'+(items[0].app?'app':'web')+(picker?' many':'')+'">\n'+picker+'<main id="screens">\n'+pages+'\n</main>\n'
  const end='\n</body>\n</html>'
  if(!bundle){
    const html=common+'<style>\n'+css.replace(/<\/style/gi,'<\\/style')+'\n</style>'+middle+'<script>\n'+behavior+'\n</script>\n<!--'+licenses.replaceAll('--','—')+'-->'+end
    return new Blob([html],{type:'text/html;charset=utf-8'})
  }
  const files:Record<string,string|Uint8Array>={}, assets=new Map<string,string>()
  function split(s:string){
    return s.replace(/(?<=["'(])data:(?:image\/(?:png|webp|jpeg|gif|svg\+xml)|(?:font|application)\/[\w+-]+)(?:;[\w=+-]+)*;base64,[a-z0-9+/=]+/gi,uri=>{
      if(assets.has(uri))return assets.get(uri)!
      const type=uri.split(';',1)[0]
      const ext=type.includes('woff')?'woff2':type.includes('svg')?'svg':type.split('/')[1]||'bin'
      const name='assets/'+(ext==='woff2'?'font':'image')+'-'+(assets.size+1)+'.'+ext
      const raw=atob(uri.slice(uri.indexOf(',')+1))
      const buffer=new Uint8Array(raw.length)
      for(let i=0;i<raw.length;i++)buffer[i]=raw.charCodeAt(i)
      files[name]=buffer;assets.set(uri,name)
      return name
    })
  }
  files['index.html']=common+'<link rel="stylesheet" href="styles.css">'+split(middle)+'<script src="screens.js"></script>'+end
  files['styles.css']=split(css)
  files['screens.js']=behavior
  files['LICENSES.txt']=licenses
  files['README.txt']='압축을 풀고 index.html을 브라우저에서 여세요.\n화면 문구와 구조는 index.html, 디자인은 styles.css, 화면 전환은 screens.js에서 수정하세요.\n각 화면의 data-page 번호와 이동할 요소의 data-goto 번호가 연결됩니다.\n별도 서버 없이 동작하는 화면 프로토타입입니다. 인증과 결제, 데이터 저장, 외부 연결은 직접 구현해야 합니다.\n'
  return zip(files)
}
