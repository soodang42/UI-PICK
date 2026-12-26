// Chooses which rated homes to combine, from their app types and features only. No pair is written down here.
import homes from '../../src/composed/blend-homes.json'
export type Home=typeof homes[number]
export type Ask={types:number[],feats:string[]}
/* What each converted home can lend: a main area (top of the screen), a companion (below another main area), or both.
   `shape` is the kind of layout, so two parts of one kind are never stacked. */
export const lends:Record<string,{main?:string,side?:string}>={
 'sj-bouquet-01':{main:'hero'},'sj-shelf-02':{main:'grid'},'sj-dye-01':{main:'swatch'},'sj-court-01':{main:'dates',side:'dates'},'sj-app-02':{main:'dates'},
 'sj-stage-02':{main:'ticket'},'sj-split-02':{main:'total'},'sj-clay-02':{main:'chart'},'sj-perks-02':{main:'week'},'sj-car-03':{main:'choices',side:'choices'},
 'sj-shelf-01':{side:'list'},'sj-basket-02':{side:'cart'},'sj-clay-03':{side:'tiles'},'sj-court-03':{side:'list'},'sj-cinema-01':{side:'times'},
 'sj-split-01':{side:'ledger'},'sj-car-01':{side:'bars'},'sj-crew-01':{side:'days'}}
// The job a part does. It is offered only when the request needs that job.
const job:Record<string,string[]>={hero:['가'],grid:['가'],swatch:['가'],dates:['라'],times:['라'],ticket:['사'],total:['아'],chart:['아'],bars:['아'],week:['퍼'],days:['퍼'],ledger:['허'],cart:['러'],choices:['나','머'],list:['나','거'],tiles:['가']}
const app=(h:Home)=>h.screen.split('-')[1]
export function mix(ask:Ask,count=3){
 const typed=(h:Home)=>{const i=h.types.findIndex(t=>ask.types.includes(t));return i<0?0:3-i*.5}
 const has=(h:Home,f:string)=>h.feats.includes(f)
 const wanted=(k?:string)=>!!k&&job[k].some(f=>ask.feats.includes(f))
 const pairs=homes.filter(h=>wanted(lends[h.screen].main)).flatMap(main=>homes.filter(s=>wanted(lends[s.screen].side)&&app(s)!==app(main)&&lends[s.screen].side!==lends[main.screen].main).map(side=>{
  const met=ask.feats.filter(f=>has(main,f)||has(side,f)),fresh=ask.feats.filter(f=>has(side,f)&&!has(main,f))
  // Fit to the app first, then how many needed features the two cover together; a companion must add something new.
  const score=typed(main)+typed(side)+met.length*2+(ask.feats.some(f=>has(main,f))?2:0)+(fresh.length?1:-3)
  return {main,side,met,score}})).sort((a,b)=>b.score-a.score)
 const out:typeof pairs=[]
 while(out.length<count){
  const mains=new Set(out.map(p=>app(p.main))),sides=new Set(out.map(p=>p.side))
  // Never lead with the same app twice; prefer a companion that has not been used and is not a lead elsewhere.
  const next=pairs.find(p=>!mains.has(app(p.main))&&!sides.has(p.side)&&!mains.has(app(p.side)))||pairs.find(p=>!mains.has(app(p.main))&&!sides.has(p.side))||pairs.find(p=>!mains.has(app(p.main)))
  if(!next)break
  out.push(next)
 }
 return out
}
