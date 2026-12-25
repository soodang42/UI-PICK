import type {Project} from '../types'
import {forSharing,typedBrief} from './privacy'
import {ordered} from '../screens/flow'

// Retain the subject needed to select local sample pictures, not the full request.
function subject(idea:string){
 const cues=['바다 유리','식물','도자기','강아지','고양이','공부','기차','여행']
 const patterns=[/바다\s*유리|씨글라스|시글라스|sea\s*glass/i,/화분|식물|온실|가드닝|plant/i,
  /공예|도예|유약|도자기|공방|pottery/i,/강아지|반려견|멍멍|puppy/i,/고양이|반려묘|kitten/i,
  /공부|스터디|열품타|도서관|study/i,/기차|철도|전철|train/i,/여행|바닷가|등대|travel/i]
 return cues[patterns.findIndex(pattern=>pattern.test(idea))]||''
}
export function appData(original:Project):Project{
 const p=forSharing(original,false,new Set())
 const {id,name,kind,sample,roles,design,rules,ux,device,targets,booking,routeSettings,mode,avatar,taste,launch,concept,planning}=p
 const seq=ordered(p)
 const typed=typedBrief(original).trim()
 // A generated control can also be a short phrase in the typed request.
 // Backups keep their conservative redaction. The player needs the rendered
 // title, never the unedited copy still stored in block.label.
 const current=new Map(original.screens.flatMap(s=>s.elements.map(e=>[e.id,e] as const)))
 const screens=[...seq,...p.screens.filter(s=>!seq.includes(s))].map(screen=>({
  ...screen,elements:screen.elements.map(e=>{
   if(!e.block)return e
   const control=current.get(e.id)?.label?.trim()
   const display=control && e.label==='원문 제외' && e.block.label===control &&
    /^[가-힣a-zA-Z ]{4,18}$/.test(control) && typed.length>control.length && typed.includes(control) &&
    !original.attachments?.some(f=>f.text.includes(control)||f.name.includes(control))
   const label=display?control:e.label
   return {...e,label,block:{...e.block,label}}
  })
 }))
 const labels=[...new Set(screens.flatMap(s=>s.elements.map(e=>e.label)).filter(Boolean))]
 const c=p.composed
 const variant=c?.design.variants[c.index]
 // Only the active design goes to the runtime. Live screen blocks are canonical after editing.
 const composed=c&&variant?{origin:c.origin,index:c.index,
  design:{name,variants:Array.from({length:c.index+1},(_,i)=>i===c.index?{...variant,reason:'',pages:screens.map(s=>({
   name:s.name,blocks:s.elements.flatMap(e=>e.block?[e.block]:[])
  }))}:null)},
  outline:c.outline&&{name,tabs:c.outline.tabs,directions:[],bindings:'',screens:screens.map(s=>({name:s.name,goal:''}))}
 }:undefined
 const out={id,name,kind,sample,roles,design,rules,ux,device,targets,booking,routeSettings,mode,avatar,taste,launch,concept,planning,
  journey:seq.map(s=>s.id),screens,surface:'app',activeSurface:'app',idea:subject(original.idea),source:'UI PICK',
  plan:{...p.plan,name,question:'',purpose:'',optional:[],exceptions:[],cautions:[],
   ...(composed?{features:labels,ui:labels,flow:screens.map(s=>s.name)}:{})},composed,updated:p.updated,history:[]}
 return out as Project
}

function escape(s:string){
 return s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
}
export function appBundle(project:Project){
 const raw=document.getElementById('app-renderer')?.textContent
 if(!raw)throw Error('최신 UI PICK 빌드에서 다시 열어 주세요.')
 const media=/data:(?:image\/webp|font\/woff2);base64,[a-zA-Z0-9+/=]+/g
 const shared=['studio-style','studio-code'].flatMap(id=>document.getElementById(id)?.textContent?.match(media)??[])
 const restored=raw.replace(/__UIPICK_MEDIA_(\d+)__/g,(_,i)=>{
  if(!shared[Number(i)])throw Error('내보내기에 필요한 이미지나 글꼴을 찾지 못했어요.')
  return shared[Number(i)]
 })
 const renderer=JSON.parse(restored) as {css:string;js:string;notices:string}
 const data=JSON.stringify(project,null,2).replaceAll('<','\\u003c')
 const head='<!doctype html>\n<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">'+
  '<meta http-equiv="Content-Security-Policy" content="default-src \'none\';script-src \'unsafe-inline\';style-src \'unsafe-inline\';img-src data: blob:;font-src data:;media-src data: blob:;connect-src \'none\';base-uri \'none\';form-action \'none\'">'+
  '<title>'+escape(project.name)+'</title>\n'
 const html=head+'<style>'+renderer.css.replace(/<\/style/gi,'<\\/style')+'</style></head>\n<body><div id="app"></div>\n'+
  '<script id="app-data" type="application/json">'+data+'</script>\n'+
  '<script>'+renderer.js.replace(/<\/script/gi,'<\\/script')+'</script>\n<!--'+renderer.notices.replaceAll('--','—')+'--></body></html>'
 const editable=head.replaceAll("'unsafe-inline'","'self' 'unsafe-inline'")+
  '<link rel="stylesheet" href="app.css"></head><body><div id="app"></div>\n'+
  '<script id="app-data" type="application/json"></script>\n<script src="screens.js"></script><script src="app.js"></script></body></html>'
 return {html,code:{
  'index.html':editable,
  'app.css':renderer.css,
  'app.js':renderer.js,
  'screens.js':"// 화면, 문구, 디자인, 이동 경로를 여기에서 수정하세요.\nconst project = "+data+"\n"+
    "document.getElementById('app-data').textContent=JSON.stringify(project)\n",
  'LICENSES.txt':renderer.notices,
  'README.txt':['UI PICK · '+project.name,'','압축을 풀고 Chrome에서 index.html을 엽니다.',
  'screens.js의 screens는 현재 화면과 요소, design은 공통 색과 글꼴, journey는 시작 순서입니다.',
  '문구는 label, 연결은 action과 target, 스타일은 style에서 수정한 후 새로고침하세요.',
  'app.css는 앱 스타일과 글꼴, app.js는 UI PICK에서 사용한 실행 코드를 묶은 파일입니다.',
  '실제 데이터와 인증·결제·통화 서버는 포함되지 않습니다. 이 코드는 화면과 상호작용을 확인하는 시제품입니다.',
  '내보낸 화면에 개인정보나 제3자 콘텐츠가 없는지 공유 전에 확인하세요.'].join('\r\n')
 }}
}
