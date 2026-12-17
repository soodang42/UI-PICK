import type {Project} from '../types'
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
  // The web editor also copies individual requirements into a multiline section.
  for(const feature of p.plan.features) {
    if (hidden.some(body=>body.includes(feature))) copies.add(feature)
  }
  const nameFromSource=hidden.some(body=>body.includes(p.name))
  if (nameFromSource) copies.add(p.name)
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
  const screens=p.screens.map(screen=>({
    ...screen,name:clean(screen.name),elements:screen.elements.map(el=>({
      ...el,label:clean(el.label),parts:el.parts && Object.fromEntries(
        Object.entries(el.parts).map(([id,part])=>[id,{...part,text:part.text && clean(part.text)}])
      )
    }))
  }))
  const web=p.web && {...p.web,pages:p.web.pages.map(page=>({
    ...page,name:clean(page.name),sections:page.sections.map(section=>({
      ...section,title:clean(section.title),body:clean(section.body),button:section.button && clean(section.button),
      pattern:section.pattern && {...section.pattern,label:clean(section.pattern.label)}
    }))
  }))}
  const roles=p.roles.map(r=>({...r,name:clean(r.name)}))
  const requirements=p.requirements?.map(r=>({...r,text:clean(r.text)}))
  const report=p.report && {summary:clean(p.report.summary),lines:p.report.lines.map(clean)}
  return normalizeProject({
    ...p,...source,name,roles,plan,screens,web,requirements,report,graph:undefined,
    source:clean(p.source),journeyName:p.journeyName && clean(p.journeyName),
    history:p.history.map(clean),notes:p.notes && clean(p.notes),
  })
}

export function projectJSON(project:Project) {
  return JSON.stringify({
    version:schemaVersion,project,
    launchReview:project.surface==='web' ? undefined : releaseLines(project),
  }, null, 2)
}
