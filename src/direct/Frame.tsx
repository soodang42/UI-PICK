import {useLayoutEffect,useMemo,useRef} from 'react'
import './frame.css'

export type Edit={id:string;text:string;color:string;size:number}
export function validEdit(v:unknown):v is Edit{
 if(!v || typeof v!=='object' || Array.isArray(v))return false
 const x=v as Edit
 return typeof x.id==='string' && /^\d{1,5}(\.\d{1,5}){0,31}$/.test(x.id) &&
  typeof x.text==='string' && x.text.length<=500 &&
  typeof x.color==='string' && /^#[0-9a-f]{6}$/i.test(x.color) &&
  Number.isInteger(x.size) && x.size>=8 && x.size<=96
}

// The only data allowed back across the frame boundary. Never pass a sender's
// arbitrary fields, selector, handler or styling string to the rest of the app.
const keep=({id,text,color,size}:Edit)=>({id,text,color,size})
const clean=(edits:Edit[])=>edits.filter(validEdit).slice(0,128).map(keep)
const policy="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; media-src data: blob:; frame-src 'none'; child-src 'none'; worker-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'; connect-src 'none'"
const permissions="camera 'none'; microphone 'none'; display-capture 'none'; geolocation 'none'; payment 'none'; clipboard-read 'none'; clipboard-write 'none'; fullscreen 'none'; autoplay 'none'; usb 'none'; serial 'none'; hid 'none'"
const meta='<meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="'+policy+'"><meta name="referrer" content="no-referrer"><meta http-equiv="x-dns-prefetch-control" content="off">'

// This function is serialized into the opaque child. It has no references to
// the host runtime. Install it before the returned HTML, including its scripts.
function inspect(initial:Edit[]){
 for(const key of ['RTCPeerConnection','webkitRTCPeerConnection','RTCIceTransport','WebTransport']){
  try{Object.defineProperty(window,key,{value:undefined,configurable:false,writable:false})}catch{}
 }
 let picking=false,port:MessagePort|undefined
 const nodes=new Map<Text,string>()
 const styles=new Map<HTMLElement,string|null>()
 function apply(changes:Edit[]){
  for(const [node,source] of nodes)if(node.isConnected)node.data=source
  for(const [el,style] of styles){
   if(!el.isConnected)continue
   if(style===null)el.removeAttribute('style')
   else el.setAttribute('style',style)
  }
  nodes.clear()
  styles.clear()
  if(!document.body)return
  for(const e of changes){
   let item:Node|undefined=document.body
   for(const step of e.id.split('.'))item=item?.childNodes[Number(step)]
   if(!(item instanceof Text) || !(item.parentElement instanceof HTMLElement))continue
   const el=item.parentElement
   if(el.closest('script,style,noscript,textarea,template'))continue
   if(!nodes.has(item))nodes.set(item,item.data)
   if(!styles.has(el))styles.set(el,el.getAttribute('style'))
   const s=item.data
   item.data=s.slice(0,s.length-s.trimStart().length)+e.text+s.slice(s.trimEnd().length)
   el.style.setProperty('color',e.color,'important')
   el.style.setProperty('font-size',e.size+'px','important')
  }
 }
 function textAt(event:MouseEvent,el:Element){
  const point=document.caretRangeFromPoint?.(event.clientX,event.clientY)?.startContainer
  if(point instanceof Text&&el.contains(point)&&point.data.trim())return point
  const walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT)
  while(walker.nextNode()){
   const n=walker.currentNode
   if(n instanceof Text&&n.data.trim()&&n.parentElement?.getClientRects().length)return n
  }
 }
 function pick(event:MouseEvent,target:Element){
  const item=textAt(event,target)
  if(!item||!(item.parentElement instanceof HTMLElement)||item.parentElement.closest('script,style,textarea,noscript,template'))return
  const text=item.data.trim()
  if(!text||text.length>500)return
  let n:Node=item
  const parts:number[]=[]
  while(n.parentNode&&n!==document.body&&parts.length<32){
   parts.unshift(Array.prototype.indexOf.call(n.parentNode.childNodes,n))
   n=n.parentNode
  }
  if(n!==document.body)return
  const css=getComputedStyle(item.parentElement)
  const rgb=css.color.match(/^rgba?\((\d+),\s*(\d+),\s*(\d+)/)
  const color=rgb?'#'+rgb.slice(1).map(x=>Number(x).toString(16).padStart(2,'0')).join(''):'#111111'
  const size=Math.max(8,Math.min(96,Math.round(parseFloat(css.fontSize))))
  port?.postMessage(JSON.stringify({id:parts.join('.'),text,color,size}))
 }
 window.addEventListener('click',event=>{
  const el=event.target
  if(!(el instanceof Element))return
  if(el.closest('a[href],area[href]'))event.preventDefault()
  if(!picking)return
  event.preventDefault()
  event.stopImmediatePropagation()
  if(event.isTrusted&&el!==document.body&&el!==document.documentElement)pick(event,el)
 },true)
 window.addEventListener('submit',event=>event.preventDefault(),true)
 window.addEventListener('message',event=>{
  if(!event.isTrusted||event.source!==parent||event.data!=='ui-pick:inspect'||event.ports.length!==1)return
  event.stopImmediatePropagation()
  port?.close()
  port=event.ports[0]
  port.onmessage=e=>{
   picking=e.data.picking
   document.documentElement.toggleAttribute('data-uip-picking',picking)
   apply(e.data.changes)
  }
 },true)
 if(initial.length)window.addEventListener('load',()=>apply(initial),{once:true})
}

