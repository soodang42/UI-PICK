import {useSyncExternalStore} from 'react'
import type {Project} from '../types'
import img0 from '../assets/card0.webp'
import img1 from '../assets/card1.webp'
import img2 from '../assets/card2.webp'
import img3 from '../assets/card3.webp'
import img4 from '../assets/card4.webp'
import img5 from '../assets/card5.webp'
export const photos=[img0,img1,img2,img3,img4,img5]
export const photoNames=['민서','이준','소라','준','하나','유진']
function create(){
 let value={index:0,hearted:[2,4]}
 const subs=new Set<()=>void>()
 const emit=()=>subs.forEach(fn=>fn())
 return {read:()=>value,subscribe:(fn:()=>void)=>{subs.add(fn);return ()=>{subs.delete(fn)}},
 select:(i:number)=>{value={...value,index:(i+6)%6};emit()},
 heart:(i:number)=>{const a=value.hearted;value={...value,hearted:a.includes(i)?a.filter(j=>j!==i):[...a,i]};emit()}}
}
const states=new Map<string,ReturnType<typeof create>>()
export function useCards(p:Project){
 if(!states.has(p.id))states.set(p.id,create())
 const s=states.get(p.id)!
 return {...useSyncExternalStore(s.subscribe,s.read,s.read),select:s.select,heart:s.heart}
}
