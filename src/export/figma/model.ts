export type Box={x:number;y:number;w:number;h:number}
export type RGBA={r:number;g:number;b:number;a:number}
export type Gradient={angle:number;stops:{position:number;color:RGBA}[]}
export type Decoration={
  fill?:RGBA
  gradient?:Gradient
  radii?:number[]
  stroke?:{width:number;color:RGBA}
  shadow?:{x:number;y:number;blur:number;color:RGBA}
  opacity?:number
}
export type TextStyle={
  value:string;family:string;size:number;weight:number;spacing:number
  underline?:boolean;strike?:boolean;italic?:boolean
}
export type Layer=Box&Decoration&{
  name:string
  text?:TextStyle
  vector?:string
  photo?:number
  children?:Layer[]
  clip?:boolean
}
export type Scene={screens:Layer[];images:string[]}
export const round=(n:number)=>Math.round(n*100)/100
export function box(x:number,y:number,w:number,h:number):Box {
  return {x:round(x),y:round(y),w:round(w),h:round(h)}
}
export const number=(s:string)=>parseFloat(s)||0
export const escapeXml=(s:string)=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&apos;')

// Never copy DOM attributes or hidden form state as display names. Redact
// recognizable contact information, credentials and links even in visible copy.
export function clean(text:string){
  return text.replace(/[\x00-\x08\x0b-\x1f\x7f\u202a-\u202e\u2066-\u2069]/g,' ')
    .replace(/(?:(?:[a-z][a-z\d+.-]{1,16}:)?\/\/|www\.|file:|blob:|data:|javascript:|mailto:|tel:|[a-z]:\\)\S+/gi,'[링크]')
    .replace(/[^\s@]+@[^\s@]+\.[^\s@]+/g,'[이메일]')
    .replace(/\b(?:[a-z0-9-]+\.)+(?:com|org|net|io|kr|app|dev|co|info|ai|me|xyz|tech|site)\b(?:\/\S*)?/gi,'[링크]')
    .replace(/(?:\+82[- .]?|0)(?:1[016789]|2|[3-6]\d)[- .]?\d{3,4}[- .]?\d{4}(?!\d)/g,'[전화번호]')
    .replace(/\b(?:\d{6}[- ]?\d{7}|(?:\d[ -]?){13,19})\b/g,'[번호]')
    .replace(/(?:\b(?:sk-|gh[pousr]_|github_pat_)[\w-]{10,}|(?:api[_ -]?key|access[_ -]?token|password|비밀번호)\s*[:=]\s*\S+)/gi,'[비공개]')
}
export const excluded='[hidden],[data-private],[data-signature],[contenteditable]:not([contenteditable=false]),.signature,.signature-pad,.ph-info,.ph-ghost-layer,.ph-lock,.ph-badge,.pn-handle,.pn-dims,.pk-drag-label,.cg-hit,script,style,iframe,canvas,video,audio,object,embed,template,option,datalist,input[type=password],input[type=file],input[type=hidden]'
