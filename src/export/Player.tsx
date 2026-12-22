// Standalone app-only entry. Do not mount the editor or load its stored projects.
import {useState,useEffect} from 'react'
import {createRoot} from 'react-dom/client'
import '../base.css'
import {Phone} from '../Phone'
import {initial} from '../sim/engine'
import type {Project} from '../types'
import './player.css'

const app=JSON.parse(document.getElementById('app-data')!.textContent!) as Project
const start=app.screens.find(s=>s.id===app.journey?.[0])??app.screens.find(s=>s.id==='home')??app.screens[0]
function Player(){
 const [p,update]=useState(app)
 const [current,choose]=useState(start.id)
 const [session,change]=useState(()=>initial(app))
 const screen=p.screens.find(x=>x.id===current)??start
 function open(id:string){
  if(id===current||!p.screens.some(x=>x.id===id))return
  try{history.pushState({page:id},'')}catch{}
  choose(id)
 }
 useEffect(()=>{
  const back=()=>choose(history.state?.page||start.id)
  window.addEventListener('popstate',back)
  return ()=>window.removeEventListener('popstate',back)
 },[])
 return <Phone key={screen.id} p={p} mode="run" screen={screen} session={session} setSession={change}
  runAs={screen.roles[0]||'a'} onBook={booking=>update({...p,booking})} onPage={open}/>
}
createRoot(document.getElementById('app')!).render(<Player/>)
