import type {Frame} from './schema'

type Node={type:string;title:string;attrs:Map<string,string>;children:Node[];id:number}
const isControl=(n:Node):boolean=>['range','step','pad','input','pick','switch','date','time'].includes(n.type)||n.children.some(isControl)
const hasArt=(n:Node):boolean=>n.type==='stage'||n.children.some(hasArt)
const gated=(n:Node)=>['when','above','below'].some(k=>n.attrs.has(k))

// Project the learned focal area and tool height onto a responsive flow.
// Never split an illustrated group, change mark coordinates, cross a visibility
// gate or regenerate IDs. Saved field bindings, tab order and labels stay local.
export function arrange(nodes:Node[],frame?:Frame):Node[]{
 // Place adjacent capture / album actions on one line. Keep their IDs and
 // preserve the two choices even on narrow handsets.
 function pair(list:Node[]):Node[]{
  const result:Node[]=[]
  for(let i=0;i<list.length;i++){
   const n=list[i]
   if(n.type==='photo'&&list[i+1]?.type==='photo'){
    result.push({type:'row',id:-100-n.id,attrs:new Map([['gap','8']]),children:[n,list[++i]],title:''})
   }else result.push(n.type==='col'?{...n,children:pair(n.children)}:n)
  }
  return result
 }
 nodes=pair(nodes)
 if(!frame||nodes.length!==1)return nodes
 const root=nodes[0],parts=root.children
 if(root.type!=='col'||parts.some(gated)||parts.filter(hasArt).length!==1)return nodes
 const at=parts.findIndex(n=>n.type==='stage')
 if(at<0)return nodes
 const before=parts.slice(0,at),after=parts.slice(at+1)
 const above=frame.toolsY+.12<frame.focusY
 const art=parts[at]
 if(above&&after[0]?.type==='row'&&isControl(after[0])&&after[0].children.every(n=>['range','step','pick','switch'].includes(n.type))){
  before.push(after.shift()!)
 }
 // A pair of direct photo actions travels together with its subject.
 if(frame.toolsY>frame.focusY+.16&&before.at(-1)?.type==='row'&&before.at(-1)?.children.every(n=>n.type==='photo')){
  after.unshift(before.pop()!)
 }
 const group=(id:number,type:string,children:Node[]):Node=>({id,type,title:'',attrs:new Map([['gap',String(Math.round(21-frame.density*11))]]),children})
 if(frame.area<.34&&after.filter(isControl).length>=2&&!after.some(n=>n.type==='log'||n.type==='photo')){
  const tools=group(-3,'col',after)
  const split=group(-2,'row',frame.focusX>.57?[tools,art]:[art,tools])
  return [{...root,children:[...before,split]}]
 }
 return [{...root,children:[...before,art,...after]}]
}