const inspectStyle='<style>html[data-uip-picking] body *{cursor:text!important}html[data-uip-picking] body :hover:not(:has(:hover)){outline:2px solid #2659ff!important;outline-offset:1px!important}</style>'
function child(html:string,initial:Edit[]=[]){
 const data=JSON.stringify(clean(initial)).replaceAll('<','\\u003c')
 return '<!doctype html>'+meta+inspectStyle+'<script>('+inspect.toString()+')('+data+')<\/script>'+html
}
function escapeAttr(s:string){
 return s.replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('\r','&#13;')
}

// Downloads use the same sandbox as the gallery. Never open untrusted output
// as a top-level page with the user's permissions or storage.
export function downloadHome(html:string,edits:Edit[],filename:string){
 const wrapper='<!doctype html><html lang="ko"><head>'+meta+'<meta name="viewport" content="width=device-width,initial-scale=1"><title>UI PICK · 홈 미리보기</title>'+
  '<style>body{margin:0}iframe{display:block;border:0;width:100%;height:100vh;height:100dvh}</style></head><body>'+
  '<iframe title="홈 미리보기" sandbox="allow-scripts" referrerpolicy="no-referrer" allow="'+permissions+'" srcdoc="'+escapeAttr(child(html,edits))+'"></iframe></body></html>'
 const a=document.createElement('a')
 a.download=(filename.replace(/\.html?$/i,'').replace(/[\\/:*?"<>|\x00-\x1f]/g,'-').slice(0,90)||'UI-PICK')+'.html'
 const url=URL.createObjectURL(new Blob([wrapper],{type:'text/html;charset=utf-8'}))
 a.href=url
 a.click()
 window.setTimeout(()=>URL.revokeObjectURL(url),30000)
}

type Props={html:string;width:number;height:number;scale:number;active?:boolean;edits?:Edit[];onPick?:(x:Edit)=>void;title:string}
export function Frame({html,width,height,scale,active=false,edits=[],onPick,title}:Props){
 const frame=useRef<HTMLIFrameElement>(null)
 const channel=useRef<MessagePort|null>(null)
 const picking=active&&!!onPick
 const state=useRef({onPick,picking,edits})
 const source=useMemo(()=>child(html),[html])
 const sync=()=>channel.current?.postMessage({picking:state.current.picking,changes:clean(state.current.edits)})
 useLayoutEffect(()=>{
  const changed=state.current.picking!==picking||state.current.edits!==edits
  state.current={onPick,picking,edits}
  if(changed)sync()
 },[edits,onPick,picking])
 useLayoutEffect(()=>()=>{channel.current?.close();channel.current=null},[source])
 function loaded(){
  const target=frame.current?.contentWindow
  if(!target)return
  channel.current?.close()
  const {port1,port2}=new MessageChannel()
  channel.current=port1
  // Only this frame gets the other endpoint. The host never receives arbitrary
  // window messages and there are no commands to execute from this port.
  port1.onmessage=event=>{
   if(channel.current!==port1||!state.current.picking||typeof event.data!=='string'||event.data.length>4096)return
   let v:unknown
   try{v=JSON.parse(event.data)}catch{return}
   if(validEdit(v))state.current.onPick?.(keep(v))
  }
  target.postMessage('ui-pick:inspect','*',[port2])
  sync()
 }
 return <div className="direct-frame" style={{width:width*scale,height:height*scale}} inert={!active}>
  <iframe title={title} tabIndex={active?0:-1} ref={frame} sandbox="allow-scripts" allow={permissions} referrerPolicy="no-referrer"
   style={{width,height,transform:'scale('+scale+')'}} srcDoc={source} onLoad={loaded}/>
 </div>
}
