import type {Project} from '../types'

// This tab has one active project. Keep the token and the identity of the
// exact edit awaiting autosave in memory, outside the serializable document.
let session:{projectId:string;token:string;edit?:Project}|undefined

function finish(completed:boolean){
  if(!session)return
  const {projectId,token}=session
  session=undefined
  window.removeEventListener('pagehide',interrupt)
  void fetch('/api/session/finish',{
    method:'POST',mode:'same-origin',redirect:'error',cache:'no-store',keepalive:true,
    headers:{'Content-Type':'application/json','X-UI-Pick':token},
    body:JSON.stringify({project_id:projectId,completed})
  }).catch(()=>{/* Reporting must not block saving or leaving the page. */})
}
function interrupt(){finish(false)}

export function recommendationRequested(projectId:string,token:string){
  if(session&&session.projectId!==projectId)interrupt()
  session={projectId,token}
  window.addEventListener('pagehide',interrupt)
}

export function recommendationApplied(edit:Project){
  if(session?.projectId===edit.id)session.edit=edit
}

export function projectSaved(project:Project){
  if(session?.edit===project)finish(true)
}

export function projectClosed(projectId:string){
  if(session?.projectId===projectId)interrupt()
}
