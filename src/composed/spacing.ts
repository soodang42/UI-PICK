import model from './spacing.json'
import type {Block} from './schema'

// Match the six box families used by training/spacing.py, before user overrides.
const role=new Map<string,number>()
;['text label badge read calc stats','illustration photo scene camera map hero swatch plot chart','button save reset set pick','range input switch check date time step choice field search counter','list checklist chat log cards people','icon'].forEach((group,i)=>group.split(' ').forEach(type=>role.set(type,i)))
export function rhythm(blocks:(Block|undefined)[]){
 const counts=[0,0,0,0,0,0]
 const add=(type:string,n=1)=>{const i=role.get(type);if(i!=null)counts[i]+=n}
 for(const b of blocks){
  if(!b)continue
  if(b.kind==='layout')for(const line of b.items)add(line.split('|')[1])
  else add(b.kind,['list','cards','checklist','people','chat'].includes(b.kind)?b.items.length:1)
  if(b.label)add('text')
 }
 type Tree=[number,number]|[number,number,Tree,Tree]
 let node=model.tree as Tree
 while(node.length===4)node=counts[node[0]]<=node[1]?node[2]:node[3]
 const px=(n:number,min:number,max:number)=>Math.min(max,Math.max(min,Math.round(n)))+'px'
 return {'--co-inset':px(node[0],12,22),'--co-gap':px(node[1],9,20)}
}
