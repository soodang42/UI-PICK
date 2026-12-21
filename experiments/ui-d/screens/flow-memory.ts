import {stages} from './stories'

// Each mounted phone owns its own data. The standalone catalogue never writes to it.
type Values=Record<string,any>
export type Memory=Record<string,Values>
const families:Record<string,string>={people:'chat',calls:'chat',social:'discover',tasks:'records',personal:'security',bill:'plan',order:'plan',access:'help'}
const family=(page:string)=>families[stages[page]?.section]||stages[page]?.section||page
const temporary=new Set(['alias','pic','flowSubject','flowApp','profileSaved','caller','issue','cvId','cvIndex','cvFocus','cvSearch','cvDraft','cvReporting','dsQuery','dsItem','dsTitle','dsBody','dsStars','dsReviewBody','draftTask','idx','draftLog','psPreviewPage','alert','product','sum','subscription','physical','discount','lead','rrPlaying','teamTarget'])
export function remember(memory:Memory,page:string,patch:Values){
 const id=family(page),saved=memory[id]??={}
 for(const [k,x] of Object.entries(patch))if(!temporary.has(k))saved[k]=x
}
export function startFlow(memory:Memory,page:string,subject:string,app:string){
 // The notification help article links straight into the same preferences page.
 const d:Values={...(family(page)==='help'?memory.notice:{}),...memory[family(page)],flowApp:app,flowSubject:subject}
 if(page==='voice'&&subject)d.caller=subject
 if(page==='receipt')Object.assign(d,memory.receipt)
 if(page==='ticketCode'&&subject){
  if(memory.feedback?.ticketName!==subject){d.used=false;d.ticketFilter=0;d.ticketName=subject;remember(memory,page,{used:false,ticketFilter:0,ticketName:subject})}
 }
 if(page==='taskNew')Object.assign(d,{idx:-1,draftTask:{name:subject,date:d.day||21,start:'10:00',end:'10:30',loop:0,alarm:2,ok:false}})
 if(page==='activityNew')d.draftLog={name:subject,minutes:30,date:21}
 if(d.dsDraft&&page==='feed'){d.dsTitle=d.dsDraftTitle;d.dsBody=d.dsDraftBody}
 if(page==='compose'){d.dsTitle=subject||d.dsDraftTitle||'';d.dsBody=subject&&subject!==d.dsDraftTitle?'':d.dsDraftBody||''}
 if(page==='talk'&&subject){
  const rooms=d.cvRooms||[],known=rooms.find((r:Values)=>r.subject===subject)
  if(known)d.cvId=known.id
  else{
   const id=Math.max(100,...rooms.map((r:Values)=>r.id))+1
   const room={name:subject,subject,id,users:[1,2],items:[{from:1,time:'방금',text:'여기서 함께 이야기해요.'}]}
   d.cvRooms=[room,...rooms];d.cvId=id;remember(memory,page,{cvRooms:d.cvRooms})
  }
 }
 if(['review','reviews'].includes(page)&&subject){
  const r=d.bySubject?.[subject]
  Object.assign(d,{dsReview:r,dsStars:r?.stars,dsReviewBody:r?.text})
 }
 if(page==='support'&&subject)d.issue='['+subject+'] '
 return d
}
