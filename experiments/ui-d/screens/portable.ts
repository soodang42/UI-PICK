import {entries} from 'studio:registry'
import {choices,type Look} from './styling'
import {unpack} from './assembly'
import {widgetFor,firstViews} from './widget'

type Defaults={
 id:string
 os:string
 styles:Record<string,Look>
 locks:Record<string,boolean>
 scope:string
}

// build.mjs emits a single classic inline script. Capture only its static payload,
// font stylesheet and optional contact sheets before React renders anything.
const original=typeof document==='undefined'?null:{
 script:document.currentScript?.textContent,
 css:document.head.querySelector('style')?.textContent,
 thumbnails:document.querySelector('body > script#home-shots')?.textContent
}

function settings(id:string,os:string,look:Look,locked:(key:string)=>boolean,scope:string):Defaults|null{
 const app=entries.find(a=>a.specs.some((s:{id:string})=>s.id===id))
 if(!app||!['ios','android'].includes(os))return null
 const v=app.specs.findIndex((s:{id:string})=>s.id===id)
 const style:Look={},locks:Record<string,boolean>={}
 for(const row of choices(app.key,v,os)){
  const value=look[row.key]
  if(row.choices.some(option=>option.id===value))style[row.key]=value
  if(locked(row.key))locks[id+row.key]=true
 }
 const blocks=unpack(typeof look.kit==='string'?look.kit:'')
 const widget=widgetFor(look.kitWidget)
 if(widget)style.kitWidget=widget
 for(const view of firstViews){
  if((blocks.includes(view.id)||widget===view.id)&&view.choices.some(([id])=>id&&id===look[view.key]))style[view.key]=look[view.key]
 }
 if(blocks.length)style.kit=blocks.join(',')
 if(['top','bottom'].includes(look.kitPos))style.kitPos=look.kitPos
 if(['','pill','line','icon'].includes(look.kitStyle))style.kitStyle=look.kitStyle
 const [main]=unpack(typeof look.kitMain==='string'?look.kitMain:'')
 if(main&&blocks.includes(main))style.kitMain=main
 if(locked('kit'))locks[id+'kit']=true
 return {id,os,styles:{[id]:style},locks,scope}
}

// Only restore the requested design, even when a file was edited after saving.
export function portableDefaults():Defaults|null{
 if(typeof document==='undefined')return null
 const json=document.querySelector('script#studio-defaults[type="application/json"]')?.textContent
 if(!json)return null
 try{
  const data=JSON.parse(json)
  if(typeof data.scope!=='string'||!/^portable-[a-f0-9]{32}$/.test(data.scope))return null
  return settings(data.id,data.os,data.styles?.[data.id]??{},key=>data.locks?.[data.id+key]===true,data.scope)
 }catch{return null}
}

export function exportStudio(app:any,v:number,os:string,look:Look,locked:(k:string)=>boolean):void{
 const scope='portable-'+Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('')
 const data=settings(app.specs[v].id,os,look,locked,scope)
 const licenses=document.querySelector<HTMLTemplateElement>('body > template#licenses')?.content.textContent
 if(!data||!original?.script||!original.css||!licenses)throw new Error('저장할 스튜디오 원본을 찾지 못했어요.')
 const json=JSON.stringify(data).replaceAll('<','\\u003c').replaceAll('>','\\u003e').replaceAll('&','\\u0026')
 // Never serialize the live DOM. The root is intentionally empty on disk.
 const file=new Blob([
  '<!doctype html><html lang="ko"><meta charset="utf-8">',
  '<meta name="viewport" content="width=device-width,initial-scale=1">',
  '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; img-src data: blob:; font-src data:; style-src \'unsafe-inline\'; script-src \'unsafe-inline\'; media-src data: blob:">',
  '<title>UI PICK · 앱 디자인 스튜디오</title><style>',original.css,'</style><body>',
  ...(original.thumbnails?['<script id="','home-shots','">',original.thumbnails,'</script>']:[]),
  '<script type="application/json" id="','studio-defaults','">',json,'</script>',
  '<div id="','root','"></div><script>',original.script,'</script>',
  '<template id="licenses">',licenses.replaceAll('&','&amp;').replaceAll('<','&lt;'),'</template></body></html>'
 ],{type:'text/html;charset=utf-8'})
 const link=document.createElement('a')
 link.download='UI-PICK-'+data.id+'-'+data.os+'.html'
 link.href=URL.createObjectURL(file)
 link.click()
 window.setTimeout(()=>URL.revokeObjectURL(link.href),3000)
}
