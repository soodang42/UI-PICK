import trained from '../../server/mobile_directions.json'
import type {Craft,Dock} from './schema'

const {groups}=trained
const weights:Record<string,number[]>=trained.weights
const cues:[RegExp,string][]=[
 [/미니멀|심플|깔끔|정갈|절제|minimal|clean/i,'c'],
 [/부드러|포근|귀여|아늑|파스텔|말랑|cute|soft/i,'s'],
 [/잡지|종이|에디토리얼|아날로그|고전|빈티지|감성|editorial/i,'e'],
 [/선명|강렬|비비드|대담|활기|bold/i,'b'],
 [/어두|다크|블랙|야간|dark|night/i,'d']
]
export type Direction=typeof groups[number]['refs'][number]&{id:number;key:string}
export function directions(text:string){
 const scores=groups.map(()=>0)
 const seen=new Set<string>()
 let seed=0
 for(const run of text.toLowerCase().match(/[가-힣a-z0-9]+/g)||[]){
  for(const c of run)seed=(Math.imul(seed,31)+c.charCodeAt(0))>>>0
  for(let n=2;n<=4;n++)for(let i=0;i<=run.length-n;i++){
   const gram=run.slice(i,i+n)
   if(seen.has(gram)||!Object.hasOwn(weights,gram))continue
   const row=weights[gram]
   seen.add(gram)
   for(let j=0;j<row.length;j+=2)scores[row[j]]+=row[j+1]
  }
 }
 const requested=cues.filter(([cue])=>cue.test(text)).map(([,s])=>s)
 const confidence=Math.max(...scores,1)
 const styleScore=(s:string)=>requested.length?(requested.includes(s)?2.4:-.75):0
 const ranked=groups.flatMap((g,i)=>g.refs.map((r,j)=>({
  ref:{...r,id:i*3+j,key:g.key},
  score:scores[i]/confidence*5+styleScore(r.style)-j*.08+
   (!seen.size?(Math.imul(seed+i*101,2654435761)>>>0)/4294967296:0)
 })))
 const results:Direction[]=[]
 // Keep high semantic matches but diversify interaction, shape and tone within each set.
 for(let i=0;i<9;i++){
  let best=-Infinity,index=0
  ranked.forEach(({ref,score},j)=>{
   let closest=1.3, controls=.90, repeat=0
   for(const r of results){
    const distance=Math.sqrt(ref.form.z.reduce((v,x,i)=>v+(x-r.form.z[i])**2,0))/100
    closest=Math.min(closest,distance)
    // Keep the first match. Resolve close alternatives using where the
    // actual controls and text sit, even if the colours or imagery differ.
    const interaction=Math.sqrt(ref.structure.reduce((v,x,i)=>v+(x-r.structure[i])**2,0))/100
    controls=Math.min(controls,interaction)
    repeat+=(r.family===ref.family?1.1:0)+(r.style===ref.style&&!requested.length?.27:0)+
      (r.accent.toLowerCase()===ref.accent.toLowerCase()?1.8:0)+(r.key===ref.key?.45:0)
   }
   repeat+=Math.max(0,1.15-closest)*2.3+(.90-controls)*1.1
   if(score-repeat>best){best=score-repeat;index=j}
  })
  results.push(ranked.splice(index,1)[0].ref)
 }
 return results
}

export function ornaments(dir:Direction,slot:number){
 const docks:Record<string,Dock[]>={e:['underline','ribbon','classic'],s:['island','segment','focus'],d:['classic','island','split'],b:['stack','split','ribbon'],c:['focus','classic','underline']}
 const icons:Record<string,Craft>={e:'line',s:'duo',b:'cut',d:'solid',c:'line'}
 const {z:_,...proportions}=dir.form
 const pool=docks[dir.style]
 const suggestedDock=dir.form.menu==='float'&&slot===0?'island':pool[slot%3]
 return {suggestedDock,suggestedCraft:icons[dir.style],proportions}
}
