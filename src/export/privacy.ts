import type {El,Project} from '../types'
import {briefName, combine, introduction, sourceFields} from '../intake/model'
import {normalizeProject,schemaVersion,webIntro} from '../project/model'
import {releaseLines} from '../release/rules'

// Older backups have a combined brief but no typedIdea. An unrecognized
// concatenation must not turn a file into direct input by mistake.
export function typedBrief(project:Project) {
  if (project.typedIdea !== undefined) return project.typedIdea
  if (!project.attachments?.length) return project.idea
  const body = combine('', project.attachments)
  return body && project.idea.endsWith('\n\n'+body)
    ? project.idea.slice(0, -(body.length+2)) : ''
}

/** A shareable copy, never a mutation of the document in the editor. */
export function forSharing(p:Project, keepTyped:boolean, included:ReadonlySet<number>) {
  const files=p.attachments ?? []
  const omitted=files.filter((_,i)=>!included.has(i))
  const typed=typedBrief(p)
  if (!omitted.length && (keepTyped || !typed)) return p
  const retained=files.filter((_,i)=>included.has(i))
  const source=sourceFields(keepTyped ? typed : '',retained)
  const hidden=omitted.map(f=>f.text)
  if (!keepTyped && typed) hidden.push(typed)
  // A file-sourced item does not identify its individual file. Keep only text
  // still grounded in a selected source. AI results and answers can combine
  // several sources, so a partial export cannot safely attribute them.
  const planItems=p.planning?.items.filter(i=>{
    const visible=i.source==='typed'?keepTyped&&typed.includes(i.text):
      i.source==='file'?retained.some(file=>file.text.includes(i.text)):false
    for(const previous of i.history)hidden.push(previous)
    if(!visible){
      hidden.push(i.text)
      // The generated purpose is whitespace-normalized and truncated.
      if(i.kind==='purpose')hidden.push(i.text.replace(/\s+/g,' ').trim().slice(0,150))
    }
    return visible
  })
  if(p.planning){
    if(p.planning.summary)hidden.push(p.planning.summary)
    for(const q of p.planning.questions||[])if(q.fromAI){
      hidden.push(q.prompt,q.tip)
      for(const option of q.options)hidden.push(option)
    }
    hidden.push(...Object.values(p.planning.answers||{}))
  }
  // Display names and captions may have been generated from a document.
  // Scrub the known projections, not IDs, routes or CSS token names.
  const filenames=new Set(omitted.map(f=>f.name))
  const copies=new Set<string>([p.idea,...filenames])
  if(p.web){
    // The generated intro combines lines from one or more attachments, then
    // truncates the combined text, so a raw substring check can miss it.
    const lines=webIntro(p)
    if(lines[0]&&hidden.some(body=>body.includes(lines[0])))copies.add(lines[0].slice(0,150))
    const description=lines.slice(1,4)
    if(description.some(line=>hidden.some(body=>body.includes(line))))
      copies.add(description.join(' ').slice(0,240))
  }
  for (const body of hidden) {
    const first=introduction(body)
    for (const part of [body,body.trim(),first,first.slice(0,65),first.slice(0,160),briefName(body)]) {
      if (part) copies.add(part)
    }
  }
  // A generated short topic like "좌석" can be part of many user-edited labels.
  // Only treat it as a source name if the user actually supplied it as one.
  const nameFromSource=hidden.some(body=>body.includes(p.name)&&
    (!p.composed||p.name.length>=4||body.trim()===p.name||briefName(body)===p.name))
  if (nameFromSource) copies.add(p.name)
  // The web editor also copies individual requirements into a multiline section.
  for(const feature of p.plan.features) {
    if ((feature!==p.name||nameFromSource||!p.composed) && hidden.some(body=>body.includes(feature))) copies.add(feature)
  }
  const tokens=[...copies].filter(Boolean).sort((a,b)=>b.length-a.length)
  function clean(value:string):string {
    if (!value) return value
    const text=value.trim()
    if (copies.has(text) || (text.length>=4 && hidden.some(body=>body.includes(text)))) return '원문 제외'
    if(value.includes('\n'))return value.split('\n').map(clean).join('\n')
    let output=value
    for (const token of tokens) {
      if (token.length>=4 || token===p.name || filenames.has(token)) output=output.replaceAll(token, '원문 제외')
    }
    return output
  }
  const name=nameFromSource?'UI PICK':clean(p.name)
  const plan={...p.plan,name,purpose:clean(p.plan.purpose),question:clean(p.plan.question)}
  for (const key of ['features','flow','roles','screens','optional','exceptions','ui','cautions'] as const)
    plan[key]=plan[key].map(clean)
  const cleanElement=(el:El):El=>({
    ...el,label:clean(el.label),parts:el.parts && Object.fromEntries(
      Object.entries(el.parts).map(([id,part])=>[id,{...part,text:part.text && clean(part.text)}])
    )
  })
  const screens=p.screens.map(screen=>({
    ...screen,name:clean(screen.name),elements:screen.elements.map(cleanElement)
  }))
  const web=p.web && {...p.web,pages:p.web.pages.map(page=>({
    ...page,name:clean(page.name),sections:page.sections.map(section=>({
      ...section,title:clean(section.title),body:clean(section.body),button:section.button && clean(section.button),
      pattern:section.pattern && cleanElement(section.pattern)
    }))
  }))}
  const roles=p.roles.map(r=>({...r,name:clean(r.name)}))
  // normalizeProject rebuilds requirements and graph from planning. Redact the
  // authoritative items before that step. Keep routing and role restrictions.
  const planning=p.planning && {
    role:p.planning.role,auth:p.planning.auth,inactive:p.planning.inactive,
    ...(p.planning.composition?{composition:{...p.planning.composition,topic:clean(p.planning.composition.topic).slice(0,32)}}:{}),
    items:(planItems||[]).map(({id,kind,source,status,text,screenIds})=>
      ({id,kind,source,status,text:clean(text),screenIds,history:[]}))
  }
  const requirements=p.requirements?.map(({id,text,screenIds,status,source})=>({id,text:clean(text),screenIds,status,source}))
  const report=p.report && {summary:clean(p.report.summary),lines:p.report.lines.map(clean)}
  return normalizeProject({
    ...p,...source,name,roles,plan,screens,web,planning,requirements,report,graph:undefined,
    // A composition may carry a second copy of the typed brief or an attachment.
    // A partial export cannot attribute this combined prompt to a single source.
    composed:p.composed&&{...p.composed,prompt:undefined},
    source:clean(p.source),journeyName:p.journeyName && clean(p.journeyName),
    history:[],notes:p.notes && clean(p.notes),
    styleExceptions:p.styleExceptions&&Object.fromEntries(Object.keys(p.styleExceptions).map(id=>[id,'의도한 차이'])),
    comparisons:p.comparisons&&Object.fromEntries(Object.entries(p.comparisons).map(([id,value])=>[id,{...value,feedback:[],trials:[]}])) ,
  })
}

export function projectJSON(project:Project) {
  return JSON.stringify({
    version:schemaVersion,project,
    launchReview:project.surface==='web' ? undefined : releaseLines(project),
  }, null, 2)
}
